"""Tanta Burners · native K150 PIC programmer."""
import argparse
import sys
from pathlib import Path

from PySide6.QtCore import QPoint, Qt, QSettings, QThread, QTimer
from PySide6.QtGui import QColor, QCloseEvent, QPalette, QTextCursor
from PySide6.QtWidgets import (
    QApplication, QDialog, QDialogButtonBox, QFileDialog, QMainWindow,
    QMessageBox, QTabWidget, QTextBrowser, QVBoxLayout,
)
from serial.tools.list_ports import comports

from ember import DARK, LIGHT, STAGES, setup_application, style, tint
from firmware import CHIP_IDS, decode, inspect
from help_text import HARDWARE, ICSP_FINISH, WINDOWS
from jobs import Job
from programmer import port_score, probe_port
from workbench import build, label

WRITE_ACTIONS = {"Program", "Program + Verify", "Erase"}
PORT_LABELS = {True: " · ✓ K150 (P18A)", False: " · unconfirmed", None: ""}


class PortScan(QThread):
    def __init__(self, parent):
        super().__init__(parent)
        self.results = {}
        self.force = False
        self.selected = None

    def run(self):
        self.ports = []
        self.error = ""
        try:
            ports = sorted(comports(), key=lambda p: (-port_score(p), p.device))
        except OSError as error:
            self.results.clear()
            self.error = str(error)
            return

        devices = {p.device for p in ports}
        self.results = {d: ok for d, ok in self.results.items() if d in devices}
        for p in ports:
            if self.isInterruptionRequested():
                break
            # Prefer macOS callout nodes when the matching dial-in node also exists.
            if p.device.startswith("/dev/tty.") and p.device.replace("/tty.", "/cu.", 1) in devices:
                continue
            retry = self.force and (port_score(p) or p.device in self.results or p.device == self.selected)
            if retry or (port_score(p) and p.device not in self.results):
                self.results[p.device] = probe_port(p.device)
            self.ports.append((p.device, self.results.get(p.device)))


