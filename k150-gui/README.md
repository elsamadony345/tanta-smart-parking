# Tanta Burners

## Download

[Download the latest Tanta Burners release](https://github.com/elsamadony345/tanta-burners/releases/latest)

- **Windows x64** — Download `Tanta-Burners-win64.zip`, choose **Extract All**, then open **Tanta Burners.bat** inside the extracted folder. Keep the extracted files together.
- **macOS on Apple silicon** — Download `Tanta-Burners-macOS.zip`, unzip it, drag **Tanta Burners.app** into **Applications** and open it. The app is ad-hoc signed. If macOS blocks the first launch, use **System Settings → Privacy & Security → Open Anyway** after checking the download source.

**K150 PIC Programmer · Tanta University**

A native Qt desktop app for a kitsrus-compatible K150 using P18A firmware and either its ZIF socket or its ICSP header. The chip selector defaults to **PIC16F877A**. It also supports the PIC16F876A, PIC16F874A and PIC16F873A. These four parts share the configuration layout used here, and each has a distinct device ID that the app checks before a write.

The Ember interface follows the system light or dark appearance. The connection orb pulses cyan during discovery, turns green for a confirmed P18A programmer and red if the link is lost. The socket view shows pin 1 and the last checked device ID. For 28-pin parts it shows the package only, with placement instructions in Hardware help. The HEX panel decodes configuration bits and highlights settings that need attention.

**Settings → Reduce motion** disables the pulsing orb, hover effects, progress animation and result effects. The app also follows the operating system’s reduced-motion preference when Qt exposes it. Use **Collapse** in the command log to give the work area more space. A worker thread discovers serial ports, and each hardware command runs in a separate picpro process so the window can stream output and handle cancellation.

## Run from source

Use Python 3.12–3.14 and run the commands from the `k150-gui` directory. The project environment includes the pinned `picpro 0.5.0` backend. An existing global installation is optional.

**macOS**

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

**Windows** (PowerShell or Command Prompt)

```bat
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

## Use the programmer

1. Connect the K150 directly to USB. While idle, the app scans about every 1.5 seconds. It selects a single confirmed **✓ K150 (P18A)** and keeps that port selected when another programmer appears. If several programmers are found at startup, or the selected port disappears, choose a port before programming or erasing. The socket can be empty during identification. **Refresh** repeats the handshakes. **Detect** retries the selected port, including a manually selected adapter. A typical macOS port is `/dev/cu.usbserial-110`. Windows uses a COM port.
2. For a breadboard, follow **ICSP (on board)** below. For **ZIF**, disconnect power before inserting the chip. Disconnect the ICSP cable. For a 40-pin chip, fill the ZIF socket with the notch toward the lever, then lock it. For a smaller chip, follow its K150 socket diagram. Reconnect the programmer, wait for its port and choose the exact part.
3. Choose or drop an Intel HEX file. The app remembers the last valid file and shows its size, data-byte count, configuration word and decoded settings. For these PICs, the config word uses little-endian bytes at `0x400E`. Missing fuses imply erased defaults (RC oscillator, watchdog and LVP enabled). Check these against the board before programming.
4. Save any wanted data first. Select a region and click **Read to file…** separately for ROM, EEPROM and Config. These are individual picpro region dumps beginning at byte zero. Keep the original firmware HEX for reprogramming. The configuration dump contains the raw device ID, user ID, fuse words and calibration.
5. Choose the operation below. Keep the chip and USB connection in place until the status reports completion. The command log streams subprocess output. The timeline advances on command stages and picpro output. Each segment represents a stage, without estimating byte-level completion. The final Fuses stage in Program + Verify and Verify is the readback check.

| Operation | What the app checks or changes |
| --- | --- |
| Detect | Confirms firmware ID 3 and protocol P18A on the selected port. |
| Program | Checks the chip ID, then picpro erases, writes and verifies ROM and EEPROM. It also writes the ID and fuse data. |
| Verify | Compares ROM and EEPROM to the loaded HEX, then reads the device ID and compares implemented configuration bits. |
| Program + Verify | Runs Program once, then reads back the chip ID and fuses. |
| Read to file | Saves the selected memory region. A failed or cancelled read preserves the prior file. |
| Erase | Requires confirmation, checks the device ID and invokes picpro erase. |

Programming and erasing both destroy existing chip contents. The app rechecks the programmer identity and masked PIC device ID on the connection that issues the erase. An unreadable or mismatched ID aborts the operation. Programming with LVP enabled, read protection, missing config or other flagged settings requires confirmation. Code protection may prevent readback. **Cancel** stops the active command. If a write was interrupted, reconnect the K150 and verify the chip before relying on its contents.

The “Fuses” block in picpro's Program output describes the chip **before** the write. For post-write verification the GUI uses `(expected ^ actual) & 0x2FCF` on this PIC family. For example, HEX `0x2F4A` and readback `0x3F7A` match. The GUI uses picpro 0.5.0's 26-byte config dump structure to locate the fuse word.

## ICSP (on board)

Under **Target chip → Socket**, choose **ICSP (on board)** and select the DIP part on the breadboard. ZIF is the initial default. The app remembers the socket mode and starts each session with empty checkboxes.

With USB disconnected, wire one target PIC at a time. Connect **both** supply or ground pins where listed. Header pin order varies by K150 revision — follow the silkscreen.

| K150 header label | PIC connection | 16F877A / 16F874A (DIP-40) | 16F876A / 16F873A (DIP-28) |
| --- | --- | --- | --- |
| VPP | MCLR | 1 | 1 |
| VDD | +5 V | 11 and 32 | 20 |
| GND | VSS | 12 and 31 | 8 and 19 |
| PGD | RB7 | 40 | 28 |
| PGC | RB6 | 39 | 27 |
| PGM/NC (sixth contact) | Leave open | — | — |

Pin assignments follow the PDIP diagrams on pages 2–3 of the [Microchip PIC16F87XA datasheet, DS39582C](https://ww1.microchip.com/downloads/en/DeviceDoc/39582C.pdf).

1. Empty the ZIF socket. Switch off the board’s 5 V supply and unplug the servo supply. Isolate the target PIC’s power rail from peripheral loads and the second board so K150 VDD powers only the intended target.
2. **Without an MCLR diode**, unplug the +5 V end of the 10 kΩ pull-up before programming. With a **1N4148 or 1N4007**, the anode goes to +5 V and the cathode (banded end) goes through the 10 kΩ resistor to MCLR. This keeps VPP off the 5 V rail.
3. Use leads shorter than about 15 cm. Keep RB6 and RB7 free of other modules. The K150 supplies the programming clock. The 20 MHz crystal can stay installed. For the two PIC16F877A boards, check that the loaded firmware reports the intended configuration word `0x3F72`.
4. Reconnect USB. The same electrical setup applies to every operation. **Read** and **Verify** require the cable checkbox. **Program**, **Program + Verify**, and **Erase** require every checkbox. Changing mode or reconnecting the programmer clears the checks.
5. When finished, disconnect the ICSP cable. Plug the MCLR 10 kΩ pull-up back into +5 V if you removed it, then power the board.

## Troubleshooting and Windows fallback

- If the port disappears, refresh after reconnecting and close other programmer or serial-monitor sessions. On macOS, a visible USB adapter with no serial port may need the Prolific PL2303 Serial or WCH CH34x driver.
- In ICSP mode, an ID of `0x0000` or `0x3FFF` or a verify failure calls for checking wiring against the silkscreen, lead length, RB6/RB7 loads, board and servo power, and the MCLR pull-up or diode. The crystal is unnecessary for programming.
- In ZIF mode, for device ID `0x0000` or `0x3FFF`, check chip orientation, pins, ZIF lock, direct USB power and ICSP disconnection. The **Hardware / Windows help** dialog includes the VPP check.
- If Detect times out, try another USB cable or port. On Windows, check the adapter hardware ID in Device Manager. VID_1A86 uses WCH CH341SER. For a PL2303 (VID_067B) with Code 10 or PHASED OUT, the in-app help describes the legacy driver option.
- If picpro cannot communicate, close the app and use **DIY K150 v150807** for P18A, or **Microbrn (DIYpack 25/26)** for older P016/P018 firmware. Set **File → Port** to the actual COM number, choose **Programmer → K150**, select the exact chip and load its HEX. Confirm the buffer and fuses before using Program and Verify. A high COM number may require reassignment to an available low number. The fallback software and drivers are installed separately.

## Portable Windows x64 ZIP built on macOS

From the `k150-gui` directory on the Mac, run the following with Python 3.12–3.14 and internet access.

```sh
./packaging/build-windows-from-mac.sh
```

The script downloads the official embeddable CPython 3.12.10 x64 runtime and checks its SHA-256 against the digest published by Python.org. It downloads Windows-compatible wheels, including PySide6 Essentials and picpro 0.5.0, to build **dist/Tanta-Burners-win64.zip**. Downloads are cached in `build/windows/cache`. The build checks the PE architecture, the isolated Python search path, direct application imports, the Qt Windows platform plugin and the supported chip definitions. [Python.org digest](https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip.sigstore)

On a Windows x64 PC, right-click the ZIP, choose **Extract All**, open the extracted **Tanta Burners** folder and double-click **Tanta Burners.bat**. Keep the folder contents together. Python, Qt and picpro are included. If the window fails to open, run **Tanta Burners (debug).bat** to see the startup error. Run **Create shortcut.bat** once to create an icon-bearing **Tanta Burners** shortcut inside the extracted folder. Recreate it if you move the folder.

If the adapter has no usable COM port, open **Device Manager → Details → Hardware Ids**. For a Prolific PL2303 (`VID_067B`) showing **Code 10** or **PHASED OUT**, the PL2303 Legacy Driver Updater provides version **3.3.11.152**. Select that version under **Update driver → Let me pick**. The older 3.3.2.102 fix can have transmit problems on Windows 10. A WCH adapter (`VID_1A86`) uses the WCH CH341SER driver.

## Build a native application

For a native macOS app or Windows executable, build on the destination OS. Both scripts prepare the project environment, install PyInstaller and package the GUI, console helper, Qt and picpro chip definitions together.

| Build host | Command from this directory | Output |
| --- | --- | --- |
| macOS | `./packaging/build-macos.sh` | `dist/Tanta Burners.app` |
| Windows | `.\packaging\build-windows.cmd` | `dist\Tanta Burners\Tanta Burners.exe` |

On Windows distribute the entire **Tanta Burners** output folder so the helper and libraries travel with the executable. The macOS build targets the Python interpreter's architecture and uses local ad-hoc signing. Public distribution would require separate signing and notarization.

## Presentation media and hardware-free demo

Launch the workbench in simulation mode with the following command.

```sh
.venv/bin/python app.py --demo run
```

Use `searching` (or `idle`), `connected`, `hex`, `icsp`, `programming`, `success` or `error` for a specific state. Demo mode uses the bundled servo HEX fixture and a simulated port. The controls cannot open a serial connection, write a chip or erase it in this mode.

The [media folder](media/) includes a [4.5-second demo run](media/demo-program.webm) and the [512 px presentation icon](media/tanta-burners-512.png). Each screenshot is a 1440 × 900 capture of the Qt window.

| Window state | Dark | Light |
| --- | --- | --- |
| Idle / searching | [PNG](media/dark-searching.png) | [PNG](media/light-searching.png) |
| Connected | [PNG](media/dark-connected.png) | [PNG](media/light-connected.png) |
| HEX loaded | [PNG](media/dark-hex.png) | [PNG](media/light-hex.png) |
| ICSP wiring and checklist | [PNG](media/dark-icsp.png) | [PNG](media/light-icsp.png) |
| Programming | [PNG](media/dark-programming.png) | [PNG](media/light-programming.png) |
| Success | [PNG](media/dark-success.png) | [PNG](media/light-success.png) |
| Chip-ID error | [PNG](media/dark-error.png) | [PNG](media/light-error.png) |

To regenerate the media from source, run `.venv/bin/python packaging/capture-media.py` with FFmpeg on PATH. The [icon assets](packaging/icon/) include the original SVG, PNGs from 16 to 1024 px, the macOS ICNS and the Windows multi-size ICO. Inter and JetBrains Mono ship with both packages under the SIL Open Font License. [Font files and licenses](assets/fonts/)

## Run the tests

```sh
.venv/bin/python -m unittest discover -s tests -v
```

On Windows use `.venv\Scripts\python.exe -m unittest discover -s tests -v`. The suite uses the project's PIC16F877A servo HEX as a parser fixture and substitutes local test processes for all hardware operations.
