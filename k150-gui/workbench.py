"""Layout for the native programmer window."""
from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QPainter, QPainterPath, QPixmap
from PySide6.QtWidgets import (QButtonGroup, QCheckBox, QComboBox, QFrame, QGraphicsDropShadowEffect, QGraphicsOpacityEffect,
                               QGridLayout, QHBoxLayout, QLabel, QMenu, QPlainTextEdit,
                               QPushButton, QScrollArea, QSizePolicy, QToolButton, QVBoxLayout, QWidget)

from ember import (ICON, ConsoleColors, DropZone, Feedback, Orb, Pill, Socket, Timeline, animate,
                   line, pen, tint)
from firmware import CHIP_IDS, DIP_PINS, ICSP_PINS


def label(text="", role="", wrap=False):
    widget = QLabel(text)
    widget.setTextFormat(Qt.TextFormat.PlainText)
    widget.setObjectName(role)
    widget.setWordWrap(wrap)
    return widget


def button(text, callback, role=""):
    widget = QPushButton(text)
    widget.setObjectName(role)
    widget.clicked.connect(callback)
    widget.setCursor(Qt.CursorShape.PointingHandCursor)
    return widget


def divider():
    item = QFrame()
    item.setObjectName("rule")
    item.setFixedHeight(1)
    return item


class Selector(QComboBox):
    def paintEvent(self, event):
        super().paintEvent(event)
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        p.setPen(pen(self.window().colors["dim"],1.5))
        x,y = self.width()-15,self.height()/2
        line(p,x-3,y-1.5,x,y+1.5)
        line(p,x,y+1.5,x+3,y-1.5)


