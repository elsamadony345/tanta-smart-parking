"""Command planning and QProcess setup. No serial port is opened by importing this module."""
from dataclasses import dataclass
from pathlib import Path
import os
import re
import sys
import subprocess

from PySide6.QtCore import QProcess, QProcessEnvironment


@dataclass(frozen=True)
class Step:
    label: str
    args: list[str]
    check: str = ""


def plan(action, port, chip, image=None, config=None, output=None, memory="rom"):
    target = ["-p", port, "-t", chip]
    if action == "Detect":
        return [Step("Detect programmer", ["identify", "-p", port], "protocol")]
    if action == "Read":
        if memory not in ("rom", "eeprom", "config") or output is None:
            raise ValueError("Select a dump region and output file.")
        return [Step(f"Read {memory.upper()}", ["dump", memory, *target, "-o", str(output)])]
    if action not in ("Program", "Program + Verify", "Verify", "Erase") or config is None:
        raise ValueError("Invalid operation.")
    read_config = ["dump", "config", *target, "-o", str(config)]
    steps = []
    if action != "Verify":
        steps.append(Step("Check chip ID", read_config, "id"))
    if action == "Erase":
        return [*steps, Step("Erase chip", ["erase", *target])]
    if image is None:
        raise ValueError("Select a firmware file.")
    command = "verify" if action == "Verify" else "program"
    steps.append(Step(action if command == "verify" else "Program and verify memory",
                      [command, *target, "-i", str(image)]))
    if action in ("Verify", "Program + Verify"):
        steps.append(Step("Verify configuration", read_config, "fuses"))
    return steps


def backend():
    if getattr(sys, "frozen", False):
        name = "picpro-cli.exe" if os.name == "nt" else "picpro-cli"
        return [str(Path(sys.executable).with_name(name))]
    interpreter = Path(sys.executable)
    if interpreter.name.lower() == "pythonw.exe":
        interpreter = interpreter.with_name("python.exe")
    helper = Path(__file__).resolve().parent / "k150_backend.py"
    return [str(interpreter), "-X", "utf8", "-u", str(helper)]


def launch(process, step):
    executable, *prefix = backend()
    env = QProcessEnvironment.systemEnvironment()
    env.insert("PYTHONUNBUFFERED", "1")
    env.insert("PYTHONIOENCODING", "utf-8")
    env.insert("NO_COLOR", "1")
    process.setProcessEnvironment(env)
    process.setProcessChannelMode(QProcess.ProcessChannelMode.MergedChannels)
    process.start(executable, [*prefix, *step.args])


def port_score(port):
    description = f"{port.device} {port.description} {port.manufacturer}".lower()
    if port.vid in (0x067B, 0x1A86) or any(
        part in description for part in ("usbserial", "ch340", "ch341", "ch34x", "pl2303", "prolific")
    ):
        return 2
    return int(bool(re.fullmatch(r"COM\d+", port.device, re.I)) or "ttyusb" in description)


def probe_port(device):
    """Ask picpro for the programmer identity. Firmware ID 3 denotes the K150."""
    try:
        reply = subprocess.run(
            [*backend(), "identify", "-p", device],
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            encoding="utf-8", errors="replace", timeout=4,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return reply.returncode == 0


ICSP_HINT = ("Follow the K150 silkscreen and recheck VPP, VDD, GND, PGD and PGC. Use leads under "
             "about 15 cm and unload RB6/RB7. Turn off board power and unplug servo power. "
             "Check the MCLR isolation diode or disconnect the 10 kΩ pull-up from +5 V. "
             "The crystal is unnecessary for programming.")


def failure_hint(output, action, socket_mode="ZIF"):
    text = output.lower()
    if any(term in text for term in ("open serial", "could not open", "permission", "access is denied", "no such file")):
        return "Refresh ports, replug the K150, and close serial monitors or other programmer apps."
    if socket_mode == "ICSP" and action != "Detect" and (
            action == "Verify" or any(term in text for term in
            ("verif", "mismatch", "chip id", "response", "0x0000", "0x3fff"))):
        return ICSP_HINT
    if action == "Detect" or any(term in text for term in ("timeout", "timed out", "protocol", "unable to connect")):
        return "Try a direct USB port and another cable. Older firmware needs Windows Microbrn (see Windows help)."
    if any(term in text for term in ("verif", "chip id", "response", "0x0000", "0x3fff")):
        return ("Check the ZIF position, notch toward lever, all pins seated, lever locked. "
                "Disconnect ICSP and use direct USB power. Read protection can also block verification.")
    if socket_mode == "ICSP":
        return ICSP_HINT
    return "Check the command output and selected PIC. See Hardware help for socket and power checks."
