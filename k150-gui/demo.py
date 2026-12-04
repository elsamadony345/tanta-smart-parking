"""Hardware-free presentation states. The simulator uses only Qt signals and timers."""
from PySide6.QtCore import QObject, QTimer, Signal
from ember import ROOT
from firmware import CHIP_IDS

DEMO_HEX = ROOT / "tests/fixtures/servo-16f877a.hex"


class SimulatedJob(QObject):
    log = Signal(str)
    stage = Signal(str)
    device_id = Signal(int)
    done = Signal(str,str)

    def __init__(self, window, action):
        super().__init__(window)
        self.action = action
        self.cancelled = False
        self.events = []
        self.clock = QTimer(self)
        self.clock.setInterval(610)
        self.clock.timeout.connect(self.advance)

    def advance(self):
        if self.events:
            batch = self.events.pop(0)
            for channel, args in batch:
                getattr(self,channel).emit(*args)
        if not self.events:
            self.clock.stop()

    def cancel(self):
        self.clock.stop()
        self.cancelled = True
        self.done.emit("Cancelled","Simulation stopped.")


def simulation(window, action):
    job = SimulatedJob(window, action)
    window.job = job
    window.bind_job(action)
    window.append_log(f"\n{action} · PIC{window.chip.currentText()} · simulated port\n")
    return job


def script(window):
    device_id = CHIP_IDS[window.chip.currentText()] | 8
    return [
        [("stage", ("Check chip ID  (1/3)",))],
        [("device_id", (device_id,)), ("log", (f"Device ID 0x{device_id:04X} · configuration 0x3FFF\nErasing chip.\n",))],
        [("log", ("Programming ROM.\n",))],
        [("log", ("Programming EEPROM.\nProgramming ID and fuses.\nVerifying ROM.\n",))],
        [("log", ("ROM verified.\nEEPROM verified.\n",)), ("stage", ("Verify configuration  (3/3)",))],
        [("log", ("Configuration readback matched.\n",))],
        [("done", ("Success","ROM, EEPROM and implemented configuration bits verified."))],
    ]


def start_simulation(window, action):
    if window.job or not window.port.currentData():
        return
    job = simulation(window, action)
    events = script(window)
    if action == "Program + Verify":
        job.events = events
    elif action == "Program":
        job.events = events[:4]+[[("done",("Success","Programmed. ROM and EEPROM verified. Fuses were not read back."))]]
    elif action == "Erase":
        job.events = events[:2]+[[("done",("Success","Simulated erase complete."))]]
    else:
        job.events = [[("stage",(action,))]]
        if action == "Verify":
            job.events.append(events[4])
        job.events.append([("done",("Success",f"Simulated {action.lower()} complete."))])
    job.advance()
    job.clock.start()


def present(window, state):
    window.setWindowTitle("Tanta Burners · Simulation")
    window.port_scan.error = ""
    window.port_scan.ports = []
    if state not in ("searching","idle"):
        window.port_scan.ports.append(("SIM-K150",True))
    window.append_log("Simulation mode · serial hardware offline\n")
    window.ports_ready()
    if state in ("idle","searching","connected"):
        return
    window.select_file(DEMO_HEX, remember=False)
    window.append_log(f"Loaded {DEMO_HEX.name} · configuration 0x{window.firmware.expected:04X}\n")
    if state in ("icsp", "hex"):
        return
    if state == "run":
        start_simulation(window,"Program + Verify")
        return
    job = simulation(window, "Program + Verify")
    job.events = script(window)
    job.advance()
    if state == "error":
        job.device_id.emit(0)
        job.done.emit("Failed","Read chip ID 0x0000, expected 16F877A (0x0E20 excluding revision). Check the chip and ZIF position.")
    elif state == "programming":
        job.advance()
        job.advance()
    else:
        while job.events:
            job.advance()
