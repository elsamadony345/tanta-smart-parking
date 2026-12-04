# Smart Parking: merged firmware (XC8 + EasyPIC-XC8)

Two PIC16F877A boards at 20 MHz. All of the teammates' mikroC modules are ported to
XC8 using EasyPIC-XC8, and their function names are kept.

- **Board 1** recognises who is at the gate.
- **Board 2** runs the gates, spots, screen, voice and log.

```
common/link_protocol.h      the Board 1 -> Board 2 messages (shared)
board1/  main.c             authentication: RFID or fingerprint -> user ID -> Board 2
         fingerprint.h      Role 3  R307           fp_init fp_identify fp_enroll fp_delete ...
         rfid.h             Role 2  RC522          RFID_Init RFID_GetCard RC522_* ...
         user_records.h     Role 8  user list      User_FindByCard AddUser_Mode DeleteUser_Mode ...
         link_tx.h          link (soft UART RD7)   Link_SendAuth Link_Status ...
         users_seed.h       optional hard-coded GUEST cards
board2/  main.c             gates, spots, LCD, voice, log
         ir_spots.h         IR module   Spots_Update countFree
         servo.h            Role 6      entry_open entry_close exit_open exit_close
         lcd_display.h      Role 5      LCD_Init_Display LCD_ShowNormalStatus LCD_ShowWelcome ...
         dfplayer.h         Role 9      DF_Init DF_PlayMp3Folder DF_Task DF_SetVolume
         ultrasonic.h       NEW         HC-SR04: Sonar_Update carAtEntry carAtExit
         soft_clock.h       NEW         Clock_Get (ticks with the servo frames)
         logbook.h          NEW         AT24C256: Log_Write Log_Read
         link_rx.h          NEW         Link_Poll (UART RX interrupt)
         users_table.h      NEW         names, User_IsInside / User_SetInside
tests/                      host logic tests (gcc): make -C tests
```

## 1. Build in MPLAB X

Open `Board1.X` or `Board2.X` in MPLAB X 6.35, right-click the project, and select **Build**. Both use the PIC16F877A, XC8 v4.00, the PIC16Fxxx_DFP 1.8.167 pack and optimization level 2. Hardware-stack warning 1393 is a build error. EasyPIC sets the configuration bits from the 20 MHz `_XTAL_FREQ` in each board's `main.c`.

