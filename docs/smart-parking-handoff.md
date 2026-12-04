# Smart Parking Project: Handoff Brief

*For a new chat. Everything below was decided or built in the previous conversation (up to 3 Dec 2026).*

## 0. Who / how to work with me
- **Me:** Mohamed, Computer Engineering student, Tanta University (Egypt). Leader/integrator of an **11-person embedded-systems course team**.
- **Style I want:**
  - Direct, structured, actionable.
  - Hints over full solutions when I'm learning.
  - **Ask clarifying questions before designing or planning any feature.**
  - Push back if something is wrong.
- **My tools:**
  - macOS (Apple Silicon).
  - MPLAB X v6.35 + **XC8 v4.00**, SimulIDE.
  - My own library **EasyPIC-XC8** (mikroC-style API on XC8) in `~/MPLABXProjects/EasyPIC-XC8`.
  - The team writes **mikroC PRO for PIC** (Windows only, full licence: 8K words, so no 2K limit).
- **Programmer:** **K150** (bought from Flux Electronics, with ICSP cable).
  - The K150's own software, MicroBrn, is Windows only. The original maker's package is DIYPack22: `http://www.kitsrus.com/zip/diypack22.zip`.
  - On Mac: `pip3 install picpro`, then `picpro program -p /dev/tty.usbserial-XXXX -i file.hex -t 16F877A [--icsp]`. This needs K150 firmware with the **P18A** protocol; otherwise update the firmware once from Windows.

## 1. The system
A smart parking lot on **two PIC16F877A boards at 20 MHz**. Everything is at **Hot Wheels 1:64 scale** in a fully 3D-printed model.

- **Board 1 / PIC1 (authentication):**
  - RC522 RFID + R307 fingerprint.
  - Recognises a user by card **or** finger.
  - Sends the **1-byte user ID** to Board 2.
- **Board 2 / PIC2 (gates and lot):**
  - 8 IR spot sensors (FC-51), 2 HC-SR04 gate sensors, LCD 16x2, 2 SG90 servos (barrier arms), DFPlayer Mini (voice), AT24C256 (entry/exit log), software clock.
- **Link:** one-way PIC1 → PIC2, PIC1 RD7 (software UART TX) → PIC2 RC7 (hardware RX), **9600 baud**, common GND.
- **Shared kiosk:** the RFID kiosk and the R307 tower sit in the **median between the entry and exit lanes**, so users must scan **both in and out**.

### Team decisions (final)
| # | Decision |
|---|---|
| A | **PIC2 decides entry vs exit** from which lane's HC-SR04 sees a car. PIC1 only sends WHO. |
| B | Gate car detection = **HC-SR04** (not IR). |
| C | PIC1 stores only what recognises a user (card UID + finger ID). **Names, voices, inside/outside, free spots and the log live on PIC2.** Names are a const table in PIC2 flash. |
| D | Registration = **both**: hard-coded team cards (`users_seed.h`) **plus** an ENROL button on PIC1 with prompts shown on **PIC2's LCD** via the link. |
| - | Free spots come from the **IR spot sensors** (not from card counts). |

## 2. Final pin maps
**Board 1 (PIC1)**
| Function | Pins |
|---|---|
| RC522 | RC3 SCK, RC4 MISO, RC5 MOSI, RB0 CS, RB1 RST (**3.3 V**; 2.2k/3.3k dividers on SCK/MOSI/CS/RST; MISO → SN74LS245N + 2.2k pull-up → RC4) |
| R307 | RC6 TX → 2.2k/3.3k divider → R307 RX, R307 TX → SN74LS245N + 2.2k pull-up → RC7 (RC7 needs ~4 V), 57600 |
| Link TX | RD7 (software UART 9600) |
| Buttons | ENROL RB2, DELETE RB4 (to GND, internal pull-ups); hold both 3 s = clear all |
| LEDs | RD0 green, RD1 red, RD2 yellow (admin) |
| ICSP | RB6, RB7, MCLR (keep free) |

