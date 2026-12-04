"""Native visual components for the Tanta Burners workbench."""
import math
from pathlib import Path

from firmware import DIP_PINS

from PySide6.QtCore import Property, QEasingCurve, QEvent, QPointF, QPropertyAnimation, QRectF, Qt
from PySide6.QtGui import (QColor, QFont, QFontDatabase, QIcon, QLinearGradient, QPainter,
                           QPainterPath, QPen, QRadialGradient, QTextCharFormat,
                           QSyntaxHighlighter)
from PySide6.QtWidgets import QGraphicsDropShadowEffect, QPushButton, QStyle, QStyleOptionButton, QStylePainter, QWidget

ROOT = Path(__file__).resolve().parent
ICON = ROOT / "packaging/icon/tanta-burners-256.png"
STAGES = ("Check ID", "Erase", "Write", "Verify", "Fuses")
DARK = dict(bg="#18191b", card="#202124", inset="#191a1c", edge="#383a3e", text="#f3eee8",
            muted="#b7b3b0", dim="#929398", orange="#ffa15f", red="#ff877f", green="#73dba5",
            cyan="#75d2d9", amber="#ffcb76", btn="#303135", hover="#393b40", off="#8b8886")
LIGHT = dict(bg="#f3f1ed", card="#fffcf8", inset="#f6f3ef", edge="#d9d5cf", text="#272629",
             muted="#56565a", dim="#68666b", orange="#a44113", red="#a73332", green="#20754c",
             cyan="#156d79", amber="#8a5706", btn="#f0ede8", hover="#e9e3db", off="#766e68")


def setup_application(app):
    app.setStyle("Fusion")
    app.setApplicationName("Tanta Burners")
    app.setWindowIcon(QIcon(str(ICON)))
    for name in ("Inter", "JetBrainsMono"):
        QFontDatabase.addApplicationFont(str(ROOT / f"assets/fonts/{name}.ttf"))
    app.setFont(QFont("Inter", 10))


def style(c):
    return """
    QWidget { font-family: Inter; font-size: 13px; color: %(text)s; }
    QMainWindow, QScrollArea, QWidget#desk, QWidget#page, QDialog { background: %(bg)s; }
    QScrollArea { border: none; }
    QFrame#card { background: %(card)s; border: 1px solid %(edge)s; border-radius: 16px; }
    QLabel { background: transparent; }
    QLabel#wordmark { font-size: 34px; font-weight: 760; letter-spacing: -1.5px; }
    QLabel#heading { font-size: 19px; font-weight: 680; letter-spacing: -0.6px; }
    QLabel#eyebrow, QLabel#meta { color: %(dim)s; font-family: "JetBrains Mono"; font-size: 11px; }
    QLabel#eyebrow { letter-spacing: 1.5px; font-weight: 650; }
    QLabel#sub { color: %(muted)s; }
    QLabel#status { font-weight: 600; }
    QLabel#connection { font-weight: 640; font-size: 16px; }
    QLabel#file { font-weight: 650; font-size: 15px; }
    QLabel#warning { color: %(amber)s; }
    QComboBox, QPushButton, QToolButton { border: 1px solid %(edge)s; padding: 7px 13px;
      border-radius: 14px; background: %(btn)s; color: %(text)s; }
    QPushButton, QToolButton { font-weight: 600; }
    QPushButton:hover, QToolButton:hover, QComboBox:hover { background: %(hover)s; }
    QPushButton:focus, QToolButton:focus, QComboBox:focus { border-color: %(orange)s; }
    QPushButton:disabled, QComboBox:disabled { color: %(off)s; }
    QPushButton#main { background: qlineargradient(x1:0,y1:1,x2:1,y2:0,stop:0 #ff794c,stop:0.55 #ff9753, stop:1 #ffc16e);
      border: 1px solid #ffab67; color: #281b16; }
    QPushButton#main:disabled { background: %(inset)s; color: %(off)s; border-color: %(edge)s; }
    QPushButton#erase { color: %(red)s; } QPushButton#erase:disabled { color: %(off)s; }
    QPushButton#pill, QPushButton#main, QPushButton#erase { border-radius: 19px; padding: 9px 16px; }
    QPushButton#segmentZIF { border-top-right-radius: 0; border-bottom-right-radius: 0; }
    QPushButton#segmentICSP { border-top-left-radius: 0; border-bottom-left-radius: 0; }
    QPushButton#segmentZIF:checked, QPushButton#segmentICSP:checked { color: %(cyan)s; border-color: %(cyan)s; }
    QFrame#wiring { background: %(inset)s; border: 1px solid %(edge)s; border-radius: 10px; }
    QLabel#pin { font-family: "JetBrains Mono"; color: %(cyan)s; }
    QFrame#trace { background: %(dim)s; border: none; }
    QPushButton#flat { border: none; background: transparent; color: %(muted)s; }
    QPushButton#flat:hover { color: %(orange)s; }
    QComboBox { padding-right: 24px; }
    QToolButton::menu-indicator { image:none; }
    QScrollBar:vertical { background: %(inset)s; border:none; width:8px; }
    QScrollBar::handle:vertical { background:%(dim)s; border-radius:3px; min-height:16px; }
    QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height:0; }
    QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical { background:transparent; }
    QComboBox::drop-down { border:none; width:24px; }
    QComboBox QAbstractItemView, QMenu { background: %(card)s; color: %(text)s;
      selection-background-color: %(hover)s; selection-color: %(text)s; }
    QPlainTextEdit { background: #151619; color: #d7d6d5; border: none; padding: 8px;
      font-family: "JetBrains Mono"; font-size: 12px; selection-background-color: #584338; }
    QFrame#terminal { background: #151619; border: 1px solid #343438; border-radius: 14px; }
    QLabel#terminalTitle { color: #ede8e3; font-weight:650; }
    QPushButton#terminalToggle { background: #252629; color:#cbc8c6; border: 1px solid #434447; }
    QFrame#rule { color:%(edge)s; background:%(edge)s; border: none; }
    """ % c


