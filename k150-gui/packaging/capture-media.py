"""Capture the hardware-free Qt demo as presentation PNGs and a four-second WebM."""
import os
from pathlib import Path
import subprocess
import sys

os.environ.setdefault("QT_QPA_PLATFORM","offscreen")
os.environ["QT_SCALE_FACTOR"] = "1"
from PySide6.QtCore import Qt
from PySide6.QtWidgets import QApplication
from PySide6.QtTest import QTest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from app import Window, setup_application


def capture_frame(window):
    window.console.verticalScrollBar().setValue(window.console.verticalScrollBar().maximum())
    return window.grab().toImage().scaled(1440,900,Qt.AspectRatioMode.IgnoreAspectRatio,
                                          Qt.TransformationMode.SmoothTransformation)


def open_demo(theme,state):
    window = Window(demo=state, theme=theme)
    window.resize(1440,900)
    if state == "icsp":
        window.toggle_log()
    window.show()
    QApplication.processEvents()
    return window


def main():
    app = QApplication([])
    setup_application(app)
    media = ROOT / "media"
    media.mkdir(exist_ok=True)
    for theme in ("dark","light"):
        for state in ("searching","connected","hex","icsp","programming","success","error"):
            w = open_demo(theme,state)
            QTest.qWait(300)
            assert capture_frame(w).save(str(media / f"{theme}-{state}.png"))
            w.close()
            w.deleteLater()
            app.processEvents()

    # Advance the same demo signals on a deterministic clock so capture speed never skips a stage.
    frames = ROOT / "build/demo-frames"
    frames.mkdir(parents=True,exist_ok=True)
    w = open_demo("dark","run")
    job = w.job
    job.clock.stop()
    fps, count = 20, 90
    for i in range(count):
        if i in (10,21,36,50,62,66):
            job.advance()
        app.processEvents()
        assert capture_frame(w).save(str(frames/f"{i:03}.png"))
        QTest.qWait(1000//fps)
    w.close()
    subprocess.run(["ffmpeg","-loglevel","error","-y","-framerate",str(fps),"-i",str(frames/"%03d.png"),
                    "-frames:v",str(count),"-c:v","libvpx-vp9","-pix_fmt","yuv420p","-b:v","0",
                    "-crf","28",str(media/"demo-program.webm")], check=True)


if __name__ == "__main__":
    main()
