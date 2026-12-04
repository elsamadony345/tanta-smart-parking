<img src="k150-gui/media/tanta-burners-512.png" width="96" alt="">

# Smart Parking — Tanta University Embedded Systems

Two PIC16F877A boards (20 MHz) running a 3D-printed Hot Wheels parking lot: RFID + fingerprint gate (Board 1), and IR bays, servo gates, ultrasonic sensing, LCD, DFPlayer and EEPROM log (Board 2).

## Downloads

**Tanta Burners K-150 PIC Programmer software** (our K150 app for Windows and Mac) → [elsamadony345/tanta-burners](https://github.com/elsamadony345/tanta-burners) · [Download](https://github.com/elsamadony345/tanta-burners/releases/latest)

- **Windows:** download `Tanta-Burners-win64.zip`, extract it, double-click `Tanta Burners.bat` (or run `Create shortcut.bat` for a desktop icon). No Python install needed.
- **macOS (Apple Silicon):** download `Tanta-Burners-macOS.zip`, unzip, drag to Applications. First launch: right-click → **Open** (the app is not notarised).

## What's in here

| Folder | Contents |
|---|---|
| [`docs/PROJECT_BRIEF.md`](docs/PROJECT_BRIEF.md) | **Start here.** Pinout, full netlists for both boards, power plan, breadboard layout, build order, risks |
| [`HANDOFF-DETAILS.md`](HANDOFF-DETAILS.md) | Firmware internals: timers, state machines, link protocol, EEPROM maps, config word `0x3F72` |
| [`SmartParking-XC8/`](SmartParking-XC8/) | Firmware (XC8 + EasyPIC-XC8): `board1/`, `board2/`, `common/`, host tests |
| [`k150-gui/`](k150-gui/) | Tanta Burners source (also published standalone at [tanta-burners](https://github.com/elsamadony345/tanta-burners)) |
| [`datasheets/`](datasheets/) | Datasheets for every module, one folder each |

## Build in MPLAB X

Open `SmartParking-XC8/Board1.X` for authentication or `SmartParking-XC8/Board2.X` for gates and display. Both projects build for the PIC16F877A with XC8 v4.00 at `-O2`. [Library setup, command-line build and HEX paths](SmartParking-XC8/README.md#1-build-in-mplab-x)

## Flashing a board

1. Plug the K150 into USB, open Tanta Burners: it finds the programmer by itself.
2. Chip **16F877A**, seat the PIC in the ZIF (notch / pin 1 toward the lever).
3. Choose `Board1.X.production.hex` or `Board2.X.production.hex` for the corresponding board, click **Program + Verify**.
4. Config word must be `0x3F72` (HS, WDT off, PWRTE on, BOR on, LVP off).