def font(family, pixels, bold=False):
    result = QFont(family)
    result.setPixelSize(pixels)
    result.setBold(bold)
    return result


def tint(color, alpha):
    result = QColor(color)
    result.setAlpha(alpha)
    return result


def pen(color, width=1):
    return QPen(QColor(color), width, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin)


def line(p, x1, y1, x2, y2):
    p.drawLine(QPointF(x1, y1), QPointF(x2, y2))


def glow(p, x, y, radius, color, opacity):
    grad = QRadialGradient(QPointF(x, y), radius)
    grad.setColorAt(0, tint(color, opacity))
    grad.setColorAt(1, tint(color, 0))
    p.setPen(Qt.PenStyle.NoPen)
    p.setBrush(grad)
    p.drawEllipse(QPointF(x, y), radius, radius)


def ramp(x1, y1, x2, y2, *colors):
    g = QLinearGradient(x1, y1, x2, y2)
    for i, color in enumerate(colors):
        g.setColorAt(i / (len(colors) - 1), QColor(color))
    return g


def animate(parent, property_name, duration=200):
    anim = QPropertyAnimation(parent, property_name, parent)
    anim.setDuration(duration)
    anim.setEasingCurve(QEasingCurve.Type.OutCubic)
    return anim


class Painted(QWidget):
    """A single animated scalar, with repainting confined to this widget."""
    def __init__(self, window):
        super().__init__()
        self.owner = window
        self._phase = 0.
        self.anim = animate(self, b"phase")

    @Property(float)
    def phase(self):
        return self._phase

    @phase.setter
    def phase(self, value):
        self._phase = value
        self.update()

    def move_to(self, end, duration=220, loop=False):
        self.anim.stop()
        if self.owner.reduced:
            self.phase = end
            return
        self.anim.setDuration(duration)
        self.anim.setLoopCount(-1 if loop else 1)
        self.anim.setStartValue(self.phase)
        self.anim.setEndValue(end)
        self.anim.setEasingCurve(QEasingCurve.Type.Linear if loop else QEasingCurve.Type.OutCubic)
        self.anim.start()

    def cycle(self, duration):
        self.phase = 0
        self.move_to(1, duration, True)