**Board 2 (PIC2)**
| Function | Pins |
|---|---|
| Spot IRs 1-8 | RD0–RD7 (FC-51, LOW = car) |
| Servos | RC2 entry, RC1 exit (Timer1 ISR, 50 Hz) |
| DFPlayer | RC6 TX → 1 kΩ → DF RX (9600) |
| Link RX | RC7 (same UART, so 9600) |
| AT24C256 | RC3 SCL, RC4 SDA (4.7 k pull-ups), address 0x50 |
| LCD | RS RE0, EN RE1, D4–D7 = RA0–RA3 (needs ADCON1 = 0x06) |
| HC-SR04 entry | TRIG RB0, ECHO RB1 |
| HC-SR04 exit | TRIG RB2, ECHO RB3 (LVP off, so normal I/O). **Timer0** times the echo |
| Log button | RB4 (to GND, pull-ups on) |
| Free | RB5, RC0, RC5, RE2, RA5 |

## 3. Link protocol (`common/link_protocol.h`)
- **Frame:** `0xAA | type | arg | check` where `check = type ^ arg ^ 0x55`.
- **Types:**
  - `'A'` auth (arg = user ID 1..20)
  - `'D'` denied (1 = card, 2 = finger), followed by `'0'..'3'` = the unknown card's UID bytes (shown on the LCD so they can be copied into `users_seed.h`)
  - `'S'` status (enrol/delete prompts: ST_ENROL_SCAN, ST_PLACE_FINGER, ST_REMOVE_FINGER, ST_AGAIN, ST_FAILED, ST_TIMEOUT, ST_LIST_FULL, ST_DELETE_SCAN, ST_UNKNOWN_CARD, ST_FINGER_USED, ST_CLEARING, ST_ALL_DELETED, ST_REENROL)
  - `'N'` saved ID, `'X'` deleted ID, `'E'` error (1 = R307, 2 = RC522), `'H'` hello (arg = user count)

## 4. Storage
- PIC internal EEPROM = **256 B each**.
  - PIC1: user records, 6 B each: flag 0xA5 | UID[4] | finger ID. MAX_USERS = 20.
  - PIC2: log index + inside/outside flags.
- **User ID n always uses R307 slot n.**
- AT24C256 = **32 KB** log: 8-byte records (day, h, m, s, event, user, free, marker), about 4,000 events.
- Flash = 8K words per PIC.

## 5. Teammates' code: review and ranking
| Rank | Module | Score | Main issues |
|---|---|---|---|
| 1 | Fingerprint R307 (Role 3) | 9.5 | Excellent; needs a level shifter on R307 TX |
| 2 | RFID RC522 (Role 2) | 9 | SPI too fast (use DIV16); no "module missing" check; 3.3 V levels |
| 3 | Servo (Role 6) | 8.5 | Remove test buttons; recalibrate CLOSED_US 1443 / OPEN_US 2000 on real servos |
| 4 | DFPlayer (Role 9) | 8 | DF_SIMULATION left on; README claims DF_SetVolume and a queue reset that didn't exist; junk code |
| 5 | User records EEPROM (Role 8) | 7.5 | Built at 8 MHz; LCD pins clash with RFID; delete left the finger in the R307; same finger could enrol twice |
| 6 | IR sensors | 6 | Floating button; level- not edge-triggered; no timeouts; last spot could go to two cars; used IR at the gates; exit needed no scan |
| 7 | LCD | 4 | Old prototype (DC motor, 5 spots, fake IDs); pins clash with servo/I2C/spots; only the display functions were reusable |

## 6. The merged code (in progress when this brief was written)
- **Ask:** "Keep the teammates' function names, merge all the code into one main per board, written in EasyPIC (XC8)."
- **Choices made:** full working system; I write the missing HC-SR04 + log + clock; the missing libraries go in **as new EasyPIC modules**.

### 6a. EasyPIC-XC8 v0.4.0: new library modules
In `~/MPLABXProjects/EasyPIC-XC8`. Header-only, static functions, mikroC names.

| Module | API |
|---|---|
| `include/easypic/eeprom.h` | `EEPROM_Read`, `EEPROM_Write` (waits for any write in progress, GIE off only during the unlock) |
| `include/easypic/spi.h` | `SPI1_Init()` (mode 0), `SPI1_Init_Advanced(master, sample, idle, edge)` with `_SPI_MASTER_OSC_DIV4/16/64`, `_SPI_ACTIVE_2_IDLE/_SPI_IDLE_2_ACTIVE`, plus `SPI1_Read`, `SPI1_Write` |
| `include/easypic/i2c.h` | `I2C1_Init(const clk)` (compile-time SSPADD check), `I2C1_Start/Repeated_Start/Stop/Wr/Rd/Is_Idle`, plus `I2C1_Error()` (ext). Every wait has a ~10 ms timeout |
| `include/easypic/soft_uart.h` | compile-time pins `SOFT_UART_TX/_Direction`, `SOFT_UART_RX/_Direction`, `SOFT_UART_BAUD` (default 9600). `Soft_UART_Init(baud)` must equal `SOFT_UART_BAUD`. Also `Soft_UART_Write`, `Soft_UART_Write_Text`, `Soft_UART_Read(&err)` (with timeout) |

