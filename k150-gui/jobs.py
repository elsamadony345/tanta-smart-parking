"""Manage one asynchronous operation, its subprocesses and temporary files."""
import codecs
import os
import shlex
import signal
import subprocess
import tempfile
from pathlib import Path

from PySide6.QtCore import QObject, QProcess, QTimer, Signal

from firmware import DeviceIdMismatch, compare_fuses, read_device, read_hex
from programmer import failure_hint, launch, plan


class Job(QObject):
    log = Signal(str)
    stage = Signal(str)
    device_id = Signal(int)
    done = Signal(str, str)

    def __init__(self, action, port, chip, firmware=None, destination=None, memory="rom", parent=None, *, socket_mode="ZIF"):
        super().__init__(parent)
        self.port = port
        self.socket_mode = socket_mode
        self.action = action
        self.chip = chip
        self.firmware = firmware
        self.destination = destination
        self.cancelled = False
        self.proc = None
        self.index = 0
        self.result = ""
        self.programmer_mismatch = False
        # Keep dump output on the destination filesystem so publication is atomic.
        self.work = tempfile.TemporaryDirectory(dir=destination.parent if destination else None)
        base = Path(self.work.name)
        self.config = base / "device-config.hex"
        self.dump = base / "dump.hex"
        image = base / "firmware.hex"
        try:
            if firmware:
                image.write_bytes(firmware.raw)
            self.steps = plan(action, port, chip, image, self.config, self.dump, memory)
        except Exception:
            self.work.cleanup()
            raise

    def start(self):
        step = self.steps[self.index]
        self.stage.emit(f"{step.label}  ({self.index + 1}/{len(self.steps)})")
        quote = subprocess.list2cmdline if os.name == "nt" else shlex.join
        self.log.emit(f"\n$ {quote(['picpro', *step.args])}\n")
        self.transcript = ""
        self.decoder = codecs.getincrementaldecoder("utf-8")("replace")
        proc = self.proc = QProcess(self)
        proc.readyReadStandardOutput.connect(self._read)
        proc.errorOccurred.connect(self._error)
        proc.finished.connect(self._finished)
        launch(proc, step)

    def _read(self, final=False):
        raw = bytes(self.proc.readAllStandardOutput())
        output = self.decoder.decode(raw, final=final)
        if output:
            self.log.emit(output)
            self.transcript = (self.transcript + output)[-32768:]

    def _error(self, error):
        if error == QProcess.ProcessError.FailedToStart:
            self._end("Failed", f"Could not launch picpro. {self.proc.errorString()}")

    def _finished(self, code, status):
        self._read(final=True)
        if self.cancelled:
            self._end("Cancelled", "Reconnect the programmer before another operation. "
                      "An interrupted write or erase may leave the chip partially programmed.")
            return
        if code != 0 or status != QProcess.ExitStatus.NormalExit:
            self.programmer_mismatch = (status == QProcess.ExitStatus.NormalExit and code == 3
                                        and self.steps[self.index].args[0] in ("program", "erase"))
            for line in reversed(self.transcript.splitlines()):
                if line.startswith("Refused: "):
                    reason = line.removeprefix("Refused: ")
                    self._end("Failed", self.target_error(reason))
                    return
            self._end("Failed", f"picpro exited with code {code}. " + failure_hint(self.transcript, self.action, self.socket_mode))
            return
        step = self.steps[self.index]
        try:
            if step.check == "protocol":
                self.result = "K150 detected · P18A · firmware ID 3"
            elif step.check in ("id", "fuses"):
                chip_id, actual = read_device(self.config, self.chip)
                self.device_id.emit(chip_id)
                self.log.emit(f"Device ID 0x{chip_id:04X} · configuration 0x{actual:04X}\n")
                self.config.unlink()
                if step.check == "fuses":
                    compare_fuses(self.firmware.expected, actual)
                    self.result = "ROM, EEPROM and implemented configuration bits verified."
            elif self.action == "Read":
                if not read_hex(self.dump.read_bytes()).addresses():
                    raise ValueError("picpro returned an empty dump.")
                self.dump.replace(self.destination)
                self.result = f"Saved {self.destination}"
            elif step.args[0] in ("program", "verify", "erase"):
                # picpro's SIGINT handler also exits with code zero.
                lines = self.transcript.rstrip().splitlines()
                if not lines or lines[-1] != "Done!":
                    raise ValueError(f"picpro ended without confirming completion of {step.args[0]}.")
                if step.args[0] != "erase" and not {"ROM verified.", "EEPROM verified."}.issubset(lines):
                    raise ValueError("picpro ended without confirming ROM and EEPROM verification.")
        except (OSError, ValueError) as error:
            if isinstance(error, DeviceIdMismatch):
                self.device_id.emit(error.actual)
            self._end("Failed", self.target_error(str(error)))
            return
        self.index += 1
        if self.index == len(self.steps):
            messages = {"Program": "Programmed. ROM and EEPROM verified. Fuses were not read back.",
                        "Erase": f"{self.chip} erased."}
            self._end("Success", self.result or messages.get(self.action, "Complete."))
        else:
            self.proc.deleteLater()
            self.start()

    def target_error(self, message):
        if message.startswith("Read chip ID") and self.socket_mode == "ZIF":
            return message + " Check the chip and ZIF position."
        if self.socket_mode == "ICSP" and any(term in message.lower() for term in ("chip id", "verif", "mismatch")):
            return message + " " + failure_hint(message, self.action, self.socket_mode)
        return message

    def cancel(self):
        if not self.proc or self.cancelled:
            return
        self.cancelled = True
        self.stage.emit("Cancelling…")
        proc = self.proc
        # picpro handles SIGINT and unwinds its serial context managers on macOS.
        if os.name == "posix" and proc.processId():
            try:
                os.kill(proc.processId(), signal.SIGINT)
            except ProcessLookupError:
                pass
        else:
            proc.terminate()
        QTimer.singleShot(1500, self, lambda: proc.kill() if proc.state() != QProcess.ProcessState.NotRunning else None)

    def _end(self, status, message):
        try:
            self.work.cleanup()
        except OSError as error:
            self.log.emit(f"Could not remove temporary files: {error}\n")
        self.done.emit(status, message)
