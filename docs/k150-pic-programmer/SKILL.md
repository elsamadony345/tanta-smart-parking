---
name: "k150-pic-programmer"
description: "Program a PIC (e.g. PIC16F877A) with a K150 / kitsrus-compatible USB programmer using picpro on macOS or Linux, with a Windows DIY K150 fallback: detect, flash, verify, fuse check, troubleshoot."
---

# K150 PIC programmer

You flash .hex files into PIC chips with a K150 (kitsrus-compatible) USB programmer. Main path: **picpro** (Python CLI) on macOS or Linux. Fallback: the Windows DIY K150 GUI.

You run every command yourself. Report each result in one or two lines, and stop to ask only where this file says so.

## 0. Make sure you are on the right machine

You need a real shell on the computer the K150 is plugged into, such as a local terminal or Claude Code on that machine.

- **Check:** after plugging in the K150, run `ls /dev/cu.* /dev/ttyUSB* 2>/dev/null` (and `lsusb` on Linux).
- **Sandbox or VM:** if you only see virtual devices (e.g. Apple "Virtual USB Keyboard"), say so and stop. A cloud container or VM cannot see the USB port. Do not pretend to program.

## 1. Hardware facts

- **USB chip:** Prolific **PL2303** (VID `067b` PID `2303`, the usual one) or WCH **CH340** (VID `1a86`).
- **Firmware:** the programmer's own controller is a socketed PIC16F628A. picpro needs firmware protocol **P18A**.
- **ZIF socket:**
  - Pin 1 (notch end) goes toward the **lever**. Lever down to lock.
  - A 40-pin chip fills the whole socket. Smaller chips sit at the position the K150 software diagram shows for that chip, pin 1 still toward the lever.
  - **Unplug the ICSP cable** from the K150 while using the ZIF socket.
- **Power:** connect directly to the computer, not a hub. The board makes ~13 V programming voltage on MCLR/VPP (pin 1 on a 16F877A) from USB power.

## 2. Find the port

**macOS:**
```bash
system_profiler SPUSBDataType | grep -iE -B2 -A8 "prolific|2303|067b|1a86|ch34"
ls /dev/cu.*          # expect /dev/cu.usbserial-XXXX (or cu.wchusbserial*)
```
- macOS's built-in driver handles both PL2303 and CH340. Install nothing if a `cu.usbserial-*` port appears.
- If the device shows up in system_profiler but no port appears: tell the user to install Prolific's "PL2303 Serial" (Mac App Store) or WCH's CH34xVCPDriver, and approve it in System Settings.

**Linux:** `lsusb`, then `ls /dev/ttyUSB*`. No driver is needed. If permission is denied, the user must join the `dialout` group (`sudo usermod -aG dialout $USER`, then log out and back in). Ask before running sudo.

The port name changes if the board is moved to another USB socket, so re-check with `ls` before each session.

## 3. Install picpro (once)

```bash
python3 -m venv ~/picpro-env && ~/picpro-env/bin/pip install picpro
P=~/picpro-env/bin/picpro; $P --help
```

Verified with **picpro 0.5.0**:

| Command | Options |
|---|---|
| `programmer_info` | `-p PORT` |
| `chip_info [TYPE]` | |
| `hex_info FILE TYPE` | |
| `erase` | `-p PORT -t TYPE` |
| `dump {rom\|eeprom\|config}` | `-p PORT -t TYPE -o OUT.hex` |
| `program` | `-p PORT -t TYPE -i FILE.hex` (erases, writes ROM/EEPROM/ID/fuses, verifies ROM+EEPROM) |
| `verify` | `-p PORT -t TYPE -i FILE.hex` |

`--icsp` switches any of these to the ICSP header. If a later version rejects an option, run `<command> --help` and adapt.

## 4. Check the programmer (socket empty)

```bash
$P programmer_info -p PORT
```
- **Expect** a firmware version and `Protocol version: P18A`.
- **Older protocol (P016/P018), or a timeout while the port opens fine:** picpro can't drive this board. Use the Windows fallback (section 10) with Microbrn / DIYpack.

## 5. Get the hex file

**Where builds land:**
- **MPLAB X / XC8:** `<Project>.X/dist/default/production/<Project>.X.production.hex`.
- **mikroC:** `<project>.hex` next to the `.mcppi`.
- **Search:**
  ```bash
  find ~/MPLABXProjects ~/Desktop -name "*.hex" -mtime -7 2>/dev/null
  ```

**Building:**
- With MPLAB X installed: `make -C <Project>.X CONF=default build`.
- For EasyPIC-XC8 projects: `bash tools/build.sh` in that repo.
- If neither works, ask the user to press Build in MPLAB X. Never invent a hex.

**Check the file before flashing:**
```bash
$P hex_info FILE.hex 16F877A
```
- For PIC16 the config word sits at word 0x2007, which is **byte address 0x400E** in the hex. Look for a line starting `:02400E00`; its next 4 hex digits are the config word, low byte first.
- If there is no config word, the chip gets erased defaults (RC oscillator, WDT on) and won't run on a crystal. Warn the user and fix the build's config bits.

## 6. Chip type

- Use the bare part name: `16F877A`, `16F628A`, `12F675`, `18F2550`.
- Check it is supported with `$P chip_info 16F877A`.
- If unsure what chip is in the socket, read the ID (step 7) and match it against `chip_info` or the datasheet.

