# 2026-12-04 – Board 1 shifter
SN74LS245N (up, with 2.2k pull-ups to 5 V) + 2.2k/3.3k dividers (down, incl. R307 RX). BSS138 module removed. No firmware behaviour change; SPI stays DIV64 (comment now says: conservative speed for first bring-up). Docs: SmartParking-XC8/README.md (section 2 + bring-up + measured-levels table), docs/PROJECT_BRIEF.md, HANDOFF-DETAILS.md, docs/smart-parking-handoff.md, new docs/bom.md and docs/board1-wiring-checklist.md. Designed, not yet measured.

# Update 4 Dec 2026: fingerprint users + guest cards

## Decision
- **Fingerprint users = IDs 1–8** (R307 slot = ID, names on Board 2, own voice clip 0011–0018).
- **Guest cards = IDs 9–12** (UID stored on Board 1, Board 2 shows "Guest 1"–"Guest 4", generic welcome 0001).
- A user has a finger OR a card, never both.
- **ENROL (one-shot):** "Card or finger". A card → next free guest; a finger → next free user.
- **DELETE (one-shot):** tap the card or place the finger.
- **ENROL + DELETE 3 s:** delete everyone.
- RC522 SPI slowed to **312 kHz (Fosc/64)** (first chosen for a BSS138 shifter; kept with the SN74LS245N as a conservative bring-up speed, see the entry above).

## Link protocol
Same 4-byte frames. New status codes:

| Code | Meaning |
|---|---|
| 14 ST_ENROL_ANY | Enrol: card or finger |
| 15 ST_DELETE_ANY | Delete: card or finger |
| 16 ST_UNKNOWN_FINGER | Unknown finger |
| 17 ST_CARD_KNOWN | Card already stored |
| 18 ST_GUESTS_FULL | Guest slots full |

New constants: `N_FINGER_USERS 8`, `N_GUESTS 4`, `GUEST_ID_BASE 9`, `MAX_ID 12`.

## Files (XC8 version, SmartParking-XC8/)
- `common/link_protocol.h`: new ST codes and ID ranges.
- `board1/user_records.h`: rewritten (Finger_* / Guest_*; AddUser_Mode, DeleteUser_Mode = card or finger).
- `board1/users_seed.h`: now optional hard-coded GUEST cards.
- `board1/main.c`: header text; ENROL no longer needs the R307 (cards still work).
- `board1/rfid.h`: SPI Fosc/16 → Fosc/64.
- `board2/users_table.h`: 8 names + Guest 1–4 (MAX_USERS = 12).
- `board2/main.c`: guests play track 1.
- `board2/lcd_display.h`: new admin screens; "Same finger agn" fits 16 chars.
- `tests/test_board1.c`: rewritten with fake R307/RC522 (24/24).
- `tests/test_board2.c`: +4 checks (26/26).
- `README.md`: users section, SD files, EEPROM maps, test counts.

Stack: Board 1 7/8, Board 2 6 + 1 ISR (measured with gcc call graph).

## mikroC version (mikroC/)
- `board1_mikroC.c` and `board2_mikroC.c`: one file per board, same behaviour and pins.
- Board 2 plays from the SD folder **/MP3/** (command 0x12).
- Library Manager:
  - Board 1: SPI, UART, Software_UART, Button.
  - Board 2: Lcd, Lcd_Constants, I2C, UART.
- **Project clock: 20 MHz**, HS, WDT off, LVP off.
- Checked on the host only:
  - logic tests 22/22 (Board 1) and 54/54 (Board 2),
  - full-file syntax check against a mikroC look-alike.
- **Not yet compiled in mikroC.** Watch the demo's 2K-word limit.

## Not tested on hardware yet.
