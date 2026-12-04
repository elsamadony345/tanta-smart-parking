# Board 1 wiring checklist (PIC1: RC522 + R307 + link)

Printable. Tick ☐ each wire as you place it. Pin numbers are the PIC16F877A 40-pin DIP and the SN74LS245N 20-pin DIP. Source of truth: SmartParking-XC8/README.md section 2, including the pin-by-pin "Board 1 – physical pin table" (every wire from both ends) (decided 4 Dec 2026, **designed / not yet measured**).

Shifting rule: **3.3 V → 5 V goes through the SN74LS245N + a 2.2 kΩ pull-up to 5 V. 5 V → 3.3 V goes through a 2.2 kΩ / 3.3 kΩ divider** (2.2 kΩ from the PIC pin to the module pin, 3.3 kΩ from the module pin to GND).

## 1. Minimum system
| ☐ | From | To |
|---|---|---|
| ☐ | +5 V | PIC pin 11 (VDD) and pin 32 (VDD) |
| ☐ | GND | PIC pin 12 (VSS) and pin 31 (VSS) |
| ☐ | 100 nF | across pins 11–12 |
| ☐ | 100 nF | across pins 32–31 |
| ☐ | 10 kΩ | PIC pin 1 (MCLR) → +5 V |
| ☐ | 20 MHz crystal | PIC pin 13 (OSC1) ↔ pin 14 (OSC2) |
| ☐ | 22 pF | pin 13 → GND |
| ☐ | 22 pF | pin 14 → GND |
| ☐ | — | RB6 (pin 39), RB7 (pin 40) left free for ICSP |

## 2. Power and the SN74LS245N
| ☐ | From | To |
|---|---|---|
| ☐ | +5 V | AMS1117 VIN |
| ☐ | GND | AMS1117 GND |
| ☐ | 10–100 µF electrolytic | where 5 V enters Board 1, + to 5 V |
| ☐ | +5 V | LS245 pin 20 (VCC) |
| ☐ | 100 nF | LS245 pin 20 → GND, right at the pin |
| ☐ | GND | LS245 pin 10 (GND) |
| ☐ | GND | LS245 pin 19 (/OE) |
| ☐ | +5 V | LS245 pin 1 (DIR), A → B |
| ☐ | GND | LS245 pins 4, 5, 6, 7, 8, 9 (unused A3–A8) |
| ☐ | — | LS245 pins 11–16 (B8–B3) left unconnected |

## 3. RC522 RFID (3.3 V only: never 5 V on VCC)
| ☐ | From | Through | To |
|---|---|---|---|
| ☐ | AMS1117 VOUT (3.3 V) | — | RC522 3.3V |
| ☐ | GND | — | RC522 GND |
| ☐ | RC522 MISO | LS245 pin 3 (A2) → pin 17 (B2) | PIC RC4/SDI (pin 23) |
| ☐ | 2.2 kΩ pull-up | LS245 pin 17 (B2) → +5 V | — |
| ☐ | PIC RC3/SCK (pin 18) | 2.2 kΩ, then 3.3 kΩ to GND | RC522 SCK |
| ☐ | PIC RC5/SDO (pin 24) | 2.2 kΩ, then 3.3 kΩ to GND | RC522 MOSI |
| ☐ | PIC RB0 (pin 33) | 2.2 kΩ, then 3.3 kΩ to GND | RC522 SDA (NSS) |
| ☐ | PIC RB1 (pin 34) | 2.2 kΩ, then 3.3 kΩ to GND | RC522 RST |
| ☐ | — | — | RC522 IRQ not connected |

## 4. R307 fingerprint (runs from 5 V, 3.3 V logic)
| ☐ | From | Through | To |
|---|---|---|---|
| ☐ | +5 V | — | R307 pin 1 (VCC) |
| ☐ | GND | — | R307 pin 2 (GND) |
| ☐ | ~100 µF electrolytic | R307 pin 1 → GND, right at the connector (+ to 5 V) | — |
| ☐ | R307 pin 3 (TXD) | LS245 pin 2 (A1) → pin 18 (B1) | PIC RC7/RX (pin 26) |
| ☐ | 2.2 kΩ pull-up | LS245 pin 18 (B1) → +5 V | — |
| ☐ | PIC RC6/TX (pin 25) | 2.2 kΩ, then 3.3 kΩ to GND | R307 pin 4 (RXD) |
| ☐ | — | — | R307 pin 5 (TOUCH) not connected |
| ☐ | AMS1117 VOUT (3.3 V) | — | R307 pin 6 (3.3V touch-detect supply only) |

## 5. Link to Board 2
| ☐ | From | To |
|---|---|---|
| ☐ | PIC1 RD7 (pin 30) | Board 2 PIC2 RC7 (pin 26), 5 V to 5 V, direct |
| ☐ | Board 1 GND | Board 2 GND |

## 6. Buttons and LEDs
| ☐ | From | To |
|---|---|---|
| ☐ | RB2 (pin 35) | ENROL button → GND (internal PORTB pull-up) |
| ☐ | RB4 (pin 37) | DELETE button → GND (internal PORTB pull-up) |
| ☐ | RD0 (pin 19) | 330 Ω → green LED → GND |
| ☐ | RD1 (pin 20) | 330 Ω → red LED → GND |
| ☐ | RD2 (pin 21) | 330 Ω → yellow LED → GND |

## 7. Bring-up (in order, modules unplugged until needed; stop at the first failure)
| ☐ | # | Test | Pass |
|---|---|---|---|
| ☐ | 1 | Power only, PIC and modules out: LS245 pin 20, pin 10, AMS1117 out, pin 1 (DIR), pin 19 (/OE) | 5 V, 0 V, 3.2–3.4 V, 5 V, 0 V |
| ☐ | 2 | LS245 inputs grounded: B1 (pin 18), B2 (pin 17) | 0.2–0.5 V |
| ☐ | 3 | A1 temporarily to 3.3 V: B1. Then A2/B2 | ≥ 4.2 V (≈ 3.4 V means the pull-up is missing) |
| ☐ | 4 | PIC in, RC3/RC5/RC6/RB0/RB1 driven high (or divider top bridged to 5 V): each module-side node | 2.9–3.1 V |
| ☐ | 5 | R307 plugged in, idle: B1/RC7 | ≥ 4.2 V |
| ☐ | 6 | RC522 plugged in, Board 1 firmware running, Board 2 connected | No "BOARD 1 ERROR / Card reader" (version 0x91/0x92); a card read in ENROL mode works |
| ☐ | 7 | Fingerprint enrol | No "BOARD 1 ERROR / Fingerprint"; enrol completes |

Write the measured values into the "Board 1 measured levels" table in SmartParking-XC8/README.md.

**If test 6 or 7 fails, check in this order:**
1. GNDs joined (PIC, LS245, AMS1117, R307, RC522, Board 2).
2. LS245 DIR (pin 1) at 5 V and /OE (pin 19) at GND; A and B sides not swapped.
3. TX/RX crossed correctly: R307 TXD → A1 → B1 → RC7, and RC6 → divider → R307 RXD.
4. The pull-ups on B1/B2 are in place (the PIC can't read 3.4 V reliably).
5. The RC522 is powered from 3.3 V, not 5 V.
6. The crystal is 20 MHz, and the hex was built for 20 MHz.

**Flashing (Mac):** `~/picpro-env/bin/picpro program -p /dev/cu.usbserial-XXXX -t 16F877A -i <hex>` (find the port with `ls /dev/cu.usbserial-*`), or use Tanta Burners.
