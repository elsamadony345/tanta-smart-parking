# Smart Parking – Project Brief (source of truth)

Owner/integrator: Mohamed (team lead, 11-person embedded-systems course team, Tanta University).
Last updated: 3 Dec 2026. Anything not stated here: mark it as an ASSUMPTION in your output, do not invent it as fact.

## 1. System overview

A smart parking lot built on **two PIC16F877A boards at 20 MHz**, inside a 3D-printed Hot Wheels (1:64) model.

- **Board 1 / PIC1 – authentication.** RC522 RFID reader + R307 fingerprint sensor. Recognises a user by card OR finger and sends the 1-byte user ID to Board 2. Has ENROL / DELETE buttons and 3 status LEDs.
- **Board 2 / PIC2 – gates and lot.** 8 IR spot sensors (FC-51), 2 HC-SR04 gate sensors (entry lane, exit lane), 16x2 LCD, 2 SG90 servos (barrier arms), DFPlayer Mini (voice), AT24C256 I2C EEPROM (entry/exit log), software clock, log button.
- **Link:** one-way PIC1 → PIC2. PIC1 RD7 (software UART TX) → PIC2 RC7 (hardware RX), 9600 baud, **common GND**.
- **Shared kiosk:** RFID kiosk + R307 tower sit in the median between the entry and exit lanes; users scan both in and out.

### Team decisions (final)
- A. PIC2 decides entry vs exit from which lane's HC-SR04 sees a car. PIC1 only sends WHO.
- B. Gate car detection = HC-SR04 (not IR).
- C. PIC1 stores only what recognises a user (card UID + finger ID). Names, voices, inside/outside, free spots and the log live on PIC2.
- D. Registration = hard-coded team cards (users_seed.h) + ENROL button on PIC1, with prompts shown on PIC2's LCD via the link.
- Free spots come from the IR spot sensors.

### Behaviour (Board 2)
- Car arrives under a lane's HC-SR04 → LCD "Scan card/finger".
- Auth received: **Entry** → if no free spot: LCD "Parking full" + voice 0100 + log 'F'. Else open entry arm, LCD "Welcome <name>", voice 0010+id, mark inside, log 'I'.
  **Exit** → open exit arm, LCD "Goodbye", voice 0101, mark outside, log 'O'.
- Denied → LCD shows denied (+ unknown card UID), voice 0002.
- Arm closes 1.5 s after the beam sees no car (never closes on a car). Messages hold 3 s, then idle screen "SMART PARKING / FREE: n hh:mm".
- RB4 button scrolls the log on the LCD.
- Link frame: `0xAA | type | arg | check` with check = type ^ arg ^ 0x55. Types: 'A' auth, 'D' denied, 'S' status prompts, 'N' saved, 'X' deleted, 'E' error, 'H' hello.

## 2. Microcontroller pinout reference (PIC16F877A, 40-pin DIP)

| Pin | Name | Pin | Name |
|---|---|---|---|
| 1 | MCLR/VPP | 40 | RB7/PGD |
| 2 | RA0 | 39 | RB6/PGC |
| 3 | RA1 | 38 | RB5 |
| 4 | RA2 | 37 | RB4 |
| 5 | RA3 | 36 | RB3/PGM |
| 6 | RA4 (open-drain) | 35 | RB2 |
| 7 | RA5 | 34 | RB1 |
| 8 | RE0 | 33 | RB0/INT |
| 9 | RE1 | 32 | VDD |
| 10 | RE2 | 31 | VSS |
| 11 | VDD | 30 | RD7 |
| 12 | VSS | 29 | RD6 |
| 13 | OSC1 | 28 | RD5 |
| 14 | OSC2 | 27 | RD4 |
| 15 | RC0 | 26 | RC7/RX |
| 16 | RC1 | 25 | RC6/TX |
| 17 | RC2/CCP1 | 24 | RC5/SDO |
| 18 | RC3/SCK/SCL | 23 | RC4/SDI/SDA |
| 19 | RD0 | 22 | RD3 |
| 20 | RD1 | 21 | RD2 |

### Minimum system (identical on BOTH boards)
- VDD pins 11 and 32 → +5 V; VSS pins 12 and 31 → GND. 100 nF ceramic across 11–12 and across 32–31, as close as possible.
- 20 MHz crystal between pins 13 and 14; 22 pF from each crystal pin to GND.
- MCLR (pin 1): 10 kΩ to +5 V (and to ICSP VPP). Optional reset push-button MCLR→GND.
- ICSP header (5 pins) for the K150: VPP=MCLR(1), VDD, GND, PGD=RB7(40), PGC=RB6(39). LVP is off, so RB3 is normal I/O. Keep RB6/RB7 free.
- 47–100 µF electrolytic across each breadboard's 5 V rail.

