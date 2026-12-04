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
         dfplayer.h         Role 9      DF_Init DF_PlayTrack DF_Task DF_SetVolume
         ultrasonic.h       NEW         HC-SR04: Sonar_Update carAtEntry carAtExit
         soft_clock.h       NEW         Clock_Get (ticks with the servo frames)
         logbook.h          NEW         AT24C256: Log_Write Log_Read
         link_rx.h          NEW         Link_Poll (UART RX interrupt)
         users_table.h      NEW         names, User_IsInside / User_SetInside
tests/                      host logic tests (gcc): make -C tests
```

## 1. Build (MPLAB X on the Mac)
Do this once per board:
1. Create a new project: Standalone, device **PIC16F877A**, XC8 v4.00, Tool: none. Name it e.g. `Board1.X`.
2. Add `board1/main.c` as the **only** source file. The `.h` files are included by `main.c`.
3. Go to Project Properties → XC8 Compiler → Preprocessing and messages → **Include directories** and add:
   - `~/MPLABXProjects/EasyPIC-XC8/include`
   - this `board1` folder
4. Build. The hex is in `dist/default/production/`. Program it with the K150:
   - Windows: MicroBrn.
   - Mac: `picpro program -p /dev/tty.usbserial-XXXX -i Board1.X.production.hex -t 16F877A`

Repeat with `board2/main.c` for Board 2.

Notes:
- **Don't** write `#pragma config`. EasyPIC sets HS oscillator, WDT off, LVP off and PWRT on from `_XTAL_FREQ`.
- You need **EasyPIC-XC8 v0.4.0** or later, which adds EEPROM, SPI, I2C and Soft UART.

## 2. Pin maps
### Board 1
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

### Level shifting (the RC522 and R307 are 3.3 V parts)
| Line | Fix |
|---|---|
| PIC → RC522: SCK, MOSI, SDA, RST | 1 kΩ + 2 kΩ divider each, or a shifter |
| RC522 MISO → RC4 | real shifter (BSS138/2N7000 or 74HCT125 on 5 V). RC4 needs ~4 V for a '1' |
| PIC RC6 → R307 RX | divider |
| R307 TX → RC7 | real shifter (same reason) |

Power: the RC522 at **3.3 V only**. Give the servos their own 5 V ≥ 1 A with 470–1000 µF, with GND shared.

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
FAT32, files in the root, named with 4 digits first:

| File | When |
|---|---|
| `0001.mp3` | generic welcome |
| `0002.mp3` | access denied |
| `0001.mp3` | generic welcome (all guests) |
| `0011.mp3` … `0018.mp3` | personal welcome of fingerprint user 1 … 8 (user n = 10 + n) |
| `0100.mp3` | parking full |
| `0101.mp3` | goodbye |

## 6. Calibrate on the real hardware
| What | Where | Default |
|---|---|---|
| Servo closed / open pulse | `board2/servo.h` `CLOSED_US`, `OPEN_US` | 1443 / 2000 µs (from Proteus) |
| FC-51 polarity | `board2/ir_spots.h` `CAR_PRESENT` | 0 (LOW = car) |
| Car detection margin | `board2/ultrasonic.h` `SONAR_MARGIN_MM` | 15 mm below the empty-floor reading |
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
The PIC16 return stack is only **8 levels** and it overflows silently (the program jumps to a wrong address). The code is laid out to stay inside it, with one level spare for XC8's hidden `*` / `/` helper calls:

| Board | Deepest chain | Interrupt | Total |
|---|---|---|---|
| 1 | 7: `main -> AddUser_Mode -> FP_Enroll -> fp_wait_remove -> fp_gen_img -> fp_command -> fp_flush -> UART1_Read` | none | 7 / 8 |
| 2 | 6: `main -> on_auth -> LCD_ShowCarExiting -> LCD_ShowMessage -> Lcd_Chr_Cp -> ep_lcd_byte -> ep_lcd_nibble` | 1 (servo, clock and link RX are macros) | 7 / 8 |

If you add code: don't call the admin modes or `on_auth` from deeper inside helpers, don't call functions from the ISR, and don't wrap `LCD_ShowMessage` in another layer. After every XC8 build, check the output has **no warning (1393) "possible hardware stack overflow"**.

## 9. Verification status
- ✅ **Host logic tests** (gcc + EasyPIC mock), `make -C tests`:
  - Board 1: 24/24 (guest cards + fingerprint users: add/known/full/timeout, delete by card or finger, clear all, with fake R307/RC522).
  - Board 2: 26/26 (incl. guest names + generic voice); (servo frame timing in timer ticks, clock rollover, gate state machine, arm never closes on a car, transit, full lot, first-come lane choice, link parser resync, DFPlayer frame bytes match the teammate's verified frame, sonar maths).
- ✅ Both `main.c` compile cleanly with gcc `-Wall -Wextra` against the EasyPIC headers.
- ⏳ **Not yet built with XC8.** Build both projects in MPLAB X and run `bash tools/mac_verify.sh` in EasyPIC-XC8. Report any warning or error.
- ⏳ Not yet run on hardware or SimulIDE. Test each part on its own first: LCD, servo, one HC-SR04, link, then everything together.