Install [EasyPIC-XC8 v0.6.0 or later](https://github.com/elsamadony345/EasyPIC-XC8) in `$HOME/MPLABXProjects/EasyPIC-XC8`, or set `EASYPIC_ROOT` to the absolute path of your checkout in the build environment. You can also select its `include` folder under **Project Properties → XC8 Compiler → Include directories**.

For a command-line build, run this in **Bash** from the parking repository root. The EasyPIC environment script locates the installed device pack, and the MPLAB X generator writes the machine-local makefiles.

```bash
(
    set -e
    export EASYPIC_ROOT="${EASYPIC_ROOT:-$HOME/MPLABXProjects/EasyPIC-XC8}"
    source "$EASYPIC_ROOT/tools/xc8_env.sh"
    mplab_bin=/Applications/microchip/mplabx/v6.35/mplab_platform/bin
    for project in SmartParking-XC8/Board{1,2}.X; do
        "$mplab_bin/prjMakefilesGenerator.sh" "$PWD/$project"
        make -C "$project" DFP_DIR="${DFP%/xc8}"
    done
)
```

| Board | Production HEX from the repository root |
|---|---|
| 1 · Authentication | `SmartParking-XC8/Board1.X/dist/default/production/Board1.X.production.hex` |
| 2 · Gates and display | `SmartParking-XC8/Board2.X/dist/default/production/Board2.X.production.hex` |

For K150 programming, select the board's HEX in MicroBrn on Windows, or pass it to `picpro program -p /dev/tty.usbserial-XXXX -i <hex-path> -t 16F877A` on macOS.

## 2. Pin maps
### Board 1
By name below; by physical pin number (1–40) in [Board 1 – physical pin table](#board-1--physical-pin-table).

| Pin | Goes to |
|---|---|
| RC3 / RC4 / RC5 | RC522 SCK / MISO / MOSI |
| RB0 / RB1 | RC522 SDA (CS) / RST |
| RC6 TX / RC7 RX | R307 RX / R307 TX (57600) |
| RD7 | **link** → Board 2 RC7 |
| RB2 / RB4 | ENROL / DELETE button to GND (internal pull-ups) |
| RD0 / RD1 / RD2 | LED green / red / yellow (330 Ω to GND) |
| RB6, RB7, MCLR | ICSP; MCLR needs 10 kΩ to 5 V |

### Board 2
| Pin | Goes to |
|---|---|
| RD0..RD7 | spot IR sensors 1..8 (FC-51 OUT) |
| RC2 / RC1 | entry / exit servo signal (orange) |
| RC6 TX | DFPlayer RX through **1 kΩ** |
| RC7 RX | **link** ← Board 1 RD7 |
| RC3 / RC4 | AT24C256 SCL / SDA, **4.7 kΩ pull-ups to 5 V**, A0–A2 and WP to GND |
| RE0 / RE1 | LCD RS / EN |
| RA0..RA3 | LCD D4..D7 (R/W to GND, 10 k pot on V0) |
| RB0 / RB1 | HC-SR04 **entry** TRIG / ECHO |
| RB2 / RB3 | HC-SR04 **exit** TRIG / ECHO |
| RB4 | LOG button to GND |
| RB6, RB7, MCLR | ICSP; MCLR 10 kΩ to 5 V |

Connect the **GND of both boards together** (the link needs it).

### Board 1 level shifting: SN74LS245N up, resistor dividers down (decided 4 Dec 2026, designed / not yet measured)
**Why.** The PIC runs at 5 V. RC7/RX (USART) and RC4/SDI (MSSP) have **Schmitt-trigger inputs**, which need about 0.8 × VDD = **4.0 V** for a '1' (PIC16F877A datasheet DS39582, VIH). The R307 TX and RC522 MISO are 3.3 V signals, so they need shifting up. The team used a TI **SN74LS245N** (LS-TTL; "17CHQ4KE4" on the chip is a TI date/lot code). Its TTL inputs read 3.3 V as a clean '1' (VIH 2.0 V), but its output high is only **2.4 V min / 3.4 V typ**, which is below the 4.0 V the Schmitt inputs need. A **2.2 kΩ pull-up to 5 V** on each used output finishes the high (the classic TTL-to-CMOS interface; the LS245 sinks up to 24 mA when low). Going down does **not** work through the LS245: at 5 V its high (~3.4–4 V) is too much for the 3.3 V-only RC522, and the chip can't run at 3.3 V (VCC 4.75–5.25 V). So every PIC → module line uses a **2.2 kΩ / 3.3 kΩ divider** (5 × 3.3 / 5.5 = **3.0 V**; RC522 VIH ≈ 2.3 V, max ≈ 3.8 V). The RC522 SPI stays at **312 kHz (Fosc/64)**, a conservative speed for the first bring-up.

**Up-shift through the SN74LS245N (module → PIC)**
| Signal | 3.3 V source | LS245 in | LS245 out | PIC pin | Pull-up to 5 V |
|---|---|---|---|---|---|
| R307 TX → PIC RX | R307 pin 3 (TXD) | pin 2 (A1) | pin 18 (B1) | RC7/RX (pin 26) | 2.2 kΩ |
| RC522 MISO → PIC SDI | RC522 MISO | pin 3 (A2) | pin 17 (B2) | RC4/SDI (pin 23) | 2.2 kΩ |

**Down-shift through 2.2 kΩ / 3.3 kΩ dividers (PIC → module)**: 2.2 kΩ from the PIC pin to the module pin, 3.3 kΩ from the module pin to GND.
| Signal | PIC pin | Module pin |
|---|---|---|
| SPI clock | RC3/SCK (pin 18) | RC522 SCK |
| SPI data out | RC5/SDO (pin 24) | RC522 MOSI |
| RC522 chip select | RB0 (pin 33) | RC522 SDA (NSS) |
| RC522 reset | RB1 (pin 34) | RC522 RST |
| PIC TX → R307 RX | RC6/TX (pin 25) | R307 pin 4 (RXD) |

The SN74LS245N's own pins (DIR, /OE, unused A3–A8, VCC decoupling) and the power wiring are listed pin by pin in [Board 1 – physical pin table](#board-1--physical-pin-table) below.

Don't use the PIC's internal weak pull-ups for RC7/RC4: only PORTB has them. Parts: see [`../docs/bom.md`](../docs/bom.md). Printable wiring sheet: [`../docs/board1-wiring-checklist.md`](../docs/board1-wiring-checklist.md).

### Board 1 – physical pin table
Design, not yet measured. The code is the source of truth for the pin assignments (`board1/main.c`, `board1/rfid.h`, `mikroC/board1_mikroC.c`); the level shifting is described in the section above.

**Orientation:** with the notch at the top, pin 1 is top-left. Pins 1–20 run down the left side and pins 21–40 run up the right side, so pin 20 is bottom-left, pin 21 is bottom-right and pin 40 is top-right.

| Pin | Name | Board 1 use | Connects to |
|---|---|---|---|
| 1 | MCLR/VPP | Reset / programming | 10 kΩ to +5 V, and the ICSP header MCLR |
| 2 | RA0 | unused | leave unconnected |
| 3 | RA1 | unused | leave unconnected |
| 4 | RA2 | unused | leave unconnected |
| 5 | RA3 | unused | leave unconnected |
| 6 | RA4 | unused | leave unconnected (open-drain pin) |
| 7 | RA5 | unused | leave unconnected |
| 8 | RE0 | unused | leave unconnected |
| 9 | RE1 | unused | leave unconnected |
| 10 | RE2 | unused | leave unconnected |
| 11 | VDD | Power | +5 V, with a 100 nF ceramic to pin 12, right at the pins |
| 12 | VSS | Ground | GND |
| 13 | OSC1 | Crystal | 20 MHz crystal leg 1, plus 22 pF to GND |
| 14 | OSC2 | Crystal | 20 MHz crystal leg 2, plus 22 pF to GND |
| 15 | RC0 | unused | leave unconnected |
| 16 | RC1 | unused | leave unconnected |
| 17 | RC2 | unused | leave unconnected |
| 18 | RC3/SCK | SPI clock to RC522 | 2.2 kΩ → RC522 SCK, with 3.3 kΩ from RC522 SCK to GND |
| 19 | RD0 | Green LED (access granted) | 330 Ω → green LED (+), LED (−) → GND |
| 20 | RD1 | Red LED (access denied) | 330 Ω → red LED (+), LED (−) → GND |
| 21 | RD2 | Yellow LED (admin mode) | 330 Ω → yellow LED (+), LED (−) → GND |
| 22 | RD3 | unused | leave unconnected |
| 23 | RC4/SDI | SPI data in from RC522 | SN74LS245 pin 17 (B2), plus a 2.2 kΩ pull-up to +5 V |
| 24 | RC5/SDO | SPI data out to RC522 | 2.2 kΩ → RC522 MOSI, with 3.3 kΩ from RC522 MOSI to GND |
| 25 | RC6/TX | UART to R307 (57600) | 2.2 kΩ → R307 RXD, with 3.3 kΩ from R307 RXD to GND |
| 26 | RC7/RX | UART from R307 | SN74LS245 pin 18 (B1), plus a 2.2 kΩ pull-up to +5 V |
| 27 | RD4 | unused | leave unconnected |
| 28 | RD5 | unused | leave unconnected |
| 29 | RD6 | Soft-UART RX (set up by the mikroC library, not used) | leave unconnected |
| 30 | RD7 | Link TX to Board 2 (9600) | Board 2 pin 26 (RC7/RX), plus a shared GND wire between the boards |
| 31 | VSS | Ground | GND |
| 32 | VDD | Power | +5 V, with a 100 nF ceramic to pin 31, right at the pins |
| 33 | RB0 | RC522 chip select (SDA/NSS) | 2.2 kΩ → RC522 SDA, with 3.3 kΩ from RC522 SDA to GND |
| 34 | RB1 | RC522 reset | 2.2 kΩ → RC522 RST, with 3.3 kΩ from RC522 RST to GND |
| 35 | RB2 | ENROL button | button leg 1; button leg 2 → GND (internal pull-up, no resistor needed) |
| 36 | RB3/PGM | unused (LVP is OFF) | leave unconnected |
| 37 | RB4 | DELETE button | button leg 1; button leg 2 → GND (internal pull-up, no resistor needed) |
| 38 | RB5 | unused | leave unconnected |
| 39 | RB6/PGC | ICSP clock | ICSP header PGC only. Don't connect anything else. |
| 40 | RB7/PGD | ICSP data | ICSP header PGD only. Don't connect anything else. |

**Count check:** 3 LEDs + 2 buttons + 5 RC522 lines + 2 R307 lines + 1 link line + 2 crystal + 4 power + 3 ICSP (pins 1, 39, 40) + 18 unused (pins 2–10, 15–17, 22, 27, 28, 29, 36, 38) = **40**.

**SN74LS245N (20-pin DIP), the up-shifter**
| LS245 pin | Name | Connects to |
|---|---|---|
| 1 | DIR | +5 V |
| 2 | A1 | R307 TXD |
| 3 | A2 | RC522 MISO |
| 4–9 | A3–A8 | GND (unused inputs) |
| 10 | GND | GND |
| 11–16 | B8–B3 | leave unconnected |
| 17 | B2 | PIC pin 23 (RC4), plus 2.2 kΩ to +5 V |
| 18 | B1 | PIC pin 26 (RC7), plus 2.2 kΩ to +5 V |
| 19 | /OE | GND |
| 20 | VCC | +5 V, with a 100 nF ceramic to GND at the pin |

**RC522 module (3.3 V only!)** Use the labels printed on the module; the usual header order is given, but check it against your board.
| RC522 label | Usual header position | Connects to |
|---|---|---|
| SDA | 1 | divider from PIC pin 33 |
| SCK | 2 | divider from PIC pin 18 |
| MOSI | 3 | divider from PIC pin 24 |
| MISO | 4 | SN74LS245 pin 3 (A2) |
| IRQ | 5 | leave unconnected |
| GND | 6 | GND |
| RST | 7 | divider from PIC pin 34 |
| 3.3V | 8 | AMS1117 3.3 V output. Never connect it to 5 V. |

**R307 fingerprint sensor.** Use the R307's own pin labels and the datasheet, not the wire colours: colours vary between batches.
| R307 pin | Name | Connects to |
|---|---|---|
| 1 | VCC (4.2–6 V) | +5 V, with a ~100 µF electrolytic to GND right at the connector (+ to 5 V) |
| 2 | GND | GND |
| 3 | TXD | SN74LS245 pin 2 (A1) |
| 4 | RXD | divider from PIC pin 25 |
| 5 | TOUCH | leave unconnected (the firmware doesn't use it) |
| 6 | 3.3V (touch-detect supply) | AMS1117 3.3 V output |

**Power**
| Item | Connects to |
|---|---|
| +5 V supply | PIC pins 11 + 32, LS245 pin 20, R307 pin 1, AMS1117 IN, the pull-ups, MCLR's 10 kΩ |
| AMS1117 3.3 V output | RC522 3.3V, R307 pin 6 |
| GND (common to everything) | PIC pins 12 + 31, LS245 pin 10, RC522 GND, R307 pin 2, AMS1117 GND, the LED cathodes, the buttons, and Board 2's GND |
| Bulk capacitor | one 10–100 µF electrolytic where 5 V enters Board 1 |

**Board 1 ↔ Board 2**
| Board 1 | Board 2 | Note |
|---|---|---|
| Pin 30 (RD7) | Pin 26 (RC7/RX) | One-way link, 9600 baud |
| GND | GND | Required. Without a shared ground, the link doesn't work. |

### Board 1 bring-up
Do these in order, with the modules unplugged until the step that needs them. Stop at the first failure.
1. **Power only, PIC and modules out:** 5 V at LS245 pin 20, 0 V at pin 10, 3.3 V at the AMS1117 output, pin 1 (DIR) = 5 V, pin 19 (/OE) = 0 V.
2. **LS245 outputs with the inputs grounded:** B1 (pin 18) and B2 (pin 17) read about 0.2–0.5 V (driven low).
3. **Pull-up check:** temporarily connect A1 to 3.3 V. B1 must read **≥ 4.2 V** (without the pull-up it would read about 3.4 V, which is why the pull-up is there). Repeat for A2/B2.
4. **Dividers:** with the PIC in and a test program driving RC3, RC5, RC6, RB0 and RB1 high (or just bridge each divider top to 5 V), every module-side node reads **2.9–3.1 V**.
5. **Plug in the R307:** idle, B1/RC7 reads ≥ 4.2 V (the R307 TX idles high).
6. **Plug in the RC522 and run the Board 1 firmware:** an RC522 that answers its version register (0x91 or 0x92; otherwise Board 2 shows BOARD 1 ERROR / Card reader), and a card read in ENROL mode, prove the SPI path. A fingerprint enrol proves the UART path.
7. Write what you measured into the table below. Fill in only what was actually measured.

### Board 1 measured levels
| Point | Expected | Measured | Date / who |
|---|---|---|---|
| LS245 pin 20 (VCC) | 4.75–5.25 V | | |
| AMS1117 output | 3.2–3.4 V | | |
| B1 (pin 18), A1 grounded | 0.2–0.5 V | | |
| B1 (pin 18), A1 at 3.3 V | ≥ 4.2 V | | |
| B2 (pin 17), A2 at 3.3 V | ≥ 4.2 V | | |
| RC522 SCK / MOSI / SDA / RST node, PIC pin high | 2.9–3.1 V | | |
| R307 RXD node, RC6 high | 2.9–3.1 V | | |
| RC7 with R307 idle | ≥ 4.2 V | | |

Power: give the servos (Board 2) their own 5 V ≥ 1 A with 470–1000 µF, with GND shared.

## 3. How it works
1. A car stops under a gate beam, and that lane's HC-SR04 sees it. The LCD shows "ENTRY: scan card" or "EXIT: scan card".
2. The driver puts a finger (user) or taps a card (guest) at the median kiosk. Board 1 sends the ID: 1–8 for fingerprint users, 9–12 for guest cards.
3. Board 2 opens **the lane that has a car waiting**. If both lanes have one, the car that arrived first is served.
   - **Entry:** if there are free spots, the arm opens. The LCD shows "WELCOME! / name" (guests: "Guest 1"–"Guest 4"), the user's own voice clip plays (guests: the generic welcome 0001), and the event is logged.
   - If the lot is full: "PARKING FULL!", track 100, logged.
   - **Exit:** the arm opens, "GOODBYE! / name", track 101, logged.
4. The arm closes **1.5 s after the beam sees no car**, so it never closes on a car.
5. Unknown card or finger: "ACCESS DENIED", track 2, logged. For an unknown card the LCD then shows its **UID**, which you can copy into `users_seed.h` (optional hard-coded guest cards).
6. Idle screen: `SMART PARKING / FREE: 05  14:32`. "Free" counts cars that were let in but have not parked yet, so two cars never get the last spot.
7. **LOG button (Board 2):** shows the newest event; each press goes back one more. It leaves the log after 5 s.

## 4. Adding users (decision 4 Dec 2026)
Two kinds: **fingerprint users = IDs 1–8** (have names) and **guest cards = IDs 9–12** (no names). A user has a finger OR a card, not both.
- **ENROL** (one press, yellow LED on): Board 2 shows "ADD USER/GUEST · Card or finger".
  - **Tap a card** → saved as the next free guest (Guest 1–4). A card already stored → "Card already in". 5th guest → "Guests full (4)".
  - **Place a finger** → remove → same finger again → saved as the next free user (1–8, R307 slot = ID). A finger that already belongs to someone → "Finger used". 9th → "Users full (8)".
  - Nothing within ~10–15 s → "Timeout", back to normal.
- **DELETE** (one press): tap the guest's card, or place the user's finger → that one is deleted (the finger also from the R307). Unknown → "Unknown card" / "Unknown finger".
- **Hold ENROL + DELETE for 3 s:** deletes everyone, including all fingerprints.
- **Names:** edit `board2/users_table.h`. Lines 1–8 = fingerprint users in the order you will enrol them (first finger = ID 1). Lines 9–12 stay "Guest 1"–"Guest 4".
- **Optional hard-coded guest cards:** tap the card while unregistered, copy the UID shown on the LCD into `board1/users_seed.h`, rebuild Board 1.

## 5. SD card (DFPlayer)
Create an `MP3` folder at the root of the FAT32 card. Both XC8 and mikroC send command `0x12` to select the four-digit filename.

| File | When |
|---|---|
| `/MP3/0002.mp3` | access denied |
| `/MP3/0001.mp3` | generic welcome (all guests) |
| `/MP3/0011.mp3` … `/MP3/0018.mp3` | personal welcome of fingerprint user 1 … 8 (user n = 10 + n) |
| `/MP3/0100.mp3` | parking full |
| `/MP3/0101.mp3` | goodbye |

## 6. Calibrate on the real hardware
| What | Where | Default |
|---|---|---|
| Servo closed / open pulse | `board2/servo.h` `CLOSED_US`, `OPEN_US` | 1443 / 2000 µs (from Proteus) |
| FC-51 polarity | `board2/ir_spots.h` `CAR_PRESENT` | 0 (LOW = car) |
| Car detection margin | `board2/main.c` `SONAR_MARGIN_MM` | 15 mm below the empty-floor reading |
| Volume | `board2/main.c` `DF_VOLUME` | 20 (0..30) |

The HC-SR04s measure the **empty floor at power-up**, so start Board 2 with no cars under the beams.

## 7. Link (`common/link_protocol.h`)
- 9600 8N1, one way.
- Frame: `0xAA type arg check`, where `check = type ^ arg ^ 0x55`.
- Types:
  - `A` auth (ID)
  - `D` denied, followed by `'0'..'3'` = the unknown UID bytes
  - `S` admin prompt
  - `N` saved
  - `X` deleted
  - `E` error
  - `H` hello

## 8. Memory used
| Where | Contents |
|---|---|
| Board 1 EEPROM | 0x00–0x07: used-flag of finger user 1–8 (R307 slot = ID); 0x10–0x23: guest 1–4 = flag + UID[4] |
| Board 2 EEPROM | 0x00–0x02 log index; 0x11–0x1C inside/outside of IDs 1–12 |
| AT24C256 | 4096 events × 8 B: day, h, m, s, event, user, free, 0x5A |

## 8b. Call-stack budget (important on the PIC16F877A)
The PIC16F877A has eight hardware return addresses. The linked XC8 4.00 listings give the same worst paths at `-O0` and `-O2`, including compiler helpers and flash-table calls. Startup jumps to `main`.

| Board | One deepest foreground path from `main` | Foreground | Interrupt | Total |
|---|---|---:|---:|---:|
| 1 | `AddUser_Mode → FP_Enroll → ep_fp_capture → ep_fp_touch → ep_fp_exec → ep_fp_flush` | 6 | 0 | 6/8 |
| 2 | `LCD_ShowNormalStatus → LCD_ShowParkingFull → LCD_ShowMessage → lcd_line → Lcd_Chr_Cp → ep_lcd_byte` | 6 | 1 | 7/8 |

Board 2 uses one return address on interrupt entry. The servo, software clock and link RX paths in the ISR issue zero calls.

## 9. Verification status

| XC8 4.00 firmware | Flash words at `-O0` / `-O2` (8192 available) | RAM bytes at `-O0` / `-O2` (368 available) |
|---|---:|---:|
| Board 1 | 3982 / 3350 | 98 / 98 |
| Board 2 | 7914 / 6904 | 233 / 233 |

- Both boards linked at both optimization levels with zero warnings and `-Werror=1393`. EasyPIC's `tools/xc8_usage.py --function _main` reads the linked `.lst` and `.map` files. Use `--function _isr` on Board 2 to check the interrupt path.
- `make -C SmartParking-XC8/tests` from the repository root passed **24/24** Board 1 and **26/26** Board 2 host checks. Board 1 uses fake readers and PIC EEPROM for enrol/delete. Board 2 exercises gate decisions, named guest/user audio frames, link recovery, aligned servo pulses and the software clock.
- The unchanged mikroC host suites passed **22/22** on Board 1 and **54/54** on Board 2.
- ⏳ **Board 1 level shifting** (SN74LS245N up + 2.2k/3.3k dividers down) is designed, **not yet measured** on the real board. See "Board 1 bring-up" in section 2.
- ⏳ Not yet run on hardware or SimulIDE. Test each part on its own first: LCD, servo, one HC-SR04, link, then everything together.
