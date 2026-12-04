/**
 * Smart Parking — Single Source of Truth Netlist & Module Metadata
 * Generated directly from docs/PROJECT_BRIEF.md (revised 3 Dec 2026:
 *   - 1 kΩ / 2.2 kΩ voltage dividers
 *   - 2 × 830-point breadboards, one per board [ASSUMPTION]
 *   - Physical placement at Front-Left (Board 1) & Front-Right (Board 2) of the 3D-printed garage
 *   - Real cable routes via gate shafts, median spine, outer hall trays, and LCD wall
 *   - Revised Section 8 bring-up order)
 * and verified against module datasheets in ./datasheets/.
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
      desc: 'Wire 5 V logic rail across Board 1 & Board 2 breadboards, separate Servo 5 V rail + 1000 µF bulk cap on Board 2 bottom rail, AMS1117-3.3 on Board 1 bottom rail, 100 µF bulk caps, and common GND.'
    },
    {
      step: 3,
      briefStep: 3,
      title: 'Step 3 · Board 1 & Board 2 Minimum Systems',
      desc: 'Place both PIC16F877A chips (20 MHz crystal + 2×22 pF, 2×100 nF decoupling, 10 kΩ MCLR pull-up — no diode: unplug +5 V leg before ICSP & plug back after, 5-pin K150 ICSP header). First flash in K150 ZIF socket (config 0x3F72: HS, WDT off, PWRTE on, BOR on, LVP off).'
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
      title: 'Step 8 · Board 1 LEDs, Buttons, RC522 & Link',
      desc: 'Wire Board 1 LEDs (RD0–RD2 + 330 Ω), ENROL (RB2) & DELETE (RB4) buttons, BSS138 shifter (ch1 MISO), 4× 1kΩ/2.2kΩ dividers for RC522, and Inter-Board Link RD7 → RC7 + GND. Verify UID on LCD.'
    },
    {
      step: 9,
      briefStep: 9,
      title: 'Step 9 · R307 Fingerprint Sensor',
      desc: 'Wire R307 tower via median spine channel: 5 V/GND, RXD via 1kΩ/2.2kΩ divider from RC6/TX, TXD via BSS138 ch2 to RC7/RX. Enrol card + finger via ENROL button; pass: "USER SAVED".'
    },
    {
      step: 10,
      briefStep: 10,
      title: 'Step 10 · DFPlayer Mini & Speaker',
      desc: 'Wire DFPlayer Mini on Board 2 (RC6/TX → 1 kΩ series → RX pin 2, 5 V/GND), add 470 µF / 16 V electrolytic decoupling cap right at DFPlayer VCC/GND (absorbs audio start spikes; prevents pops/PIC resets), and connect speaker on SPK_1/SPK_2 beside Board 2. Verify clips play (note cmd 0x12 /MP3/0001.mp3 fix).'
    },
    {
      step: 11,
      briefStep: 11,
      title: 'Step 11 · AT24C256 EEPROM & Log Button',
      desc: 'Wire AT24C256 I2C EEPROM on RC3/SCL & RC4/SDA with 4.7 kΩ pull-ups (addr 0x50) and RB4 Log scroll button to GND. Pass: log button shows entries with timestamps on LCD.'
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
  const MODULES = {
    PIC1: {
      id: 'PIC1',
      name: 'PIC16F877A (Board 1 — Auth)',
      shortName: 'PIC1 (Auth)',
      board: 'Board 1',
      step: 3,
      size: '52.0 × 15.24 mm (40-pin DIP)',
      desc: 'Authentication controller running at 20 MHz on the Front-Left breadboard (BB1). Reads RC522 RFID (hardware SPI) and R307 fingerprint sensor (hardware UART 57600 baud), drives 3 status LEDs & ENROL/DELETE buttons, and sends 4-byte frames on RD7 (9600 baud) to Board 2.',
      assumptions: [
        'ASSUMPTION (Brief Sec 7): 2 × 830-point breadboards (one per board) — actual breadboard count not recorded.',
        'ASSUMPTION: PIC1 placed in BB1 cols 16–35 across rows d & h (0.6" DIP spacing).'
      ],
      extraPins: [
        { pin: '13 (OSC1)', target: '20 MHz crystal + 22 pF to GND', note: 'Minimum system clock' },
        { pin: '14 (OSC2)', target: '20 MHz crystal + 22 pF to GND', note: 'Minimum system clock' },
        { pin: '2–10, 15–17, 22, 27–29, 36, 38', target: 'Not connected (free)', note: 'Available I/O on PIC1' }
      ]
    },
    PIC2: {
      id: 'PIC2',
      name: 'PIC16F877A (Board 2 — Gates & Lot)',
      shortName: 'PIC2 (Gates/Lot)',
      board: 'Board 2',
      step: 3,
      size: '52.0 × 15.24 mm (40-pin DIP)',
      desc: 'Lot & gate controller running at 20 MHz on the Front-Right breadboard (BB2, right under the LCD wall). Reads 8× FC-51 spot sensors (PORTD) and 2× HC-SR04 gate sensors (RB0–RB3), drives 2× SG90 servos (RC1/RC2), 16×2 LCD (4-bit), DFPlayer Mini (RC6/TX), AT24C256 EEPROM (I2C), and receives auth frames on RC7/RX.',
      assumptions: [
        'ASSUMPTION (Brief Sec 7): All Board 2 logic & sensor distribution fits on ONE 830-point breadboard (top rail = Logic +5V / GND; bottom rail = Separate Servo +5V / Common GND).',
        'ASSUMPTION: PIC2 placed in BB2 cols 14–33 across rows d & h.'
      ],
      extraPins: [
        { pin: '13 (OSC1)', target: '20 MHz crystal + 22 pF to GND', note: 'Minimum system clock' },
        { pin: '14 (OSC2)', target: '20 MHz crystal + 22 pF to GND', note: 'Minimum system clock' },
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
      size: '44 × 24 mm (LM2596 buck / regulated 5V)',
      desc: 'Regulated 5 V ≥2 A logic power supply feeding both BB1 and BB2 logic 5 V rails. Separate from the servo power supply.',
      assumptions: ['ASSUMPTION (Brief Sec 3): Regulated 5 V ≥2 A supply or LM2596 buck from 9–12 V — confirm with Mohamed.']
    },
    PSU_SERVO: {
      id: 'PSU_SERVO',
      name: 'Servo 5 V ≥1 A Power Supply',
      shortName: 'Servo 5V PSU',
      board: 'Board 2',
      step: 2,
      size: '44 × 24 mm (isolated 5V ≥1A)',
      desc: 'Dedicated 5 V ≥1 A supply feeding Board 2 bottom power rail (isolated Servo 5 V rail) with a 1000 µF bulk capacitor. Ground tied to common logic GND.',
      assumptions: ['ASSUMPTION (Brief Sec 3): Separate 5 V ≥1 A servo supply + 470–1000 µF cap — confirm with Mohamed.']
    },
    AMS1117: {
      id: 'AMS1117',
      name: 'AMS1117-3.3 Voltage Regulator',
      shortName: 'AMS1117-3.3',
      board: 'Board 1',
      step: 2,
      size: '12 × 11 mm breakout module',
      desc: 'Steps 5 V logic rail down to 3.3 V on Board 1 bottom rail for the RC522 RFID reader and BSS138 LV side.',
      assumptions: ['ASSUMPTION (Brief Sec 3): AMS1117-3.3 module not yet confirmed in BOM. Standard VIN / GND / VOUT pinout assumed.']
    },
    RC522: {
      id: 'RC522',
      name: 'RFID-RC522 Reader (in RFID_Kiosk)',
      shortName: 'RC522 RFID',
      board: 'Board 1',
      step: 8,
      size: '59.5 × 39.0 mm (upright inside median kiosk)',
      desc: '13.56 MHz MIFARE RFID reader mounted upright inside RFID_Kiosk (3.3 V ONLY — never 5 V!). Right-angle header at bottom edge drops through gate tile into median underside spine channel to BB1. Pin order (Handsontec datasheet): SDA, SCK, MOSI, MISO, IRQ, GND, RST, 3.3V.',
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
      size: '44.1 × 20.0 × 23.5 mm (finger window UP)',
      desc: 'Optical fingerprint sensor mounted window-UP in the median Fingerprint_Tower (street side). 6-wire JST lead drops straight through the gate tile into the underside spine channel to BB1. Pin order (Mantech datasheet): 1:5V, 2:GND, 3:TXD, 4:RXD, 5:TOUCH, 6:3.3VT.',
      assumptions: [],
      extraPins: [
        { pin: '5: TOUCH', target: 'Not connected', note: 'Unused finger-induction wire (Brief Sec 4)' },
        { pin: '6: 3.3VT', target: 'Not connected', note: 'Unused touch 3.3V wire (Brief Sec 4)' }
      ]
    },
    BSS138: {
      id: 'BSS138',
      name: 'BSS138 4-Ch Logic Level Shifter',
      shortName: 'BSS138 Shifter',
      board: 'Board 1',
      step: 8,
      size: '16.0 × 13.5 mm (4-ch bidirectional)',
      desc: '4-ch MOSFET bidirectional 3.3 V ↔ 5 V shifter on BB1. Shifts 3.3 V outputs from RC522 MISO (ch1) and R307 TXD (ch2) to 5 V for PIC1 Schmitt-trigger inputs RC4 & RC7 (~4 V VIH).',
      assumptions: ['ASSUMPTION (Brief Sec 9): Level shifter not yet bought (BSS138/2N7000 module or 74HCT buffer). Standard 6+6 pinout (HV1, HV2, HV, GND, HV3, HV4) assumed.'],
      extraPins: [
        { pin: 'Ch3 (LV3/HV3)', target: 'Not connected (spare)', note: 'Unused shifter channel' },
        { pin: 'Ch4 (LV4/HV4)', target: 'Not connected (spare)', note: 'Unused shifter channel' }
      ]
    },
    DIVIDERS: {
      id: 'DIVIDERS',
      name: '5× Voltage Dividers (1 kΩ / 2.2 kΩ)',
      shortName: '1k/2.2k Dividers',
      board: 'Board 1',
      step: 8,
      size: '5× (1 kΩ series + 2.2 kΩ to GND → 3.44 V)',
      desc: 'Five resistive voltage dividers stepping 5 V PIC1 outputs down to ~3.44 V (Brief Sec 4 & 9): RC522 SDA (RB0), RST (RB1), SCK (RC3), MOSI (RC5), and R307 RXD (RC6/TX).',
      assumptions: ['Placed on BB1 cols 46, 48, 50, 52, 54 straddling the centre channel (1 kΩ across f→e, 2.2 kΩ from b→GND).']
    },
    B1_UI: {
      id: 'B1_UI',
      name: 'Board 1 Buttons & Status LEDs',
      shortName: 'LEDs & Buttons',
      board: 'Board 1',
      step: 8,
      size: '2 tactile buttons + 3× 5mm LEDs + 3× 330 Ω',
      desc: 'ENROL (RB2) & DELETE (RB4) push buttons to GND (internal pull-ups; hold both 3 s = clear all), plus Green (RD0), Red (RD1), Yellow/admin (RD2) status LEDs via 330 Ω to GND.',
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
      name: 'AT24C256 I2C EEPROM Module',
      shortName: 'AT24C256 EEPROM',
      board: 'Board 2',
      step: 11,
      size: '17.5 × 12.2 mm (32 KB I2C)',
      desc: 'I2C EEPROM on BB2 storing entry/exit log. Address 0x50 (A0–A2=GND, WP=GND). Wired to PIC2 RC3/SCL & RC4/SDA with 4.7 kΩ pull-ups to 5 V.',
      assumptions: ['ASSUMPTION: Standard 4-pin breakout order (VCC, GND, SCL, SDA); VCC/GND to 5 V/GND inferred alongside brief address/WP settings.']
    },
    DFPLAYER: {
      id: 'DFPLAYER',
      name: 'DFPlayer Mini MP3 + 470 µF Cap + Speaker',
      shortName: 'DFPlayer + Spk',
      board: 'Board 2',
      step: 10,
      size: '20.5 × 20.5 mm (0.7" pitch) + 470 µF / 16 V cap + Speaker beside BB2',
      desc: 'Serial MP3 voice module (9600 baud) on BB2 cols 52–59 with 4–8 Ω ≤3 W speaker placed beside Board 2 and a 470 µF / 16 V electrolytic decoupling capacitor right at the module (BB2 cols 61–62, + to +5 V logic / DFPlayer VCC, − white stripe to GND — absorbs current spikes when audio starts; prevents pops/PIC resets). RX (pin 2) fed from PIC2 RC6/TX via 1 kΩ series resistor.',
      assumptions: [],
      extraPins: [
        { pin: '3 (TX)', target: 'Not connected', note: 'Brief Sec 5: DF TX not connected (PIC2 RX used for Board 1 link)' },
        { pin: '4–5, 9–16', target: 'Not connected', note: 'DAC_R/L, IO1/2, ADKEY1/2, USB±, BUSY unused' }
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
      size: '6 × 6 mm tactile switch on BB2',
      desc: 'Scrolls the AT24C256 entry/exit log on the 16×2 LCD. Connects PIC2 RB4 (37) to GND with internal pull-ups enabled.',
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
  const NETLIST = [
    // =========================================================================
    // SECTION 3 — POWER DISTRIBUTION (Step 2) — 12 wires
    // =========================================================================
    {
      id: 'PWR-PSU-BB1-5V', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: '+5V OUT (B1)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Regulated 5 V ≥2 A supply feeding Board 1 logic 5 V rail.',
      assumption: true,
      segments: [[mpin('PSU_5V', 'VOUT+'), rail('BB1', 'top+', 58), 18]]
    },
    {
      id: 'PWR-PSU-BB1-GND', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: 'GND OUT (B1)',
      via: '—', picBoard: null, picPinName: 'BB1 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): Logic supply ground to Board 1 GND rail.',
      assumption: true,
      segments: [[mpin('PSU_5V', 'GND'), rail('BB1', 'bot-', 58), 14]]
    },
    {
      id: 'PWR-PSU-BB2-5V', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: '+5V OUT (B2)',
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Logic 5 V feed routed under gate tile to Board 2 top +5 V rail.',
      assumption: true,
      segments: [[mpin('PSU_5V', 'VOUT+2'), rail('BB2', 'top+', 2), 16, [wp(-176, 1.6, 140), wp(-176, 1.6, 3.5), wp(108, 1.6, 3.5), wp(175, 1.6, 3.5), wp(175, 1.6, 16)]]]
    },
    {
      id: 'PWR-PSU-BB2-GND', section: 'sec3', board: 'Power', category: 'power', step: 2,
      module: 'PSU_5V', moduleLabel: '5V Logic PSU', modulePin: 'GND OUT (B2)',
      via: '—', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): Logic GND feed to Board 2 GND rail.',
      assumption: true,
      segments: [[mpin('PSU_5V', 'GND2'), rail('BB2', 'top-', 2), 14, [wp(-179, 1.6, 136), wp(-179, 1.6, 5.5), wp(108, 1.6, 5.5), wp(178, 1.6, 5.5), wp(178, 1.6, 16)]]]
    },
    {
      id: 'PWR-BB1-GND-BRIDGE', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'BB1 Rail Bridge', modulePin: 'Top GND → Bot GND',
      via: '—', picBoard: null, picPinName: 'BB1 GND rails', picPinNum: null,
      color: 'black', note: 'Links top (+5V side) and bottom (+3.3V side) GND rails on Board 1.',
      assumption: false,
      segments: [[rail('BB1', 'top-', 62), rail('BB1', 'bot-', 62), 14]]
    },
    {
      id: 'PWR-BB2-GND-BRIDGE', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'BB2 Rail Bridge', modulePin: 'Logic GND → Servo GND',
      via: '—', picBoard: null, picPinName: 'Common GND', picPinNum: null,
      color: 'black', note: 'Ties Logic GND (top-) and Servo GND (bot-) on Board 2 (plus rails remain strictly isolated!).',
      assumption: false,
      segments: [[rail('BB2', 'top-', 62), rail('BB2', 'bot-', 62), 14]]
    },
    {
      id: 'PWR-AMS-VIN', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'VIN (5V)',
      via: '—', picBoard: null, picPinName: 'BB1 +5V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): AMS1117-3.3 regulator powered from Board 1 5 V rail (confirm in BOM).',
      assumption: true,
      segments: [[hole('BB1', 'b', 2), rail('BB1', 'top+', 6), 16]]
    },
    {
      id: 'PWR-AMS-GND', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'BB1 GND rail', picPinNum: null,
      color: 'black', note: 'ASSUMPTION (Sec 3): AMS1117-3.3 ground reference.',
      assumption: true,
      segments: [[hole('BB1', 'a', 3), rail('BB1', 'bot-', 3), 10]]
    },
    {
      id: 'PWR-AMS-VOUT', section: 'sec3', board: 'Board 1', category: 'power', step: 2,
      module: 'AMS1117', moduleLabel: 'AMS1117-3.3', modulePin: 'VOUT (3.3V)',
      via: '—', picBoard: null, picPinName: 'BB1 +3.3V rail', picPinNum: null,
      color: 'orange', note: 'ASSUMPTION (Sec 3): Regulated 3.3 V output driving BB1 bottom rail (RC522 + BSS138 LV).',
      assumption: true,
      segments: [[hole('BB1', 'a', 4), rail('BB1', 'bot+', 4), 10]]
    },
    {
      id: 'PWR-SERVO-5V', section: 'sec3', board: 'Board 2', category: 'power', step: 2,
      module: 'PSU_SERVO', moduleLabel: 'Servo 5V PSU', modulePin: '+5V Servo OUT',
      via: '1000 µF bulk cap', picBoard: null, picPinName: 'BB2 Servo 5V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION (Sec 3): Dedicated 5 V ≥1 A servo supply feeding BB2 isolated bottom rail (bot+).',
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
      module: 'PSU_5V', moduleLabel: 'BB2 GND Jumper', modulePin: 'Top GND → Bot GND (col 3)',
      via: '—', picBoard: null, picPinName: 'BB2 Common GND', picPinNum: null,
      color: 'black', note: 'Second GND rail tie at back end of BB2 for low-impedance ground return.',
      assumption: false,
      segments: [[rail('BB2', 'top-', 3), rail('BB2', 'bot-', 3), 14]]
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
      segments: [[hole('BB2', 'a', 25), rail('BB2', 'bot-', 25), 11]]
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
    // SECTION 4 — BOARD 1 NETLIST (PIC1, Authentication) — 19 Board-1 + 2 Inter-Board = 21
    // =========================================================================
    {
      id: 'B1-RC522-3V3', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: '3.3V',
      via: '—', picBoard: null, picPinName: '3.3 V rail', picPinNum: null,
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
      segments: [[mpin('RC522', 'GND'), rail('BB1', 'top-', 32), 16, ROUTE_KIOSK(-4)]]
    },
    {
      id: 'B1-RC522-SDA', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'SDA (SS/CS)',
      via: '1 kΩ series / 2.2 kΩ to GND', picBoard: 'PIC1', picPinName: 'RB0', picPinNum: 33,
      color: 'blue', note: 'PIC→RC522, 5 V→3.44 V via 1k/2.2k Divider 1 (BB1 col 46).',
      assumption: false,
      segments: [
        [hole('BB1', 'j', 23), hole('BB1', 'j', 46), 18],
        [hole('BB1', 'a', 46), mpin('RC522', 'SDA'), 16, ROUTE_KIOSK(-2).slice().reverse()]
      ]
    },
    {
      id: 'B1-RC522-RST', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'RST',
      via: '1 kΩ / 2.2 kΩ divider', picBoard: 'PIC1', picPinName: 'RB1', picPinNum: 34,
      color: 'green', note: 'PIC→RC522 reset, 5 V→3.44 V via 1k/2.2k Divider 2 (BB1 col 48).',
      assumption: false,
      segments: [
        [hole('BB1', 'j', 22), hole('BB1', 'j', 48), 21],
        [hole('BB1', 'a', 48), mpin('RC522', 'RST'), 16, ROUTE_KIOSK(0).slice().reverse()]
      ]
    },
    {
      id: 'B1-RC522-SCK', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'SCK',
      via: '1 kΩ / 2.2 kΩ divider', picBoard: 'PIC1', picPinName: 'RC3', picPinNum: 18,
      color: 'blue', note: 'SPI clock Fosc/16 = 1.25 MHz via 1k/2.2k Divider 3 (BB1 col 50).',
      assumption: false,
      segments: [
        [hole('BB1', 'b', 33), hole('BB1', 'j', 50), 24],
        [hole('BB1', 'a', 50), mpin('RC522', 'SCK'), 16, ROUTE_KIOSK(2).slice().reverse()]
      ]
    },
    {
      id: 'B1-RC522-MOSI', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'MOSI',
      via: '1 kΩ / 2.2 kΩ divider', picBoard: 'PIC1', picPinName: 'RC5/SDO', picPinNum: 24,
      color: 'blue', note: 'SPI MOSI 5 V→3.44 V via 1k/2.2k Divider 4 (BB1 col 52).',
      assumption: false,
      segments: [
        [hole('BB1', 'j', 32), hole('BB1', 'j', 52), 18],
        [hole('BB1', 'a', 52), mpin('RC522', 'MOSI'), 16, ROUTE_KIOSK(4).slice().reverse()]
      ]
    },
    {
      id: 'B1-RC522-MISO', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'RC522', moduleLabel: 'RC522 RFID', modulePin: 'MISO',
      via: 'BSS138 shifter ch1 (LV=RC522, HV=PIC)', picBoard: 'PIC1', picPinName: 'RC4/SDI', picPinNum: 23,
      color: 'blue', note: 'Needs a real shifter: RC4 Schmitt input needs ~4 V.',
      assumption: false,
      segments: [
        [mpin('RC522', 'MISO'), hole('BB1', 'a', 38), 16, ROUTE_KIOSK(6)],
        [hole('BB1', 'j', 38), hole('BB1', 'j', 33), 14]
      ]
    },
    {
      id: 'B1-R307-VCC', section: 'sec4', board: 'Board 1', category: 'power', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'VCC (5V, wire 1)',
      via: '—', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: 'R307 5 V supply (50–80 mA) via median spine channel to BB1 +5 V rail.',
      assumption: false,
      segments: [[mpin('R307', '5V'), rail('BB1', 'top+', 44), 16, ROUTE_R307(-4)]]
    },
    {
      id: 'B1-R307-GND', section: 'sec4', board: 'Board 1', category: 'power', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'GND (wire 2)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'R307 ground via median spine channel to BB1 GND rail.',
      assumption: false,
      segments: [[mpin('R307', 'GND'), rail('BB1', 'top-', 44), 14, ROUTE_R307(-2)]]
    },
    {
      id: 'B1-R307-RXD', section: 'sec4', board: 'Board 1', category: 'signal', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'RXD (wire 4)',
      via: '1 kΩ / 2.2 kΩ divider', picBoard: 'PIC1', picPinName: 'RC6/TX', picPinNum: 25,
      color: 'white', note: '57600 baud UART TX→R307 RX via 1k/2.2k Divider 5 (BB1 col 54).',
      assumption: false,
      segments: [
        [hole('BB1', 'j', 31), hole('BB1', 'j', 54), 22],
        [hole('BB1', 'a', 54), mpin('R307', 'RXD'), 16, ROUTE_R307(2).slice().reverse()]
      ]
    },
    {
      id: 'B1-R307-TXD', section: 'sec4', board: 'Board 1', category: 'signal', step: 9,
      module: 'R307', moduleLabel: 'R307 Fingerprint', modulePin: 'TXD (wire 3)',
      via: 'BSS138 shifter ch2 (LV=R307, HV=PIC)', picBoard: 'PIC1', picPinName: 'RC7/RX', picPinNum: 26,
      color: 'white', note: '57600 baud R307 TX→PIC RX; RC7 Schmitt input needs ~4 V.',
      assumption: false,
      segments: [
        [mpin('R307', 'TXD'), hole('BB1', 'a', 39), 16, ROUTE_R307(4)],
        [hole('BB1', 'j', 39), hole('BB1', 'j', 30), 16]
      ]
    },
    {
      id: 'B1-SHIFTER-LV', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'BSS138', moduleLabel: 'BSS138 Shifter', modulePin: 'LV',
      via: '—', picBoard: null, picPinName: '3.3 V rail', picPinNum: null,
      color: 'orange', note: '4-ch BSS138 module low-voltage reference (3.3 V).',
      assumption: false,
      segments: [[hole('BB1', 'a', 40), rail('BB1', 'bot+', 40), 10]]
    },
    {
      id: 'B1-SHIFTER-HV', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'BSS138', moduleLabel: 'BSS138 Shifter', modulePin: 'HV',
      via: '—', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: '4-ch BSS138 module high-voltage reference (5 V).',
      assumption: false,
      segments: [[hole('BB1', 'j', 40), rail('BB1', 'top+', 40), 10]]
    },
    {
      id: 'B1-SHIFTER-GND', section: 'sec4', board: 'Board 1', category: 'power', step: 8,
      module: 'BSS138', moduleLabel: 'BSS138 Shifter', modulePin: 'GND (LV & HV)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: '4-ch BSS138 module ground on both HV and LV rails.',
      assumption: false,
      segments: [
        [hole('BB1', 'j', 41), rail('BB1', 'top-', 41), 10],
        [hole('BB1', 'a', 41), rail('BB1', 'bot-', 41), 10]
      ]
    },
    {
      id: 'B1-BTN-ENROL', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'ENROL Button', modulePin: 'Switch',
      via: 'button to GND', picBoard: 'PIC1', picPinName: 'RB2', picPinNum: 35,
      color: 'yellow', note: 'Internal pull-ups enabled. Hold ENROL+DELETE 3 s = clear all.',
      assumption: false,
      segments: [
        [hole('BB1', 'a', 6), rail('BB1', 'bot-', 6), 10],
        [hole('BB1', 'i', 8), hole('BB1', 'j', 21), 16]
      ]
    },
    {
      id: 'B1-BTN-DELETE', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'DELETE Button', modulePin: 'Switch',
      via: 'button to GND', picBoard: 'PIC1', picPinName: 'RB4', picPinNum: 37,
      color: 'yellow', note: 'Internal pull-ups enabled. Hold both 3 s = clear all.',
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
      color: 'green', note: 'Access granted LED via 330 Ω resistor (BB1 col 57).',
      assumption: false,
      segments: [[hole('BB1', 'b', 34), hole('BB1', 'j', 57), 20]]
    },
    {
      id: 'B1-LED-RED', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'Red LED', modulePin: 'Anode (+)',
      via: '330 Ω to GND', picBoard: 'PIC1', picPinName: 'RD1', picPinNum: 20,
      color: 'green', note: 'Access denied LED via 330 Ω resistor (BB1 col 59).',
      assumption: false,
      segments: [[hole('BB1', 'b', 35), hole('BB1', 'j', 59), 24]]
    },
    {
      id: 'B1-LED-YELLOW', section: 'sec4', board: 'Board 1', category: 'signal', step: 8,
      module: 'B1_UI', moduleLabel: 'Yellow LED (admin)', modulePin: 'Anode (+)',
      via: '330 Ω to GND', picBoard: 'PIC1', picPinName: 'RD2', picPinNum: 21,
      color: 'green', note: 'Admin / enrolment LED via 330 Ω resistor (BB1 col 61).',
      assumption: false,
      segments: [[hole('BB1', 'j', 35), hole('BB1', 'j', 61), 26]]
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
      { n: 3, rd: 'RD2', pin: 21, col: 33, row: 'j', vccCol: 32, gndCol: 32, side: 'L' },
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
      via: '—', picBoard: null, picPinName: 'BB2 +5V Logic rail', picPinNum: null,
      color: 'red', note: 'DFPlayer 5 V logic supply (routed to top+ logic 5 V, NOT servo rail!).',
      assumption: false,
      segments: [[hole('BB2', 'a', 52), rail('BB2', 'top+', 52), 20]]
    },
    {
      id: 'B2-DFP-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 10,
      module: 'DFPLAYER', moduleLabel: 'DFPlayer Mini', modulePin: 'GND (pin 7)',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'DFPlayer ground to BB2 GND rail.',
      assumption: false,
      segments: [[hole('BB2', 'a', 58), rail('BB2', 'bot-', 58), 10]]
    },
    {
      id: 'B2-DFP-CAP-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 10,
      module: 'DFPLAYER', moduleLabel: '470 µF Decoupling Cap', modulePin: 'Anode (+) → DFPlayer VCC',
      via: '470 µF / 16 V electrolytic', picBoard: null, picPinName: 'BB2 +5V Logic rail (DFPlayer VCC)', picPinNum: null,
      color: 'red', note: 'DFPlayer supply decoupling: absorbs current spikes when audio starts; prevents pops/PIC resets (+ leg at BB2 g61 → top+ logic +5 V rail).',
      assumption: false,
      segments: [[hole('BB2', 'j', 61), rail('BB2', 'top+', 61), 10]]
    },
    {
      id: 'B2-DFP-CAP-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 10,
      module: 'DFPLAYER', moduleLabel: '470 µF Decoupling Cap', modulePin: 'Cathode (−, white stripe) → GND',
      via: '470 µF / 16 V electrolytic', picBoard: null, picPinName: 'BB2 GND rail', picPinNum: null,
      color: 'black', note: 'DFPlayer supply decoupling: absorbs current spikes when audio starts; prevents pops/PIC resets (− white-stripe leg at BB2 g62 → top- GND rail).',
      assumption: false,
      segments: [[hole('BB2', 'j', 62), rail('BB2', 'top-', 59), 13]]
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

    // --- AT24C256 I2C EEPROM (Step 11) ---
    {
      id: 'B2-EEP-SCL', section: 'sec5', board: 'Board 2', category: 'signal', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 EEPROM', modulePin: 'SCL',
      via: '4.7 kΩ pull-up to 5 V', picBoard: 'PIC2', picPinName: 'RC3/SCL', picPinNum: 18,
      color: 'blue', note: 'I2C clock, addr 0x50 (A0–A2=GND, WP=GND). 4.7 kΩ pull-up on col 38.',
      assumption: false,
      segments: [[hole('BB2', 'b', 31), hole('BB2', 'h', 38), 18]]
    },
    {
      id: 'B2-EEP-SDA', section: 'sec5', board: 'Board 2', category: 'signal', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 EEPROM', modulePin: 'SDA',
      via: '4.7 kΩ pull-up to 5 V', picBoard: 'PIC2', picPinName: 'RC4/SDA', picPinNum: 23,
      color: 'blue', note: 'I2C data (many modules already have pull-ups). 4.7 kΩ pull-up on col 39.',
      assumption: false,
      segments: [[hole('BB2', 'j', 31), hole('BB2', 'h', 39), 15]]
    },
    {
      id: 'B2-EEP-VCC', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 EEPROM', modulePin: 'VCC',
      via: '—', picBoard: null, picPinName: '5 V rail', picPinNum: null,
      color: 'red', note: 'ASSUMPTION: AT24C256 breakout module VCC to BB2 Logic 5 V rail.',
      assumption: true,
      segments: [[hole('BB2', 'j', 36), rail('BB2', 'top+', 36), 10]]
    },
    {
      id: 'B2-EEP-GND', section: 'sec5', board: 'Board 2', category: 'power', step: 11,
      module: 'AT24C256', moduleLabel: 'AT24C256 EEPROM', modulePin: 'GND',
      via: '—', picBoard: null, picPinName: 'GND', picPinNum: null,
      color: 'black', note: 'ASSUMPTION: AT24C256 breakout module GND to BB2 GND rail.',
      assumption: true,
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
      segments: [[mpin('LCD1602', 'K'), rail('BB2', 'top-', 48), 14, ROUTE_LCD(12)]]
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
      via: 'button to GND', picBoard: 'PIC2', picPinName: 'RB4', picPinNum: 37,
      color: 'yellow', note: 'Scrolls EEPROM entry/exit log on LCD (PORTB pull-ups on).',
      assumption: false,
      segments: [
        [hole('BB2', 'a', 7), rail('BB2', 'bot-', 7), 10],
        [hole('BB2', 'i', 9), hole('BB2', 'j', 17), 16]
      ]
    }
  ];

  const EXPECTED_COUNTS = {
    sec4Total: 21,       // 19 Board-1 + 2 Inter-Board (Link TX + Common GND)
    sec5Total: 66,       // 64 Board-2 (incl. 470 µF DFPlayer decoupling cap) + 2 Inter-Board (Link RX + Common GND)
    sec4And5Unique: 85,  // 19 + 64 + 2 shared inter-board = 85 unique wires
    sec2MinSys: 20,      // 10 per PIC × 2 boards
    sec3Power: 12,       // Power supply feeds, rail bridges, AMS1117, Servo PSU (2-breadboard plan)
    totalWires: 117      // 85 + 20 + 12
  };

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
          if (pinNum === 1 && ids.length === 2 && ids.every((x) => x.includes('MCLR') || x.includes('ICSP-VPP'))) continue;
          errors.push(`DOUBLE-BOOKED ${pic} pin ${pinNum}: ${ids.join(', ')}`);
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
      picBookings
    };
  }

  global.PARKING_DATA = {
    PIC_PINOUT,
    WIRE_COLORS,
    BUILD_STEPS,
    MODULES,
    NETLIST,
    EXPECTED_COUNTS,
    runNetlistSelfCheck
  };
})(window);