## 3. Power plan (ASSUMPTIONS – confirm with Mohamed)
- Logic 5 V: regulated 5 V ≥2 A supply (or LM2596 buck from 9–12 V) feeding both breadboards' 5 V rails.
- Servos: **separate** 5 V ≥1 A supply + 470–1000 µF capacitor at the servo rail. GND of all supplies tied together.
- 3.3 V for RC522: AMS1117-3.3 regulator module (800 mA) from the 5 V rail (on Board 1). Chosen 4 Dec 2026 (see docs/bom.md). It also feeds R307 pin 6 (touch-detect supply only); the R307 itself (pin 1) runs from 5 V.
- All grounds common (Board 1, Board 2, servo supply).

## 4. Full netlist – Board 1 (PIC1, authentication)

| From (module pin) | Via | To (PIC1 pin) | Notes |
|---|---|---|---|
| RC522 3.3V | — | 3.3 V rail | NOT 5 V |
| RC522 GND | — | GND | |
| RC522 SDA (SS/CS) | divider 2.2 kΩ (from PIC) / 3.3 kΩ to GND | RB0 (33) | PIC→RC522, 5 V→3.0 V |
| RC522 RST | divider 2.2k/3.3k | RB1 (34) | |
| RC522 SCK | divider 2.2k/3.3k | RC3 (18) | SPI clock Fosc/64 = 312 kHz (conservative for first bring-up) |
| RC522 MOSI | divider 2.2k/3.3k | RC5/SDO (24) | |
| RC522 MISO | SN74LS245N A2 (pin 3) → B2 (pin 17) + 2.2 kΩ pull-up to 5 V | RC4/SDI (23) | RC4 is a Schmitt input, needs ~4 V; LS245 VOH alone is only 2.4–3.4 V |
| RC522 IRQ | — | not connected | |
| R307 VCC (5V) | — | 5 V rail | |
| R307 GND | — | GND | |
| R307 RXD (pin 4) | divider 2.2k/3.3k | RC6/TX (25) | 57600 baud |
| R307 TXD (pin 3) | SN74LS245N A1 (pin 2) → B1 (pin 18) + 2.2 kΩ pull-up to 5 V | RC7/RX (26) | RC7 is a Schmitt input, needs ~4 V |
| R307 pin 5 TOUCH | — | not connected | firmware polls with GenImg |
| R307 pin 6 3.3V (touch-detect supply only) | — | AMS1117 3.3 V rail | not the main supply |
| SN74LS245N power/control | — | pin 20 VCC = 5 V (+100 nF), pin 10 GND, pin 19 /OE = GND, pin 1 DIR = 5 V (A→B) | unused A3–A8 (pins 4–9) to GND, B3–B8 (pins 11–16) open. Must run at 5 V (4.75–5.25 V) |
| ENROL button | button to GND | RB2 (35) | internal pull-ups |
| DELETE button | button to GND | RB4 (37) | hold both 3 s = clear all |
| Green LED | 330 Ω to GND | RD0 (19) | |
| Red LED | 330 Ω to GND | RD1 (20) | |
| Yellow LED (admin) | 330 Ω to GND | RD2 (21) | |
| **Link TX wire** | — | RD7 (30) → Board 2 RC7 (26) | + a GND wire between boards |

## 5. Full netlist – Board 2 (PIC2, gates and lot)