## 7. Identify the chip and back it up

```bash
$P dump config -p PORT -t TYPE -o ~/cfg_before.hex && cat ~/cfg_before.hex
$P dump rom    -p PORT -t TYPE -o ~/rom_backup.hex
```

Reading the config dump:
- **First word = device ID**, low byte first. `280E` means 0x0E28, a PIC16F877A (0x0E2x).
- **Word 7 = config word.**

What the reads mean:
- **ID all zeros:** the chip is not in programming mode. See section 9.
- **ROM all `0000` but the ID is valid:** leftovers from a failed write, or code protection. An erase fixes it.

Programming erases the chip. If the backup shows real code the user may want, ask before continuing.

## 8. Program, then check the fuses

```bash
$P program -p PORT -t TYPE -i "FILE.hex"
```
- **Success** is `ROM verified.`, `EEPROM verified.` and `Done!`.
- **The "Fuses:" block** picpro prints first is the chip's state *before* programming. Don't report it as the result.

picpro does **not** verify fuses, so read them back:
```bash
$P dump config -p PORT -t TYPE -o ~/cfg_after.hex && cat ~/cfg_after.hex
```

Compare only the implemented bits. Unimplemented bits read back as 1.
- **PIC16F87xA mask: `0x2FCF`.**
- **Example:** hex 0x2F4A and read-back 0x3F7A agree, because both & 0x2FCF give 0x2F4A.
- **Other chips:** take the mask from the datasheet's configuration-word register. Never call a fuse mismatch a failure before masking.

PIC16F877A config bits (active level in brackets):

| Bit | Name | Meaning |
|---|---|---|
| 13 | CP | 0 = code protected |
| 11 | DEBUG | 0 = in-circuit debug on |
| 10–9 | WRT | 11 = flash write protection off |
| 8 | CPD | 0 = EEPROM protected |
| 7 | LVP | 1 = low-voltage programming on (RB3 becomes PGM; normally 0) |
| 6 | BOREN | 1 = brown-out reset on |
| 3 | PWRTE | 0 = power-up timer **on** |
| 2 | WDTE | 1 = watchdog on |
| 1–0 | FOSC | 00 LP, 01 XT, **10 HS** (crystals >4 MHz), 11 RC |

Report the decoded settings in a short table. Flag RC oscillator or WDT on as likely mistakes for a crystal project.

## 9. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Unable to open serial port` | Board unplugged, port renamed, or another app holds the port | `ls` again; replug; close any K150 GUI, `screen` or serial monitor |
| `programmer_info` times out but the port opens | Firmware isn't P18A, or bad USB link | Different cable or port; then Windows Microbrn |
| ID reads 0x0000, ROM all 0000, verify fails at 0x0000 ("Good 0x28B9 / Bad 0x0000") | Chip not entering programming mode | Pin 1 toward lever, all pins in, lever down, ICSP cable unplugged, direct USB port. Measure pin 1 vs GND (pin 12 on 16F877A) during a read: should jump to ~12.5–13.5 V. If it stays near 0–5 V, the K150's boost circuit is faulty |
| Valid ID but ROM all 0000 | Partial earlier write or code protection | `erase`, then `dump rom` should show `FF3F…` (3FFF) |
| Two different chips fail the same way | Programmer or host, not the chips | Try another computer or OS before blaming chips |
| Chip programs but doesn't run on the board | Wrong fuses (RC osc, WDT on, LVP on with RB3 floating) or no config in the hex | Section 8 check; fix the config bits in the project |

## 10. Windows fallback (DIY K150 GUI)

Use this only when picpro can't run. The PL2303 + Windows 10/11 combination is often flaky ("board is not responding" mid-operation), so prefer macOS or Linux.

1. **Driver.** Device Manager → device → Details → Hardware Ids.
   - **VID_1A86:** WCH `CH341SER.EXE` (Uninstall, then Install).
   - **VID_067B:** old or clone PL2303s show "Code 10" or "PHASED OUT" with Prolific's current driver. Install johnstevenson's **PL2303 Legacy Driver Updater** (3.3.11.152) and pick that version via Update driver → Let me pick. Last resort: Family Software "PL2303 Code 10 Fix" (3.3.2.102, which can't send on some Windows 10 systems).
2. **Software.**
   - **DIY K150 v150807:** for P18A firmware.
   - **Microbrn (DIYpack 25/26):** for older firmware. A software/firmware mismatch gives "Reset failed".
3. **Settings.** File → Port → the COM number (status bar "COM x" means unset). If a high COM number fails, set the port to COM3 in Device Manager → Port Settings → Advanced. Programmer → K150.
4. **Flash.** Chip Selector → part. Load the hex, then Program, then Verify.
   - If it asks "FUSES are set to the default erased values", the loaded hex has no config word (or nothing is loaded). Don't program an all-0000 buffer.
   - Set fuses manually only if the user confirms the values (crystal project: HS, WDT off, PWRT on, BOR on, LVP off, all code protection off).

## Rules

- Never erase or program a chip without telling the user which hex and which chip type. Back up first if the chip may hold wanted code.
- Never run `sudo`, install drivers or change OS settings without asking.
- Report facts you read back (chip ID, verify result, decoded fuses), not assumptions.