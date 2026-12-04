import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from programmer import failure_hint, launch, plan, port_score, probe_port


class CommandTests(unittest.TestCase):
    def test_command_vectors(self):
        port, chip = "/dev/cu.usbserial-110", "16F877A"
        target = ["-p", port, "-t", chip]
        image, config, out = map(Path, ("user image.hex", "scratch config.hex", "dump output.hex"))
        read_cfg = ["dump", "config", *target, "-o", str(config)]
        program = ["program", *target, "-i", str(image)]
        expected = {
            "Detect": [["identify", "-p", port]],
            "Program": [read_cfg, program],
            "Program + Verify": [read_cfg, program, read_cfg],
            "Verify": [["verify", *target, "-i", str(image)], read_cfg],
            "Erase": [read_cfg, ["erase", *target]],
        }
        for action, argv in expected.items():
            with self.subTest(action=action):
                steps = plan(action, port, chip, image, config, out)
                self.assertEqual([s.args for s in steps], argv)
                for step in steps:
                    process = Mock()
                    with patch("programmer.backend", return_value=[sys.executable, "-u", "-m", "picpro"]):
                        launch(process, step)
                    process.start.assert_called_once_with(sys.executable, ["-u", "-m", "picpro", *step.args])
        for memory in ("rom", "eeprom", "config"):
            self.assertEqual(plan("Read", port, chip, output=out, memory=memory)[0].args,
                             ["dump", memory, *target, "-o", str(out)])

    def test_target_failure_hints_follow_socket_mode(self):
        for error in ("ID 0x0000", "ID 0x3FFF", "ROM verification failed"):
            self.assertIn("ZIF", failure_hint(error, "Program"))
            hint = failure_hint(error, "Program", "ICSP")
            for word in ("silkscreen", "15 cm", "RB6/RB7", "board power", "diode", "crystal"):
                self.assertIn(word, hint)
            self.assertNotIn("ZIF", hint)
        self.assertEqual(failure_hint("timeout", "Detect"), failure_hint("timeout", "Detect", "ICSP"))

    def test_port_priority(self):
        def adapter(device, vid=None):
            return Mock(device=device, vid=vid, description="", manufacturer="")
        self.assertEqual(port_score(adapter("COM12", 0x067B)), 2)
        self.assertEqual(port_score(adapter("COM2", 0x1A86)), 2)
        self.assertEqual(port_score(adapter("/dev/cu.usbserial-110")), 2)
        self.assertEqual(port_score(adapter("COM3")), 1)
        self.assertEqual(port_score(adapter("/dev/cu.Bluetooth-Incoming-Port")), 0)

    def test_probe_uses_checked_helper_exit_status(self):
        with patch("programmer.subprocess.run") as run:
            for code in (0, 1):
                run.return_value = Mock(returncode=code)
                self.assertEqual(probe_port("COM8"), code == 0)
                self.assertEqual(run.call_args.args[0][-3:], ["identify", "-p", "COM8"])
            run.side_effect = subprocess.TimeoutExpired("picpro", 4)
            self.assertFalse(probe_port("COM8"))
            self.assertEqual(run.call_args.kwargs["timeout"], 4)