class Window(QMainWindow):
    def __init__(self, demo=None, theme=None):
        super().__init__()
        self.setWindowTitle("Tanta Burners")
        self.resize(1170, 830)
        self.setAcceptDrops(True)
        self.demo = demo
        self.theme = theme
        self.settings = QSettings("Tanta University", "Tanta Burners")
        self.socket_mode = "ZIF"
        if demo == "icsp" or (not demo and self.settings.value("socket_mode") == "ICSP"):
            self.socket_mode = "ICSP"
        if not demo and not self.settings.contains("last_hex"):
            previous = QSettings("K150 Programmer", "K150 Programmer").value("last_hex", "", str)
            if previous:
                self.settings.setValue("last_hex", previous)
        self.colors = DARK
        self.reduced = False
        self.id_state = ""
        self.read_id = None
        self.connection_key = None
        self.log_tail = ""
        self.job = None
        self.path = None
        self.firmware = None
        self.close_pending = False
        self.port_scan = PortScan(self)
        self.port_scan.finished.connect(self.ports_ready)
        self.scanning = False
        self.choice_required = False
        self.confirmed = set()
        self.scan_timer = QTimer(self)
        self.scan_timer.setInterval(1500)
        self.scan_timer.timeout.connect(self.refresh_ports)
        build(self)
        self.port.activated.connect(self.port_chosen)
        self.chip.currentTextChanged.connect(self.chip_changed)
        self.style_hints = QApplication.styleHints()
        self.style_hints.colorSchemeChanged.connect(self.apply_theme)
        self.accessibility = self.style_hints.accessibility() if hasattr(self.style_hints, "accessibility") else None
        if hasattr(self.accessibility, "motionPreferenceChanged"):
            self.accessibility.motionPreferenceChanged.connect(self.apply_motion)
        self.apply_theme()
        self.apply_motion()
        self.chip_changed()
        if demo:
            from demo import present
            present(self, demo)
        else:
            self.refresh_ports()
            self.scan_timer.start()
            previous = self.settings.value("last_hex", "", str)
            if previous:
                self.select_file(Path(previous), remember=False)
        self.sync()

    def apply_theme(self):
        scheme = QApplication.styleHints().colorScheme()
        dark = (QApplication.palette().color(QPalette.ColorRole.Window).lightness() < 128
                if scheme == Qt.ColorScheme.Unknown else scheme == Qt.ColorScheme.Dark)
        if self.theme:
            dark = self.theme == "dark"
        self.colors = DARK if dark else LIGHT
        self.setStyleSheet(style(self.colors))
        self.draw_id()
        self.render_tags()
        self.update()

    def motion_changed(self, checked):
        if not self.demo:
            self.settings.setValue("reduce_motion", checked)
        self.apply_motion()

    def apply_motion(self):
        reduced_os = (hasattr(self.accessibility, "motionPreference") and
                      self.accessibility.motionPreference() == Qt.MotionPreference.ReducedMotion)
        self.reduced = self.motion_action.isChecked() or reduced_os
        self.progress.refresh_motion()
        self.breathe.stop()
        self.brand_glow.setBlurRadius(2)
        if not self.reduced:
            self.breathe.start()
        else:
            self.fade.stop()
            self.slide.stop()
            self.slide.targetObject().setSpacing(4)
            self.connection_fade.setOpacity(1)
            self.feedback.anim.stop()
            self.feedback.hide()
            self.shake.stop()
            self.progress.display(self.progress.index, self.progress.result)
            self.dropzone.set_hot(self.dropzone.hot)
            for item in self.actions.values():
                if hasattr(item, "hover"):
                    item.hover(False)
        self.orb.refresh_motion()

    def toggle_log(self):
        folded = not self.console.isHidden()
        self.console.setVisible(not folded)
        self.toggle.setText("Expand" if folded else "Collapse")
        self.page_layout.setStretch(self.page_layout.indexOf(self.terminal), 0 if folded else 1)
        self.page_layout.setStretch(2, 1 if folded else 0)

    def show_about(self):
        QMessageBox.about(self, "About Tanta Burners", "Tanta Burners\nK150 PIC Programmer · Tanta University"
                          "\n\nNative PIC16F87xA programmer for the K150 P18A. Powered by Qt and picpro.")

    def set_socket_mode(self, mode):
        if self.job or mode == self.socket_mode:
            return
        self.socket_mode = mode
        if not self.demo:
            self.settings.setValue("socket_mode", mode)
        self.reset_checks()
        self.update_id(None)
        self.status.setText("Ready")
        self.status.setStyleSheet("")
        self.sync()

    def reset_checks(self):
        for check in self.checks.values():
            check.setChecked(False)

    def checklist_ready(self, action):
        if self.socket_mode == "ZIF" or action == "Detect":
            return True
        if action in WRITE_ACTIONS:
            return all(check.isChecked() for check in self.checks.values())
        return self.checks["cable"].isChecked()

    def chip_changed(self):
        self.icsp_diagram.set_chip(self.chip.currentText())
        self.reset_checks()
        self.update_id(None)
        self.load_firmware()

    def update_id(self, value):
        self.read_id = value
        self.draw_id()

    def draw_id(self):
        expected = CHIP_IDS[self.chip.currentText()]
        if self.read_id is None:
            self.id_state = ""
            text = f"Expected ID  0x{expected:04X}   ·   Awaiting ID check"
        else:
            match = self.read_id & 0xFFE0 == expected
            self.id_state = "match" if match else "mismatch"
            text = f"Last ID  0x{self.read_id:04X}   ·   " + ("Matched" if match else f"Expected 0x{expected:04X}")
        self.id_label.setText(text)
        self.id_label.setStyleSheet("color: " + self.colors[{"match":"green","mismatch":"red"}.get(self.id_state,"dim")])
        self.socket.setAccessibleName("Pin 1 at the notch toward the ZIF lever. " + text)
        self.socket.update()

    def update_connection(self):
        device = self.port.currentData()
        if getattr(self.port_scan, "error", ""):
            state, title = "lost", "Port scan failed"
        elif device in self.confirmed:
            state, title = "ok", "✓ K150 (P18A)"
        elif device:
            state, title = "lost", "Unconfirmed programmer"
        elif self.confirmed:
            state, title = "search", "Select a K150"
        elif self.orb.state == "lost" or (self.connection_key and self.connection_key[0] == "ok"):
            state, title = "lost", "K150 disconnected"
        else:
            state, title = "search", "Searching for K150"
        key = (state,device,title)
        if self.connection_key == key:
            return
        self.reset_checks()
        self.connection_key = key
        self.update_id(None)
        self.connection.setText(title)
        self.firmware_id.setText("Firmware ID 3" if state == "ok" else "")
        self.orb.state = state
        self.orb.refresh_motion()
        if not self.reduced:
            self.fade.start()
            self.slide.start()

    def port_chosen(self):
        self.choice_required = False
        self.update_connection()
        self.status.setText("Ready")
        self.sync()

    def refresh_ports(self, force=False):
        if self.demo or self.scanning or self.job or self.close_pending or QApplication.activeModalWidget():
            return
        if force:
            self.reset_checks()
        self.port_scan.force = force
        self.port_scan.selected = self.port.currentData()
        self.scanning = True
        self.sync()
        self.port_scan.start()

    def ports_ready(self):
        self.scanning = False
        previous = self.port.currentData()
        ports = self.port_scan.ports
        devices = [device for device, _ in ports]
        confirmed = [device for device, ok in ports if ok]
        new = [device for device in confirmed if device not in self.confirmed]
        gone = self.confirmed.difference(confirmed)
        selected = previous
        if previous and previous not in devices:
            self.choice_required = True
            selected = None
        if selected is None:
            if len(confirmed) > 1:
                self.choice_required = True
            elif len(confirmed) == 1 and not self.choice_required:
                selected = confirmed[0]
        old_status = self.status.text()
        previous_error = old_status.startswith("Port enumeration failed.")
        items = [(device + PORT_LABELS[ok], device) for device, ok in ports]
        if items != [(self.port.itemText(i), self.port.itemData(i)) for i in range(self.port.count())]:
            self.port.clear()
            for text, device in items:
                self.port.addItem(text, device)
        self.port.setCurrentIndex(self.port.findData(selected) if selected else -1)
        if self.port_scan.error:
            self.status.setText(f"Port enumeration failed. {self.port_scan.error}")
        else:
            if self.choice_required and confirmed:
                self.status.setText("Select a K150 to continue.")
            elif selected in new:
                self.status.setText(f"K150 connected on {selected}")
            elif gone and selected not in confirmed:
                self.status.setText("K150 disconnected")
            elif previous_error:
                self.status.setText("Ready" if devices else "Connect the K150 to USB.")
            elif not devices and self.status.text() == "Ready":
                self.status.setText("Connect the K150 to USB.")
        self.confirmed = set(confirmed)
        self.update_connection()
        if self.status.text() != old_status:
            self.append_log(self.status.text() + "\n")
        self.sync()
        if self.close_pending:
            self.close()

    def sync(self):
        idle = self.job is None
        port = bool(self.port.currentData()) and not self.scanning
        icsp = self.socket_mode == "ICSP"
        self.socket.setVisible(not icsp)
        for widget in (self.icsp_diagram, self.header_note, self.mclr_note, self.checklist):
            widget.setVisible(icsp)
        for w in (self.chip, self.browse, self.memory, self.checklist, *self.socket_buttons.buttons()):
            w.setEnabled(idle)
        self.port.setEnabled(idle)
        self.refresh.setEnabled(idle and not self.scanning)
        self.detect.setEnabled(idle and port)
        for name, item in self.actions.items():
            identified = name not in WRITE_ACTIONS or self.port.currentData() in self.confirmed
            has_input = self.firmware is not None or name in ("Read", "Erase")
            item.setEnabled(idle and port and identified and has_input and self.checklist_ready(name))
        self.cancel.setEnabled(not idle and not self.job.cancelled)


    def choose_file(self):
        start = str(self.path or self.settings.value("last_hex", "", str))
        filename, _ = QFileDialog.getOpenFileName(self, "Open firmware", start, "Intel HEX (*.hex *.HEX)")
        if filename:
            self.select_file(Path(filename))

    def select_file(self, path, remember=True):
        self.path = path.absolute()
        self.filename.setText(self.path.name)
        self.filename.setToolTip(str(self.path))
        self.load_firmware()
        if remember and self.firmware and not self.demo:
            self.settings.setValue("last_hex", str(self.path))

    def load_firmware(self):
        self.firmware = None
        self.fuses.hide()
        self.warning.hide()
        if self.path:
            try:
                self.firmware = inspect(self.path.read_bytes(), self.chip.currentText())
                image = self.firmware
                config = f"0x{image.config:04X}" if image.config is not None else "missing (erased defaults shown)"
                self.summary.setText(f"{len(image.raw):,} bytes on disk   ·   {image.data_size:,} data bytes   ·   Configuration {config}")
                self.render_tags()
                if image.warnings:
                    self.warning.setText("\n".join(image.warnings))
                    self.warning.show()
            except (ValueError, OSError) as error:
                self.summary.setText(f"Cannot use this firmware. {error}")
        self.sync()

    def render_tags(self):
        while self.tags.count():
            old = self.tags.takeAt(0).widget()
            old.hide()
            old.deleteLater()
        if not self.firmware:
            return
        for i, (key, value) in enumerate(decode(self.firmware.expected).items()):
            warning = ((key in ("WDTE","LVP","CP","CPD","DEBUG") and value == "On") or
                       (key == "FOSC" and value == "RC") or (key == "WRT" and value != "Off"))
            tone = "red" if warning and key in ("CP","CPD") else "amber" if warning else "cyan" if key == "FOSC" else "green" if key in ("LVP","WDTE") else "muted"
            col = self.colors[tone]
            tag = label(f"{key}  {value}")
            tag.setAlignment(Qt.AlignmentFlag.AlignCenter)
            bg = tint(col,20).name(QColor.NameFormat.HexArgb)
            tag.setStyleSheet(f"color:{col};background:{bg};border-radius:5px;padding:3px 5px;"
                              "font-family:'JetBrains Mono';font-size:11px;")
            self.tags.addWidget(tag,i//5,i%5)
        self.fuses.show()

    def dragLeaveEvent(self,event):
        self.dropzone.set_hot(False)
        event.accept()

    def dragEnterEvent(self, event):
        urls = event.mimeData().urls()
        if (not self.job and len(urls) == 1 and urls[0].isLocalFile()
                and Path(urls[0].toLocalFile()).suffix.lower() == ".hex"):
            self.dropzone.set_hot(True)
            event.acceptProposedAction()

    def dropEvent(self, event):
        self.dropzone.set_hot(False)
        if not self.job and event.mimeData().hasUrls():
            self.select_file(Path(event.mimeData().urls()[0].toLocalFile()))
            event.acceptProposedAction()

    def start_job(self, action):
        if not self.checklist_ready(action):
            return
        if self.demo:
            from demo import start_simulation
            start_simulation(self, action)
            return
        port, chip = self.port.currentData(), self.chip.currentText()
        if self.job or self.scanning or not port:
            return
        if action in WRITE_ACTIONS and port not in self.confirmed:
            return
        # File and confirmation dialogs run nested event loops before Job takes ownership.
        self.scan_timer.stop()
        try:
            self.prepare_job(action, port, chip)
        finally:
            if not self.close_pending:
                self.scan_timer.start()

    def prepare_job(self, action, port, chip):
        image = None
        destination = None
        memory = self.memory.currentText().lower()
        if action in ("Program", "Program + Verify", "Verify"):
            # Inspect exactly the bytes we will pass to picpro, even after an external rebuild.
            self.load_firmware()
            image = self.firmware
            if image is None:
                self.status.setText("Select valid firmware first.")
                return
        if action == "Erase":
            if not self.confirm("Erase chip?", f"Erase all contents of {chip} on {port}? Back up any wanted data first."):
                return
        elif action.startswith("Program") and image.warnings:
            if not self.confirm(f"Program {chip}?", f"{self.path}\n{chip} on {port}\n\n" +
                                "\n".join(image.warnings) + "\n\nErase and program with these settings?"):
                return
        elif action == "Read":
            filename, _ = QFileDialog.getSaveFileName(self, f"Save {memory.upper()} dump",
                                                      f"{chip}-{memory}.hex", "Intel HEX (*.hex)")
            if not filename:
                return
            destination = Path(filename)
            if self.path and destination.resolve() == self.path.resolve():
                self.status.setText("Choose a dump destination different from the loaded firmware.")
                return
        try:
            self.job = Job(action, port, chip, image, destination, memory, parent=self, socket_mode=self.socket_mode)
        except OSError as error:
            self.status.setText(f"Cannot prepare operation. {error}")
            return
        self.bind_job(action)
        self.append_log(f"\n{action} · {chip} · {port}" + (f"\nFirmware: {self.path}" if image else "") + "\n")
        self.job.start()

    def bind_job(self, action):
        steps = {"Detect": ("Detect",), "Read": ("Read",), "Erase": STAGES[:2],
                 "Program": STAGES[:4], "Verify": ("Verify","Fuses")}
        self.progress.steps = steps.get(action, STAGES)
        self.progress.display(0)
        self.status.setStyleSheet("")
        self.update_id(None)
        self.log_tail = ""
        self.job.log.connect(self.append_log)
        self.job.stage.connect(self.stage_changed)
        self.job.device_id.connect(self.update_id)
        self.job.done.connect(self.job_done)
        self.sync()

    def stage_changed(self, text):
        self.status.setText(text)
        for prefix, step in (("Check chip ID","Check ID"), ("Erase chip","Erase"), ("Verify configuration","Fuses")):
            if text.startswith(prefix) and step in self.progress.steps:
                self.progress.display(self.progress.steps.index(step))

    def confirm(self, title, text):
        choices = QMessageBox.StandardButton
        return QMessageBox.warning(self, title, text, choices.Yes | choices.Cancel, choices.Cancel) == choices.Yes

    def cancel_job(self):
        if self.job:
            self.job.cancel()
            self.sync()

    def job_done(self, status, message):
        if not self.demo and (self.job.action == "Detect" or self.job.programmer_mismatch):
            device = self.job.port
            ok = status == "Success"
            self.port_scan.results[device] = ok
            if ok:
                self.confirmed.add(device)
            else:
                self.confirmed.discard(device)
            self.port.setItemText(self.port.findData(device), device + PORT_LABELS[ok])
            self.update_connection()
        if status == "Success" and self.socket_mode == "ICSP" and self.job.action in WRITE_ACTIONS:
            message += " Disconnect the ICSP cable. " + ICSP_FINISH
            self.reset_checks()
        self.status.setText(f"{status} · {message}")
        self.append_log(f"{status} · {message}\n")
        if status == "Success":
            self.progress.display(len(self.progress.steps)-1, status)
        else:
            self.progress.display(self.progress.index, status)
        self.status.setStyleSheet("color: " + self.colors[{"Failed":"red","Cancelled":"amber"}.get(status,"green")])
        if status in ("Success","Failed"):
            self.feedback.play(status)
        if status == "Failed":
            if not self.reduced:
                origin = self.status.pos()
                self.shake.setStartValue(origin)
                for t,dx in ((.22,-5),(.48,4),(.72,-2)):
                    self.shake.setKeyValueAt(t, origin+QPoint(dx,0))
                self.shake.setEndValue(origin)
                self.shake.start()
        if status == "Failed" and self.id_state == "match" and not self.demo and self.job.action in WRITE_ACTIONS:
            self.update_id(None)
        self.job.deleteLater()
        self.job = None
        self.sync()
        if self.close_pending:
            self.close()

    def append_log(self, text):
        if self.job:
            lines = (self.log_tail + text).split("\n")
            self.log_tail = lines.pop()
            for item in lines:
                item = item.rstrip("\r")
                stage = {"Erasing chip.":"Erase", "Programming ROM.":"Write", "Verifying ROM.":"Verify"}.get(item)
                if stage in self.progress.steps:
                    self.progress.display(self.progress.steps.index(stage))
                    self.status.setText(item.rstrip("."))
        cursor = self.console.textCursor()
        cursor.movePosition(QTextCursor.MoveOperation.End)
        cursor.insertText(text)
        self.console.setTextCursor(cursor)
        self.console.ensureCursorVisible()

    def show_help(self):
        dialog = QDialog(self)
        dialog.setWindowTitle("Tanta Burners · Hardware help")
        tabs = QTabWidget()
        for name, content in (("Hardware", HARDWARE), ("Windows fallback", WINDOWS)):
            page = QTextBrowser()
            page.setPlainText(content)
            tabs.addTab(page, name)
        if sys.platform == "win32":
            tabs.setCurrentIndex(1)
        buttons = QDialogButtonBox(QDialogButtonBox.StandardButton.Close)
        buttons.rejected.connect(dialog.reject)
        layout = QVBoxLayout(dialog)
        layout.addWidget(tabs)
        layout.addWidget(buttons)
        dialog.resize(570, 430)
        dialog.exec()

    def closeEvent(self, event: QCloseEvent):
        if self.demo:
            event.accept()
        elif self.scanning:
            self.port_scan.requestInterruption()
            self.close_pending = True
            event.ignore()
        elif self.job:
            event.ignore()
            if not self.close_pending and self.confirm("Cancel operation and close?",
                    "Interrupting programming or erasing can leave the chip partially written."):
                self.close_pending = True
                self.cancel_job()
        else:
            self.scan_timer.stop()
            event.accept()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Tanta Burners")
    parser.add_argument("--demo", choices=("idle","searching","connected","hex","icsp","programming","success","error","run"),
                        help=argparse.SUPPRESS)
    args, qt_args = parser.parse_known_args()
    app = QApplication([sys.argv[0], *qt_args])
    setup_application(app)
    window = Window(demo=args.demo)
    window.show()
    sys.exit(app.exec())