| From (module pin) | Via | To (PIC2 pin) | Notes |
|---|---|---|---|
| FC-51 #1..#8 OUT | — | RD0..RD7 (19,20,21,22,27,28,29,30) | LOW = car. VCC 5 V, GND |
| Servo entry signal (orange) | — | RC2 (17) | brown GND, red = servo 5 V supply |
| Servo exit signal (orange) | — | RC1 (16) | |
| DFPlayer RX (pin 2) | 1 kΩ series | RC6/TX (25) | 9600 |
| DFPlayer VCC (pin 1) / GND (pin 7) | — | 5 V / GND | |
| DFPlayer SPK_1 (6) / SPK_2 (8) | — | speaker 4–8 Ω, ≤3 W | DF TX not connected |
| **Link RX** | — | RC7/RX (26) ← Board 1 RD7 | same UART as DFPlayer, both 9600 |
| AT24C256 SCL | 4.7 kΩ pull-up to 5 V | RC3/SCL (18) | address 0x50: A0–A2 = GND, WP = GND |
| AT24C256 SDA | 4.7 kΩ pull-up to 5 V | RC4/SDA (23) | (many modules already have pull-ups) |
| LCD RS (4) | — | RE0 (8) | ADCON1 = 0x06 (PORTA/E digital) |
| LCD E (6) | — | RE1 (9) | |
| LCD D4..D7 (11–14) | — | RA0..RA3 (2–5) | 4-bit mode |
| LCD VSS (1), RW (5), K (16) | — | GND | |
| LCD VDD (2) | — | 5 V | |
| LCD V0 (3) | 10 kΩ pot wiper (ends 5 V/GND) | — | contrast |
| LCD A (15) | 220 Ω | 5 V | backlight |
| HC-SR04 entry TRIG / ECHO | — | RB0 (33) / RB1 (34) | VCC 5 V, GND |
| HC-SR04 exit TRIG / ECHO | — | RB2 (35) / RB3 (36) | |
| Log button | button to GND | RB4 (37) | pull-ups on |
| Free pins | — | RB5, RC0, RC5, RE2, RA5 | |

## 6. Physical layout (3D-printed model, already designed)
Assembled 384 × 366 × ~89 mm, T-shaped footprint. Parts: 01 hall left 198.5×186×23; 02 hall right 192×186×77 (LCD built into raised right front wall); 03 gate tile 168×186.5×3; 04 gate unit ×2 66×40×79 (hold HC-SR04 + SG90); 05 barrier arm ×2 68.5×14×3; 06 RFID kiosk 31×44.4×87.4; 07 R307 slide-in tower 28×30×49.5. Median order: R307 tower on the street side, RFID kiosk behind it, between entry and exit lanes. 8 parking spots each with an FC-51 looking down/at the car. Breadboards sit under/behind the model; sensors connect by jumper wires through a cable tray.

