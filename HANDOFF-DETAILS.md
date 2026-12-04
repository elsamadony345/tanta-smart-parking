# Smart Parking: handoff details (Parts 2–6)

Written 3 Dec 2026, 20:30 Cairo time, from the code and files as they are right now. Every fact below was read from the files in this zip or from earlier notes. Where something was never decided or never recorded, it says **NOT WRITTEN** or **NOT RECORDED**.

**Where things already are on the Mac.** These were written there earlier today:
- `~/Desktop/section/embedded systems/SmartParking-XC8/`: every file except `tests/Makefile`, which macOS refused as "protected". It is in this zip.
- `~/MPLABXProjects/EasyPIC-XC8/`: all v0.4.0 files listed in Part 1.
- `~/Desktop/section/embedded systems/MyProject.hex`: the mikroC servo-test hex, flashed and verified with picpro tonight.

---

## PART 2: Status of each file

**Test results so far:**
- **Host tests:** `make -C SmartParking-XC8/tests` gives Board 1 10/10 and Board 2 22/22. The EasyPIC host tests give 66/66.
- **gcc check:** both `main.c` files compile with gcc `-Wall -Wextra`, warning-free.
- **Not done yet for any file:** an XC8 build and a hardware test.

### SmartParking-XC8

| File | Status | gcc-checked | Known bugs / TODOs |
|---|---|---|---|
| common/link_protocol.h | done | yes | none |
| board1/main.c | done | yes | RC522 is checked only once at boot (`rfid_ok`); no retry if it fails |
| board1/fingerprint.h | done | yes | none known |
| board1/rfid.h | done | yes | none known |
| board1/link_tx.h | done | yes | Soft UART timing assumes 12 cycles of overhead per bit; check on a scope or terminal |
| board1/user_records.h | done | yes | Stray comment "Role 2: 1 + uid…" above the ENROL_* defines (cosmetic). After "clear all", seeds come back only on the next power-up |
| board1/users_seed.h | done (template) | yes | **TODO:** real card UIDs. An all-zero line is skipped, so later lines get lower IDs than their position (IDs come from `User_NextFree`) |
| board2/main.c | done | yes | none known |
| board2/servo.h | done | yes | **TODO:** calibrate `CLOSED_US` 1443 / `OPEN_US` 2000 on the real servos |
| board2/soft_clock.h | done | yes | The clock starts at the **compile time** (`__TIME__`) on every power-up, day 0; there is no RTC |
| board2/ultrasonic.h | done | yes | **TODO:** check the 15 mm margin with real cars |
| board2/ir_spots.h | done | yes | **TODO:** check the `CAR_PRESENT` polarity (0 = FC-51 output LOW when a car is there) |
| board2/dfplayer.h | done | yes | **Probable bug:** it plays with command **0x03**, which picks the Nth file by its order on the card, not by its name. Tracks 100/101 would need 101 files. Fix: send command **0x12** and put the files in a folder `/MP3/` named `0001.mp3`… Not changed yet |
| board2/link_rx.h | done | yes | none known |
| board2/users_table.h | done (template) | yes | **TODO:** real names (max 10 chars). The header comment says inside flags use EEPROM 0x10..0x24; the real range is **0x11..0x24** (0x10 is unused) |
| board2/logbook.h | done | yes | none known |
| board2/lcd_display.h | done | yes | "Same finger again" is 17 characters, so the LCD shows "Same finger agai". `LCD_ShowGateOpening()` is never called (kept because it was a teammate's function) |
| tests/* | done | n/a | |
| README.md | done | n/a | |

**The four Board 2 files listed as in progress in the brief are finished:** `lcd_display.h`, `users_table.h`, `logbook.h` and `main.c`. All that is missing is the TODO data above (names, UIDs, calibration values).

**Call-stack fix made after the brief.** The PIC16 stack is only 8 levels deep. Measured worst cases now:
- Board 1: 7 of 8.
- Board 2: 6 in main + 1 for the interrupt = 7 of 8.

To get there, the servo, clock and link-RX interrupt code became macros, the button modes run from `main`, and `on_auth` is called straight from the main loop. **After the XC8 build, check there is no warning (1393) "possible hardware stack overflow".**

### EasyPIC-XC8 v0.4.0 (changed files)

| File | Status | Checked | Notes |
|---|---|---|---|
| include/easypic/eeprom.h, spi.h, i2c.h, soft_uart.h | done | host tests + gcc | `SPI1_Write` and the I2C idle wait were flattened (one less stack level), logged in CHANGELOG |
| include/EasyPIC.h, docs, README, CHANGELOG | done | n/a | |
| tests/compile/t_comm_modules.c, xfail_i2c_bad_clock.c, xfail_soft_uart_baud_mismatch.c | done | gcc syntax only | Run `bash tools/mac_verify.sh` (needs XC8) |
| tests/host/* | done | 66/66 | |

### 3D model

| File | Status | Notes |
|---|---|---|
| garage/gen_garage.py (+ helpers) | done | Needs `pip install manifold3d trimesh` |
| garage/stl/*.stl | done | Printable parts |
| garage/smart-parking-schematics.pdf | done, **partly STALE** | Its electrical sheets use an **old pin map** (IR on RB0–RB7, LCD on PORTD, sonar echo on RA0/RA1, servos RC1 = entry / RC2 = exit, SPI Fosc/64). The firmware pin map in Part 3 replaces it. The mechanical sheets are current |
| garage/README.txt | done, **partly STALE** | Says the spots go to "RB0..RB7" (real: RD0..RD7) and prints at 10 % infill, 2 walls, ~286 g. The later decision was **20 % infill, 3 walls, 4 top/bottom, ~300 g** |
| garage/smart-parking-part-dimensions.xlsx | done | |

---

## PART 3: Design details

### 1. Servo driver (board2/servo.h)
- **Timing:** both 1–2 ms pulses are timed by **Timer1 interrupts**. The ISR sets and clears the pins (RC2 entry, RC1 exit) itself. There is no CCP compare and no software delay inside the ISR.
- **Timer1:** `T1CON = 0x01` (Fosc/4, prescaler **1:1**, 0.2 µs per tick). Each reload is `preload = 0 − ticks`, written to TMR1H/TMR1L. Pulse widths are stored in ticks (µs × 5): CLOSED 1443 µs = 7215 ticks, OPEN 2000 µs = 10000 ticks.
- **Each 20 ms frame is 4 interrupts** (macro `servo_isr()`):

  | Stage | What it does | Timer loaded with |
  |---|---|---|
  | 4 (frame start) | Copy `entryPulse` / `exitPulse` into `frameEntry` / `frameExit`, both pins HIGH, `servoFrameStart = 1` | the shorter pulse |
  | 1 | Shorter pin LOW. If both pulses are equal, both pins go LOW and it jumps to stage 3 with a 10 ms wait | the difference |
  | 2 | Longer pin LOW | 10 ms (50000 ticks) |
  | 3 | (nothing to switch) | 10 ms − the longer pulse |

  Total = 20.000 ms exactly. The host test checks this: 100000 ticks per frame, pulses 2000 / 1443 µs.
- **Every 20 ms:** when `servoFrameStart` is set, the ISR also runs `Clock_Tick()` (frames++, then seconds, minutes, hours, day).
- **Start-up:** `Servo_Init` makes the first interrupt fire after ~100 µs (TMR1 = 0xFE0C).
- **Changing a pulse:** `entry_open/close`, `exit_open/close` turn GIE off, write the pulse, and turn GIE back on.

### 2. HC-SR04 (board2/ultrasonic.h)
- **Pins:** entry TRIG RB0 / ECHO RB1, exit TRIG RB2 / ECHO RB3.
- **Timer0:** `OPTION_REG = 0x03` (RBPU = 0 so the PORTB pull-ups are on, internal clock, prescaler **1:16**). One tick = **3.2 µs**. Overflows are counted from T0IF.
- **One reading:**
  1. A 10 µs trigger pulse.
  2. Wait for ECHO to go high. Timeout: 5 overflows ≈ 4.1 ms, which returns `SONAR_NONE` (0xFFFF).
  3. Time the high echo. Timeout: 8 overflows ≈ 6.6 ms (≈ 1.1 m), which also returns `SONAR_NONE`.
  4. Convert: `mm = ticks × 35 / 64` (3.2 µs × 0.1715 mm/µs).
- **Units:** millimetres.
- **Floor calibration** (`Sonar_Calibrate`, at boot, lanes must be empty): each sensor takes 5 readings, 60 ms apart, and the floor = the **largest** valid reading. If it never gets a valid reading, floor = 1000 mm.
- **Car present:** `reading != NONE && reading + 15 mm < floor`.
- **Filter:** `Sonar_Update()` runs every 3 frames (60 ms) and alternates between the two sensors, so each one is read every 120 ms.
  - It takes **2 readings in a row** that disagree with the current state to switch to "car".
  - It takes **3 in a row** to switch back to "no car".
  - Any reading that agrees with the current state resets the count.

### 3. Gate state machine (board2/main.c, one per lane)

**States:**

| State | Meaning |
|---|---|
| `G_IDLE` | No car, arm closed |
| `G_WAIT_AUTH` | A car is under the beam, waiting for a card or finger |
| `G_OPEN` | Arm open, waiting for the car to pass |

**Transitions:**
- **IDLE → WAIT_AUTH:** the sonar says "car". It stores `gSince = now`, shows `ENTRY: scan card` / `or fingerprint` (or `EXIT: scan card`), and holds that screen 3 s.
- **WAIT_AUTH → IDLE:** the car leaves without scanning. **There is no scan-wait timeout:** the lane waits as long as the car stays.
- **On a valid `'A'` (user ID):**
  - **Both lanes waiting:** the lane that has waited longer wins (oldest `gSince`).
  - **Only one waiting:** that lane.
  - **No lane waiting:** LCD shows `<name>` / `Drive to a gate` for 3 s, and nothing opens.
  - **Entry lane:**
    - `freeAvailable() = countFree() − carsInTransit`.
    - If that is 0: `PARKING FULL!` / `NO FREE SPACES`, track 100, log 'F'. The lane **stays in WAIT_AUTH**.
    - Otherwise: open the entry arm, `WELCOME!` / name, track 10+id, set the user inside, `carsInTransit++`, log 'I' with the free count → G_OPEN.
  - **Exit lane:** open the exit arm, `GOODBYE!` / name, track 101, set the user outside, log 'O' → G_OPEN.
- **G_OPEN:** every frame that sees the car updates `gLastCar`. When the car has been gone **1.5 s** (`CLOSE_AFTER` = 75 frames), the arm closes → G_IDLE. It never closes while the car is seen.
- **carsInTransit:** goes down by 1 each time the free count drops (a car parked). It resets to 0 if 60 s pass after the last entry (`TRANSIT_TIMEOUT`).
- **Message screens:** stay 3 s (`HOLD_MSG`). Then the idle screen comes back and refreshes once per second.
- **Denied (`'D'`):** `ACCESS DENIED` / `Unknown card` or `Unknown finger`, track 2, log 'D'. The lane state doesn't change.

### 4. Board 1 flows (board1/main.c, user_records.h)

**Main loop**, every ~20 ms plus the time the sensors take:
1. If the RC522 is OK and a card is read: **known** → `'A'` id + green LED 300 ms. **Unknown** → `'D'` 1, then the four UID messages, then the red LED.
2. If the R307 is OK, it asks it to identify a finger:
   - **Match in the list:** `'A'` id.
   - **Match in the R307 but not in the list, or no match:** `'D'` 2.
   - **Timeout or bad reply:** marks the R307 as missing and sends `'E'` 1.
3. **Buttons:** ENROL is RB2, DELETE is RB4. `Button()` debounces for 30 ms.
4. **R307 retry:** if it's missing, `fp_init()` runs again every 500 loops (~10 s).

**AddUser_Mode** (ENROL pressed and released; LED RD2 on during it):
1. **Card:** send `S` ST_ENROL_SCAN (1), then wait up to ~10 s for a card. No card → `S` ST_TIMEOUT (6), end.
2. **Which slot:**
   - Card already stored: `S` ST_REENROL (13), wait 1 s, and reuse that user's ID as the slot (this gives a seeded user their finger).
   - New card: slot = first free ID. None free → `S` ST_LIST_FULL (7), end.
3. **FP_Enroll(slot):**
   1. `S` ST_PLACE_FINGER (2), capture the first image (up to ~20 s). Fail → step 4.
   2. Search the library. If the finger is already stored in a **different** slot, wait for removal and return USED.
   3. `S` ST_REMOVE_FINGER (3), wait for the finger to come off.
   4. `S` ST_AGAIN (4), capture the second image.
   5. Merge the two images and store them in the slot, then wait for removal.
4. **Result:**
   - USED → `S` ST_FINGER_USED (10).
   - Any other failure → `S` ST_FAILED (5).
   - New card → `User_Add` (writes the record with the flag written **last**). Then send `N` id.

**DeleteUser_Mode** (DELETE pressed and released):
1. `S` ST_DELETE_SCAN (8), then wait ~10 s for a card. No card → `S` ST_TIMEOUT (6).
2. Known card: write flag 0xFF and delete that finger from the R307 (`fp_delete`), then send `X` id.
3. Unknown card: `S` ST_UNKNOWN_CARD (9).

**Clear all** (ENROL and DELETE held together **3 s**):
1. LED on, `S` ST_CLEARING (11).
2. Write flag 0xFF to all 20 records and empty the R307 library (`fp_delete_all`).
3. `S` ST_ALL_DELETED (12), then wait until both buttons are released.
4. The seeded cards come back at the next power-up (`User_SeedDefaults` runs at boot).

**Start-up:**
1. Link init, then wait 1.5 s (Board 2's DFPlayer boot).
2. `RFID_Init`. The RC522 counts as OK if the version reads anything except 0x00 or 0xFF; if not, send `E` 2.
3. `fp_init`; if it fails, send `E` 1.
4. `User_SeedDefaults`.
5. Send `H` with the number of stored users.

**R307 timings:** 10 ms between bytes, ~1 s for the first reply byte, finger wait 100 × 200 ms ≈ 20 s. Library slots 0..31 are used (`FP_LIB_SIZE` 32).

### 5. Link values (common/link_protocol.h)

**Frame:** `0xAA, type, arg, check` with `check = type ^ arg ^ 0x55`. Soft UART on PIC1 RD7, 9600 8N1, into PIC2 RC7.

| Type | Char | Hex | arg |
|---|---|---|---|
| MSG_AUTH | 'A' | 0x41 | user ID 1..20 |
| MSG_DENIED | 'D' | 0x44 | 1 = card, 2 = finger |
| MSG_STATUS | 'S' | 0x53 | ST_* |
| MSG_SAVED | 'N' | 0x4E | user ID |
| MSG_DELETED | 'X' | 0x58 | user ID |
| MSG_ERROR | 'E' | 0x45 | 1 = R307, 2 = RC522 |
| MSG_HELLO | 'H' | 0x48 | number of users |
| UID byte 0..3 | '0'..'3' | 0x30..0x33 | UID byte |

**ST codes:** 1 ENROL_SCAN, 2 PLACE_FINGER, 3 REMOVE_FINGER, 4 AGAIN, 5 FAILED, 6 TIMEOUT, 7 LIST_FULL, 8 DELETE_SCAN, 9 UNKNOWN_CARD, 10 FINGER_USED, 11 CLEARING, 12 ALL_DELETED, 13 REENROL.

**Unknown-card sequence: 5 frames.** Example with UID A3 1F 5C 9D:
```
AA 44 01 10     ('D', DENY_CARD; check = 0x44^0x01^0x55)
AA 30 A3 C6     ('0', uid0)
AA 31 1F 7B     ('1', uid1)
AA 32 5C 3B     ('2', uid2)
AA 33 9D FB     ('3', uid3)
```
Board 2 resets its UID buffer on `'D'` and shows the UID on line 2 after the 4th byte.

**Receiver:** a 16-byte queue filled in the ISR. Overruns are cleared (CREN off/on). The parser resynchronises on 0xAA after a bad check byte.

### 6. EEPROM maps

**PIC1 internal EEPROM (256 B):**
- **0..119:** 20 records × 6 bytes: `flag | uid0 | uid1 | uid2 | uid3 | fingerID`. Flag 0xA5 = used, 0xFF = empty.
- **Record address:** (ID−1) × 6. User ID n always uses R307 slot n.
- **120..255:** unused.

**PIC2 internal EEPROM (256 B):**
- **0x00 / 0x01:** log write index, low / high byte.
- **0x02:** "wrapped" flag (1 = the log has filled once).
- **0x11..0x24:** inside flag for users 1..20 (address 0x10 + ID; 1 = inside). Only written when the value changes.
- **Everything else:** unused.

**AT24C256** (I2C 100 kHz, address 0x50 = 0xA0 write / 0xA1 read, A0..A2 to GND, 4.7 k pull-ups):
- **Record:** 8 bytes: `day | hour | min | sec | event | userID | freeSpots | 0x5A`.
- **Events:** I in, O out, D denied, F full, A user added, X user deleted, B boot.
- **Size and order:** 4096 records (32 KB). Record k is at address k × 8, so a record never crosses a 64-byte page.
- **When it's full:** it wraps and overwrites the oldest record.
- **Writes:**
  1. ACK polling before each access, up to 20 tries × 0.5 ms.
  2. Write the 8 bytes.
  3. **Then** update the index in PIC2's EEPROM, which is how it survives a power cut. Order: first `0x02 = 1` if it just wrapped, then 0x00, then 0x01.
- **Blank PIC EEPROM:** an index ≥ 4096 (blank EEPROM reads 0xFFFF) resets to 0.
- **Chip missing:** if the chip doesn't answer at boot, logging turns off and everything else keeps working.
- **Reading:** `Log_Read(n)` returns the n-th newest record (0 = newest). It is valid only if byte 7 is 0x5A.

### 7. LCD screens (16×2; text is padded with spaces, never cleared)

| When | Line 1 | Line 2 |
|---|---|---|
| Boot | `SMART PARKING` | `Starting...` |
| Idle (refreshes every 1 s) | `SMART PARKING` | `FREE: 05   14:32` (free count in columns 7–8, hh:mm in columns 12–16) |
| Idle with 0 free | `PARKING FULL!` | `NO FREE SPACES` |
| Car at a gate | `ENTRY: scan card` or `EXIT: scan card` | `or fingerprint` |
| Entry allowed | `WELCOME!` | user name |
| Exit | `GOODBYE!` | user name |
| Auth, no car at a gate | user name | `Drive to a gate` |
| Lot full on entry | `PARKING FULL!` | `NO FREE SPACES` |
| Denied | `ACCESS DENIED` | `Unknown card` / `Unknown finger` |
| Unknown card UID | (unchanged: `ACCESS DENIED`) | `UID A3 1F 5C 9D ` |
| Admin, ST 1 / 2 / 3 / 4 / 5 | `ADD USER` | `Scan card...` / `Place finger` / `Remove finger` / `Same finger agai` (truncated) / `Finger failed` |
| ST 6 | `ADMIN` | `Timeout` |
| ST 7 / 10 | `ADD USER` | `List full` / `Finger used` |
| ST 8 / 9 | `DELETE USER` | `Scan card...` / `Unknown card` |
| ST 11 / 12 | `CLEAR ALL` | `Clearing...` / `All deleted` |
| ST 13 | `Known card` | `New finger...` |
| Unknown ST code | `ADMIN` | `?` |
| User saved / deleted | `USER SAVED` / `USER DELETED` | user name |
| Board 1 error | `BOARD 1 ERROR` | `Fingerprint` / `Card reader` |
| Board 1 hello | `BOARD 1 READY` | `Users stored: 05` |
| Log button, no chip / no entries | `LOG` | `No AT24C256` / `Empty` |
| Log entry | `#12 IN  User 03` | `d0 14:32:07 F5` (day % 10, time, free % 10) |
| `LCD_ShowGateOpening()` (unused) | `GATE OPENING` | `PLEASE WAIT` |

**Log viewer details:**
- **Event codes on the LCD:** `IN `, `OUT`, `DEN`, `FUL`, `ADD`, `DEL`, `BOO`.
- **Paging:** each RB4 press shows the next-older entry. After 5 s with no press, it leaves the log.

### 8. DFPlayer (board2/dfplayer.h)
- **Wiring:** UART1 TX RC6 → 1 kΩ → DFPlayer RX, 9600 baud.
- **Frame:** `7E FF 06 cmd 00 hi lo chkH chkL EF`, where `chk = 0 − (0xFF + 0x06 + cmd + hi + lo)`.
- **Commands used:**
  - **0x06** set volume (0–30).
  - **0x03** play track (hi:lo).
- **Example, play track 1:** `7E FF 06 03 00 00 01 FE F7 EF` (matches the teammate's verified bytes).
- **Volume:** `DF_VOLUME` = **20**.
- **Start-up:** wait 1 s for the module to boot, set the volume, wait 100 ms.
- **Sending:** bytes queue in a 64-byte buffer, so `DF_Task()` never blocks.

**Tracks:**

| File | Clip |
|---|---|
| 0001 | Generic welcome (defined but not used by main.c) |
| 0002 | Denied |
| 0011..0030 | User 1..20 greetings (10 + ID) |
| 0100 | Lot full |
| 0101 | Goodbye |

- **SD card rules as written in the README:** FAT32, files in the root, named with 4 digits first (`0001.mp3`…).
- **Known problem (see Part 2):** with command 0x03 the module plays by **copy order**, not by name.
- **Recommended fix (not applied):** use command **0x12** with the files in `/MP3/0001.mp3`…, which plays by number in the name. Until then, format the card and copy the files **in number order**. Even so, track 100/101 can't work unless there are 100+ files.

### 9. Config bits (both boards, from EasyPIC's config.h)
- **Pragmas:** FOSC = HS, WDTE = OFF, PWRTE = ON, BOREN = ON, LVP = OFF, CPD = OFF, WRT = OFF, CP = OFF. DEBUG is not set, so it stays off.
- **Config word:** **0x3F72**.
- **Reading it back:** with picpro, compare `read & 0x2FCF` with `0x3F72 & 0x2FCF` = 0x2F42. Unused bits read back as 1.
- **The mikroC servo test hex flashed tonight** (MyProject.hex) has 0x2F4A. That is the same except PWRTE is off.

### 10. Program memory / RAM usage
**NOT MEASURED.** XC8 was never run (the cloud couldn't download it). The XC8 build output prints the program-memory and RAM use, so send it to the next chat.

The parts most likely to use a lot of RAM:
- the DFPlayer queue (64 B),
- the link queue (16 B),
- the log record buffers,
- the R307 reply buffer.

The PIC16F877A has 368 B RAM and 8K words of flash.

---

## PART 4: Hardware facts

1. **Parts actually bought:**
   - **Makers Electronics order:** 1,422.50 EGP. **The item-by-item list was NOT RECORDED in this chat.** The PDF `docs/smart-parking-project-brief.pdf` has the *planned* list with prices from 14 Nov. It is a plan, not the receipt.
   - **Flux Electronics order:** 2 × PIC16F877A + K150 programmer (with ICSP cable). Quantities beyond that were NOT RECORDED.
   - **Parts you later said were in hand:** RC522, R307, HC-SR04 (×2 assumed), SG90 ("9g"), LCD 16x2, FC-51 IR sensors. These were measured in this chat.
   - **Flagged as missing earlier:** 2nd SG90, DFPlayer Mini, microSD card, header pins, more male-female jumpers. Whether they've arrived since: NOT RECORDED.
2. **Breadboards:** NOT RECORDED. The plan had **2 × 830-point**.
3. **Power supplies:** NOT DECIDED / NOT RECORDED.
   - **Advice given:** servos on their own **≥ 1 A 5 V** supply with a **470–1000 µF** capacitor and a shared GND.
   - **RC522:** **AMS1117-3.3 module (800 mA) chosen** (4 Dec 2026, docs/bom.md). It feeds the RC522 and R307 pin 6 (touch supply only); the R307 runs from 5 V.
4. **Level shifting: DECIDED (4 Dec 2026), designed / not yet measured.**
   - **Up (3.3 V → 5 V):** a TI **SN74LS245N** at 5 V (DIR = 5 V, /OE = GND, unused A3–A8 to GND). R307 TX → A1 (pin 2) → B1 (pin 18) → RC7, and RC522 MISO → A2 (pin 3) → B2 (pin 17) → RC4, each with a **2.2 kΩ pull-up to 5 V** (LS output high is only 2.4–3.4 V; RC4/RC7 are Schmitt inputs needing ~4 V).
   - **Down (5 V → 3.3 V):** **2.2 kΩ / 3.3 kΩ dividers** (→ 3.0 V) on RC3 SCK, RC5 MOSI, RB0 SDA, RB1 RST and RC6 → R307 RX.
   - SPI stays at 312 kHz (Fosc/64) for the first bring-up. Details and bring-up steps: SmartParking-XC8/README.md section 2; wiring sheet docs/board1-wiring-checklist.md.
   - The drawings PDF still shows the old 1k/2.2k dividers and must be redrawn.
5. **Speaker:** the plan was an **8 Ω 3 W (YD66-2)** from Makers. Whether it was bought: NOT RECORDED.
6. **Mounting and cables** (garage/README.txt + gen_garage.py):
   - **Board placement:** the electronics sit **beside the model, at the two empty front corners**, not under the hall. Board 1 goes front-LEFT next to the kiosk. Board 2 goes front-RIGHT under the LCD wall, beside the exit gate, with the speaker next to it.
   - **Gate cables:** the HC-SR04 and servo cables go down a shaft inside each gate unit's servo pillar, through a hole in the gate tile, into **2.5 mm channels under the gate tile**. The main channel runs from the left edge to the right cut-out, plus a branch for the exit gate.
   - **Kiosk and R307 cables:** drop through holes into the underside spine channel, then go to Board 1.
   - **IR sensor cables:** leave the open sensor bays on the outer sides of the hall and clip into hooks on a 10 mm tray strip along each outer edge.
   - **LCD cables:** run along the inside of the raised wall, then down at the right corner.
   - **Longest runs:** about 40–50 cm (left-row IRs → Board 2). Chain jumpers or make longer leads.
   - **Stale label:** the README and drawings label the IRs "RB0..RB7". The firmware uses **RD0..RD7**.

---

## PART 5: Plan

**The written plan.** `docs/smart-parking-timeline-plan.pdf` was written 17 Nov:
- Deadline **Sun 29 Nov 2026**, core demo Wed 25 Nov, feature freeze Fri 27.
- **That date has passed** (today is 3 Dec). A new demo date was NOT RECORDED.
- **Phases:**
  1. Order.
  2. Simulation (17–20).
  3. Hardware alone (21–23).
  4. Board integration (23–24).
  5. Join on the model (25).
  6. Add-on merge (26–27), in the order fingerprint → user records → audio → logging.
  7. Test and rehearse (28): "three clean runs in a row".
- **Cut order if late:** first logging, then per-user voice clips, then on-device enrolment, then fingerprint.
- **Never cut:** card entry, both gates, the free-spot count, the link.

**Module "pass" targets from that plan:**

| Module | Pass |
|---|---|
| RFID | Card ID shown on the LCD or a PC terminal |
| Fingerprint | Two fingers enrolled, search returns the right ID |
| User records | Works on the real chip |
| LCD | Real LCD shows the screens |
| IR | Calibrated with the real toy cars |
| Servos | Arms open and close, and never close on a car |
| Audio | "Play track N" works |
| Logging | One timestamped entry written and read back |

**Team split** (project brief, roles 1–10; the later 11-person version is Integrators A/B/C + M1–M8):

| Role | Job |
|---|---|
| 1 | Lead / integration (Mohamed) |
| 2 | RFID |
| 3 | Fingerprint |
| 4 | Board 1 main |
| 5 | Board 2 main |
| 6 | Gates / servos |
| 7 | Logging |
| 8 | User records |
| 9 | Audio |
| 10 | Model and power |

**A step-by-step bring-up plan for the merged XC8 code: NOT WRITTEN.** It was only given as one line in the README: "LCD, servo, one HC-SR04, link, then everything together". This is the order that line implies, with pass checks. It was not written before tonight; check it before using it.
1. Build both boards in MPLAB X. Pass: no errors, no warning (1393). Note the memory use.
2. Board 2 alone, LCD only. Pass: "SMART PARKING / Starting..." appears.
3. Servo on RC2, separate 5 V supply. Pass: steady arm; then calibrate CLOSED_US / OPEN_US.
4. One HC-SR04, booted with an empty lane. Pass: the scan prompt appears when a car is under it and disappears after it leaves.
5. FC-51s. Pass: the free count drops when a car parks. Fix `CAR_PRESENT` if it's inverted.
6. Link. With Board 1 powered and no users, tap a card. Pass: "ACCESS DENIED" + UID on Board 2.
7. ENROL a card + finger. Pass: "USER SAVED"; then the card and the finger both open the gate.
8. DFPlayer. Pass: the right clip plays (check the 0x03 / 0x12 issue first).
9. AT24C256. Pass: the log button shows entries with times.
10. Full run on the model, three clean runs.

---

## PART 6: Decisions and fixes after the handoff brief

1. **All Board 2 files finished.** README written. Host tests at 10/10 and 22/22.
2. **8-level stack fix** (see Part 2). Servo pulses are now stored in timer **ticks** (µs × 5), so there's no multiply inside the ISR.
3. **EasyPIC:** `SPI1_Write` and the I2C idle wait no longer call another function (CHANGELOG 0.4.0).
4. **Files written to the Mac:** SmartParking-XC8 (except tests/Makefile) and the EasyPIC changes (paths at the top).
5. **K150 programmer:**
   - **Windows laptop:** failed. With DIY K150 v150807 and the Prolific 3.3.11.152 driver it gave COM errors, "Reset failed" and "board is not responding", even with the socket empty.
   - **Mac:** works. macOS's built-in driver gives `/dev/cu.usbserial-110`. `picpro 0.5.0` is installed in `~/picpro-env`. `programmer_info` reports **firmware 3, protocol P18A**.
   - **Chip read:** ID 0x0E28 = PIC16F877A.
   - **Why reads came back 0000:** leftovers from the failed Windows attempts. An erase fixed it (memory now reads 3FFF).
   - **MyProject.hex:** flashed and verified. Fuses read back 0x3F7A, which equals 0x2F4A once the unused bits are masked out.
   - **Command:** `~/picpro-env/bin/picpro program -p /dev/cu.usbserial-110 -t 16F877A -i FILE.hex`. A skill file for this is in `docs/k150-pic-programmer/`.
6. **Stale items found while writing this:** the drawings PDF and garage README pin labels, the DFPlayer 0x03 command, the LCD string truncation, and the users_table comment (Part 2).
7. **Open questions waiting on you:**
   - Real card UIDs and user names, and the voice clips.
   - Servo and HC-SR04 calibration values, and the FC-51 polarity.
   - The power supplies (the level shifter is decided: SN74LS245N up, dividers down).
   - What actually arrived from the orders, and the breadboard count.
   - The new demo date.
   - Whether to switch the DFPlayer to command 0x12 + `/MP3/`.
   - The XC8 build result.
