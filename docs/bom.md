# Smart Parking – bill of materials

Started 4 Dec 2026. Only the Board 1 level-shifting parts are filled in. Every other line is **to fill**: write in the real quantity, price and source when you know them. Don't guess.

## Board 1 level shifting (decided 4 Dec 2026)

| Part | Qty | Price | Source | Notes |
|---|---|---|---|---|
| SN74LS245N octal bus transceiver (DIP-20, TI) | 1 | to fill | to fill (already on hand) | Up-shift R307 TX → RC7 and RC522 MISO → RC4. Must run at 5 V. |
| 20-pin DIP socket | 1 (optional) | to fill | to fill | Only if you socket the LS245. |
| 100 nF ceramic capacitor | 1 | to fill | to fill | LS245 decoupling, right at pin 20. |
| 2.2 kΩ resistor | 7 (+ spares) | to fill | to fill | 2 pull-ups to 5 V on B1/B2 + 5 divider tops. |
| 3.3 kΩ resistor | 5 (+ spares) | to fill | to fill | 5 divider bottoms (SCK, MOSI, SDA, RST, R307 RX). |
| ~100 µF electrolytic (R307 VCC, at the connector) | 1 | to fill | to fill | Added with the Board 1 pin table (4 Dec). |
| 10–100 µF electrolytic (Board 1 5 V entry) | 1 | to fill | to fill | Bulk capacitor where 5 V enters Board 1. |
| AMS1117 3.3V Power Module Board 800mA | 1 | 15 EGP | [Mechatronics Store](https://www.mechatronics-store.com/pages/product-details.html?slug=ams1117-33v-power-module-board-800ma&lang=en) | 3.3 V for the RC522 (and R307 pin 6 touch supply). |

Removed from earlier plans: the BSS138 4-channel level-shifter module (40 EGP, Mechatronics Store) and the 1 kΩ series resistor on R307 RX (now a 2.2k/3.3k divider). Rejected: 74HC245/74HC parts (a 74HC input at 5 V needs ~3.5 V for a '1', so it can't read 3.3 V reliably). A 74HCT245 would also work, but it's not what the team has.

## Everything else (to fill)

| Part | Qty | Price | Source |
|---|---|---|---|
| PIC16F877A (DIP-40) | to fill | to fill | to fill |
| 20 MHz crystal + 22 pF capacitors | to fill | to fill | to fill |
| 100 nF decoupling capacitors (PIC VDD/VSS pairs) | to fill | to fill | to fill |
| 10 kΩ resistors (MCLR pull-ups) | to fill | to fill | to fill |
| K150 USB PIC programmer | to fill | to fill | to fill |
| RC522 RFID reader + MIFARE Classic cards | to fill | to fill | to fill |
| R307 fingerprint sensor | to fill | to fill | to fill |
| FC-51 IR obstacle sensors | to fill | to fill | to fill |
| HC-SR04 ultrasonic sensors | to fill | to fill | to fill |
| SG90 servos | to fill | to fill | to fill |
| DFPlayer Mini + microSD card | to fill | to fill | to fill |
| Speaker (8 Ω) | to fill | to fill | to fill |
| 470 µF electrolytic (DFPlayer supply) | to fill | to fill | to fill |
| 470–1000 µF electrolytic (servo supply) | to fill | to fill | to fill |
| AT24C256 I2C EEPROM + 4.7 kΩ pull-ups | to fill | to fill | to fill |
| LCD 16×2 (HD44780) + 10 kΩ contrast pot | to fill | to fill | to fill |
| Push buttons (ENROL, DELETE, LOG) | to fill | to fill | to fill |
| LEDs + 330 Ω resistors | to fill | to fill | to fill |
| 1 kΩ resistor (Board 2 DFPlayer RX) | to fill | to fill | to fill |
| 830-point breadboards | to fill | to fill | to fill |
| 5 V logic supply (≥ 2 A) | to fill | to fill | to fill |
| 5 V servo supply (≥ 1 A) | to fill | to fill | to fill |
| Jumper wires (M-M, M-F) and header pins | to fill | to fill | to fill |