class Orb(Painted):
    def __init__(self, window):
        super().__init__(window)
        self.setFixedSize(26, 26)
        self.state = "search"

    def refresh_motion(self):
        if self.state == "search":
            self.cycle(1800)
        else:
            self.anim.stop()
            self.phase = 0.5

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        color = self.owner.colors[{"search":"cyan", "ok":"green", "lost":"red"}[self.state]]
        radius = 10 if self.state != "search" or self.owner.reduced else 9 + 3 * math.sin(self.phase * math.tau)
        glow(p, 13, 13, radius, color, 145)
        p.setBrush(QColor(color))
        p.drawEllipse(QPointF(13, 13), 4.2, 4.2)


class DropZone(Painted):
    def __init__(self, window):
        super().__init__(window)
        self.hot = False
        self.setMinimumHeight(62)

    def set_hot(self, hot):
        self.hot = hot
        self.anim.stop()
        self.phase = 0
        if hot:
            self.cycle(750)

    def enterEvent(self, event):
        self.set_hot(not self.owner.job)
        super().enterEvent(event)

    def leaveEvent(self, event):
        self.set_hot(False)
        super().leaveEvent(event)

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        c = self.owner.colors
        stroke = pen(c["orange"] if self.hot else c["dim"])
        stroke.setDashPattern([4, 4])
        stroke.setDashOffset(self.phase * 8)
        p.setPen(stroke)
        p.setBrush(QColor(c["inset"]))
        p.drawRoundedRect(QRectF(self.rect()).adjusted(1,1,-1,-1), 11, 11)


class Pill(QPushButton):
    def __init__(self, name, window, callback, role):
        super().__init__(name)
        self.owner = window
        self.setObjectName(role)
        self.setMinimumHeight(45)
        self.clicked.connect(callback)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.shadow = QGraphicsDropShadowEffect(self)
        self.shadow.setOffset(0, 0)
        self.shadow.setColor(tint("#ff9052",100))
        self.shadow.setBlurRadius(0)
        self.setGraphicsEffect(self.shadow)
        self.lift = QPropertyAnimation(self.shadow, b"blurRadius", self)
        self.lift.setDuration(160)
        self.lift.valueChanged.connect(lambda value: self.shadow.setYOffset(2 - value / 5))

    def hover(self, on):
        self.lift.stop()
        if self.owner.reduced or not self.isEnabled():
            self.shadow.setBlurRadius(0)
            return
        color = self.owner.colors["red" if self.objectName() == "erase" else "orange"]
        self.shadow.setColor(tint(color, 110))
        self.lift.setStartValue(self.shadow.blurRadius())
        self.lift.setEndValue(13 if on else 0)
        self.lift.start()

    def enterEvent(self, event):
        self.hover(True)
        super().enterEvent(event)

    def leaveEvent(self, event):
        self.hover(False)
        super().leaveEvent(event)

    def paintEvent(self, event):
        # Move the actual face as well as its shadow.
        option = QStyleOptionButton()
        self.initStyleOption(option)
        option.rect.adjust(0, 2, 0, -1)
        option.rect.translate(0, -round(self.shadow.blurRadius() / 7))
        painter = QStylePainter(self)
        painter.drawControl(QStyle.ControlElement.CE_PushButton, option)


