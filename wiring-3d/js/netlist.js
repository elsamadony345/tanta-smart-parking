/**
 * Smart Parking — Single Source of Truth Netlist & Module Metadata
 * Based on the project wiring brief with the Board 1 owner revision of 6 Dec 2026:
 *   - Board 1 level shifting: two 4-channel BSS138 breakouts, 10 kΩ pull-ups on each side
 *   - RC522 SPI = 312.5 kHz (Fosc/64)
 *   - AMS1117-3.3 feeds both BSS138 LV headers, RC522 3.3V and R307 pin 6 (touch-detect supply only)
 *   - 2 × 830-point breadboards, one per board [ASSUMPTION]
 *   - Physical placement at Front-Left (Board 1) & Front-Right (Board 2) of the 3D-printed garage
 *   - Real cable routes via gate shafts, median spine, outer hall trays, and LCD wall
 *   - Revised Section 8 bring-up order
 */
(function (global) {
  'use strict';

  // Section 2: PIC16F877A 40-pin DIP reference
  const PIC_PINOUT = [
    { pin: 1,  name: 'MCLR/VPP',     side: 'bottom', offset: 0 },
    { pin: 2,  name: 'RA0',          side: 'bottom', offset: 1 },
    { pin: 3,  name: 'RA1',          side: 'bottom', offset: 2 },
    { pin: 4,  name: 'RA2',          side: 'bottom', offset: 3 },
    { pin: 5,  name: 'RA3',          side: 'bottom', offset: 4 },
    { pin: 6,  name: 'RA4 (OD)',     side: 'bottom', offset: 5 },
    { pin: 7,  name: 'RA5',          side: 'bottom', offset: 6 },
    { pin: 8,  name: 'RE0',          side: 'bottom', offset: 7 },
    { pin: 9,  name: 'RE1',          side: 'bottom', offset: 8 },
    { pin: 10, name: 'RE2',          side: 'bottom', offset: 9 },
    { pin: 11, name: 'VDD',          side: 'bottom', offset: 10 },
    { pin: 12, name: 'VSS',          side: 'bottom', offset: 11 },
    { pin: 13, name: 'OSC1',         side: 'bottom', offset: 12 },
    { pin: 14, name: 'OSC2',         side: 'bottom', offset: 13 },
    { pin: 15, name: 'RC0',          side: 'bottom', offset: 14 },
    { pin: 16, name: 'RC1',          side: 'bottom', offset: 15 },
    { pin: 17, name: 'RC2/CCP1',     side: 'bottom', offset: 16 },
    { pin: 18, name: 'RC3/SCK/SCL',  side: 'bottom', offset: 17 },
    { pin: 19, name: 'RD0',          side: 'bottom', offset: 18 },
    { pin: 20, name: 'RD1',          side: 'bottom', offset: 19 },
    { pin: 21, name: 'RD2',          side: 'top',    offset: 19 },
    { pin: 22, name: 'RD3',          side: 'top',    offset: 18 },
    { pin: 23, name: 'RC4/SDI/SDA',  side: 'top',    offset: 17 },
    { pin: 24, name: 'RC5/SDO',      side: 'top',    offset: 16 },
    { pin: 25, name: 'RC6/TX',       side: 'top',    offset: 15 },
    { pin: 26, name: 'RC7/RX',       side: 'top',    offset: 14 },
    { pin: 27, name: 'RD4',          side: 'top',    offset: 13 },
    { pin: 28, name: 'RD5',          side: 'top',    offset: 12 },
    { pin: 29, name: 'RD6',          side: 'top',    offset: 11 },
    { pin: 30, name: 'RD7',          side: 'top',    offset: 10 },
    { pin: 31, name: 'VSS',          side: 'top',    offset: 9 },
    { pin: 32, name: 'VDD',          side: 'top',    offset: 8 },
    { pin: 33, name: 'RB0/INT',      side: 'top',    offset: 7 },
    { pin: 34, name: 'RB1',          side: 'top',    offset: 6 },
    { pin: 35, name: 'RB2',          side: 'top',    offset: 5 },
    { pin: 36, name: 'RB3/PGM',      side: 'top',    offset: 4 },
    { pin: 37, name: 'RB4',          side: 'top',    offset: 3 },
    { pin: 38, name: 'RB5',          side: 'top',    offset: 2 },
    { pin: 39, name: 'RB6/PGC',      side: 'top',    offset: 1 },
    { pin: 40, name: 'RB7/PGD',      side: 'top',    offset: 0 }
  ];

  // Section 7: Wire colour convention
  const WIRE_COLORS = {
    red:    { label: '5 V Power',          hex: 0xd93838, css: '#e04242' },
    orange: { label: '3.3 V Power',        hex: 0xf08c28, css: '#f08c28' },
    black:  { label: 'GND (Common)',       hex: 0x262930, css: '#2b2f38' },
    yellow: { label: 'Signal IN to PIC',   hex: 0xe8c426, css: '#eab308' },
    green:  { label: 'Signal OUT of PIC',  hex: 0x2ea856, css: '#22c55e' },
    blue:   { label: 'SPI / I2C Bus',      hex: 0x2b7de9, css: '#3b82f6' },
    white:  { label: 'UART Serial',        hex: 0xeef2f7, css: '#e2e8f0' },
    purple: { label: 'Servo PWM Signal',   hex: 0x9b51e0, css: '#a855f7' }
  };

  // Section 8: Complete Build & Bring-Up Order (Steps 0..14 verbatim from docs/PROJECT_BRIEF.md)
  const BUILD_STEPS = [
    {
      step: 0,
      briefStep: 0,
      title: 'Step 0 · Prep (BOM, Datasheets & Toolchain)',
      desc: 'Verify BOM & ./datasheets; tools ready: MPLAB X 6.35 + XC8 4.00, EasyPIC-XC8 v0.4.0, K150 programmer (picpro on Mac, firmware 3, P18A). Clean breadboards placed at front-left & front-right.'
    },
    {
      step: 1,
      briefStep: 1,
      title: 'Step 1 · Build Both Firmware Projects (MPLAB X / XC8)',
      desc: 'Compile Board 1 and Board 2 firmware in MPLAB X / XC8. Pass: zero errors and no warning 1393 ("possible hardware stack overflow"); record program/RAM usage.'
    },
    {
      step: 2,
      briefStep: 2,
      title: 'Step 2 · Power Rails & Regulators',
      desc: 'Wire 5 V logic rail across Board 1 & Board 2 (bridge center rail splits 31↔33 on every used rail!), add 100 µF / 16 V electrolytic + 100 nF ceramic input decoupling caps across +5 V/GND on both boards, separate Servo 5 V rail + 1000 µF / 16 V bulk cap on Board 2 bottom-right half ONLY (cols 33–61, strictly isolated from logic +5 V), AMS1117-3.3 on Board 1 bottom rail (feeds both BSS138 LV headers, RC522 3.3V and R307 pin 6 touch supply only; add ≥10 µF / 16 V output electrolytic to GND if module has none fitted [ASSUMPTION]), and common GND.'
    },
    {
      step: 3,
      briefStep: 3,
      title: 'Step 3 · Board 1 & Board 2 Minimum Systems',
      desc: 'Place both PIC16F877A chips (20 MHz crystal + 2×22 pF, 2×100 nF decoupling, normally open RESET from MCLR pin 1 to GND, 10 kΩ MCLR pull-up — no diode: unplug +5 V leg before ICSP & plug back after, 5-pin K150 ICSP header). First flash in K150 ZIF socket (config 0x3F72: HS, WDT off, PWRTE on, BOR on, LVP off).'
    },
    {
      step: 4,
      briefStep: 4,
      title: 'Step 4 · Board 2 LCD 16×2 & Contrast Pot',
      desc: 'Wire 16×2 LCD in Hall_Right front wall (4-bit mode: D4–D7=RA0–RA3, RS=RE0, E=RE1, RW=GND), 10 kΩ contrast pot on V0, 220 Ω backlight resistor. Pass: "SMART PARKING / Starting..." appears.'
    },
    {
      step: 5,
      briefStep: 5,
      title: 'Step 5 · SG90 Barrier Servos (×2)',
      desc: 'Wire Entry servo (RC2) and Exit servo (RC1) signals down the gate unit shafts; power red VCC from Board 2 isolated Servo 5 V rail + 1000 µF cap. Calibrate CLOSED_US (~1443) / OPEN_US (~2000).'
    },
    {
      step: 6,
      briefStep: 6,
      title: 'Step 6 · HC-SR04 Gate Sensors (×2)',
      desc: 'Wire Entry (RB0/RB1) and Exit (RB2/RB3) HC-SR04 portals down each gate shaft to Board 2 logic 5 V/GND. Boot with empty lanes for floor calibration; verify "ENTRY: scan card / or fingerprint".'
    },
    {
      step: 7,
      briefStep: 7,
      title: 'Step 7 · FC-51 IR Spot Sensors (×8)',
      desc: 'Wire all 8 FC-51 hall bay sensors along the outer 10 mm cable trays to PIC2 RD0–RD7 (pins 19–22, 27–30) and Board 2 logic 5 V/GND. Tune pots with toy cars (LOW = car); check free count.'
    },
    {
      step: 8,
      briefStep: 8,
      title: 'Step 8 · Board 1 BSS138 Breakouts, RC522, UI & Link',
      desc: 'Fit BSS138 #1 at BB1 cols 38–43 and #2 at 49–54. On each board connect HV to logic +5 V, LV to AMS1117 +3.3 V, and both GND pins to common ground. On #1 use channels 1–4 for R307 TXD, R307 RXD, RC522 MISO and RC522 RST. On #2 use channels 1–3 for RC522 SCK, MOSI and SDA/NSS. Leave #2 HV4 and LV4 open. PIC signals go to HVx and peripherals to LVx. Wire LEDs and the ENROL/DELETE switches to GND. Fit one 10 kΩ pull-up from each button input to +5 V. Connect Link RD7 → RC7 + GND.'
    },
    {
      step: 9,
      briefStep: 9,
      title: 'Step 9 · R307 Fingerprint Sensor',
      desc: 'Wire R307 tower via median spine channel: pin 1 VCC=+5 V, pin 2 GND (with a 100 µF / 16 V electrolytic right at the connector: + leg on pin 1, − white stripe on pin 2), pin 6 3.3VT from AMS1117 (touch supply only; pin 5 TOUCH open), pin 4 RXD from RC6/TX via BSS138 #1 channel 2, pin 3 TXD to RC7/RX via #1 channel 1. Enrol card + finger via ENROL button; pass: "USER SAVED".'
    },
    {
      step: 10,
      briefStep: 10,
      title: 'Step 10 · DFPlayer Mini & Speaker',
      desc: 'Wire DFPlayer Mini on Board 2 (cols 52–59: RC6/TX → 1 kΩ series → RX pin 2, pin 1 VCC at col 52 → +5 V logic, pin 7 GND at col 58 → common GND), plug the 470 µF / 16 V electrolytic decoupling cap directly across DFPlayer VCC/GND (+ leg in BB2 b52 same strip as pin 1 VCC, − white-stripe leg in BB2 b58 same strip as pin 7 GND — absorbs audio start-up spikes right at the module without routing through the rails), and connect speaker on SPK_1/SPK_2 beside Board 2. Verify clips play (note cmd 0x12 /MP3/0001.mp3 fix).'
    },
    {
      step: 11,
      briefStep: 11,
      title: 'Step 11 · AT24C256 DIP-8 EEPROM & Log Button',
      desc: 'Place AT24C256 DIP-8 ("ATMEL AT24C256 PU18") on BB2 cols 36–39: pins 1–3 (A0/A1/A2), pin 4 (GND) and pin 7 (WP) → GND (addr 0x50); pin 8 (VCC) → +5 V logic with a 100 nF ceramic across pin 8–pin 4 right beside the chip; pin 5 (SDA) → RC4 & pin 6 (SCL) → RC3 with 4.7 kΩ pull-ups to +5 V (note: PU18 is 1.8–3.6 V; use 24LC256 / AT24C256C for 5 V). Wire the LOG switch from RB4 to GND and its 10 kΩ pull-up from RB4 to logic +5 V. Pass: log button shows entries with timestamps on LCD.'
    },
    {
      step: 12,
      briefStep: 12,
      title: 'Step 12 · Seed Users & Voice Clips',
      desc: 'Populate users_seed.h (card UIDs) and users_table.h (names ≤10 chars); record & load voice clips (0001 welcome, 0002 denied, 0011–0030 users, 0100 full, 0101 goodbye) onto microSD.'
    },
    {
      step: 13,
      briefStep: 13,
      title: 'Step 13 · Mount into 3D-Printed Garage Model',
      desc: 'Mount all modules into the 3D-printed garage (Hall_Left, Hall_Right, Gate_Tile, Gate_Units, Kiosk, R307 Tower) with BB1 front-left and BB2 front-right, cables dressed in shafts & outer trays.'
    },
    {
      step: 14,
      briefStep: 14,
      title: 'Step 14 · Full System Test (3 Clean Runs)',
      desc: 'Verify 3 consecutive runs: entry OK, exit OK, denied card, denied finger, lot full, barrier never closes on a car, log scroll, and power-cycle retention of enrolled users.'
    }
  ];

  // Metadata for every interactive 3D module (pinouts verified against ./datasheets/)
  // Common 2×6 breakout pin order, read in increasing breadboard columns.
  const SHIFTER_HEADER = ['1', '2', 'V', 'GND', '3', '4'];
  const SHIFTERS = {
    BSS1: { number: 1, startCol: 38, role: 'FP, MISO, RST', lvRailCol: 39 },
    BSS2: { number: 2, startCol: 49, role: 'SCK, MOSI, SDA', lvRailCol: 51 }
  };
  const SHIFTER_TIMING = 'PIC1 RC4/SDI and RC7/RX need about 4 V for a Schmitt high at VDD = 5 V. Each MOSFET passes a low. The onboard 10 kΩ resistors pull HVx up to 5 V and LVx up to 3.3 V. At 312.5 kHz (20 MHz / 64), the SPI half-cycle is 1.60 µs. Assuming 20–50 pF per released line, the 10–90% rise is about 0.44–1.10 µs and the HV line reaches 4 V in 0.32–0.80 µs. These are design estimates. Hardware timing has not yet been measured. At 100 pF, reaching 4 V takes about 1.61 µs. Check SCK and MISO at the receivers on the assembled harness.';

  const MODULES = {
    PIC1: {
      id: 'PIC1',
      name: 'PIC16F877A (Board 1 — Auth)',
      shortName: 'PIC1 (Auth)',
      board: 'Board 1',
      step: 3,
      size: '52.0 × 15.24 mm DIP-40 + RESET switch + 10 kΩ MCLR pull-up',
      desc: 'Authentication controller running at 20 MHz on the Front-Left breadboard (BB1). Reads RC522 RFID (hardware SPI at 312.5 kHz = Fosc/64) and R307 fingerprint sensor (hardware UART 57600 baud) through two BSS138 breakouts. Their HV pull-ups return RC4/RC7 to 5 V for the PIC Schmitt inputs. Drives 3 status LEDs, reads ENROL/DELETE, and sends 4-byte frames on RD7 (9600 baud) to Board 2.',
      assumptions: [
        'ASSUMPTION (Brief Sec 7): 2 × 830-point breadboards (one per board) — actual breadboard count not recorded.',
        'ASSUMPTION: PIC1 placed in BB1 cols 16–35 across rows d & h (0.6" DIP spacing).'
      ],
      extraPins: [
        { pin: '11–12 & 32–31 decoupling', target: '2× 100 nF ceramic (non-polarized)', note: 'BB1 c26–c27 & i24–i25 right across VDD/VSS pairs' },
        { pin: '13 (OSC1)', target: '20 MHz crystal + 22 pF ceramic (non-polarized) to GND', note: 'BB1 b28 → bot- 28 · minimum system clock' },
        { pin: '14 (OSC2)', target: '20 MHz crystal + 22 pF ceramic (non-polarized) to GND', note: 'BB1 b29 → bot- 29 · minimum system clock' },
        { pin: '2–10, 15–17, 22, 27–29, 36, 38', target: 'Not connected (free)', note: 'Available I/O on PIC1' }
      ]
    },
    PIC2: {
      id: 'PIC2',
      name: 'PIC16F877A (Board 2 — Gates & Lot)',
      shortName: 'PIC2 (Gates/Lot)',
      board: 'Board 2',
      step: 3,
      size: '52.0 × 15.24 mm DIP-40 + RESET switch + 10 kΩ MCLR pull-up',
      desc: 'Lot & gate controller running at 20 MHz on the Front-Right breadboard (BB2, right under the LCD wall). Reads 8× FC-51 spot sensors (PORTD) and 2× HC-SR04 gate sensors (RB0–RB3), drives 2× SG90 servos (RC1/RC2), 16×2 LCD (4-bit), DFPlayer Mini (RC6/TX), AT24C256 EEPROM (I2C), and receives auth frames on RC7/RX.',
      assumptions: [
        'ASSUMPTION (Brief Sec 7): All Board 2 logic & sensor distribution fits on ONE 830-point breadboard (top rail = Logic +5V / GND; bottom rail = Separate Servo +5V / Common GND).',
        'ASSUMPTION: PIC2 placed in BB2 cols 14–33 across rows d & h.'
      ],
      extraPins: [
        { pin: '11–12 & 32–31 decoupling', target: '2× 100 nF ceramic (non-polarized)', note: 'BB2 c24–c25 & i22–i23 right across VDD/VSS pairs' },
        { pin: '13 (OSC1)', target: '20 MHz crystal + 22 pF ceramic (non-polarized) to GND', note: 'BB2 b26 → bot- 26 · minimum system clock' },
        { pin: '14 (OSC2)', target: '20 MHz crystal + 22 pF ceramic (non-polarized) to GND', note: 'BB2 b27 → bot- 27 · minimum system clock' },
        { pin: '6 (RA4), 7 (RA5), 10 (RE2), 15 (RC0), 24 (RC5), 38 (RB5)', target: 'Not connected (free)', note: 'Brief Sec 5 free pins (+ RA4 open-drain)' }
      ]
    },
    ICSP1: {
      id: 'ICSP1',
      name: 'K150 ICSP Header (Board 1)',
      shortName: 'ICSP1 (K150)',
      board: 'Board 1',
      step: 3,
      size: '5-pin 2.54 mm male header',
      desc: 'In-Circuit Serial Programming header for K150 (VPP→MCLR pin 1, VDD→pins 11/32, GND→pins 12/31, PGD→RB7 pin 40, PGC→RB6 pin 39; LVP off, config 0x3F72). No MCLR diode: unplug the 10 kΩ pull-up’s +5 V leg before ICSP and plug it back after; keep board 5 V OFF and servo PSU unplugged. First flash in K150 ZIF socket.',
      assumptions: ['ASSUMPTION: 5-pin header order (VPP, VDD, GND, PGD, PGC) — verify against physical K150 cable before plugging in!']
    },
    ICSP2: {
      id: 'ICSP2',
      name: 'K150 ICSP Header (Board 2)',
      shortName: 'ICSP2 (K150)',
      board: 'Board 2',
      step: 3,
      size: '5-pin 2.54 mm male header',
      desc: 'In-Circuit Serial Programming header for PIC2 on BB2 (VPP→MCLR pin 1, VDD→pins 11/32, GND→pins 12/31, PGD→RB7 pin 40, PGC→RB6 pin 39). No MCLR diode: unplug the 10 kΩ pull-up’s +5 V leg before ICSP and plug it back after; keep board 5 V OFF and servo PSU unplugged. First flash in K150 ZIF socket.',
      assumptions: ['ASSUMPTION: 5-pin header order (VPP, VDD, GND, PGD, PGC) — verify against physical K150 cable before plugging in!']
    },
    PSU_5V: {
      id: 'PSU_5V',
      name: '5 V ≥2 A Logic Power Supply',
      shortName: '5V Logic PSU',
      board: 'Power',
      step: 2,
      size: '44 × 24 mm (LM2596 buck / regulated 5V) + 2× (100 µF + 100 nF) input caps',
      desc: 'Regulated 5 V ≥2 A logic power supply feeding both BB1 and BB2 logic 5 V rails. Each board has a 100 µF / 16 V electrolytic bulk cap (+ on top+, − white stripe on top-) paired with a 100 nF ceramic (non-polarized) high-frequency bypass cap across the same +5 V and GND rails. Separate from the servo power supply.',
      assumptions: ['ASSUMPTION (Brief Sec 3): Regulated 5 V ≥2 A supply or LM2596 buck from 9–12 V — confirm with Mohamed.'],
      extraPins: [
        { pin: 'BB1 Input 100 µF / 16 V Electrolytic', target: 'BB1 top+ col 4 (+ leg) ↔ top- col 4 (− stripe)', note: 'Required low-frequency bulk smoothing on Board 1 +5 V logic rail', assumption: false },
        { pin: 'BB1 Input 100 nF Ceramic', target: 'BB1 top+ col 3 ↔ top- col 3 (non-polarized)', note: 'Required high-frequency input decoupling beside BB1 100 µF cap', assumption: false },
        { pin: 'BB2 Input 100 µF / 16 V Electrolytic', target: 'BB2 top+ col 4 (+ leg) ↔ top- col 4 (− stripe)', note: 'Required low-frequency bulk smoothing on Board 2 +5 V logic rail', assumption: false },
        { pin: 'BB2 Input 100 nF Ceramic', target: 'BB2 top+ col 6 ↔ top- col 6 (non-polarized)', note: 'Required high-frequency input decoupling beside BB2 100 µF cap', assumption: false }
      ]
    },
    PSU_SERVO: {
      id: 'PSU_SERVO',
      name: 'Servo 5 V ≥1 A Power Supply',
      shortName: 'Servo 5V PSU',
      board: 'Board 2',
      step: 2,
      size: '44 × 24 mm (isolated 5V ≥1A) + 1000 µF / 16 V electrolytic',
      desc: 'Dedicated 5 V ≥1 A supply feeding Board 2 bottom power rail (isolated Servo 5 V rail) with a 1000 µF / 16 V electrolytic bulk capacitor (+ on bot+ col 56, − white stripe on bot- col 56). Ground tied to common logic GND.',
      assumptions: ['ASSUMPTION (Brief Sec 3): Separate 5 V ≥1 A servo supply + 470–1000 µF cap — confirm with Mohamed.'],
      extraPins: [
        { pin: '1000 µF / 16 V Electrolytic', target: 'BB2 bot+ col 56 (+ leg) ↔ bot- col 56 (− stripe)', note: 'Supplies SG90 servo start-up current spikes on isolated servo rail' }
      ]
    },
    AMS1117: {
      id: 'AMS1117',
      name: 'AMS1117-3.3 Voltage Regulator (800 mA)',
      shortName: 'AMS1117-3.3',
      board: 'Board 1',
      step: 2,
      size: '12 × 11 mm breakout module + optional ≥10 µF / 16 V electrolytic',
      desc: 'Steps Board 1 5 V logic rail down to 3.3 V on the bottom rail. Feeds both BSS138 LV headers, RC522 3.3V power and R307 pin 6 (3.3 V touch-detect supply only; R307 main power pin 1 runs from +5 V). Includes an optional ≥10 µF / 16 V electrolytic output cap on BB1 bot+ col 12 (+) ↔ bot- col 12 (−) only if the AMS1117 module has no output capacitor fitted.',
      assumptions: [
        'Chosen 4 Dec 2026 (BOM). Standard VIN / GND / VOUT 3-pin breakout pinout placed on BB1 cols 2–4.',
        'ASSUMPTION: ≥10 µF / 16 V electrolytic output capacitor on BB1 bot+ col 12 (+ leg, 3.3 V) ↔ bot- col 12 (− white stripe, GND) — only if the AMS1117 module has no output capacitor fitted.'
      ],
      extraPins: [
        { pin: '≥ 10 µF / 16 V Electrolytic (Output)', target: 'BB1 bot+ col 12 (+ leg, 3.3 V) ↔ bot- col 12 (− stripe, GND)', note: 'only if the AMS1117 module has no output capacitor fitted', assumption: true }
      ]
    },
    RC522: {
      id: 'RC522',
      name: 'RFID-RC522 Reader (in RFID_Kiosk)',
      shortName: 'RC522 RFID',
      board: 'Board 1',
      step: 8,
      size: '59.5 × 39.0 mm (upright inside median kiosk)',
      desc: '13.56 MHz MIFARE RFID reader mounted upright inside RFID_Kiosk (3.3 V ONLY from AMS1117 — never 5 V!). SPI runs at 312.5 kHz (Fosc/64). BSS138 #1 channels 3–4 carry MISO and RST. BSS138 #2 channels 1–3 carry SCK, MOSI and SDA/NSS. Each reader signal connects to a 3.3 V LV channel. Pin order (Handsontec datasheet): SDA, SCK, MOSI, MISO, IRQ, GND, RST, 3.3V.',
      assumptions: [],
      extraPins: [
        { pin: 'IRQ (pin 5)', target: 'Not connected', note: 'Unused interrupt line (Brief Sec 4)' }
      ]
    },
    R307: {
      id: 'R307',
      name: 'R307 Optical Fingerprint (in Fingerprint_Tower)',
      shortName: 'R307 Finger',
      board: 'Board 1',
      step: 9,
      size: '44.1 × 20.0 × 23.5 mm (finger window UP) + 100 µF / 16 V electrolytic',
      desc: 'Optical fingerprint sensor mounted window-UP in the median Fingerprint_Tower (street side). Pin 1 VCC runs from +5 V (~50 mA typ / 80 mA peak) with a local 100 µF / 16 V electrolytic decoupling cap right at the JST connector (+ leg on pin 1 VCC, − white-stripe leg on pin 2 GND), pin 6 (3.3VT) is fed by AMS1117-3.3 (touch-detect supply only), and pin 5 (TOUCH) is not connected (firmware polls with GenImg). The 57600-baud UART uses BSS138 #1. Pin 3 TXD drives LV1 toward PIC1 RC7/RX and pin 4 RXD receives LV2 from PIC1 RC6/TX.',
      assumptions: [],
      extraPins: [
        { pin: '100 µF / 16 V Electrolytic (Local)', target: 'R307 pin 1 VCC (+ leg) ↔ pin 2 GND (− white stripe)', note: 'Mounted right at the R307 JST connector to absorb optical-LED surge current' },
        { pin: '5: TOUCH', target: 'Not connected', note: 'Unused finger-induction output (firmware polls with GenImg)' }
      ]
    },
    ...Object.fromEntries(Object.entries(SHIFTERS).map(([id, spec]) => {
      const label = `BSS138 #${spec.number} (${spec.role})`;
      return [id, {
        id, name: label, shortName: label, board: 'Board 1', step: 8,
        size: '2×6 headers · 4 BSS138 MOSFETs + 8 onboard 10 kΩ pull-ups',
        desc: `BB1 cols ${spec.startCol}–${spec.startCol + 5}. Row g faces the 5 V PIC side and row e faces the 3.3 V peripheral side. ${SHIFTER_TIMING}`,
        assumptions: ['The pictured breakout uses a 10.16 mm header spacing. Match the pin names on your breakout before insertion.'],
        extraPins: id === 'BSS2' ? [{ pin: 'HV4 / LV4', target: 'Spare channel · leave both open', note: 'BB1 g54 / e54, onboard pull-ups only' }] : []
      }];
    })),
    B1_UI: {
      id: 'B1_UI',
      name: 'Board 1 Buttons & Status LEDs',
      shortName: 'LEDs & Buttons',
      board: 'Board 1',
      step: 8,
      size: '2 tactile switches + 2× 10 kΩ pull-ups + 3× 5 mm LEDs + 3× 330 Ω',
      desc: 'ENROL (RB2) & DELETE (RB4) push buttons to GND (separate 10 kΩ pull-ups to logic +5 V; hold both 3 s = clear all), plus Green (RD0), Red (RD1), Yellow/admin (RD2) status LEDs via 330 Ω to GND.',
      assumptions: []
    },
    LCD1602: {
      id: 'LCD1602',
      name: '16×2 LCD (in Hall_Right Front Wall) + 10 kΩ Pot',
      shortName: '16×2 LCD',
      board: 'Board 2',
      step: 4,
      size: '80.0 × 36.0 × 13.5 mm',
      desc: 'HD44780 16×2 LCD mounted inside Hall_Right raised front wall directly above BB2. Cables run inside the wall and drop at the right corner to BB2. 4-bit mode (D4–D7=RA0–RA3, RS=RE0, E=RE1, RW=GND), 10 kΩ pot on V0, 220 Ω backlight on A (pin 15).',
      assumptions: [],
      extraPins: [
        { pin: '7–10 (D0–D3)', target: 'Not connected', note: 'Unused in 4-bit mode (TC1602A datasheet)' }
      ]
    },
    AT24C256: {
      id: 'AT24C256',
      name: 'AT24C256 I2C EEPROM (DIP-8 · ATMEL AT24C256 PU18)',
      shortName: 'AT24C256 DIP-8',
      board: 'Board 2',
      step: 11,
      size: '9.8 × 6.4 mm (8-pin 0.300" DIP · BB2 cols 36–39) + 100 nF ceramic',
      desc: '32 KB I2C EEPROM (8-pin DIP marked "ATMEL AT24C256 PU18") on BB2 cols 36–39 straddling rows e (pins 1–4) & f (pins 8–5), storing the entry/exit log at address 0x50. Pins 1 (A0), 2 (A1), 3 (A2/NC), 4 (GND), and 7 (WP) are tied to GND; pin 8 (VCC) connects to +5 V logic with a 100 nF ceramic decoupling cap (non-polarized) across pin 8 (g36) ↔ pin 4 (d39) right beside the chip; pin 5 (SDA) → PIC2 RC4 (#23) and pin 6 (SCL) → PIC2 RC3 (#18) with 4.7 kΩ pull-ups to +5 V. NOTE: The PU18 version is rated 1.8–3.6 V, so a 24LC256 or AT24C256C is the 5 V-rated replacement.',
      assumptions: [],
      extraPins: [
        { pin: '100 nF Ceramic (Non-Polarized)', target: 'Pin 8 VCC (BB2 g36) ↔ Pin 4 GND (BB2 d39)', note: 'Local high-frequency decoupling right beside the DIP-8 chip' },
        { pin: 'Supply Rating Note (PU18)', target: 'Use 24LC256 or AT24C256C for 5 V', note: 'ATMEL AT24C256 PU18 is rated 1.8–3.6 V; 24LC256 or AT24C256C is the 5 V-rated drop-in replacement' }
      ]
    },
    DFPLAYER: {
      id: 'DFPLAYER',
      name: 'DFPlayer Mini MP3 + 470 µF Cap + Speaker',
      shortName: 'DFPlayer + Spk',
      board: 'Board 2',
      step: 10,
      size: '20.5 × 20.5 mm (0.7" pitch) + 470 µF / 16 V cap across b52–b58 + Speaker beside BB2',
      desc: 'Serial MP3 voice module (9600 baud) on BB2 cols 52–59 with 4–8 Ω ≤3 W speaker placed beside Board 2 and a 470 µF / 16 V electrolytic decoupling capacitor plugged directly across its own VCC/GND strips (+ leg in BB2 b52 sharing col 52 with pin 1 VCC, − white-stripe leg in BB2 b58 sharing col 58 with pin 7 GND — absorbs current spikes right at the module when audio starts; prevents pops/PIC resets with zero rail routing). RX (pin 2) fed from PIC2 RC6/TX via 1 kΩ series resistor.',
      assumptions: [],
      extraPins: [
        { pin: '470 µF / 16 V Cap · Anode (+)', target: 'BB2 b52 (same strip as pin 1 VCC)', note: 'Direct local decoupling right at DFPlayer VCC — no rail routing' },
        { pin: '470 µF / 16 V Cap · Cathode (−, white stripe)', target: 'BB2 b58 (same strip as pin 7 GND)', note: 'Direct local return right at DFPlayer GND — absorbs audio spikes' },
        { pin: '3 (TX)', target: 'Not connected', note: 'Brief Sec 5: DF TX not connected (PIC2 RX used for Board 1 link)' },
        { pin: '4–5, 9–16', target: 'Not connected', note: 'DAC_R/L, IO1/2, ADKEY1/2, USB±, BUSY unused (pin 10 is internal GND)' }
      ]
    },
    HCSR04_ENTRY: {
      id: 'HCSR04_ENTRY',
      name: 'HC-SR04 Ultrasonic — Entry Gate Portal',
      shortName: 'HC-SR04 Entry',
      board: 'Board 2',
      step: 6,
      size: '45.0 × 20.0 × 15.0 mm (overhead portal)',
      desc: 'Mounted face-down on top of Gate_Unit_Entry portal. Cable drops down the servo pillar shaft through Gate_Tile into the underside channel to BB2. TRIG=RB0 (33), ECHO=RB1 (34).',
      assumptions: []
    },
    HCSR04_EXIT: {
      id: 'HCSR04_EXIT',
      name: 'HC-SR04 Ultrasonic — Exit Gate Portal',
      shortName: 'HC-SR04 Exit',
      board: 'Board 2',
      step: 6,
      size: '45.0 × 20.0 × 15.0 mm (overhead portal)',
      desc: 'Mounted face-down on top of Gate_Unit_Exit portal. Cable drops down the exit pillar shaft into the underside channel straight to BB2. TRIG=RB2 (35), ECHO=RB3 (36, LVP off).',
      assumptions: []
    },
    SERVO_ENTRY: {
      id: 'SERVO_ENTRY',
      name: 'SG90 Servo — Entry Gate Pillar',
      shortName: 'SG90 Entry',
      board: 'Board 2',
      step: 5,
      size: '22.2 × 11.8 × 31.0 mm (inside Entry pillar)',
      desc: 'Slides into Gate_Unit_Entry servo pocket driving Barrier_Arm_Entry. Cable tunnels into pillar shaft and under Gate_Tile to BB2: Signal→RC2 (17), VCC→Separate Servo 5 V rail, GND→Common GND.',
      assumptions: []
    },
    SERVO_EXIT: {
      id: 'SERVO_EXIT',
      name: 'SG90 Servo — Exit Gate Pillar',
      shortName: 'SG90 Exit',
      board: 'Board 2',
      step: 5,
      size: '22.2 × 11.8 × 31.0 mm (inside Exit pillar)',
      desc: 'Slides into Gate_Unit_Exit servo pocket driving Barrier_Arm_Exit. Cable drops into exit pillar shaft to BB2: Signal→RC1 (16), VCC→Separate Servo 5 V rail, GND→Common GND.',
      assumptions: []
    },
    FC51_ARRAY: {
      id: 'FC51_ARRAY',
      name: 'FC-51 IR Spot Sensors (#1–#8 in Hall Bays)',
      shortName: '8× FC-51 Spots',
      board: 'Board 2',
      step: 7,
      size: '8× (32.0 × 14.0 mm, 4 left bay + 4 right bay)',
      desc: 'Eight IR sensors seated in the open hall sensor bays (Spots 1–4 left wall, Spots 5–8 right wall). Wires clip into the 10 mm outer cable trays along both outer edges and run to BB2 (~40–50 cm from left row). Active LOW = car. OUT → RD0–RD7.',
      assumptions: []
    },
    B2_LOG_BTN: {
      id: 'B2_LOG_BTN',
      name: 'Log Scroll Push Button (Board 2)',
      shortName: 'Log Button',
      board: 'Board 2',
      step: 11,
      size: '6 × 6 mm tactile switch + 10 kΩ pull-up on BB2',
      desc: 'Scrolls the AT24C256 entry/exit log on the 16×2 LCD. Connects PIC2 RB4 (37) to GND when pressed. A 10 kΩ resistor holds RB4 at logic +5 V when released.',
      assumptions: []
    },
    LINK: {
      id: 'LINK',
      name: 'Inter-Board UART Link & Common GND',
      shortName: 'Board1→Board2 Link',
      board: 'Inter-Board',
      step: 8,
      size: '2-wire harness via underside channel',
      desc: 'One-way 9600 baud software-UART TX from PIC1 RD7 (30) to PIC2 hardware RX RC7 (26) + common ground wire between BB1 and BB2. Frame: 0xAA | type | arg | check.',
      assumptions: []
    }
  };

  // Endpoint helpers
  const hole = (bb, row, col) => ({ type: 'hole', bb, row, col });
  const rail = (bb, side, col) => ({ type: 'rail', bb, side, col });
  const mpin = (mod, pin) => ({ type: 'pin', mod, pin });
  // Optional 3D world-coordinate cable-route waypoint [x, y, z]
  const wp = (x, y, z) => [x, y, z];

  // Shared real cable-route corridors (matching garage/asm/*.stl + Section 7!)
  // Entry gate shaft center: X=-74, Z=45.5 -> underside Y=1.4 -> across to BB2 (X=+112, Z=46)
  const ROUTE_ENTRY_GATE = [wp(-74, 34, 45.5), wp(-74, 1.5, 45.5), wp(0, 1.5, 42), wp(106, 1.5, 42)];
  const ROUTE_ENTRY_SERVO = [wp(-74, 16, 45.5), wp(-74, 1.5, 45.5), wp(0, 1.5, 48), wp(106, 1.5, 48)];
  // Exit gate shaft center: X=+74, Z=130 -> underside Y=1.4 -> right to BB2 (X=+112, Z=130)
  const ROUTE_EXIT_GATE = [wp(74, 34, 130), wp(74, 1.5, 130), wp(108, 1.5, 130)];
  const ROUTE_EXIT_SERVO = [wp(74, 16, 130), wp(74, 1.5, 130), wp(108, 1.5, 134)];
  // Median spine (RC522 kiosk Z=66, R307 tower Z=106) -> drop through tile -> underside left to BB1
  const ROUTE_KIOSK = (dz) => [wp(0, 12, 66 + dz), wp(0, 1.5, 66 + dz), wp(-96, 1.5, 70 + dz)];
  const ROUTE_R307  = (dz) => [wp(0, 1.6, 106 + dz), wp(-96, 1.6, 110 + dz)];
  // LCD wall right-corner drop (Hall_Right wall at Z=-4 -> inside right corner X=155, Z=2 -> BB2)
  const ROUTE_LCD = (dx) => [wp(146 + dx, 54, -1), wp(152 + dx, 18, 4)];

  // Left-row FC-51 (#1..#4): outer left 10mm cable tray (X=-189) -> front edge (Z=4) -> across underside to BB2!
  function routeFC51Left(spotIdx, offset) {
    const spotZs = [-24.75, -70.25, -115.75, -161.25];
    const sz = spotZs[spotIdx - 1];
    const dy = 4.5 + offset * 0.9;
    return [
      wp(-188.5, dy, sz),
      wp(-188.5, dy, 4 + offset),
      wp(-108, 1.5, 8 + offset * 1.6),
      wp(108, 1.5, 8 + offset * 1.6)
    ];
  }
  // Right-row FC-51 (#5..#8): outer right 10mm cable tray (X=+189) -> front edge (Z=4) -> straight into BB2!
  function routeFC51Right(spotIdx, offset) {
    const spotZs = [-24.75, -70.25, -115.75, -161.25];
    const sz = spotZs[spotIdx - 5];
    const dy = 4.5 + offset * 0.9;
    return [
      wp(188.5, dy, sz),
      wp(188.5, dy, 6 + offset * 1.4),
      wp(174, 8, 18 + offset * 2.0)
    ];
  }

  /**
   * COMPLETE NETLIST — SINGLE SOURCE OF TRUTH
   * Segment format: [fromDesc, toDesc, archHeight, optionalWaypointsArray]
   */
  // RESET contacts are paired along each column. Pressing joins the two strips.
  const RESET_SWITCHES = [
    { bb: 'BB1', pic: 'PIC1', board: 'Board 1', prefix: 'B1', groundCol: 11, signalCol: 13, mclrCol: 16 },
    { bb: 'BB2', pic: 'PIC2', board: 'Board 2', prefix: 'B2', groundCol: 10, signalCol: 12, mclrCol: 14 }
  ];
  const BUTTON_PULLUPS = [
    { bb: 'BB1', module: 'B1_UI', label: 'ENROL', wire: 'B1-BTN-ENROL', col: 21 },
    { bb: 'BB1', module: 'B1_UI', label: 'DELETE', wire: 'B1-BTN-DELETE', col: 19 },
    { bb: 'BB2', module: 'B2_LOG_BTN', label: 'LOG', wire: 'B2-BTN-LOG', col: 17 }
  ];

  function shiftedPath(shifter, channel, pic, peripheral, route, arch, input = false) {
    const spec = SHIFTERS[shifter];
    const col = spec.startCol + SHIFTER_HEADER.indexOf(String(channel));
    const hv = hole('BB1', 'j', col);
    const lv = hole('BB1', 'a', col);
    return {
      shifter, channel, via: `BSS138 #${spec.number} · HV${channel} (g${col}) ↔ LV${channel} (e${col})`,
      note: `PIC jumper at BB1 j${col} (5 V side), peripheral jumper at a${col} (3.3 V side). Each side has an onboard 10 kΩ pull-up.`,
      segments: input
        ? [[peripheral, lv, 16, route], [hv, pic, arch]]
        : [[pic, hv, arch], [lv, peripheral, 16, route.slice().reverse()]]
    };
  }

  function shifterPower(id, spec) {
    const supply = spec.startCol + SHIFTER_HEADER.indexOf('V');
    const ground = spec.startCol + SHIFTER_HEADER.indexOf('GND');
    return [
      ['HV', 'j', supply, 'top+', supply, 'red', 'Logic +5 V'],
      ['LV', 'a', supply, 'bot+', spec.lvRailCol, 'orange', 'AMS1117 +3.3 V'],
      ['HV-GND', 'j', ground, 'top-', ground, 'black', 'Common GND'],
      ['LV-GND', 'a', ground, 'bot-', ground, 'black', 'Common GND']
    ].map(([pin, row, col, side, railCol, color, target]) => ({
      id: `B1-${id}-${pin}`, section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: id, moduleLabel: `BSS138 #${spec.number}`, modulePin: pin, via: '—',
      picBoard: null, picPinNum: null, picPinName: target, color, assumption: false,
      note: `BB1 ${row}${col} → ${side} ${railCol} (${target}).`,
      segments: [[hole('BB1', row, col), rail('BB1', side, railCol), 9]]
    }));
  }

  const NETLIST = [
    ...RESET_SWITCHES.flatMap(({ bb, pic, board, prefix, groundCol, signalCol, mclrCol }) => [
      {
        id: prefix + '-RESET-MCLR', section: 'sec2', board, category: 'signal', step: 3,
        module: pic, moduleLabel: 'RESET switch', modulePin: 'MCLR contact',
        via: 'normally open switch to GND', picBoard: pic, picPinName: 'MCLR/VPP', picPinNum: 1,
        color: 'yellow', note: 'Press to reset this PIC. Its 10 kΩ MCLR pull-up holds pin 1 high when released.',
        assumption: false, segments: [[hole(bb, 'j', signalCol), hole(bb, 'c', mclrCol), 12]]
      },
      {
        id: prefix + '-RESET-GND', section: 'sec2', board, category: 'power', step: 3,
        module: pic, moduleLabel: 'RESET switch', modulePin: 'Ground contact',
        via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
        color: 'black', note: 'Ground return for the normally open RESET switch.',
        assumption: false, segments: [[hole(bb, 'j', groundCol), rail(bb, 'top-', 11), 7]]
      }
    ]),
    // =========================================================================
    // SECTION 3 — POWER DISTRIBUTION (Step 2) — 19 wires (incl. 7 split-rail bridges 31↔33)
    // =========================================================================
    {
      id: 'PWR-PSU-BB1-5V', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: '+5V OUT (B1)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V rail (Half B → bridged to Half A)', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Regulated 5 V ≥2 A supply feeding Board 1 +5 V logic rail (Half B col 58, bridged to Half A at 31↔33).',
      assumption: true,
      segments: [[mpin('PSU_5V', 'VOUT+'), rail('BB1', 'top+', 58), 18]]
    },
    {
      id: 'PWR-PSU-BB1-GND', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: 'GND OUT (B1)',
      via: '—', picBoard: null, picPinName: 'BB1 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): Logic supply ground to Board 1 GND rail (Half B col 57, bridged to Half A & top GND).',
      assumption: true,
      segments: [[mpin('PSU_5V', 'GND'), rail('BB1', 'bot-', 57), 14]]
    },
    {
      id: 'PWR-PSU-BB2-5V', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: '+5V OUT (B2)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail (Half A → bridged to Half B)', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Logic 5 V feed routed under gate tile to BB2 +5 V logic rail (top+ col 3, bridged across split 31↔33 to feed PIC2, LCD, AT24C256, DFPlayer, 8×FC-51, 2×HC-SR04).',
      assumption: true,
      segments: [[mpin('PSU_5V', 'VOUT+2'), rail('BB2', 'top+', 3), 16, [wp(-176, 1.6, 140), wp(-176, 1.6, 3.5), wp(108, 1.6, 3.5), wp(175, 1.6, 3.5), wp(175, 1.6, 16)]]]
    },
    {
      id: 'PWR-PSU-BB2-GND', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: 'GND OUT (B2)',
      via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): Logic GND feed to Board 2 GND rail (top- col 3, bridged across split & tied to bot-).',
      assumption: true,
      segments: [[mpin('PSU_5V', 'GND2'), rail('BB2', 'top-', 3), 14, [wp(-179, 1.6, 136), wp(-179, 1.6, 5.5), wp(108, 1.6, 5.5), wp(178, 1.6, 5.5), wp(178, 1.6, 16)]]]
    },
    {
      id: 'PWR-BB1-GND-BRIDGE', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'BB1 Rail Bridge', modulePin: 'Top GND → Bot GND',
      via: '—', picBoard: null, picPinName: 'BB1 GND rails', picPinNum: null,
      color: 'black', note: 'Links top (+5V side) and bottom (+3.3V side) GND rails on Board 1.',
      assumption: false,
      segments: [[rail('BB1', 'top-', 59), rail('BB1', 'bot-', 59), 14]]
    },
    {
      id: 'PWR-BB1-5V-SPLIT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB1 Split Bridge', modulePin: '+5V Logic (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V Logic Half A ↔ Half B', picPinNum: null,
      color: 'red', note: 'Bridges center split on BB1 +5 V logic rail so Half A (PIC1, ICSP1, MCLR, AMS1117 VIN, 100 µF) receives +5 V from PSU in Half B.',
      assumption: false,
      segments: [[rail('BB1', 'top+', 31), rail('BB1', 'top+', 33), 9]]
    },
    {
      id: 'PWR-BB1-TOPGND-SPLIT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB1 Split Bridge', modulePin: 'Top GND (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB1 Top GND Half A ↔ Half B', picPinNum: null,
      color: 'black', note: 'Bridges center split on BB1 top GND rail so Half A (PIC1 VSS31, ICSP1, RC522 GND, 100 µF) joins Half B common GND.',
      assumption: false,
      segments: [[rail('BB1', 'top-', 31), rail('BB1', 'top-', 33), 9]]
    },
    {
      id: 'PWR-BB1-BOTGND-SPLIT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB1 Split Bridge', modulePin: 'Bot GND (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB1 Bot GND Half A ↔ Half B', picPinNum: null,
      color: 'black', note: 'Bridges center split on BB1 bottom GND rail so Half A (PIC1 VSS12, 22 pF caps, AMS1117 GND, buttons) joins PSU GND in Half B.',
      assumption: false,
      segments: [[rail('BB1', 'bot-', 31), rail('BB1', 'bot-', 33), 9]]
    },
    {
      id: 'PWR-BB1-3V3-SPLIT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'BB1 Split Bridge', modulePin: '+3.3V (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB1 +3.3V Half A ↔ Half B', picPinNum: null,
      color: 'orange', note: 'Bridges center split on BB1 +3.3 V rail so AMS1117 VOUT (Half A col 4) feeds both RC522 3.3V (Half A) and R307 pin 6 touch supply (Half B).',
      assumption: false,
      segments: [[rail('BB1', 'bot+', 31), rail('BB1', 'bot+', 33), 9]]
    },
    {
      id: 'PWR-BB2-GND-BRIDGE', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'BB2 Rail Bridge', modulePin: 'Logic GND → Servo GND (col 61)',
      via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
      color: 'black', note: 'Ties Logic GND (top-) and Servo GND (bot-) on BB2 Half B (plus rails remain strictly isolated!).',
      assumption: false,
      segments: [[rail('BB2', 'top-', 61), rail('BB2', 'bot-', 61), 14]]
    },
    {
      id: 'PWR-BB2-5V-SPLIT', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB2 Split Bridge', modulePin: '+5V Logic (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic Half A ↔ Half B', picPinNum: null,
      color: 'red', note: 'Bridges center split on BB2 +5 V logic rail (top+) so PSU feed (col 3) powers Half B modules: AT24C256, DFPlayer (+470 µF), 10 kΩ Pot, LCD backlight, HC-SR04 ×2, and FC-51 #3–#8.',
      assumption: false,
      segments: [[rail('BB2', 'top+', 31), rail('BB2', 'top+', 33), 9]]
    },
    {
      id: 'PWR-BB2-TOPGND-SPLIT', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB2 Split Bridge', modulePin: 'Top GND (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB2 Top GND Half A ↔ Half B', picPinNum: null,
      color: 'black', note: 'Bridges center split on BB2 top GND rail so Half A and Half B share continuous low-impedance common ground.',
      assumption: false,
      segments: [[rail('BB2', 'top-', 31), rail('BB2', 'top-', 33), 9]]
    },
    {
      id: 'PWR-BB2-BOTGND-SPLIT', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'BB2 Split Bridge', modulePin: 'Bot GND (col 31 ↔ 33)',
      via: '—', picBoard: null, picPinName: 'BB2 Bot GND Half A ↔ Half B', picPinNum: null,
      color: 'black', note: 'Bridges center split on BB2 bottom GND rail so Half A (PIC2 VSS12, Link GND, Log Btn) and Half B (Servo GND, DFPlayer GND) share continuous ground.',
      assumption: false,
      segments: [[rail('BB2', 'bot-', 31), rail('BB2', 'bot-', 33), 9]]
    },
    {
      id: 'PWR-AMS-VIN', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'VIN (5V)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V rail', picPinNum: null,
      color: 'red', note: 'AMS1117-3.3 regulator powered from Board 1 +5 V logic rail.',
      assumption: false,
      segments: [[hole('BB1', 'b', 2), rail('BB1', 'top+', 6), 16]]
    },
    {
      id: 'PWR-AMS-GND', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'BB1 GND rail', picPinNum: null,
      color: 'black', note: 'AMS1117-3.3 ground reference.',
      assumption: false,
      segments: [[hole('BB1', 'a', 3), rail('BB1', 'bot-', 3), 10]]
    },
    {
      id: 'PWR-AMS-VOUT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'VOUT (3.3V)',
      via: '—', picBoard: null, picPinName: 'BB1 +3.3V rail', picPinNum: null,
      color: 'orange', note: 'Regulated 3.3 V output driving BB1 bottom rail (feeds both BSS138 LV headers, RC522 3.3V and R307 pin 6 touch-detect supply only). Optional ≥10 µF / 16 V electrolytic on BB1 bot+ col 12 (+) ↔ bot- col 12 (−) only if the AMS1117 module has no output capacitor fitted [ASSUMPTION].',
      assumption: false,
      segments: [[hole('BB1', 'a', 4), rail('BB1', 'bot+', 4), 10]]
    },
    {
      id: 'PWR-SERVO-5V', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'Servo 5V PSU', modulePin: '+5V Servo OUT',
      via: '1000 µF bulk cap', picBoard: null, picPinName: 'BB2 Servo 5V rail (bot+ Half B ONLY)', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Dedicated 5 V ≥1 A servo supply feeding ONLY BB2 isolated bot+ Half B (cols 33–61: SG90 Entry & Exit servos + 1000 µF cap; Half A left open).',
      assumption: true,
      segments: [[mpin('PSU_SERVO', 'VOUT+'), rail('BB2', 'bot+', 60), 20]]
    },
    {
      id: 'PWR-SERVO-GND', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'Servo 5V PSU', modulePin: 'GND OUT',
      via: '—', picBoard: null, picPinName: 'BB2 Common GND', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): Servo PSU ground tied to common GND rail.',
      assumption: true,
      segments: [[mpin('PSU_SERVO', 'GND'), rail('BB2', 'bot-', 60), 16]]
    },
    {
      id: 'PWR-BB2-PIC-GND-TIE', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: 'BB2 GND Jumper', modulePin: 'Top GND → Bot GND (col 5)',
      via: '—', picBoard: null, picPinName: 'BB2 Common GND', picPinNum: null,
      color: 'black', note: 'Second GND rail tie at back end (Half A col 5) of BB2 for low-impedance ground return.',
      assumption: false,
      segments: [[rail('BB2', 'top-', 5), rail('BB2', 'bot-', 5), 14]]
    },

    // =========================================================================
    // SECTION 2 — BOARD 1 MINIMUM SYSTEM (PIC1, Step 3) — 10 wires
    // =========================================================================
    {
      id: 'B1-MIN-VDD11', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'PIC1', moduleLabel: 'PIC1 MinSys', modulePin: 'VDD (pin 11)',
      via: '100 nF across 11–12', picBoard: 'PIC1', picPinName: 'VDD', picPinNum: 11,
      color: 'red', note: 'PIC1 lower power pin + 100 nF ceramic decoupling cap across pins 11–12.',
      assumption: false,
      segments: [[hole('BB1', 'a', 26), rail('BB1', 'top+', 26), 22]]
    },
    {
      id: 'B1-MIN-VSS12', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'PIC1', moduleLabel: 'PIC1 MinSys', modulePin: 'VSS (pin 12)',
      via: '—', picBoard: 'PIC1', picPinName: 'VSS', picPinNum: 12,
      color: 'black', note: 'PIC1 lower ground pin.',
      assumption: false,
      segments: [[hole('BB1', 'a', 27), rail('BB1', 'bot-', 27), 10]]
    },
    {
      id: 'B1-MIN-VDD32', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'PIC1', moduleLabel: 'PIC1 MinSys', modulePin: 'VDD (pin 32)',
      via: '100 nF across 32–31', picBoard: 'PIC1', picPinName: 'VDD', picPinNum: 32,
      color: 'red', note: 'PIC1 upper power pin + 100 nF ceramic decoupling cap across pins 32–31.',
      assumption: false,
      segments: [[hole('BB1', 'j', 24), rail('BB1', 'top+', 24), 10]]
    },
    {
      id: 'B1-MIN-VSS31', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'PIC1', moduleLabel: 'PIC1 MinSys', modulePin: 'VSS (pin 31)',
      via: '—', picBoard: 'PIC1', picPinName: 'VSS', picPinNum: 31,
      color: 'black', note: 'PIC1 upper ground pin.',
      assumption: false,
      segments: [[hole('BB1', 'j', 25), rail('BB1', 'top-', 25), 11]]
    },
    {
      id: 'B1-MIN-MCLR', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'PIC1', moduleLabel: 'PIC1 MinSys', modulePin: 'MCLR pull-up (+5 V leg)',
      via: '10 kΩ to +5 V (no diode)', picBoard: 'PIC1', picPinName: 'MCLR/VPP', picPinNum: 1,
      color: 'red', note: '10 kΩ pull-up from MCLR (pin 1) to +5 V (no protection diode). Unplug this leg from +5 V before ICSP programming; plug it back after.',
      assumption: false,
      segments: [[hole('BB1', 'a', 14), rail('BB1', 'top+', 14), 20]]
    },
    {
      id: 'B1-ICSP-VPP', section: 'sec2', board: 'Board 1', category: 'signal', step: 3,
      module: 'ICSP1', moduleLabel: 'ICSP1 (K150)', modulePin: 'VPP (pin 1)',
      via: '—', picBoard: 'PIC1', picPinName: 'MCLR/VPP', picPinNum: 1,
      color: 'green', note: 'ASSUMPTION: K150 5-pin ICSP VPP → PIC1 MCLR (pin 1). Verify cable pinout.',
      assumption: true,
      segments: [[hole('BB1', 'i', 1), hole('BB1', 'a', 16), 20]]
    },
    {
      id: 'B1-ICSP-VDD', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'ICSP1', moduleLabel: 'ICSP1 (K150)', modulePin: 'VDD (pin 2)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION: ICSP1 VDD to Board 1 +5 V rail.',
      assumption: true,
      segments: [[hole('BB1', 'i', 2), rail('BB1', 'top+', 8), 11]]
    },
    {
      id: 'B1-ICSP-GND', section: 'sec2', board: 'Board 1', category: 'power', step: 3,
      module: 'ICSP1', moduleLabel: 'ICSP1 (K150)', modulePin: 'GND (pin 3)',
      via: '—', picBoard: null, picPinName: 'BB1 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION: ICSP1 GND to Board 1 GND rail.',
      assumption: true,
      segments: [[hole('BB1', 'i', 3), rail('BB1', 'top-', 8), 12]]
    },
    {
      id: 'B1-ICSP-PGD', section: 'sec2', board: 'Board 1', category: 'signal', step: 3,
      module: 'ICSP1', moduleLabel: 'ICSP1 (K150)', modulePin: 'PGD (pin 4)',
      via: '—', picBoard: 'PIC1', picPinName: 'RB7/PGD', picPinNum: 40,
      color: 'yellow', note: 'ASSUMPTION: ICSP1 PGD → PIC1 RB7 (pin 40). Keep RB6/RB7 free.',
      assumption: true,
      segments: [[hole('BB1', 'i', 4), hole('BB1', 'j', 16), 14]]
    },
    {
      id: 'B1-ICSP-PGC', section: 'sec2', board: 'Board 1', category: 'signal', step: 3,
      module: 'ICSP1', moduleLabel: 'ICSP1 (K150)', modulePin: 'PGC (pin 5)',
      via: '—', picBoard: 'PIC1', picPinName: 'RB6/PGC', picPinNum: 39,
      color: 'green', note: 'ASSUMPTION: ICSP1 PGC → PIC1 RB6 (pin 39). Keep RB6/RB7 free.',
      assumption: true,
      segments: [[hole('BB1', 'i', 5), hole('BB1', 'j', 17), 16]]
    },

    // =========================================================================
    // SECTION 2 — BOARD 2 MINIMUM SYSTEM (PIC2, Step 3) — 10 wires
    // =========================================================================
    {
      id: 'B2-MIN-VDD11', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'PIC2', moduleLabel: 'PIC2 MinSys', modulePin: 'VDD (pin 11)',
      via: '100 nF across 11–12', picBoard: 'PIC2', picPinName: 'VDD', picPinNum: 11,
      color: 'red', note: 'PIC2 lower power pin + 100 nF decoupling cap across pins 11–12 (routed to top+ Logic 5 V).',
      assumption: false,
      segments: [[hole('BB2', 'a', 24), rail('BB2', 'top+', 24), 22]]
    },
    {
      id: 'B2-MIN-VSS12', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'PIC2', moduleLabel: 'PIC2 MinSys', modulePin: 'VSS (pin 12)',
      via: '—', picBoard: 'PIC2', picPinName: 'VSS', picPinNum: 12,
      color: 'black', note: 'PIC2 lower ground pin.',
      assumption: false,
      segments: [[hole('BB2', 'a', 25), rail('BB2', 'bot-', 24), 11]]
    },
    {
      id: 'B2-MIN-VDD32', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'PIC2', moduleLabel: 'PIC2 MinSys', modulePin: 'VDD (pin 32)',
      via: '100 nF across 32–31', picBoard: 'PIC2', picPinName: 'VDD', picPinNum: 32,
      color: 'red', note: 'PIC2 upper power pin + 100 nF decoupling cap across pins 32–31.',
      assumption: false,
      segments: [[hole('BB2', 'j', 22), rail('BB2', 'top+', 22), 10]]
    },
    {
      id: 'B2-MIN-VSS31', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'PIC2', moduleLabel: 'PIC2 MinSys', modulePin: 'VSS (pin 31)',
      via: '—', picBoard: 'PIC2', picPinName: 'VSS', picPinNum: 31,
      color: 'black', note: 'PIC2 upper ground pin.',
      assumption: false,
      segments: [[hole('BB2', 'j', 23), rail('BB2', 'top-', 23), 11]]
    },
    {
      id: 'B2-MIN-MCLR', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'PIC2', moduleLabel: 'PIC2 MinSys', modulePin: 'MCLR pull-up (+5 V leg)',
      via: '10 kΩ to +5 V (no diode)', picBoard: 'PIC2', picPinName: 'MCLR/VPP', picPinNum: 1,
      color: 'red', note: '10 kΩ pull-up from MCLR (pin 1) to BB2 Logic +5 V rail (no protection diode). Unplug this leg from +5 V before ICSP programming; plug it back after.',
      assumption: false,
      segments: [[hole('BB2', 'a', 12), rail('BB2', 'top+', 12), 20]]
    },
    {
      id: 'B2-ICSP-VPP', section: 'sec2', board: 'Board 2', category: 'signal', step: 3,
      module: 'ICSP2', moduleLabel: 'ICSP2 (K150)', modulePin: 'VPP (pin 1)',
      via: '—', picBoard: 'PIC2', picPinName: 'MCLR/VPP', picPinNum: 1,
      color: 'green', note: 'ASSUMPTION: K150 5-pin ICSP VPP → PIC2 MCLR (pin 1).',
      assumption: true,
      segments: [[hole('BB2', 'i', 1), hole('BB2', 'a', 14), 20]]
    },
    {
      id: 'B2-ICSP-VDD', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'ICSP2', moduleLabel: 'ICSP2 (K150)', modulePin: 'VDD (pin 2)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION: ICSP2 VDD to BB2 +5 V logic rail.',
      assumption: true,
      segments: [[hole('BB2', 'i', 2), rail('BB2', 'top+', 7), 11]]
    },
    {
      id: 'B2-ICSP-GND', section: 'sec2', board: 'Board 2', category: 'power', step: 3,
      module: 'ICSP2', moduleLabel: 'ICSP2 (K150)', modulePin: 'GND (pin 3)',
      via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION: ICSP2 GND to BB2 GND rail.',
      assumption: true,
      segments: [[hole('BB2', 'i', 3), rail('BB2', 'top-', 7), 12]]
    },
    {
      id: 'B2-ICSP-PGD', section: 'sec2', board: 'Board 2', category: 'signal', step: 3,
      module: 'ICSP2', moduleLabel: 'ICSP2 (K150)', modulePin: 'PGD (pin 4)',
      via: '—', picBoard: 'PIC2', picPinName: 'RB7/PGD', picPinNum: 40,
      color: 'yellow', note: 'ASSUMPTION: ICSP2 PGD → PIC2 RB7 (pin 40).',
      assumption: true,
      segments: [[hole('BB2', 'i', 4), hole('BB2', 'j', 14), 14]]
    },
    {
      id: 'B2-ICSP-PGC', section: 'sec2', board: 'Board 2', category: 'signal', step: 3,
      module: 'ICSP2', moduleLabel: 'ICSP2 (K150)', modulePin: 'PGC (pin 5)',
      via: '—', picBoard: 'PIC2', picPinName: 'RB6/PGC', picPinNum: 39,
      color: 'green', note: 'ASSUMPTION: ICSP2 PGC → PIC2 RB6 (pin 39).',
      assumption: true,
      segments: [[hole('BB2', 'i', 5), hole('BB2', 'j', 15), 16]]
    },

    // =========================================================================
    // SECTION 4 — BOARD 1 NETLIST (PIC1, Authentication) — 25 Board-1 + 2 Inter-Board = 27
    // =========================================================================
    {
      id: 'B1-RC522-3V3', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: '3.3V',
      via: '—', picBoard: null, picPinName: '3.3 V rail (AMS1117)', picPinNum: null,
      color: 'orange', note: 'NOT 5 V! Supplied from AMS1117-3.3 bottom rail via median spine channel.',
      assumption: false,
      segments: [[mpin('RC522', '3.3V'), rail('BB1', 'bot+', 22), 18, ROUTE_KIOSK(-6)]]
    },
    {
      id: 'B1-RC522-GND', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'RC522 ground to BB1 GND rail via median spine channel.',
      assumption: false,
      segments: [[mpin('RC522', 'GND'), rail('BB1', 'top-', 30), 16, ROUTE_KIOSK(-4)]]
    },
    {
      id: 'B1-RC522-SDA', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'SDA / NSS (chip select)',
      picBoard: 'PIC1', picPinName: 'RB0', picPinNum: 33,
      color: 'blue', assumption: false,
      ...shiftedPath('BSS2', 3, hole('BB1', 'j', 23), mpin('RC522', 'SDA'),
        ROUTE_KIOSK(-2), 18)
    },
    {
      id: 'B1-RC522-RST', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'RST',
      picBoard: 'PIC1', picPinName: 'RB1', picPinNum: 34,
      color: 'green', assumption: false,
      ...shiftedPath('BSS1', 4, hole('BB1', 'j', 22), mpin('RC522', 'RST'),
        ROUTE_KIOSK(0), 21)
    },
    {
      id: 'B1-RC522-SCK', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'SCK',
      picBoard: 'PIC1', picPinName: 'RC3', picPinNum: 18,
      color: 'blue', assumption: false,
      ...shiftedPath('BSS2', 1, hole('BB1', 'b', 33), mpin('RC522', 'SCK'),
        ROUTE_KIOSK(2), 24)
    },
    {
      id: 'B1-RC522-MOSI', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'MOSI',
      picBoard: 'PIC1', picPinName: 'RC5/SDO', picPinNum: 24,
      color: 'blue', assumption: false,
      ...shiftedPath('BSS2', 2, hole('BB1', 'j', 32), mpin('RC522', 'MOSI'),
        ROUTE_KIOSK(4), 19)
    },
    {
      id: 'B1-RC522-MISO', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'MISO',
      picBoard: 'PIC1', picPinName: 'RC4/SDI', picPinNum: 23,
      color: 'blue', assumption: false,
      ...shiftedPath('BSS1', 3, hole('BB1', 'j', 33), mpin('RC522', 'MISO'),
        ROUTE_KIOSK(6), 14, true)
    },
    {
      id: 'B1-R307-VCC', section: 'sec4', board: 'Board 1', category: 'power', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'VCC (5V, pin 1)',
      via: '100 µF / 16 V electrolytic (+) at connector pin 1', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: 'R307 main +5 V supply (4.2–6 V, ~50 mA typ / 80 mA peak) via median spine channel to BB1 +5 V rail, with a local 100 µF / 16 V electrolytic across pin 1 (+ leg) and pin 2 (− white stripe) right at the connector.',
      assumption: false,
      segments: [[mpin('R307', '5V'), rail('BB1', 'top+', 45), 16, ROUTE_R307(-4)]]
    },
    {
      id: 'B1-R307-GND', section: 'sec4', board: 'Board 1', category: 'power', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'GND (pin 2)',
      via: '100 µF / 16 V electrolytic (−, stripe) at connector pin 2', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'R307 ground via median spine channel to BB1 GND rail (local 100 µF / 16 V electrolytic − white-stripe leg at connector pin 2).',
      assumption: false,
      segments: [[mpin('R307', 'GND'), rail('BB1', 'top-', 45), 14, ROUTE_R307(-2)]]
    },
    {
      id: 'B1-R307-3V3T', section: 'sec4', board: 'Board 1', category: 'power', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: '3.3VT (pin 6, touch supply)',
      via: '—', picBoard: null, picPinName: '3.3 V rail (AMS1117)', picPinNum: null,
      color: 'orange', note: 'R307 pin 6 fed from AMS1117-3.3 (3.3 V touch-detect supply only; pin 5 TOUCH left unconnected). Routed cleanly around BB1 front/outer edge to bot+40.',
      assumption: false,
      segments: [[mpin('R307', '3.3VT'), rail('BB1', 'bot+', 40), 14, [wp(0, 1.6, 112), wp(-96, 1.6, 116), wp(-106, 1.6, 178), wp(-174, 1.6, 178), wp(-174, 1.6, 112)]]]
    },
    {
      id: 'B1-R307-RXD', section: 'sec4', board: 'Board 1', category: 'signal', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'RXD (pin 4)',
      picBoard: 'PIC1', picPinName: 'RC6/TX', picPinNum: 25,
      color: 'white', assumption: false,
      ...shiftedPath('BSS1', 2, hole('BB1', 'j', 31), mpin('R307', 'RXD'),
        ROUTE_R307(2), 23)
    },
    {
      id: 'B1-R307-TXD', section: 'sec4', board: 'Board 1', category: 'signal', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'TXD (pin 3)',
      picBoard: 'PIC1', picPinName: 'RC7/RX', picPinNum: 26,
      color: 'white', assumption: false,
      ...shiftedPath('BSS1', 1, hole('BB1', 'j', 30), mpin('R307', 'TXD'),
        ROUTE_R307(4), 17, true)
    },
    ...Object.entries(SHIFTERS).flatMap(([id, spec]) => shifterPower(id, spec)),
    {
      id: 'B1-BTN-ENROL', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'ENROL Button', modulePin: 'Switch',
      via: 'switch to GND, 10 kΩ pull-up to +5 V', picBoard: 'PIC1', picPinName: 'RB2', picPinNum: 35,
      color: 'yellow', note: '10 kΩ from BB1 i21 to logic +5 V (top+ 21). Hold ENROL+DELETE 3 s to clear all.',
      assumption: false,
      segments: [
        [hole('BB1', 'a', 6), rail('BB1', 'bot-', 6), 10],
        [hole('BB1', 'i', 8), hole('BB1', 'j', 21), 16]
      ]
    },
    {
      id: 'B1-BTN-DELETE', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'DELETE Button', modulePin: 'Switch',
      via: 'switch to GND, 10 kΩ pull-up to +5 V', picBoard: 'PIC1', picPinName: 'RB4', picPinNum: 37,
      color: 'yellow', note: '10 kΩ from BB1 i19 to logic +5 V (top+ 19). Hold ENROL+DELETE 3 s to clear all.',
      assumption: false,
      segments: [
        [hole('BB1', 'a', 10), rail('BB1', 'bot-', 10), 10],
        [hole('BB1', 'i', 12), hole('BB1', 'j', 19), 14]
      ]
    },
    {
      id: 'B1-LED-GREEN', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'Green LED', modulePin: 'Anode (+)',
      via: '330 Ω to GND', picBoard: 'PIC1', picPinName: 'RD0', picPinNum: 19,
      color: 'green', note: 'Access granted LED via 330 Ω resistor (BB1 col 58).',
      assumption: false,
      segments: [[hole('BB1', 'b', 34), hole('BB1', 'j', 58), 21]]
    },
    {
      id: 'B1-LED-RED', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'Red LED', modulePin: 'Anode (+)',
      via: '330 Ω to GND', picBoard: 'PIC1', picPinName: 'RD1', picPinNum: 20,
      color: 'green', note: 'Access denied LED via 330 Ω resistor (BB1 col 60).',
      assumption: false,
      segments: [[hole('BB1', 'b', 35), hole('BB1', 'j', 60), 25]]
    },
    {
      id: 'B1-LED-YELLOW', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'Yellow LED (admin)', modulePin: 'Anode (+)',
      via: '330 Ω to GND', picBoard: 'PIC1', picPinName: 'RD2', picPinNum: 21,
      color: 'green', note: 'Admin / enrolment LED via 330 Ω resistor (BB1 col 62).',
      assumption: false,
      segments: [[hole('BB1', 'j', 35), hole('BB1', 'j', 62), 27]]
    },

    // =========================================================================
    // INTER-BOARD LINK (Appears in BOTH Section 4 & Section 5 — ONE physical wire each!)
    // =========================================================================
    {
      id: 'LINK-TX-RX', section: 'sec4+sec5', board: 'Inter-Board', category: 'signal', step: 8,
      module: 'LINK', moduleLabel: 'Inter-Board Link', modulePin: 'PIC1 RD7 → PIC2 RC7',
      via: '—', picBoard: 'BOTH',
      picPinName: 'PIC1 RD7 (30) → PIC2 RC7/RX (26)', picPinNum: 30,
      pic1PinName: 'RD7', pic1PinNum: 30,
      pic2PinName: 'RC7/RX', pic2PinNum: 26,
      color: 'white', note: 'One-way 9600 baud UART link across underside channel (software TX on PIC1 → hardware RX on PIC2).',
      assumption: false,
      segments: [[hole('BB1', 'j', 26), hole('BB2', 'j', 28), 18, [wp(-104, 1.5, 80), wp(0, 1.5, 80), wp(106, 1.5, 80)]]]
    },
    {
      id: 'LINK-GND', section: 'sec4+sec5', board: 'Inter-Board', category: 'power', step: 8,
      module: 'LINK', moduleLabel: 'Inter-Board Common GND', modulePin: 'BB1 GND ↔ BB2 GND',
      via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
      color: 'black', note: 'Direct inter-board ground reference required for the UART link.',
      assumption: false,
      segments: [[rail('BB1', 'top-', 28), rail('BB2', 'bot-', 28), 16, [wp(-104, 1.5, 84), wp(0, 1.5, 84), wp(106, 1.5, 84)]]]
    },

    // =========================================================================
    // SECTION 5 — BOARD 2 NETLIST (PIC2, Gates & Lot) — 62 Board-2 entries (+2 Inter-Board = 64)
    // =========================================================================

    // --- 8× FC-51 IR Spot Sensors (Spots 1–4 Left Hall Tray, Spots 5–8 Right Hall Tray) ---
    ...[
      { n: 1, rd: 'RD0', pin: 19, col: 32, row: 'b', vccCol: 28, gndCol: 28, side: 'L' },
      { n: 2, rd: 'RD1', pin: 20, col: 33, row: 'b', vccCol: 30, gndCol: 30, side: 'L' },
      { n: 3, rd: 'RD2', pin: 21, col: 33, row: 'j', vccCol: 35, gndCol: 35, side: 'L' },
      { n: 4, rd: 'RD3', pin: 22, col: 32, row: 'j', vccCol: 34, gndCol: 34, side: 'L' },
      { n: 5, rd: 'RD4', pin: 27, col: 27, row: 'j', vccCol: 54, gndCol: 54, side: 'R' },
      { n: 6, rd: 'RD5', pin: 28, col: 26, row: 'j', vccCol: 56, gndCol: 56, side: 'R' },
      { n: 7, rd: 'RD6', pin: 29, col: 25, row: 'j', vccCol: 58, gndCol: 58, side: 'R' },
      { n: 8, rd: 'RD7', pin: 30, col: 24, row: 'j', vccCol: 60, gndCol: 60, side: 'R' }
    ].flatMap((s) => {
      const idxInSide = s.side === 'L' ? s.n : s.n - 4;
      const mkRoute = (extra) => (s.side === 'L' ? routeFC51Left(s.n, idxInSide + extra) : routeFC51Right(s.n, idxInSide + extra));
      return [
        {
          id: `B2-FC51-${s.n}-OUT`, section: 'sec5', board: 'Board 2', category: 'signal', step: 7,
          module: 'FC51_ARRAY', moduleLabel: `FC-51 Spot #${s.n}`, modulePin: 'OUT',
          via: '—', picBoard: 'PIC2', picPinName: s.rd, picPinNum: s.pin,
          color: 'yellow', note: `Spot #${s.n} (${s.side === 'L' ? 'Left' : 'Right'} hall bay) IR output via outer cable tray (LOW = car).`,
          assumption: false,
          segments: [[mpin(`FC51_${s.n}`, 'OUT'), hole('BB2', s.row, s.col), 16, mkRoute(0)]]
        },
        {
          id: `B2-FC51-${s.n}-VCC`, section: 'sec5', board: 'Board 2', category: 'power', step: 7,
          module: 'FC51_ARRAY', moduleLabel: `FC-51 Spot #${s.n}`, modulePin: 'VCC (5V)',
          via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
          color: 'red', note: `Spot #${s.n} 5 V power from BB2 top+ logic rail via outer cable tray.`,
          assumption: false,
          segments: [[mpin(`FC51_${s.n}`, 'VCC'), rail('BB2', 'top+', s.vccCol), 14, mkRoute(0.4)]]
        },
        {
          id: `B2-FC51-${s.n}-GND`, section: 'sec5', board: 'Board 2', category: 'power', step: 7,
          module: 'FC51_ARRAY', moduleLabel: `FC-51 Spot #${s.n}`, modulePin: 'GND',
          via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
          color: 'black', note: `Spot #${s.n} ground to BB2 GND rail via outer cable tray.`,
          assumption: false,
          segments: [[mpin(`FC51_${s.n}`, 'GND'), rail('BB2', 'top-', s.gndCol), 12, mkRoute(0.8)]]
        }
      ];
    }),

    // --- 2× SG90 Barrier Servos (Step 5) ---
    {
      id: 'B2-SERVO-ENTRY-SIG', section: 'sec5', board: 'Board 2', category: 'signal', step: 5,
      module: 'SERVO_ENTRY', moduleLabel: 'SG90 Entry Servo', modulePin: 'Signal (orange)',
      via: '—', picBoard: 'PIC2', picPinName: 'RC2/CCP1', picPinNum: 17,
      color: 'purple', note: 'Entry barrier PWM (~1443 µs closed / ~2000 µs open) routed via Entry pillar shaft.',
      assumption: false,
      segments: [[mpin('SERVO_ENTRY', 'SIG'), hole('BB2', 'b', 30), 18, ROUTE_ENTRY_SERVO]]
    },
    {
      id: 'B2-SERVO-ENTRY-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 5,
      module: 'SERVO_ENTRY', moduleLabel: 'SG90 Entry Servo', modulePin: 'VCC (red)',
      via: '—', picBoard: null, picPinName: 'BB2 Servo 5 V rail', picPinNum: null,
      color: 'red', note: 'Powered from SEPARATE Servo 5 V rail (BB2 bot+) + 1000 µF cap.',
      assumption: false,
      segments: [[mpin('SERVO_ENTRY', 'VCC'), rail('BB2', 'bot+', 44), 14, ROUTE_ENTRY_SERVO]]
    },
    {
      id: 'B2-SERVO-ENTRY-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 5,
      module: 'SERVO_ENTRY', moduleLabel: 'SG90 Entry Servo', modulePin: 'GND (brown)',
      via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
      color: 'black', note: 'Entry servo ground to BB2 common GND (bot-).',
      assumption: false,
      segments: [[mpin('SERVO_ENTRY', 'GND'), rail('BB2', 'bot-', 44), 12, ROUTE_ENTRY_SERVO]]
    },
    {
      id: 'B2-SERVO-EXIT-SIG', section: 'sec5', board: 'Board 2', category: 'signal', step: 5,
      module: 'SERVO_EXIT', moduleLabel: 'SG90 Exit Servo', modulePin: 'Signal (orange)',
      via: '—', picBoard: 'PIC2', picPinName: 'RC1', picPinNum: 16,
      color: 'purple', note: 'Exit barrier PWM routed via Exit pillar shaft directly into BB2.',
      assumption: false,
      segments: [[mpin('SERVO_EXIT', 'SIG'), hole('BB2', 'b', 29), 18, ROUTE_EXIT_SERVO]]
    },
    {
      id: 'B2-SERVO-EXIT-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 5,
      module: 'SERVO_EXIT', moduleLabel: 'SG90 Exit Servo', modulePin: 'VCC (red)',
      via: '—', picBoard: null, picPinName: 'BB2 Servo 5 V rail', picPinNum: null,
      color: 'red', note: 'Powered from SEPARATE Servo 5 V rail (BB2 bot+) + 1000 µF cap.',
      assumption: false,
      segments: [[mpin('SERVO_EXIT', 'VCC'), rail('BB2', 'bot+', 50), 14, ROUTE_EXIT_SERVO]]
    },
    {
      id: 'B2-SERVO-EXIT-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 5,
      module: 'SERVO_EXIT', moduleLabel: 'SG90 Exit Servo', modulePin: 'GND (brown)',
      via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
      color: 'black', note: 'Exit servo ground to BB2 common GND (bot-).',
      assumption: false,
      segments: [[mpin('SERVO_EXIT', 'GND'), rail('BB2', 'bot-', 50), 12, ROUTE_EXIT_SERVO]]
    },

    // --- DFPlayer Mini + Speaker (Step 10) ---
    {
      id: 'B2-DFP-RX', section: 'sec5', board: 'Board 2', category: 'signal', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'RX (pin 2)',
      via: '1 kΩ series', picBoard: 'PIC2', picPinName: 'RC6/TX', picPinNum: 25,
      color: 'white', note: '9600 baud UART TX→DFPlayer RX through 1 kΩ series resistor (BB2 col 49).',
      assumption: false,
      segments: [
        [hole('BB2', 'j', 29), hole('BB2', 'j', 49), 20],
        [hole('BB2', 'a', 49), hole('BB2', 'a', 53), 12]
      ]
    },
    {
      id: 'B2-DFP-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'VCC (pin 1)',
      via: '470 µF / 16 V cap (+) in BB2 b52', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'DFPlayer 5 V logic supply (BB2 a52 → top+ logic 5 V, NOT servo rail!). 470 µF / 16 V electrolytic decoupling cap + leg sits directly in BB2 b52 (same col 52 strip as pin 1 VCC; no rail routing).',
      assumption: false,
      segments: [[hole('BB2', 'a', 52), rail('BB2', 'top+', 52), 20]]
    },
    {
      id: 'B2-DFP-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'GND (pin 7)',
      via: '470 µF / 16 V cap (−, stripe) in BB2 b58', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'DFPlayer ground to BB2 common GND rail (BB2 a58 → bot- col 58). 470 µF / 16 V electrolytic decoupling cap − white-stripe leg sits directly in BB2 b58 (same col 58 strip as pin 7 GND; no rail routing).',
      assumption: false,
      segments: [[hole('BB2', 'a', 58), rail('BB2', 'bot-', 58), 10]]
    },
    {
      id: 'B2-DFP-SPK1', section: 'sec5', board: 'Board 2', category: 'signal', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'SPK_1 (pin 6)',
      via: '—', picBoard: null, picPinName: 'Speaker (+)', picPinNum: null,
      color: 'green', note: 'Speaker 4–8 Ω, ≤3 W terminal 1 beside Board 2 (DF TX not connected).',
      assumption: false,
      segments: [[hole('BB2', 'a', 57), mpin('SPEAKER', 'SPK+'), 22]]
    },
    {
      id: 'B2-DFP-SPK2', section: 'sec5', board: 'Board 2', category: 'signal', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'SPK_2 (pin 8)',
      via: '—', picBoard: null, picPinName: 'Speaker (−)', picPinNum: null,
      color: 'green', note: 'Speaker 4–8 Ω, ≤3 W terminal 2.',
      assumption: false,
      segments: [[hole('BB2', 'a', 59), mpin('SPEAKER', 'SPK-'), 20]]
    },

    // --- AT24C256 DIP-8 I2C EEPROM (Step 11 · BB2 cols 36–39, rows e & f) ---
    {
      id: 'B2-EEP-SCL', section: 'sec5', board: 'Board 2', category: 'signal', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'SCL (pin 6)',
      via: '4.7 kΩ pull-up to 5 V', picBoard: 'PIC2', picPinName: 'RC3/SCL', picPinNum: 18,
      color: 'blue', note: 'I2C clock to DIP-8 pin 6 (BB2 f38, addr 0x50). 4.7 kΩ pull-up to +5 V on col 38 (i38 → top+ 38).',
      assumption: false,
      segments: [[hole('BB2', 'b', 31), hole('BB2', 'h', 38), 18]]
    },
    {
      id: 'B2-EEP-SDA', section: 'sec5', board: 'Board 2', category: 'signal', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'SDA (pin 5)',
      via: '4.7 kΩ pull-up to 5 V', picBoard: 'PIC2', picPinName: 'RC4/SDA', picPinNum: 23,
      color: 'blue', note: 'I2C data to DIP-8 pin 5 (BB2 f39). 4.7 kΩ pull-up to +5 V on col 39 (i39 → top+ 39).',
      assumption: false,
      segments: [[hole('BB2', 'j', 31), hole('BB2', 'h', 39), 15]]
    },
    {
      id: 'B2-EEP-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'VCC (pin 8)',
      via: '100 nF ceramic to pin 4 (g36↔d39)', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'AT24C256 DIP-8 pin 8 VCC (BB2 f36 → top+ col 36) with 100 nF ceramic (non-polarized) to pin 4 GND right beside the chip. Note: PU18 is 1.8–3.6 V; use 24LC256 or AT24C256C for 5 V.',
      assumption: false,
      segments: [[hole('BB2', 'j', 36), rail('BB2', 'top+', 36), 10]]
    },
    {
      id: 'B2-EEP-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'GND (pin 4)',
      via: '100 nF ceramic to pin 8 (d39↔g36)', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'AT24C256 DIP-8 pin 4 GND (BB2 e39, a39 → bot- col 39) with 100 nF ceramic (non-polarized) to pin 8 VCC.',
      assumption: false,
      segments: [[hole('BB2', 'a', 39), rail('BB2', 'bot-', 39), 10]]
    },
    {
      id: 'B2-EEP-A0', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'A0 (pin 1)',
      via: '—', picBoard: null, picPinName: 'GND (addr 0x50)', picPinNum: null,
      color: 'black', note: 'Address bit A0 (DIP-8 pin 1 at BB2 e36) tied to GND for I2C address 0x50.',
      assumption: false,
      segments: [[hole('BB2', 'a', 36), rail('BB2', 'bot-', 35), 10]]
    },
    {
      id: 'B2-EEP-A1', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'A1 (pin 2)',
      via: '—', picBoard: null, picPinName: 'GND (addr 0x50)', picPinNum: null,
      color: 'black', note: 'Address bit A1 (DIP-8 pin 2 at BB2 e37) tied to GND for I2C address 0x50.',
      assumption: false,
      segments: [[hole('BB2', 'a', 37), rail('BB2', 'bot-', 36), 10]]
    },
    {
      id: 'B2-EEP-A2', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'A2 / NC (pin 3)',
      via: '—', picBoard: null, picPinName: 'GND (addr 0x50)', picPinNum: null,
      color: 'black', note: 'Pin 3 A2/NC (DIP-8 at BB2 e38) tied to GND for I2C address 0x50.',
      assumption: false,
      segments: [[hole('BB2', 'a', 38), rail('BB2', 'bot-', 37), 10]]
    },
    {
      id: 'B2-EEP-WP', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 DIP-8', modulePin: 'WP (pin 7)',
      via: '—', picBoard: null, picPinName: 'GND (write enabled)', picPinNum: null,
      color: 'black', note: 'Write-Protect pin 7 (DIP-8 at BB2 f37, j37 → top- col 37) tied to GND so PIC2 can write log entries.',
      assumption: false,
      segments: [[hole('BB2', 'j', 37), rail('BB2', 'top-', 37), 10]]
    },

    // --- 16×2 LCD (in Hall_Right Wall) + 10 kΩ Pot + 220 Ω Backlight (Step 4) ---
    {
      id: 'B2-LCD-RS', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'RS (pin 4)',
      via: '—', picBoard: 'PIC2', picPinName: 'RE0', picPinNum: 8,
      color: 'green', note: 'Register Select via LCD wall right-corner drop. Set ADCON1 = 0x06.',
      assumption: false,
      segments: [[hole('BB2', 'b', 21), mpin('LCD1602', 'RS'), 16, ROUTE_LCD(-4).slice().reverse()]]
    },
    {
      id: 'B2-LCD-E', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'E (pin 6)',
      via: '—', picBoard: 'PIC2', picPinName: 'RE1', picPinNum: 9,
      color: 'green', note: 'LCD Enable strobe.',
      assumption: false,
      segments: [[hole('BB2', 'b', 22), mpin('LCD1602', 'E'), 16, ROUTE_LCD(-2).slice().reverse()]]
    },
    {
      id: 'B2-LCD-D4', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'D4 (pin 11)',
      via: '—', picBoard: 'PIC2', picPinName: 'RA0', picPinNum: 2,
      color: 'green', note: '4-bit data bus bit 4.',
      assumption: false,
      segments: [[hole('BB2', 'b', 15), mpin('LCD1602', 'D4'), 16, ROUTE_LCD(0).slice().reverse()]]
    },
    {
      id: 'B2-LCD-D5', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'D5 (pin 12)',
      via: '—', picBoard: 'PIC2', picPinName: 'RA1', picPinNum: 3,
      color: 'green', note: '4-bit data bus bit 5.',
      assumption: false,
      segments: [[hole('BB2', 'b', 16), mpin('LCD1602', 'D5'), 16, ROUTE_LCD(2).slice().reverse()]]
    },
    {
      id: 'B2-LCD-D6', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'D6 (pin 13)',
      via: '—', picBoard: 'PIC2', picPinName: 'RA2', picPinNum: 4,
      color: 'green', note: '4-bit data bus bit 6.',
      assumption: false,
      segments: [[hole('BB2', 'b', 17), mpin('LCD1602', 'D6'), 16, ROUTE_LCD(4).slice().reverse()]]
    },
    {
      id: 'B2-LCD-D7', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'D7 (pin 14)',
      via: '—', picBoard: 'PIC2', picPinName: 'RA3', picPinNum: 5,
      color: 'green', note: '4-bit data bus bit 7.',
      assumption: false,
      segments: [[hole('BB2', 'b', 18), mpin('LCD1602', 'D7'), 16, ROUTE_LCD(6).slice().reverse()]]
    },
    {
      id: 'B2-LCD-VSS', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'VSS (pin 1)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'LCD logic ground.',
      assumption: false,
      segments: [[mpin('LCD1602', 'VSS'), rail('BB2', 'top-', 10), 14, ROUTE_LCD(-8)]]
    },
    {
      id: 'B2-LCD-RW', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'RW (pin 5)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'Tied to GND (write-only mode).',
      assumption: false,
      segments: [[mpin('LCD1602', 'RW'), rail('BB2', 'top-', 14), 14, ROUTE_LCD(-6)]]
    },
    {
      id: 'B2-LCD-K', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'K (pin 16)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'LCD backlight cathode to GND.',
      assumption: false,
      segments: [[mpin('LCD1602', 'K'), rail('BB2', 'top-', 46), 14, ROUTE_LCD(12)]]
    },
    {
      id: 'B2-LCD-VDD', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'VDD (pin 2)',
      via: '—', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: 'LCD 5 V logic supply.',
      assumption: false,
      segments: [[mpin('LCD1602', 'VDD'), rail('BB2', 'top+', 10), 14, ROUTE_LCD(-10)]]
    },
    {
      id: 'B2-LCD-V0', section: 'sec5', board: 'Board 2', category: 'signal', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'V0 (pin 3)',
      via: '10 kΩ pot wiper', picBoard: null, picPinName: 'Contrast Pot wiper', picPinNum: null,
      color: 'green', note: 'LCD contrast voltage from 10 kΩ potentiometer wiper (BB2 col 43).',
      assumption: false,
      segments: [[hole('BB2', 'j', 43), mpin('LCD1602', 'V0'), 16, ROUTE_LCD(8).slice().reverse()]]
    },
    {
      id: 'B2-POT-5V', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '10 kΩ Contrast Pot', modulePin: 'End 1 (+5V)',
      via: '—', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: '10 kΩ contrast pot top terminal to Logic 5 V.',
      assumption: false,
      segments: [[hole('BB2', 'j', 42), rail('BB2', 'top+', 42), 10]]
    },
    {
      id: 'B2-POT-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '10 kΩ Contrast Pot', modulePin: 'End 2 (GND)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: '10 kΩ contrast pot bottom terminal to GND.',
      assumption: false,
      segments: [[hole('BB2', 'j', 44), rail('BB2', 'top-', 44), 10]]
    },
    {
      id: 'B2-LCD-A', section: 'sec5', board: 'Board 2', category: 'power', step: 4,
      module: 'LCD1602', moduleLabel: '16×2 LCD', modulePin: 'A (pin 15)',
      via: '220 Ω series', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: 'LCD backlight anode via 220 Ω resistor (BB2 col 46) from Logic 5 V rail.',
      assumption: false,
      segments: [
        [rail('BB2', 'top+', 46), hole('BB2', 'j', 46), 10],
        [hole('BB2', 'a', 46), mpin('LCD1602', 'A'), 16, ROUTE_LCD(10).slice().reverse()]
      ]
    },

    // --- 2× HC-SR04 Ultrasonic Gate Sensors (Step 6) ---
    {
      id: 'B2-US-ENTRY-TRIG', section: 'sec5', board: 'Board 2', category: 'signal', step: 6,
      module: 'HCSR04_ENTRY', moduleLabel: 'HC-SR04 Entry', modulePin: 'TRIG',
      via: '—', picBoard: 'PIC2', picPinName: 'RB0', picPinNum: 33,
      color: 'green', note: 'Entry portal ultrasonic trigger routed down Entry pillar shaft & under Gate_Tile.',
      assumption: false,
      segments: [[hole('BB2', 'j', 21), mpin('HCSR04_ENTRY', 'TRIG'), 16, ROUTE_ENTRY_GATE.slice().reverse()]]
    },
    {
      id: 'B2-US-ENTRY-ECHO', section: 'sec5', board: 'Board 2', category: 'signal', step: 6,
      module: 'HCSR04_ENTRY', moduleLabel: 'HC-SR04 Entry', modulePin: 'ECHO',
      via: '—', picBoard: 'PIC2', picPinName: 'RB1', picPinNum: 34,
      color: 'yellow', note: 'Entry portal ultrasonic echo return.',
      assumption: false,
      segments: [[mpin('HCSR04_ENTRY', 'ECHO'), hole('BB2', 'j', 20), 16, ROUTE_ENTRY_GATE]]
    },
    {
      id: 'B2-US-ENTRY-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 6,
      module: 'HCSR04_ENTRY', moduleLabel: 'HC-SR04 Entry', modulePin: 'VCC (5V)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'HC-SR04 Entry 5 V power from BB2 top+ logic rail.',
      assumption: false,
      segments: [[mpin('HCSR04_ENTRY', 'VCC'), rail('BB2', 'top+', 48), 14, ROUTE_ENTRY_GATE]]
    },
    {
      id: 'B2-US-ENTRY-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 6,
      module: 'HCSR04_ENTRY', moduleLabel: 'HC-SR04 Entry', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'HC-SR04 Entry ground to BB2 GND rail.',
      assumption: false,
      segments: [[mpin('HCSR04_ENTRY', 'GND'), rail('BB2', 'top-', 48), 12, ROUTE_ENTRY_GATE]]
    },
    {
      id: 'B2-US-EXIT-TRIG', section: 'sec5', board: 'Board 2', category: 'signal', step: 6,
      module: 'HCSR04_EXIT', moduleLabel: 'HC-SR04 Exit', modulePin: 'TRIG',
      via: '—', picBoard: 'PIC2', picPinName: 'RB2', picPinNum: 35,
      color: 'green', note: 'Exit portal ultrasonic trigger routed down Exit pillar shaft straight to BB2.',
      assumption: false,
      segments: [[hole('BB2', 'j', 19), mpin('HCSR04_EXIT', 'TRIG'), 16, ROUTE_EXIT_GATE.slice().reverse()]]
    },
    {
      id: 'B2-US-EXIT-ECHO', section: 'sec5', board: 'Board 2', category: 'signal', step: 6,
      module: 'HCSR04_EXIT', moduleLabel: 'HC-SR04 Exit', modulePin: 'ECHO',
      via: '—', picBoard: 'PIC2', picPinName: 'RB3/PGM', picPinNum: 36,
      color: 'yellow', note: 'Exit portal ultrasonic echo return (LVP off so RB3 is normal I/O).',
      assumption: false,
      segments: [[mpin('HCSR04_EXIT', 'ECHO'), hole('BB2', 'j', 18), 16, ROUTE_EXIT_GATE]]
    },
    {
      id: 'B2-US-EXIT-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 6,
      module: 'HCSR04_EXIT', moduleLabel: 'HC-SR04 Exit', modulePin: 'VCC (5V)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'HC-SR04 Exit 5 V power from BB2 top+ logic rail.',
      assumption: false,
      segments: [[mpin('HCSR04_EXIT', 'VCC'), rail('BB2', 'top+', 50), 14, ROUTE_EXIT_GATE]]
    },
    {
      id: 'B2-US-EXIT-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 6,
      module: 'HCSR04_EXIT', moduleLabel: 'HC-SR04 Exit', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'HC-SR04 Exit ground to BB2 GND rail.',
      assumption: false,
      segments: [[mpin('HCSR04_EXIT', 'GND'), rail('BB2', 'top-', 50), 12, ROUTE_EXIT_GATE]]
    },

    // --- Log Button (Step 11) ---
    {
      id: 'B2-BTN-LOG', section: 'sec5', board: 'Board 2', category: 'signal', step: 11,
      module: 'B2_LOG_BTN', moduleLabel: 'Log Button', modulePin: 'Switch',
      via: 'switch to GND, 10 kΩ pull-up to +5 V', picBoard: 'PIC2', picPinName: 'RB4', picPinNum: 37,
      color: 'yellow', note: '10 kΩ from BB2 i17 to logic +5 V (top+ 17). Press to scroll the EEPROM log.',
      assumption: false,
      segments: [
        [hole('BB2', 'a', 7), rail('BB2', 'bot-', 7), 10],
        [hole('BB2', 'i', 9), hole('BB2', 'j', 17), 16]
      ]
    }
  ];

  // Discrete passive components plugged directly into breadboard power rails (audited alongside NETLIST)
  const DISCRETE_RAIL_CONNECTIONS = [
    ...BUTTON_PULLUPS.map(({ bb, module, label, col }) => ({
      id: 'RES-' + label + '-10K', module, bb, side: 'top+', col, assumption: false
    })),
    { id: 'CAP-BB1-100uF+',      module: 'PSU_5V',    bb: 'BB1', side: 'top+', col: 4,  assumption: false },
    { id: 'CAP-BB1-100uF-',      module: 'PSU_5V',    bb: 'BB1', side: 'top-', col: 4,  assumption: false },
    { id: 'CAP-BB1-100nF-IN+',   module: 'PSU_5V',    bb: 'BB1', side: 'top+', col: 3,  assumption: false },
    { id: 'CAP-BB1-100nF-IN-',   module: 'PSU_5V',    bb: 'BB1', side: 'top-', col: 3,  assumption: false },
    { id: 'CAP-BB2-100uF+',      module: 'PSU_5V',    bb: 'BB2', side: 'top+', col: 4,  assumption: false },
    { id: 'CAP-BB2-100uF-',      module: 'PSU_5V',    bb: 'BB2', side: 'top-', col: 4,  assumption: false },
    { id: 'CAP-BB2-100nF-IN+',   module: 'PSU_5V',    bb: 'BB2', side: 'top+', col: 6,  assumption: false },
    { id: 'CAP-BB2-100nF-IN-',   module: 'PSU_5V',    bb: 'BB2', side: 'top-', col: 6,  assumption: false },
    { id: 'CAP-AMS1117-10uF+',   module: 'AMS1117',   bb: 'BB1', side: 'bot+', col: 12, assumption: true },
    { id: 'CAP-AMS1117-10uF-',   module: 'AMS1117',   bb: 'BB1', side: 'bot-', col: 12, assumption: true },
    { id: 'CAP-BB2-1000uF+',     module: 'PSU_SERVO', bb: 'BB2', side: 'bot+', col: 56 },
    { id: 'CAP-BB2-1000uF-',     module: 'PSU_SERVO', bb: 'BB2', side: 'bot-', col: 56 },
    { id: 'CAP-PIC1-22pF-OSC1',  module: 'PIC1',      bb: 'BB1', side: 'bot-', col: 28 },
    { id: 'CAP-PIC1-22pF-OSC2',  module: 'PIC1',      bb: 'BB1', side: 'bot-', col: 29 },
    { id: 'CAP-PIC2-22pF-OSC1',  module: 'PIC2',      bb: 'BB2', side: 'bot-', col: 26 },
    { id: 'CAP-PIC2-22pF-OSC2',  module: 'PIC2',      bb: 'BB2', side: 'bot-', col: 27 },
    { id: 'LED-B1-GREEN-K',      module: 'B1_UI',     bb: 'BB1', side: 'bot-', col: 58 },
    { id: 'LED-B1-RED-K',        module: 'B1_UI',     bb: 'BB1', side: 'bot-', col: 60 },
    { id: 'LED-B1-YELLOW-K',     module: 'B1_UI',     bb: 'BB1', side: 'bot-', col: 62 },
    { id: 'RES-I2C-SCL-PU',      module: 'AT24C256',  bb: 'BB2', side: 'top+', col: 38 },
    { id: 'RES-I2C-SDA-PU',      module: 'AT24C256',  bb: 'BB2', side: 'top+', col: 39 }
  ];

  const EXPECTED_COUNTS = {
    sec4Total: 27,       // 25 Board 1 + 2 shared inter-board
    sec5Total: 68,       // 66 Board-2 (incl. AT24C256 DIP-8 all 8 pins; 470 µF DFPlayer cap sits across b52–b58) + 2 Inter-Board (Link RX + Common GND)
    sec4And5Unique: 93,  // 25 Board 1 + 66 Board 2 + 2 shared
    sec2MinSys: 24,      // 12 per PIC including the two RESET leads
    sec3Power: 19,       // 12 power feeds/bridges + 7 split-rail bridge jumpers (31↔33)
    totalWires: 136      // 93 + 24 + 19
  };

  function resolveRailCol(col) {
    if (global.BREADBOARD && typeof global.BREADBOARD.nearestRailCol === 'function') {
      return global.BREADBOARD.nearestRailCol(col);
    }
    const cols = [];
    for (let g = 0; g < 10; g++) {
      for (let k = 0; k < 5; k++) cols.push(3 + g * 6 + k);
    }
    let best = cols[0], bestDist = Infinity;
    for (let i = 0; i < cols.length; i++) {
      const d = Math.abs(cols[i] - col);
      if (d < bestDist) { bestDist = d; best = cols[i]; }
    }
    return best;
  }

  function railHalfKey(bb, side, col) {
    const rc = resolveRailCol(col);
    const half = rc <= 31 ? 'A' : 'B';
    return `${bb}.${side}.${half}`;
  }

  function runNetlistSelfCheck(renderedCount) {
    const errors = [];
    const warnings = [];

    const seenIds = new Set();
    for (const entry of NETLIST) {
      if (seenIds.has(entry.id)) errors.push(`Duplicate netlist ID: ${entry.id}`);
      seenIds.add(entry.id);
    }

    const sec4Count = NETLIST.filter((e) => e.section === 'sec4' || e.section === 'sec4+sec5').length;
    const sec5Count = NETLIST.filter((e) => e.section === 'sec5' || e.section === 'sec4+sec5').length;
    const sec45Unique = NETLIST.filter((e) => e.section === 'sec4' || e.section === 'sec5' || e.section === 'sec4+sec5').length;
    const sec2Count = NETLIST.filter((e) => e.section === 'sec2').length;
    const sec3Count = NETLIST.filter((e) => e.section === 'sec3').length;

    if (sec4Count !== EXPECTED_COUNTS.sec4Total) errors.push(`Sec 4 count: ${sec4Count} != ${EXPECTED_COUNTS.sec4Total}`);
    if (sec5Count !== EXPECTED_COUNTS.sec5Total) errors.push(`Sec 5 count: ${sec5Count} != ${EXPECTED_COUNTS.sec5Total}`);
    if (sec45Unique !== EXPECTED_COUNTS.sec4And5Unique) errors.push(`Sec 4+5 unique: ${sec45Unique} != ${EXPECTED_COUNTS.sec4And5Unique}`);
    if (NETLIST.length !== EXPECTED_COUNTS.totalWires) errors.push(`Total: ${NETLIST.length} != ${EXPECTED_COUNTS.totalWires}`);
    if (typeof renderedCount === 'number' && renderedCount !== NETLIST.length) {
      errors.push(`Rendered 3D wires (${renderedCount}) !== NETLIST (${NETLIST.length})`);
    }

    const SHARED_RAIL_PINS = new Set([11, 12, 31, 32]);
    const picBookings = { PIC1: new Map(), PIC2: new Map() };
    const book = (pic, pinNum, id) => {
      if (!pinNum) return;
      const map = picBookings[pic];
      if (!map.has(pinNum)) map.set(pinNum, []);
      map.get(pinNum).push(id);
    };

    for (const entry of NETLIST) {
      if (entry.picBoard === 'PIC1') book('PIC1', entry.picPinNum, entry.id);
      else if (entry.picBoard === 'PIC2') book('PIC2', entry.picPinNum, entry.id);
      else if (entry.picBoard === 'BOTH') {
        book('PIC1', entry.pic1PinNum, entry.id);
        book('PIC2', entry.pic2PinNum, entry.id);
      }
    }

    for (const pic of ['PIC1', 'PIC2']) {
      for (const [pinNum, ids] of picBookings[pic].entries()) {
        if (ids.length > 1) {
          if (SHARED_RAIL_PINS.has(pinNum)) continue;
          const prefix = pic === 'PIC1' ? 'B1' : 'B2';
          const mclrNets = [prefix + '-MIN-MCLR', prefix + '-ICSP-VPP', prefix + '-RESET-MCLR'];
          if (pinNum === 1 && ids.every((id) => mclrNets.includes(id))) continue;
          errors.push(`DOUBLE-BOOKED ${pic} pin ${pinNum}: ${ids.join(', ')}`);
        }
      }
    }

    // -------------------------------------------------------------------------
    // Power Rail Source, Split-Half Continuity & Servo Isolation Self-Check
    // Every rail half (A: cols 3-31, B: cols 33-61) touched by any module, PIC,
    // or passive must trace back to a real PSU/regulator source!
    // -------------------------------------------------------------------------
    const railAdj = new Map();
    const railDomains = new Map();
    const addEdge = (a, b) => {
      if (!railAdj.has(a)) railAdj.set(a, new Set());
      if (!railAdj.has(b)) railAdj.set(b, new Set());
      railAdj.get(a).add(b);
      railAdj.get(b).add(a);
    };
    const seedDomain = (key, domain) => {
      if (!railDomains.has(key)) railDomains.set(key, new Set());
      railDomains.get(key).add(domain);
    };

    const railTouches = [];
    const railHoleBookings = new Map();
    const bookRailHole = (bb, side, col, id) => {
      const rc = resolveRailCol(col);
      const hk = `${bb}.${side}.${rc}`;
      if (!railHoleBookings.has(hk)) railHoleBookings.set(hk, []);
      railHoleBookings.get(hk).push(id);
    };

    // 1. Gather rail bridges, PSU direct feeds, and all rail touches from NETLIST
    let amsVinRail = null;
    let amsGndRail = null;
    let amsVoutRail = null;

    for (const entry of NETLIST) {
      for (const seg of entry.segments) {
        const [a, b] = seg;
        if (a.type === 'rail') {
          bookRailHole(a.bb, a.side, a.col, entry.id);
          railTouches.push({ id: entry.id, module: entry.module, bb: a.bb, side: a.side, col: a.col, key: railHalfKey(a.bb, a.side, a.col) });
        }
        if (b.type === 'rail') {
          bookRailHole(b.bb, b.side, b.col, entry.id);
          railTouches.push({ id: entry.id, module: entry.module, bb: b.bb, side: b.side, col: b.col, key: railHalfKey(b.bb, b.side, b.col) });
        }
        if (a.type === 'rail' && b.type === 'rail') {
          addEdge(railHalfKey(a.bb, a.side, a.col), railHalfKey(b.bb, b.side, b.col));
        }
        // Direct PSU sources
        const pair = [[a, b], [b, a]];
        for (const [src, dst] of pair) {
          if (src.type === 'pin' && dst.type === 'rail') {
            const dk = railHalfKey(dst.bb, dst.side, dst.col);
            if (src.mod === 'PSU_5V' && (src.pin === 'VOUT+' || src.pin === 'VOUT+2')) seedDomain(dk, '5V_LOGIC');
            if (src.mod === 'PSU_5V' && (src.pin === 'GND' || src.pin === 'GND2')) seedDomain(dk, 'GND');
            if (src.mod === 'PSU_SERVO' && src.pin === 'VOUT+') seedDomain(dk, '5V_SERVO');
            if (src.mod === 'PSU_SERVO' && src.pin === 'GND') seedDomain(dk, 'GND');
          }
        }
        // Track AMS1117 regulator rails
        if (entry.id === 'PWR-AMS-VIN' && b.type === 'rail') amsVinRail = railHalfKey(b.bb, b.side, b.col);
        if (entry.id === 'PWR-AMS-GND' && b.type === 'rail') amsGndRail = railHalfKey(b.bb, b.side, b.col);
        if (entry.id === 'PWR-AMS-VOUT' && b.type === 'rail') amsVoutRail = railHalfKey(b.bb, b.side, b.col);
      }
    }

    // Also include all discrete passives plugged into rails
    for (const dp of DISCRETE_RAIL_CONNECTIONS) {
      bookRailHole(dp.bb, dp.side, dp.col, dp.id);
      railTouches.push({ id: dp.id, module: dp.module, bb: dp.bb, side: dp.side, col: dp.col, key: railHalfKey(dp.bb, dp.side, dp.col) });
    }

    // 2. Flood-fill domains across rail-to-rail bridges (first pass for PSU feeds)
    const propagateDomains = () => {
      const queue = [];
      for (const [k, doms] of railDomains.entries()) {
        for (const d of doms) queue.push([k, d]);
      }
      while (queue.length > 0) {
        const [curr, dom] = queue.shift();
        const nbrs = railAdj.get(curr);
        if (!nbrs) continue;
        for (const nxt of nbrs) {
          if (!railDomains.has(nxt)) railDomains.set(nxt, new Set());
          if (!railDomains.get(nxt).has(dom)) {
            railDomains.get(nxt).add(dom);
            queue.push([nxt, dom]);
          }
        }
      }
    };
    propagateDomains();

    // If AMS1117 VIN has 5V_LOGIC and GND has GND, its VOUT energizes its target rail half with 3V3!
    if (amsVinRail && amsGndRail && amsVoutRail) {
      const vinOk = railDomains.get(amsVinRail)?.has('5V_LOGIC');
      const gndOk = railDomains.get(amsGndRail)?.has('GND');
      if (vinOk && gndOk) {
        seedDomain(amsVoutRail, '3V3');
        propagateDomains();
      } else {
        errors.push(`AMS1117-3.3 input unpowered (VIN=${amsVinRail}:${vinOk}, GND=${amsGndRail}:${gndOk})`);
      }
    }

    // 3. Check for shorted power domains on any rail half
    for (const [rk, doms] of railDomains.entries()) {
      if (doms.size > 1) {
        errors.push(`RAIL SHORT on ${rk}: multiple domains bridged (${Array.from(doms).join(' + ')})`);
      }
    }

    // 4. Verify EVERY touched rail half has a real source AND matches intended voltage/isolation policy
    const EXPECTED_DOMAIN = {
      'BB1.top+': '5V_LOGIC',
      'BB1.top-': 'GND',
      'BB1.bot+': '3V3',
      'BB1.bot-': 'GND',
      'BB2.top+': '5V_LOGIC',
      'BB2.top-': 'GND',
      'BB2.bot+': '5V_SERVO',
      'BB2.bot-': 'GND'
    };
    const SERVO_ALLOWED_MODS = new Set(['PSU_SERVO', 'SERVO_ENTRY', 'SERVO_EXIT']);
    for (const t of railTouches) {
      const doms = railDomains.get(t.key);
      if (!doms || doms.size === 0) {
        errors.push(`UNPOWERED RAIL: ${t.key} (col ${t.col}) touched by ${t.id} (${t.module}) has no power source`);
        continue;
      }
      const dom = Array.from(doms)[0];
      const expected = EXPECTED_DOMAIN[`${t.bb}.${t.side}`];
      if (expected && dom !== expected) {
        errors.push(`WRONG RAIL DOMAIN: ${t.key} carries ${dom}, expected ${expected} (${t.id})`);
      }
      if (dom === '5V_SERVO' && !SERVO_ALLOWED_MODS.has(t.module)) {
        errors.push(`SERVO RAIL ISOLATION VIOLATION: non-servo ${t.id} (${t.module}) connected to ${t.key}`);
      }
      if (dom === '5V_LOGIC' && (t.module === 'SERVO_ENTRY' || t.module === 'SERVO_EXIT')) {
        errors.push(`SERVO ON LOGIC RAIL: ${t.id} (${t.module}) connected to ${t.key} instead of Servo 5 V rail`);
      }
    }

    // 5. Verify no two components/wires collide on the exact same physical rail hole
    for (const [hk, ids] of railHoleBookings.entries()) {
      if (ids.length > 1) {
        errors.push(`DOUBLE-BOOKED RAIL HOLE ${hk}: ${ids.join(', ')}`);
      }
    }

    const railSummary = {};
    for (const bb of ['BB1', 'BB2']) {
      for (const side of ['top+', 'top-', 'bot+', 'bot-']) {
        for (const half of ['A', 'B']) {
          const k = `${bb}.${side}.${half}`;
          const doms = railDomains.get(k);
          const count = railTouches.filter((t) => t.key === k).length;
          railSummary[k] = `${doms ? Array.from(doms).join('+') : 'OPEN'} (${count} conn)`;
        }
      }
    }

    const ok = errors.length === 0;
    console.groupCollapsed(
      `%c[Smart Parking 3D Wiring Self-Check] ${ok ? 'PASS' : 'FAIL'} — ${NETLIST.length} wires (Sec4: ${sec4Count}, Sec5: ${sec5Count}, Sec2: ${sec2Count}, Sec3: ${sec3Count})`,
      `color: ${ok ? '#22c55e' : '#ef4444'}; font-weight: bold;`
    );
    console.log('Counts:', {
      sec4: `${sec4Count}/${EXPECTED_COUNTS.sec4Total}`,
      sec5: `${sec5Count}/${EXPECTED_COUNTS.sec5Total}`,
      sec4And5Unique: `${sec45Unique}/${EXPECTED_COUNTS.sec4And5Unique}`,
      sec2MinSys: `${sec2Count}/${EXPECTED_COUNTS.sec2MinSys}`,
      sec3Power: `${sec3Count}/${EXPECTED_COUNTS.sec3Power}`,
      total: `${NETLIST.length}/${EXPECTED_COUNTS.totalWires}`,
      rendered3D: renderedCount
    });
    console.log('Power Rail Halves (A=cols 3–31, B=cols 33–61):', railSummary);
    console.log('PIC1 booked pins:', Array.from(picBookings.PIC1.entries()).sort((a, b) => a[0] - b[0]));
    console.log('PIC2 booked pins:', Array.from(picBookings.PIC2.entries()).sort((a, b) => a[0] - b[0]));
    if (errors.length) console.error('Errors:', errors);
    if (warnings.length) console.warn('Warnings:', warnings);
    console.groupEnd();

    return {
      ok,
      errors,
      warnings,
      counts: { sec4Count, sec5Count, sec45Unique, sec2Count, sec3Count, total: NETLIST.length, renderedCount },
      picBookings,
      railSummary
    };
  }

  global.PARKING_DATA = {
    SHIFTERS, SHIFTER_HEADER, RESET_SWITCHES, BUTTON_PULLUPS,
    PIC_PINOUT,
    WIRE_COLORS,
    BUILD_STEPS,
    MODULES,
    NETLIST,
    EXPECTED_COUNTS,
    runNetlistSelfCheck
  };
})(window);