## 7. Breadboard plan and physical placement
- Planned: **2 × 830-point breadboards, one per board** (actual count NOT RECORDED – mark as assumption). Board 1 breadboard: PIC1 + crystal + ICSP + AMS1117-3.3 + level shifting (SN74LS245N + 2 × 2.2k pull-ups up; 5 × 2.2k/3.3k dividers down) + 2 buttons + 3 LEDs. Board 2 breadboard: PIC2 + crystal + ICSP + LCD pot/header + AT24C256 + DFPlayer + log button + power distribution for 8 FC-51, 2 HC-SR04, 2 servos (servo supply rail separate). A small extra breadboard/strip for sensor power distribution is allowed if it does not fit – label as assumption.
- **Placement next to the 3D-printed model (decided):** electronics sit BESIDE the model at its two empty FRONT corners, not under the hall. **Board 1 front-LEFT, next to the RFID kiosk. Board 2 front-RIGHT, under the LCD wall, beside the exit gate; speaker next to it.**
- Cable routes: gate HC-SR04 + servo cables go down a shaft inside each gate unit's servo pillar, through a hole in the gate tile into 2.5 mm channels under the gate tile. Kiosk/R307 cables drop into the underside spine channel to Board 1. IR sensor cables leave the open sensor bays on the hall's outer sides and clip into hooks on a 10 mm tray strip along each outer edge. LCD cables run along the inside of the raised wall, then down at the right corner. Longest runs ~40–50 cm (left-row IRs → Board 2).
- **Real 3D model files exist:** garage/export/smart_parking.obj (+ .mtl, .fbx, .blend), garage/asm/*.stl (assembled-position parts: Hall_Left, Hall_Right, Gate_Tile, Gate_Unit_Entry/Exit, Barrier_Arm_Entry/Exit, RFID_Kiosk, Fingerprint_Tower), garage/stl/*.stl (print orientation). Units mm. Use garage/asm or the OBJ for scenes. NOTE: garage/README.txt and garage/smart-parking-schematics.pdf electrical sheets use an OLD pin map – ignore their pins; this brief wins.
- Wire colour convention: red 5 V, orange 3.3 V, black GND, yellow signal in to PIC, green signal out of PIC, blue SPI/I2C, white UART, purple servo signal.

## 8. Build order (step-by-step source)
Hardware bring-up first, then the firmware bring-up order from the original integrator plan ("LCD, servo, one HC-SR04, link, then everything together").
0. Prep: BOM check, datasheets (Drive "Samadony Embedded Systems Project" + ./datasheets), tools: MPLAB X 6.35 + XC8 4.00, EasyPIC-XC8 v0.4.0, K150 programmer on the Mac (`~/picpro-env/bin/picpro program -p /dev/cu.usbserial-110 -t 16F877A -i FILE.hex`, verified working: firmware 3, protocol P18A).
1. Build both firmware projects in MPLAB X/XC8. Pass: no errors and no warning 1393 ("possible hardware stack overflow"); note program/RAM use.
2. Power rails: 5 V logic, separate servo 5 V + 470–1000 µF, AMS1117-3.3 for the RC522, common GND, bulk caps.
3. Board 1 and Board 2 minimum systems (PIC, 20 MHz crystal + 22 pF, 100 nF, 10 k MCLR, ICSP) → flash with K150, blink test. Config word 0x3F72 (HS, WDT off, PWRTE on, BOR on, LVP off).
4. Board 2 LCD only. Pass: "SMART PARKING / Starting..." appears; adjust contrast pot.
5. Servo on RC2 with its separate supply. Pass: steady arm; calibrate CLOSED_US (~1443) / OPEN_US (~2000). Then exit servo on RC1.
6. One HC-SR04 (entry, RB0/RB1), boot with an empty lane (floor calibration). Pass: "ENTRY: scan card / or fingerprint" appears with a car, disappears after it leaves. Then the exit sensor (RB2/RB3).
7. FC-51 ×8 on RD0–RD7, tune each pot with the real toy cars. Pass: free count drops when a car parks; fix CAR_PRESENT if inverted.
8. Board 1: LEDs, buttons, RC522 (2.2k/3.3k dividers on SCK/MOSI/SDA/RST, LS245 + pull-up on MISO), link wire RD7 → RC7 + GND. Pass: unknown card → "ACCESS DENIED" + "UID xx xx xx xx" on Board 2; copy UIDs into users_seed.h.
9. R307 (2.2k/3.3k divider on RX, LS245 + pull-up on TX). ENROL a card + finger. Pass: "USER SAVED"; card and finger both open the gate.
10. DFPlayer + microSD + speaker. Pass: the right clip plays. XC8 and mikroC select numbered files with command 0x12, starting at /MP3/0001.mp3. Files: 0001 welcome, 0002 denied, 0011–0018 fingerprint user greetings (10+ID), 0100 full, 0101 goodbye.
11. AT24C256 + 4.7 k pull-ups. Pass: the log button (RB4) shows entries with times.
12. Fill users_seed.h (UIDs) and users_table.h (names ≤10 chars); record voice clips.
13. Mount into the 3D model (placement and cable routes in section 7).
14. Full system test, three clean runs in a row: entry OK, exit OK, denied card, denied finger, lot full, arm never closes on a car, log scroll, power-cycle keeps users.

## 9. Known status / risks
- The XC8 firmware passed 24/24 and 26/26 host checks and built at -O0 and -O2 with zero warnings. Physical testing of these images is pending. The current stack and resource measurements are in SmartParking-XC8/README.md. Files: board1/{main.c,fingerprint.h,rfid.h,user_records.h,link_tx.h,users_seed.h}, board2/{main.c,servo.h,soft_clock.h,ultrasonic.h,ir_spots.h,dfplayer.h,link_rx.h,lcd_display.h,users_table.h,logbook.h}.
- Level shifting DECIDED 4 Dec 2026: SN74LS245N up (R307 TX → RC7, RC522 MISO → RC4, each with a 2.2 kΩ pull-up to 5 V) and 2.2k/3.3k dividers down (SCK, MOSI, SDA, RST, R307 RX). Designed, not yet measured; bring-up steps in SmartParking-XC8/README.md. The garage drawings still need this redraw.
- SPI (Board 1) and I2C (Board 2) both use the MSSP; each board uses only one, so OK.
- Datasheets are in ./datasheets/<module>/.

### Electrical review fixes (from the 3D wiring check, 4 Dec 2026)
1. **SPI speed: DONE.** Board 1 uses `_SPI_MASTER_OSC_DIV64` (312 kHz) in both builds. It was first chosen for a BSS138 shifter; with the SN74LS245N + 2.2k pull-up it is kept as a conservative speed for the first bring-up (DIV16 would be electrically fine but is not tested).
2. **MCLR needs a 1N4148 diode** in series with the 10 kΩ pull-up (+5 V → anode, cathode → 10 kΩ → MCLR) so the K150's ~13 V VPP doesn't back-feed the 5 V rail during in-circuit programming. If the PIC is always pulled and flashed in the K150 ZIF socket, it isn't needed.
3. **DFPlayer needs a 220–470 µF electrolytic across its VCC/GND**, right at the module. It draws current spikes when audio starts, which can reset the PIC or cause pops.
