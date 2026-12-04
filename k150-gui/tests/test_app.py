import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from PySide6.QtCore import QEventLoop, QMimeData, QSettings, QTimer, QUrl
from PySide6.QtWidgets import QApplication

from app import Window
from test_firmware import SAMPLE, hex_bytes


class WindowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        cls.app = QApplication.instance() or QApplication([])

    def setUp(self):
        self.tmp = self.enterContext(TemporaryDirectory())
        settings = QSettings(str(Path(self.tmp) / "settings.ini"), QSettings.Format.IniFormat)
        self.enterContext(patch("app.QSettings", return_value=settings))
        port = Mock(device="COM42", description="PL2303", manufacturer="Prolific", vid=0x067B)
        self.ports = self.enterContext(patch("app.comports", return_value=[port]))
        self.probe = self.enterContext(patch("app.probe_port", return_value=True))
        self.create_job = self.enterContext(patch("app.Job"))
        self.window = Window()
        self.addCleanup(self.window.close)
        self.wait_for_scan(self.window)

    def wait_for_scan(self, window):
        loop = QEventLoop()
        window.port_scan.finished.connect(loop.quit)
        QTimer.singleShot(3000, loop, loop.quit)
        if window.scanning:
            loop.exec()
        self.assertFalse(window.scanning)

    def test_refresh_and_load_do_not_start_job(self):
        self.assertEqual(self.window.chip.currentText(), "16F877A")
        self.assertIn("✓ K150 (P18A)", self.window.port.currentText())
        self.assertFalse(self.window.actions["Program"].isEnabled())
        mime = QMimeData()
        mime.setUrls([QUrl.fromLocalFile(str(SAMPLE.resolve()))])
        event = Mock()
        event.mimeData.return_value = mime
        self.window.dragEnterEvent(event)
        event.acceptProposedAction.assert_called_once()
        self.window.dropEvent(event)
        self.assertIn("0x2F4A", self.window.summary.text())
        self.assertTrue(self.window.actions["Program"].isEnabled())
        restored = Window()
        self.addCleanup(restored.close)
        self.wait_for_scan(restored)
        self.assertEqual(restored.path, SAMPLE.resolve())
        self.ports.return_value = []
        self.window.refresh.click()
        self.wait_for_scan(self.window)
        self.assertFalse(self.window.actions["Erase"].isEnabled())
        self.create_job.assert_not_called()

    def test_refresh_failure_clears_stale_port(self):
        self.ports.side_effect = OSError("adapter disconnected")
        self.window.refresh.click()
        self.assertFalse(self.window.detect.isEnabled())
        self.wait_for_scan(self.window)
        self.assertEqual(self.window.port.count(), 0)
        self.assertFalse(self.window.actions["Erase"].isEnabled())
        self.assertIn("adapter disconnected", self.window.status.text())

    def test_cancelled_confirmations_never_start_write(self):
        file = Path(self.tmp) / "protected.hex"
        file.write_bytes(hex_bytes({0: 0, 1: 0, 0x400E: 0x80, 0x400F: 0}))
        self.window.select_file(file)
        with patch.object(self.window, "confirm", return_value=False) as confirm:
            self.window.actions["Erase"].click()
            self.window.actions["Program + Verify"].click()
            self.assertEqual(confirm.call_count, 2)
            self.assertIn("LVP", confirm.call_args.args[1])
            self.assertIn("Code protection", confirm.call_args.args[1])
        self.create_job.assert_not_called()

    def scan(self, *devices):
        self.ports.return_value = [Mock(device=d, description="", manufacturer="", vid=None) for d in devices]
        self.window.scan_timer.timeout.emit()
        self.wait_for_scan(self.window)

    def choose(self, device):
        combo = self.window.port
        combo.setCurrentIndex(combo.findData(device))
        combo.activated.emit(combo.currentIndex())

    def assert_writes(self, enabled):
        for name in ("Erase", "Program", "Program + Verify"):
            self.assertEqual(self.window.actions[name].isEnabled(), enabled, name)
            if not enabled:
                self.window.start_job(name)
        self.create_job.assert_not_called()

    def switch(self, title):
        next(b for b in self.window.socket_buttons.buttons() if b.text() == title).click()

    def test_socket_choice_persists_without_confirmations(self):
        window = self.window
        self.assertEqual(window.socket_mode, "ZIF")
        self.assertTrue(window.checklist.isHidden())
        self.switch("ICSP (on board)")
        for check in window.checks.values():
            check.setChecked(True)
        restored = Window()
        self.addCleanup(restored.close)
        self.wait_for_scan(restored)
        self.assertEqual(restored.socket_mode, "ICSP")
        self.assertEqual(restored.socket_buttons.checkedButton().text(), "ICSP (on board)")
        self.assertTrue(restored.socket.isHidden())
        self.assertFalse(restored.checklist.isHidden())
        self.assertFalse(any(c.isChecked() for c in restored.checks.values()))
        self.switch("ZIF")
        self.assertEqual(window.settings.value("socket_mode"), "ZIF")
        self.assertFalse(window.socket.isHidden())

    def test_icsp_gates_buttons_and_launch_for_every_check(self):
        window = self.window
        window.select_file(SAMPLE)
        self.switch("ICSP (on board)")
        self.assertTrue(window.detect.isEnabled())
        self.assert_writes(False)
        for action in ("Read", "Verify"):
            self.assertFalse(window.actions[action].isEnabled())
            with patch.object(window, "prepare_job") as prepare:
                window.start_job(action)
                prepare.assert_not_called()
        window.checks["cable"].setChecked(True)
        for action in ("Read", "Verify"):
            self.assertTrue(window.actions[action].isEnabled())
        self.assert_writes(False)
        for check in window.checks.values():
            check.setChecked(True)
        for check in window.checks.values():
            check.setChecked(False)
            self.assert_writes(False)
            check.setChecked(True)
        self.assert_writes(True)
        window.actions["Program + Verify"].click()
        self.assertEqual(self.create_job.call_args.kwargs["socket_mode"], "ICSP")
        self.assertTrue(all(not b.isEnabled() for b in window.socket_buttons.buttons()))
        window.job.action = "Program + Verify"
        window.job.programmer_mismatch = False
        window.job_done("Success", "Verified.")
        self.assertIn("Plug the MCLR 10 kΩ pull-up back into +5 V", window.status.text())

    def test_icsp_checks_reset_on_mode_change_and_reconnect(self):
        window = self.window
        window.select_file(SAMPLE)
        self.switch("ICSP (on board)")
        for check in window.checks.values():
            check.setChecked(True)
        self.scan("COM42")
        self.assert_writes(True)
        self.scan()
        self.scan("COM42")
        self.choose("COM42")
        self.assertFalse(any(c.isChecked() for c in window.checks.values()))
        self.assert_writes(False)
        window.checks["cable"].setChecked(True)
        self.switch("ZIF")
        self.assert_writes(True)
        self.switch("ICSP (on board)")
        self.assertFalse(window.actions["Read"].isEnabled())
        self.assert_writes(False)

    def test_pin_diagram_tracks_selected_dip_part(self):
        self.switch("ICSP (on board)")
        for chip, pins in (
            ("16F877A", ["1", "11 + 32", "12 + 31", "40", "39"]),
            ("16F874A", ["1", "11 + 32", "12 + 31", "40", "39"]),
            ("16F876A", ["1", "20", "8 + 19", "28", "27"]),
            ("16F873A", ["1", "20", "8 + 19", "28", "27"]),
        ):
            with self.subTest(chip=chip):
                self.window.chip.setCurrentText(chip)
                diagram = self.window.icsp_diagram
                self.assertIn(chip, diagram.target.text())
                self.assertEqual([n.text() for n in diagram.numbers], pins)

    def test_hotplug_retains_target_and_disarms_on_loss(self):
        self.window.select_file(SAMPLE)
        self.scan("COM42", "COM5")
        self.assertEqual(self.window.port.currentData(), "COM42")
        self.assert_writes(True)
        self.scan("COM5")
        self.assertIsNone(self.window.port.currentData())
        self.assert_writes(False)
        self.scan("COM42", "COM5")
        self.assertIsNone(self.window.port.currentData())
        self.choose("COM5")
        self.assert_writes(True)
        self.scan("COM42", "COM5", "COM8")
        self.assertEqual(self.window.port.currentData(), "COM5")
        self.scan()
        self.scan("COM5")
        self.assertIsNone(self.window.port.currentData())
        self.assert_writes(False)

    def test_two_at_startup_require_explicit_selection(self):
        self.window.close()
        self.ports.return_value = [Mock(device=d, description="", manufacturer="", vid=None)
                                   for d in ("COM42", "COM5")]
        self.window = Window()
        self.addCleanup(self.window.close)
        self.wait_for_scan(self.window)
        self.window.select_file(SAMPLE)
        self.assertIsNone(self.window.port.currentData())
        self.assertIn("Select", self.window.connection.text())
        self.assert_writes(False)
        self.scan("COM42")
        self.assertIsNone(self.window.port.currentData())
        self.choose("COM42")
        self.assert_writes(True)

    def test_explicit_refresh_retries_probes_and_revokes_stale_success(self):
        self.window.select_file(SAMPLE)
        self.probe.return_value = False
        self.scan("COM42", "COM3")
        self.choose("COM3")
        self.assertTrue(self.window.detect.isEnabled())
        self.assert_writes(False)
        self.probe.reset_mock()
        self.scan("COM42", "COM3")
        self.probe.assert_not_called()
        self.probe.side_effect = lambda port: port == "COM3"
        self.window.refresh.click()
        self.wait_for_scan(self.window)
        self.assertEqual(self.window.confirmed, {"COM3"})
        self.assert_writes(True)
        self.choose("COM42")
        self.assert_writes(False)

    def test_manual_detect_updates_cache_for_non_candidate(self):
        self.window.select_file(SAMPLE)
        device = "/dev/tty.other"
        self.scan("COM42", device)
        self.choose(device)
        self.assert_writes(False)
        for result, enabled in (("Success", True), ("Failed", False)):
            self.window.job = Mock(action="Detect", port=device)
            self.window.job_done(result, "Detection finished")
            self.assertEqual(self.window.port_scan.results[device], enabled)
            self.scan("COM42", device)
            self.assertEqual(self.window.port.currentData(), device)
            self.assert_writes(enabled)

    def test_no_guess_and_no_probe_during_job(self):
        self.probe.return_value = False
        self.scan("COM7")
        self.assertIsNone(self.window.port.currentData())
        self.probe.reset_mock()
        self.ports.reset_mock()
        self.window.job = Mock()
        try:
            self.window.scan_timer.timeout.emit()
            self.ports.assert_not_called()
            self.probe.assert_not_called()
        finally:
            self.window.job = None