class Socket(QWidget):
    """Top view. Pin 1 is below the notch at the lever end."""
    def __init__(self, window):
        super().__init__()
        self.owner = window
        self.setMinimumHeight(138)

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        w,h = self.width(), self.height()
        outline = QPainterPath()
        outline.addRoundedRect(QRectF(0,0,w,h), 10, 10)
        p.setClipPath(outline)
        p.fillRect(self.rect(), ramp(0,0,w,h,"#172627","#101b1d"))
        p.setPen(pen("#293a3b"))
        for x in range(8,w,14):
            for y in range(8,h,14):
                p.drawPoint(x,y)
        s = min((w-20)/410, (h-10)/134)
        p.translate((w-410*s)/2,(h-134*s)/2)
        p.scale(s,s)
        p.setFont(font("JetBrains Mono",8))
        p.setPen(pen("#8fa9a5"))
        chip = self.owner.chip.currentText()
        full = DIP_PINS[chip] == 40
        count = 20 if full else 14
        p.drawText(9,13,"ZIF   /   TOP VIEW" if full else "DIP-28   /   PACKAGE VIEW")
        p.drawText(335,13,"0.1″ PITCH")
        if full:
            # Recessed teal socket, metal lever and contact wells.
            p.setPen(pen("#527471"))
            p.setBrush(ramp(0,30,0,106,"#3b5553","#263e3d"))
            p.drawRoundedRect(QRectF(45,28,334,79),6,6)
            p.setPen(pen("#172b2a",5))
            line(p,46,40,30,28)
            line(p,30,28,14,45)
            p.setPen(pen("#b6c4bd",3))
            line(p,46,38,30,26)
            line(p,30,26,14,43)
            p.setPen(pen("#87b4ad",6))
            line(p,14,43,9,49)
        else:
            p.translate(34,0)
        for i in range(count):
            x = 76 + i*15
            for y in (39,88):
                if full:
                    p.setPen(pen("#1b2c2a"))
                    p.setBrush(QColor("#102021"))
                    p.drawRoundedRect(QRectF(x-4,y-3,9,14),2,2)
                p.setPen(Qt.PenStyle.NoPen)
                p.setBrush(ramp(x-3,0,x+4,0,"#637776","#e4e3d0","#798880"))
                p.drawRect(QRectF(x-2.6,y,5.2,10))
        end = 76+(count-1)*15+9
        body = QPainterPath()
        body.moveTo(65,48)
        body.lineTo(end,48)
        body.lineTo(end,87)
        body.lineTo(65,87)
        body.lineTo(65,75)
        body.cubicTo(76,75,76,60,65,60)
        body.closeSubpath()
        col = {"match":"#72d5a2", "mismatch":"#ff847d"}.get(self.owner.id_state,"#747872")
        p.setPen(pen(col,1.4))
        p.setBrush(ramp(65,48,65,87,"#383a37","#212524","#2c2e2c"))
        p.drawPath(body)
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(QColor("#b6ac94"))
        p.drawEllipse(QPointF(79,80),2.1,2.1)
        p.setPen(pen("#e1ddce"))
        p.setFont(font("JetBrains Mono",13,True))
        p.drawText(QRectF(65,47,end-65,41), Qt.AlignmentFlag.AlignCenter,"PIC"+chip)
        p.setPen(pen("#8caaa3"))
        line(p,76,102,68,116)
        line(p,68,116,51,116)
        p.setFont(font("JetBrains Mono",8))
        p.drawText(12,120,"PIN 1")
        p.drawText(280 if full else 215,120,"←  LEVER END" if full else "PACKAGE ONLY • SEE K150 GUIDE")


