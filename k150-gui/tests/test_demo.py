import os
from unittest import TestCase
from unittest.mock import patch

from PySide6.QtCore import QAbstractAnimation
from PySide6.QtWidgets import QApplication

from app import Window


class DemoTests(TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
        cls.app = QApplication.instance() or QApplication([])

    def test_all_demo_states_and_controls_stay_off_hardware(self):
        with patch("app.PortScan.start") as scan, patch("app.Job") as job:
            for state in ("searching", "connected", "hex", "icsp", "programming", "success", "error", "run"):
                with self.subTest(state=state):
                    window = Window(demo=state)
                    window.refresh_ports()
                    self.assertFalse(window.scan_timer.isActive())
                    if state == "icsp":
                        self.assertEqual(window.socket_mode, "ICSP")
                        self.assertFalse(window.actions["Program"].isEnabled())
                    if state == "programming":
                        self.assertEqual(window.id_state, "match")
                        self.assertEqual(window.progress.steps[window.progress.index], "Write")
                    if state == "error":
                        self.assertEqual(window.id_state, "mismatch")
                    if state == "success":
                        self.assertEqual(window.progress.result, "Success")
                    window.start_job("Erase")
                    window.cancel_job()
                    window.close()
            scan.assert_not_called()
            job.assert_not_called()

    def test_reduce_motion_stops_live_effects_without_hiding_progress(self):
        window = Window(demo="programming")
        self.addCleanup(window.close)
        window.motion_action.setChecked(True)
        self.assertTrue(window.reduced)
        for animation in (window.breathe, window.progress.anim, window.progress.flame, window.orb.anim):
            self.assertEqual(animation.state(), QAbstractAnimation.State.Stopped)
        self.assertEqual(window.progress.index, 2)
        self.assertIn("Matched", window.id_label.text())