class Glyph(QWidget):
    def __init__(self, kind, owner):
        super().__init__()
        self.kind = kind
        self.owner = owner
        self.setFixedSize(29,29)

    def paintEvent(self,event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        color = self.owner.colors["cyan" if self.kind in ("plug","chip") else "orange"]
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(tint(color,26))
        p.drawRoundedRect(QRectF(0,0,29,29),8,8)
        p.setPen(pen(color,1.5))
        p.setBrush(Qt.BrushStyle.NoBrush)
        if self.kind == "chip":
            p.drawRoundedRect(QRectF(9,10,11,9),1,1)
            for x in (11,15,18):
                line(p,x,8,x,10)
                line(p,x,19,x,21)
        elif self.kind == "plug":
            for x in (12,17):
                line(p,x,7,x,12)
            p.drawRoundedRect(QRectF(10,12,9,6),2,2)
            line(p,14.5,18,14.5,22)
        elif self.kind == "hex":
            path = QPainterPath(QPointF(10,7))
            for x,y in [(16,7),(20,11),(20,22),(10,22),(10,7)]:
                path.lineTo(x,y)
            p.drawPath(path)
            line(p,13,15,17,15)
            line(p,13,18,16,18)
        else:
            path = QPainterPath(QPointF(16,6))
            for x,y in [(9,16),(14,16),(12,23),(21,12),(15,12),(16,6)]:
                path.lineTo(x,y)
            p.drawPath(path)


def card(window, title, kind, meta=""):
    frame = QFrame()
    frame.setObjectName("card")
    layout = QVBoxLayout(frame)
    layout.setContentsMargins(19,16,19,16)
    layout.setSpacing(9)
    heading = QHBoxLayout()
    heading.setSpacing(9)
    heading.addWidget(Glyph(kind,window))
    heading.addWidget(label(title,"heading"))
    heading.addStretch()
    if meta:
        heading.addWidget(label(meta,"meta"))
    layout.addLayout(heading)
    return frame,layout


class IcspDiagram(QFrame):
    def __init__(self):
        super().__init__()
        self.setObjectName("wiring")
        grid = QGridLayout(self)
        grid.setContentsMargins(13, 10, 13, 10)
        grid.setColumnStretch(1, 1)
        grid.addWidget(label("K150 HEADER", "meta"), 0, 0, 1, 2)
        self.target = label("", "meta")
        grid.addWidget(self.target, 0, 2, 1, 2)
        self.numbers = []
        for row, (source, target) in enumerate((
            ("VPP", "MCLR"), ("VDD", "+5 V"), ("GND", "VSS"),
            ("PGD", "RB7"), ("PGC", "RB6"), ("PGM/NC", "Leave open")
        ), 1):
            grid.addWidget(label(source), row, 0)
            grid.addWidget(label(target), row, 2)
            if source != "PGM/NC":
                trace = divider()
                trace.setObjectName("trace")
                grid.addWidget(trace, row, 1)
                number = label("", "pin")
                self.numbers.append(number)
                grid.addWidget(number, row, 3, Qt.AlignmentFlag.AlignRight)

    def set_chip(self, chip):
        pins = DIP_PINS[chip]
        self.target.setText(f"PIC{chip} · DIP-{pins}")
        for field, number in zip(self.numbers, ICSP_PINS[pins]):
            field.setText(number)


def build(w):
    scroll = QScrollArea()
    scroll.setWidgetResizable(True)
    scroll.setFrameShape(QFrame.Shape.NoFrame)
    w.setCentralWidget(scroll)
    desk = QWidget()
    desk.setObjectName("desk")
    scroll.setWidget(desk)
    page = QVBoxLayout(desk)
    page.setContentsMargins(27,19,27,20)
    page.setSpacing(13)

    header = QHBoxLayout()
    header.setSpacing(13)
    icon = QLabel()
    icon.setPixmap(QPixmap(str(ICON)).scaled(62,62,Qt.AspectRatioMode.KeepAspectRatio,
                                            Qt.TransformationMode.SmoothTransformation))
    header.addWidget(icon)
    brand = QVBoxLayout()
    brand.setSpacing(0)
    word = label("Tanta Burners","wordmark")
    w.brand_glow = QGraphicsDropShadowEffect(word)
    w.brand_glow.setOffset(0,0)
    w.brand_glow.setColor(tint("#f88540",105))
    word.setGraphicsEffect(w.brand_glow)
    w.breathe = animate(w.brand_glow,b"blurRadius",2600)
    w.breathe.setStartValue(2.)
    w.breathe.setKeyValueAt(.5,12.)
    w.breathe.setEndValue(2.)
    w.breathe.setLoopCount(-1)
    brand.addWidget(word)
    brand.addWidget(label("K150 PIC Programmer · Tanta University","sub"))
    header.addLayout(brand)
    header.addStretch()
    header.addWidget(button("Hardware / Windows help",w.show_help,"flat"))
    menu_button = QToolButton()
    menu_button.setText("Settings  ▾")
    menu_button.setPopupMode(QToolButton.ToolButtonPopupMode.InstantPopup)
    menu = QMenu(menu_button)
    w.motion_action = menu.addAction("Reduce motion")
    w.motion_action.setCheckable(True)
    w.motion_action.setChecked(w.settings.value("reduce_motion",False,bool))
    w.motion_action.toggled.connect(w.motion_changed)
    menu.addSeparator()
    menu.addAction("About Tanta Burners", w.show_about)
    menu_button.setMenu(menu)
    header.addWidget(menu_button)
    page.addLayout(header)
    rule = divider()
    rule.setStyleSheet("background:qlineargradient(x1:0,y1:0,x2:1,y2:0,stop:0 #f36b41,stop:.18 #e79a58,"
                      "stop:.45 #76635a,stop:1 #565657);")
    page.addWidget(rule)

    columns = QHBoxLayout()
    columns.setSpacing(14)
    hardware,software = QVBoxLayout(),QVBoxLayout()
    for col in (hardware,software):
        col.setSpacing(12)
    hardware.addWidget(label("HARDWARE","eyebrow"))
    software.addWidget(label("PROGRAMMING","eyebrow"))
    columns.addLayout(hardware,5)
    columns.addLayout(software,8)
    page.addLayout(columns)

    connection,layout = card(w,"Programmer","plug","USB / SERIAL")
    state = QHBoxLayout()
    state.setSpacing(4)
    w.slide = animate(state, b"spacing", 210)
    w.slide.setStartValue(11)
    w.slide.setEndValue(4)
    w.orb = Orb(w)
    state.addWidget(w.orb)
    w.connection = label("Searching for K150","connection")
    w.connection_fade = QGraphicsOpacityEffect(w.connection)
    w.connection.setGraphicsEffect(w.connection_fade)
    w.fade = animate(w.connection_fade,b"opacity",210)
    w.fade.setStartValue(.18)
    w.fade.setEndValue(1.)
    w.connection_fade.setOpacity(1)
    state.addWidget(w.connection,1)
    layout.addLayout(state)
    w.port = Selector()
    w.port.setAccessibleName("Serial port")
    w.port.setSizeAdjustPolicy(QComboBox.SizeAdjustPolicy.AdjustToMinimumContentsLengthWithIcon)
    w.port.setMinimumContentsLength(13)
    w.port.setPlaceholderText("Select a serial port")
    layout.addWidget(w.port)
    row = QHBoxLayout()
    w.refresh = button("Refresh",lambda: w.refresh_ports(force=True))
    w.detect = button("Detect",lambda: w.start_job("Detect"))
    row.addWidget(w.refresh)
    row.addWidget(w.detect)
    row.addStretch()
    w.firmware_id = label("", "meta")
    row.addWidget(w.firmware_id)
    layout.addLayout(row)
    hardware.addWidget(connection)

    chip,layout = card(w,"Target chip","chip")
    w.chip = Selector()
    w.chip.setAccessibleName("Target PIC")
    w.chip.addItems(CHIP_IDS.keys())
    layout.addWidget(w.chip)
    modes = QHBoxLayout()
    modes.setSpacing(0)
    modes.addWidget(label("Socket  ", "sub"))
    w.socket_buttons = QButtonGroup(w)
    for mode, title in (("ZIF", "ZIF"), ("ICSP", "ICSP (on board)")):
        segment = QPushButton(title)
        segment.setCheckable(True)
        segment.setObjectName("segment" + mode)
        segment.setChecked(mode == w.socket_mode)
        segment.clicked.connect(lambda checked, mode=mode: w.set_socket_mode(mode))
        w.socket_buttons.addButton(segment)
        modes.addWidget(segment)
    modes.addStretch()
    layout.addLayout(modes)
    w.socket = Socket(w)
    layout.addWidget(w.socket,1)
    w.icsp_diagram = IcspDiagram()
    layout.addWidget(w.icsp_diagram)
    w.header_note = label("Header pin order varies by K150 revision — follow the silkscreen.", "sub", True)
    layout.addWidget(w.header_note)
    w.mclr_note = label("Without a diode, unplug the +5 V end of the 10 kΩ pull-up and reconnect "
                        "it after programming. For a 1N4148 or 1N4007, connect the anode to +5 V "
                        "and the cathode through 10 kΩ to MCLR.", "sub", True)
    layout.addWidget(w.mclr_note)
    w.id_label = label("","meta",True)
    layout.addWidget(w.id_label)
    hardware.addWidget(chip,1)

    hex_card,layout = card(w,"Firmware image","hex","INTEL HEX")
    w.dropzone = DropZone(w)
    zone = QHBoxLayout(w.dropzone)
    zone.setContentsMargins(15,8,12,8)
    w.filename = label("Drop an Intel HEX file here","file")
    w.filename.setSizePolicy(QSizePolicy.Policy.Ignored,QSizePolicy.Policy.Preferred)
    zone.addWidget(w.filename,1)
    w.browse = button("Choose HEX…",w.choose_file)
    zone.addWidget(w.browse)
    layout.addWidget(w.dropzone)
    w.summary = label("Choose firmware to inspect its memory and configuration.","sub",True)
    layout.addWidget(w.summary)
    w.fuses = QWidget()
    w.tags = QGridLayout(w.fuses)
    w.tags.setContentsMargins(0,2,0,0)
    w.tags.setSpacing(5)
    layout.addWidget(w.fuses)
    w.warning = label("","warning",True)
    layout.addWidget(w.warning)
    w.fuses.hide()
    w.warning.hide()
    software.addWidget(hex_card)

    ops,layout = card(w,"Chip operations","action")
    w.checklist = QWidget()
    checks = QVBoxLayout(w.checklist)
    checks.setContentsMargins(0, 0, 0, 4)
    checks.setSpacing(4)
    checks.addWidget(label("ICSP CHECKLIST", "eyebrow"))
    w.checks = {}
    for key, title in (
        ("cable", "ICSP cable wired as shown, with leads under about 15 cm"),
        ("zif", "ZIF socket empty"),
        ("power", "Board 5 V off and servo supply unplugged (K150 powers the PIC)"),
        ("mclr", "MCLR protected by diode or 10 kΩ pull-up disconnected from +5 V"),
        ("data", "RB6 and RB7 free of other modules"),
    ):
        check = QCheckBox(title)
        check.toggled.connect(w.sync)
        checks.addWidget(check)
        w.checks[key] = check
    layout.addWidget(w.checklist)
    row = QHBoxLayout()
    row.setSpacing(6)
    w.actions = {}
    for i,name in enumerate(("Program + Verify","Program","Verify","Erase")):
        role = "main" if i == 0 else "erase" if name == "Erase" else "pill"
        w.actions[name] = Pill(name,w,lambda checked=False,name=name: w.start_job(name),role)
        row.addWidget(w.actions[name],2 if i == 0 else 1)
    layout.addLayout(row)
    layout.addWidget(label("Programming erases the target. Read any contents you want to keep first.","sub",True))
    read = QHBoxLayout()
    read.addWidget(label("Memory","sub"))
    w.memory = Selector()
    w.memory.setAccessibleName("Memory region for readback")
    w.memory.addItems(["ROM","EEPROM","Config"])
    read.addWidget(w.memory)
    w.actions["Read"] = button("Read to file…",lambda: w.start_job("Read"))
    read.addWidget(w.actions["Read"])
    read.addStretch()
    layout.addLayout(read)
    layout.addWidget(divider())
    w.progress = Timeline(w)
    layout.addWidget(w.progress)
    status = QHBoxLayout()
    w.status = label("Ready","status",True)
    w.status.setMinimumWidth(1)
    status.addWidget(w.status,1)
    w.cancel = button("Cancel",w.cancel_job)
    status.addWidget(w.cancel)
    layout.addLayout(status)
    w.feedback = Feedback(w,ops)
    w.shake = animate(w.status,b"pos",260)
    software.addWidget(ops,1)

    term = QFrame()
    term.setObjectName("terminal")
    tl = QVBoxLayout(term)
    tl.setContentsMargins(17,10,17,10)
    tl.setSpacing(4)
    bar = QHBoxLayout()
    prompt = label("❯_")
    prompt.setStyleSheet("color:#ffae76; font-family:'JetBrains Mono'; font-weight:700;")
    bar.addWidget(prompt)
    bar.addWidget(label("Command log","terminalTitle"))
    bar.addStretch()
    w.toggle = button("Collapse",w.toggle_log,"terminalToggle")
    bar.addWidget(w.toggle)
    tl.addLayout(bar)
    w.console = QPlainTextEdit()
    w.console.setReadOnly(True)
    w.console.setAcceptDrops(False)
    w.console.setMaximumBlockCount(4000)
    w.console.setMinimumHeight(64)
    w.console.setSizePolicy(QSizePolicy.Policy.Expanding,QSizePolicy.Policy.Ignored)
    w.console.setPlaceholderText("Waiting for programmer output…")
    w.log_colors = ConsoleColors(w.console.document())
    tl.addWidget(w.console,1)
    page.addWidget(term,1)
    w.terminal = term
    w.page_layout = page
