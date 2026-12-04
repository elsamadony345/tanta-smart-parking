import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PySide6.QtCore import QCoreApplication, QEventLoop, QProcess, QTimer

from firmware import inspect
from jobs import Job
from test_firmware import SAMPLE, device_dump


VERIFIED = 'print("ROM verified.\\nEEPROM verified.\\nDone!")'


class JobTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = QCoreApplication.instance() or QCoreApplication([])

    def simulate(self, action, replies, destination=None, cancel=False, mode="ZIF"):
        """Exercise the Qt subprocess lifecycle with local stubs. No serial calls."""
        job = Job(action, "FAKE", "16F877A", inspect(SAMPLE.read_bytes(), "16F877A"), destination, socket_mode=mode)
        calls, result, output = [], [], []
        loop = QEventLoop()
        timeout = QTimer()
        timeout.setSingleShot(True)
        timeout.timeout.connect(loop.quit)

        def launch_stub(proc, step):
            cmd = step.args[0]
            calls.append(cmd)
            code = replies[len(calls) - 1]
            arguments = [step.args[step.args.index("-o") + 1]] if "-o" in step.args else []
            proc.setProcessChannelMode(QProcess.ProcessChannelMode.MergedChannels)
            proc.start(sys.executable, ["-u", "-c", code, *arguments])

        def on_log(part):
            output.append(part)
            if cancel and "waiting for cancellation" == part.strip():
                job.cancel()

        def finish(status, message):
            result.extend([status, message])
            loop.quit()

        job.log.connect(on_log)
        job.done.connect(finish)
        with patch("jobs.launch", side_effect=launch_stub):
            timeout.start(10000)
            job.start()
            loop.exec()
            self.assertTrue(result, "Job did not finish")
        timeout.stop()
        job.deleteLater()
        return calls, result, "".join(output)

    @staticmethod
    def write_output(raw):
        return f"from pathlib import Path; import sys; Path(sys.argv[1]).write_bytes({raw!r})"

    def test_program_verify_uses_one_program_and_masked_readback(self):
        calls, result, output = self.simulate("Program + Verify", [
            self.write_output(device_dump(0x0E28, 0x3FFF)), VERIFIED,
            self.write_output(device_dump(0x0E28, 0x3F7A))])
        self.assertEqual(calls, ["dump", "program", "dump"])
        self.assertEqual(result[0], "Success")
        self.assertIn("0x3F7A", output)

    def test_mismatched_chip_blocks_all_destructive_actions(self):
        for action in ("Erase", "Program", "Program + Verify"):
            with self.subTest(action=action):
                calls, result, _ = self.simulate(action, [self.write_output(device_dump(0x0E08, 0))])
                self.assertEqual(calls, ["dump"])
                self.assertEqual(result[0], "Failed")
                self.assertIn("Read chip ID", result[1])

    def test_icsp_id_errors_in_preflight_and_destructive_session(self):
        refused = 'import sys; sys.exit("Refused: Read chip ID 0x3FFF, expected 16F877A.")'
        good = self.write_output(device_dump(0x0E28, 0x3FFF))
        for replies in ([self.write_output(device_dump(0, 0))], [good, refused]):
            _, result, _ = self.simulate("Program", replies, mode="ICSP")
            self.assertEqual(result[0], "Failed")
            self.assertIn("Read chip ID", result[1])
            self.assertIn("silkscreen", result[1])
            self.assertNotIn("ZIF", result[1])

    def test_icsp_fuse_mismatch_includes_board_checks(self):
        _, result, _ = self.simulate("Verify", [VERIFIED, self.write_output(device_dump(0x0E28, 0x3F7E))],
                                     mode="ICSP")
        self.assertIn("Fuse mismatch", result[1])
        self.assertIn("MCLR", result[1])

    def test_verify_catches_fuse_mismatch(self):
        _, result, _ = self.simulate("Verify", [VERIFIED, self.write_output(device_dump(0x0E28, 0x3F7E))])
        self.assertEqual(result[0], "Failed")
        self.assertIn("Fuse mismatch", result[1])

    def test_unconfirmed_verification_fails_even_with_zero_exit(self):
        calls, result, _ = self.simulate("Program + Verify", [
            self.write_output(device_dump(0x0E28, 0x3FFF)), 'print("ROM verified.\\nDone!")'])
        self.assertEqual(calls, ["dump", "program"])
        self.assertEqual(result[0], "Failed")

    def test_program_failure_stops_fuse_readback(self):
        calls, result, _ = self.simulate("Program + Verify", [
            self.write_output(device_dump(0x0E28, 0x3FFF)), 'raise SystemExit(1)'])
        self.assertEqual(calls, ["dump", "program"])
        self.assertEqual(result[0], "Failed")

    def test_read_replaces_destination_only_on_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "previous.hex"
            out.write_bytes(b"existing")
            _, result, _ = self.simulate("Read", [self.write_output(b"partial file")], out)
            self.assertEqual(result[0], "Failed")
            self.assertEqual(out.read_bytes(), b"existing")
            raw = SAMPLE.read_bytes()
            _, result, _ = self.simulate("Read", [self.write_output(raw)], out)
            self.assertEqual(result[0], "Success")
            self.assertEqual(out.read_bytes(), raw)

    def test_cancel_preflight_never_starts_write(self):
        calls, result, _ = self.simulate("Erase", ['import time; print("waiting for cancellation"); time.sleep(30)'],
                                         cancel=True)
        self.assertEqual(calls, ["dump"])
        self.assertEqual(result[0], "Cancelled")

    def test_detection_uses_checked_helper_exit_status(self):
        for code, expected in ((0, "Success"), (1, "Failed")):
            with self.subTest(code=code):
                calls, result, _ = self.simulate("Detect", [f"raise SystemExit({code})"])
                self.assertEqual(calls, ["identify"])
                self.assertEqual(result[0], expected)