- `EasyPIC.h` now includes these four headers, and the version is bumped to 0.4.0.
- Docs updated: README status table, api-reference, mikroc-compatibility, CHANGELOG.
- **Tests:**
  - Host tests went from 49 to **66, all passing**. New ones cover EEPROM regs and unlock, SPI modes, I2C SSPADD and timeouts, and soft-UART timing.
  - New compile tests: `t_comm_modules.c`, `xfail_i2c_bad_clock.c`, `xfail_soft_uart_baud_mismatch.c`.
- **Not yet verified with XC8** (the cloud couldn't run it). Run `bash tools/mac_verify.sh` and gpsim before marking anything verified.
- Soft UART assumes 12 cycles of loop overhead per bit.
- SPI and I2C share the MSSP, so a program can use only one of them.

### 6b. `SmartParking-XC8/` project (being written, destined for `~/Desktop/section/embedded systems/`)
```
common/link_protocol.h
board1/main.c fingerprint.h rfid.h user_records.h link_tx.h users_seed.h     (DONE, gcc-checked)
board2/main.c servo.h soft_clock.h ultrasonic.h ir_spots.h dfplayer.h link_rx.h
        lcd_display.h users_table.h logbook.h                                 (IN PROGRESS)
README.md (setup, pins, wiring, SD-card files)                                (TODO)
```

**Board 1 main loop:**
- `RFID_ReadCard` → `User_FindByCard` → `Link_SendAuth(id)`, or Denied + UID.
- `fp_identify` → `User_FindByFinger` → Auth/Denied.
- Buttons call `AddUser_Mode` / `DeleteUser_Mode` / `User_ClearAll`.
- Retries the R307 every ~10 s if it's missing.

**Board 2 plan:**
- **ISR:** Timer1 runs `servo_isr()` and `Clock_Tick()` every 20 ms frame; RCIF runs `Link_RxIsr()`.
- **Main loop:**
  - Every frame: `Spots_Update`, `DF_Task`, `Link_Poll`.
  - Every 3 frames: `Sonar_Update`.
- **Gate state machine per lane:** IDLE → WAIT_AUTH (car under the beam, LCD "Scan card/finger") → on 'A': lane = the waiting lane, earliest arrival first.
  - **Entry:** if free − carsInTransit = 0 → LCD_ShowParkingFull + track 100 + log 'F'. Else `entry_open`, `LCD_ShowWelcome(id)` (name), track `10+id`, set inside, log 'I', transit++.
  - **Exit:** `exit_open`, `LCD_ShowCarExiting(id)`, track 101, set outside, log 'O'.
  - **Closing:** the arm closes **1.5 s after the beam sees no car** (never closes on a car).
- Message screens hold 3 s, then return to the idle screen "SMART PARKING / FREE: n  hh:mm".
- RB4 scrolls the log on the LCD.
- **HC-SR04:** calibrate the empty floor at boot; "car present" = echo ≥ 15 mm shorter than the floor; 2 readings to switch on, 3 to switch off.
- **DFPlayer SD files:** `0001` welcome, `0002` denied, `0011+` per-user greeting (user n = 0010+n), `0100` lot full, `0101` goodbye.

**Kept teammate function names:**
- `fp_*`, `RFID_Init/GetCard`, `RC522_*`
- `User_FindByCard/FindByFinger/Count/NextFree/Add/Delete/ClearAll`, `AddUser_Mode`, `DeleteUser_Mode`, `RFID_ReadCard`, `FP_Enroll`
- `countFree`, `entry_open/close`, `exit_open/close`, `DF_Init/PlayTrack/Task/Flush`
- `LCD_Init_Display`, `LCD_ShowNormalStatus/ParkingFull/Welcome/GateOpening/CarExiting`

## 7. Hardware / BOM status
- **Bought:**
  - Makers Electronics order (1,422.50 EGP).
  - Flux order: 2 × PIC16F877A + K150.
- **Previously flagged as missing:** 2nd SG90, DFPlayer, microSD, header pins, more M-F jumpers.
- **Level shifting: decided 4 Dec 2026** (see SmartParking-XC8/README.md section 2):
  - R307 TX → RC7 and RC522 MISO → RC4: SN74LS245N at 5 V + 2.2 kΩ pull-up to 5 V on each
  - SCK/MOSI/CS/RST into the RC522 and RC6 → R307 RX: 2.2 kΩ / 3.3 kΩ dividers
- **Crystal:** 20 MHz everywhere (16 MHz OK; avoid 4 and 8 MHz because of 57600 baud).
- **Servo:** "9g" is the servo's weight. Torque is ~1.8 kg·cm; the arm needs <1 %.
- **Servo test wiring:** brown = GND, red = 5 V from a separate ≥1 A supply plus a 470–1000 µF capacitor, orange = signal pin. Software 50 Hz pulses; the 877A's CCP PWM can't do 50 Hz at 20 MHz.

**Measured by me:**
| Part | Measurement |
|---|---|
| R307 | groove 9.2 mm from the window end (shortest edge; the top is inclined), 2.0 mm wide, 1.4 mm deep per side, body widens again below; plug sticks out 6.6 mm |
| RC522 | PCB 1.1 mm; header not soldered (**solder the right-angle header, pins down**) |
| HC-SR04 | cans Ø15.8 mm at 27 mm pitch, 14.5 mm tall; **crystal lies flat at the edge opposite the pins**; pins are right-angle, in-plane, plastic block on the back |
| SG90 | 17.4 mm below the tabs; tab holes 30.5 mm (unsure; datasheet 27.8). Shaft-offset measurement unreliable (kept 5.9) |
| LCD | frame 4.3 mm from the left, 4.0 from the right, 6.5 from the top |

## 8. 3D model (done)
- Generator `gen_garage.py` (manifold3d) produces STL, previews, a 13-page A3 PDF of drawings, and OBJ/FBX/.blend with quads.
- **Size:** assembled 384 × 366 × ~89 mm (T-shaped footprint); every part fits a 200 mm bed.
- **Parts:**
  - 01 hall left 198.5 × 186 × 23
  - 02 hall right 192 × 186 × 77 (has the **LCD built into the raised right front wall**, mounted from inside)
  - 03 gate tile 168 × 186.5 × 3
  - 04 gate unit ×2, 66 × 40 × 79 (**prints lying on the street face**)
  - 05 barrier arm ×2, 68.5 × 14 × 3
  - 06 RFID kiosk 31 × 44.4 × 87.4
  - 07 R307 slide-in tower 28 × 30 × 49.5
- **Median order:** R307 tower on the **street side** (opens to the street), RFID kiosk behind it.
- **Fits:**
  - Removable modules: 0.8 mm per side; R307 slot 0.4; servo 0.6; LCD window 1.0; LCD holes Ø3.4.
  - HC-SR04 holes Ø18 (teardrop) with a crystal pocket.
  - 0.5 mm bottom chamfers; cable tray with hooks on the sensor strips.
- **Print:** PLA, **20 % infill**, 3 walls, 4 top/bottom, 0.2 mm layers, no supports, brim on the hall halves, barrier arms 100 %. **About 300 g; budget 350 g.**
- An Excel file with part dimensions exists (`smart-parking-part-dimensions.xlsx`).

## 9. Open items / next steps
1. Finish the Board 2 files (`lcd_display.h`, `users_table.h`, `logbook.h`, `main.c`), then gcc-check them and write the `SmartParking-XC8/README.md`.
2. Copy the new EasyPIC modules and the SmartParking project to my Mac, then run `bash tools/mac_verify.sh` and an XC8 build of both boards.
3. Fill `board1/users_seed.h` (card UIDs) and `board2/users_table.h` (names); record the SD-card voice clips.
4. Calibrate: servo CLOSED_US / OPEN_US, the HC-SR04 margin, `CAR_PRESENT` polarity of the FC-51s.
5. Level shifters for the R307 and RC522; 4.7 k pull-ups on I2C.
6. Share the final pin maps with the team before anyone writes more code.