class Timeline(Painted):
    def __init__(self, window):
        super().__init__(window)
        self.setMinimumHeight(55)
        self.steps = STAGES
        self.index = -1
        self.result = ""
        self._heat = 0.
        self.flame = animate(self, b"heat", 950)
        self.flame.setLoopCount(-1)
        self.flame.setStartValue(0.)
        self.flame.setEndValue(1.)
        self.flame.setEasingCurve(QEasingCurve.Type.Linear)

    @Property(float)
    def heat(self):
        return self._heat

    @heat.setter
    def heat(self, value):
        self._heat = value
        self.update()

    def refresh_motion(self):
        if self.result or self.index < 0 or self.owner.reduced:
            self.flame.stop()
            self.heat = 0
        elif self.flame.state() != QPropertyAnimation.State.Running:
            self.flame.start()

    def display(self, index, result=""):
        self.index, self.result = index, result
        self.refresh_motion()
        self.move_to((index + (1 if result == "Success" else .48))/len(self.steps) if index >= 0 else 0)
        self.setAccessibleName("Operation progress")
        stage = self.steps[index] if index >= 0 else "Idle"
        self.setAccessibleDescription(f"{stage} {result}".strip())
        self.update()

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        c = self.owner.colors
        w = self.width()
        gap = 5
        seg = (w-gap*(len(self.steps)-1))/len(self.steps)
        for i, title in enumerate(self.steps):
            x = i*(seg+gap)
            active = i <= self.index
            color = c["muted"] if not active else c["orange"]
            if self.result == "Failed" and i == self.index:
                color = c["red"]
            if self.result == "Success":
                color = c["green"]
            p.setPen(pen(color))
            p.setFont(font("Inter",12,active))
            p.drawText(QRectF(x,1,seg,25),Qt.AlignmentFlag.AlignVCenter,title)
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QColor(c["edge"]))
            p.drawRoundedRect(QRectF(x,33,seg,5),2.5,2.5)
            fill = max(0,min(1,self.phase*len(self.steps)-i))*seg
            if fill:
                brush = ramp(x,0,x+seg,0,"#e45138","#ff8448","#ffc573") if not self.result else QColor(color)
                p.setBrush(brush)
                p.drawRoundedRect(QRectF(x,33,fill,5),2.5,2.5)
                if i == self.index and not self.result:
                    pulse = (1 + math.sin(math.tau*self.heat))/2
                    glow(p,x+fill,35,7+pulse*5,"#ff9b4a",145)
                    if not self.owner.reduced:
                        for j in range(3):
                            t = (self.heat+j/3)%1
                            p.setBrush(tint("#ffd28e",int(180*(1-t))))
                            p.drawEllipse(QPointF(x+fill-t*(6+j*4),34-t*(4+j)),.9,.9)


class Feedback(Painted):
    """Transparent overlay confined to the operation panel."""
    def __init__(self, window, card):
        super().__init__(window)
        self.setParent(card)
        card.installEventFilter(self)
        self.setAttribute(Qt.WidgetAttribute.WA_TransparentForMouseEvents)
        self.kind = ""
        self.hide()
        self.anim.finished.connect(self.hide)

    def eventFilter(self, obj, event):
        if event.type() == QEvent.Type.Resize:
            self.setGeometry(obj.rect())
        return super().eventFilter(obj, event)

    def play(self, kind):
        if self.owner.reduced:
            return
        self.kind = kind
        self.setGeometry(self.parentWidget().rect())
        self.raise_()
        self.show()
        self.phase = 0
        self.move_to(1, 900 if kind == "Success" else 260)
        self.anim.setEasingCurve(QEasingCurve.Type.Linear)

    def paintEvent(self, event):
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        t = self.phase
        if self.kind == "Failed":
            p.setBrush(tint("#fc443a",int(50*(1-t))))
            p.setPen(pen(tint("#fc6658",int(180*(1-t))),2))
            p.drawRoundedRect(QRectF(self.rect()).adjusted(2,2,-2,-2),14,14)
            return
        cx,cy = self.width()*.85,self.height()*.53
        for i in range(21):
            a = i * 2.4
            dx,dy = math.cos(a), math.sin(a)
            d = (22 + (i*37)%62)*t
            p.setPen(pen(tint(("#ffa158","#ffdf9c","#83dca9")[i%3],round(240*(1-t))),2))
            x,y = cx+dx*d,cy+dy*d+14*t*t
            line(p,x,y,x+dx*4,y+dy*4)


class ConsoleColors(QSyntaxHighlighter):
    def highlightBlock(self, text):
        lower = text.lower()
        color = "#c2c1c6"
        if any(s in lower for s in ("failed","error","mismatch","expected ")):
            color = "#ff928d"
        elif any(s in lower for s in ("success","verified","done!","device id 0x")):
            color = "#8edcb1"
        elif text.startswith("$") or text.startswith("Program"):
            color = "#ffb072"
        elif "cancel" in lower or "warning" in lower:
            color = "#f0c273"
        elif any(s in lower for s in ("port", "p18a", "connected", "loaded ")):
            color = "#84d7dd"
        fmt = QTextCharFormat()
        fmt.setForeground(QColor(color))
        self.setFormat(0,len(text),fmt)
