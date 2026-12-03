HARDWARE = """Connect the K150 directly to a USB port and disconnect the ICSP cable for ZIF operation. Place pin 1 (notch end) toward the lever and lock it down. A 40-pin PIC fills the socket. Use the K150 placement diagram for smaller chips.

Detect queries the programmer firmware and protocol. The chip selector identifies the target you intend to use. Before programming or erasing, this app reads the device ID and checks it against that selection.

If the port is missing, replug and refresh. On macOS, a cu.usbserial port generally uses the built-in driver. If USB System Information lists a PL2303 or CH340 but no port appears, check the Prolific PL2303 Serial or WCH CH34xVCPDriver and its approval in System Settings.

For ID 0x0000 or verify failures, check all pins, ZIF alignment and USB power. During a chip read, MCLR/VPP (pin 1 on 16F877A) should reach about 12.5–13.5 V relative to VSS (pin 12). With a valid ID, all-zero ROM can also indicate code protection.

Programming erases existing contents. Save any wanted ROM, EEPROM and config using Read before writing. The Fuses block printed during Program describes the chip before programming. Use Program + Verify or Verify for masked fuse readback."""

WINDOWS = """Use the Windows fallback when picpro cannot communicate with the K150.

1. Identify the adapter in Device Manager → Details → Hardware Ids. For VID_1A86, use WCH CH341SER.EXE. For VID_067B showing Code 10 or PHASED OUT, use the PL2303 Legacy Driver Updater (3.3.11.152) and select that version in Update driver → Let me pick. The older Family Software Code 10 Fix (3.3.2.102) can have transmit problems on Windows 10.

2. Match the software to the programmer firmware. Use DIY K150 v150807 for P18A, or Microbrn (DIYpack 25/26) for older P016/P018 boards. “Reset failed” can indicate a mismatch.

3. Close any active serial session. In DIY/Microbrn, set File → Port to the actual COM number and Programmer → K150. “COM x” means unset. If a high port number fails, use Device Manager → Port Settings → Advanced to assign a free low number such as COM3.

4. Select the exact chip, load your HEX, then use Program and Verify. If the tool reports default erased fuses, check that the intended file and its configuration word are loaded. Avoid flashing an empty or all-zero buffer."""
