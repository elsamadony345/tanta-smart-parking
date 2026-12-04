"""PIC16F87xA firmware inspection and picpro 0.5 config dump decoding."""
from dataclasses import dataclass
from io import StringIO
from pathlib import Path

from intelhex import IntelHex, IntelHexError
from picpro.protocol.ChipConfig import ChipConfig

CHIP_IDS = {"16F877A": 0x0E20, "16F876A": 0x0E00, "16F874A": 0x0E60, "16F873A": 0x0E40}
# PDIP pin diagrams, Microchip DS39582C pp. 2–3. picpro's socket_image gives the package.
DIP_PINS = {"16F877A": 40, "16F874A": 40, "16F876A": 28, "16F873A": 28}
ICSP_PINS = {
    40: ("1", "11 + 32", "12 + 31", "40", "39"),
    28: ("1", "20", "8 + 19", "28", "27"),
}
CONFIG_ADDR = 0x400E
FUSE_MASK = 0x2FCF
ERASED = 0x3FFF


@dataclass(frozen=True)
class Firmware:
    raw: bytes
    data_size: int
    config: int | None

    @property
    def expected(self):
        return ERASED if self.config is None else self.config

    @property
    def warnings(self):
        messages = []
        if self.config is None:
            messages.append("Missing configuration word. picpro will use erased defaults.")
        if self.expected & 0x80:
            messages.append("LVP is on. RB3 becomes the programming input.")
        if not self.expected & 0x2000:
            messages.append("Code protection is on. Program memory readback is restricted.")
        if not self.expected & 0x100:
            messages.append("EEPROM protection is on. EEPROM readback is restricted.")
        if self.expected & 3 == 3:
            messages.append("RC oscillator selected. The 20 MHz crystal project uses HS.")
        if self.expected & 4:
            messages.append("Watchdog is on. Firmware must service it to avoid resets.")
        return messages


def read_hex(raw: bytes):
    try:
        contents = raw.decode("ascii").strip()
        records = contents.splitlines()
        # IntelHex validates checksums, lengths, types and extension addresses,
        # but stops on type 01 even when its address is nonzero. Check the type
        # of every preceding record before allowing the library to consume it.
        if not records or records[-1].upper() != ":00000001FF" or any(
            line[7:9] == "01" for line in records[:-1]
        ):
            raise ValueError("Expected a single final Intel HEX end-of-file record.")
        return IntelHex(StringIO("\n".join(records)))
    except (UnicodeError, IntelHexError) as error:
        raise ValueError(f"Invalid Intel HEX file. {error}") from error


def inspect(raw: bytes, chip: str) -> Firmware:
    data = read_hex(raw)
    addresses = set(data.addresses())
    rom_end, eeprom_size = (0x4000, 256) if chip in ("16F877A", "16F876A") else (0x2000, 128)
    if not any(address < rom_end for address in addresses):
        raise ValueError("Firmware must contain program memory for the selected PIC.")
    for address in addresses:
        if address < rom_end:
            if (address ^ 1) not in addresses:
                raise ValueError(f"Incomplete ROM instruction at byte address 0x{address & ~1:X}.")
            if address % 2 and data[address] > 0x3F:
                raise ValueError(f"Expected little-endian 14-bit PIC firmware at 0x{address - 1:X}.")
        elif 0x4200 <= address < 0x4200 + 2 * eeprom_size:
            if address % 2 and address - 1 not in addresses:
                raise ValueError(f"EEPROM high byte at 0x{address:X} has no data byte.")
        elif 0x4000 <= address < 0x4008 or CONFIG_ADDR <= address <= CONFIG_ADDR + 1:
            pass  # Four writable user ID words and the configuration word.
        else:
            raise ValueError(f"Address 0x{address:X} is outside the {chip} writable memory map.")
    present = (CONFIG_ADDR in addresses, CONFIG_ADDR + 1 in addresses)
    if any(present) and not all(present):
        raise ValueError("Incomplete configuration word at byte address 0x400E.")
    config = (data[CONFIG_ADDR] | data[CONFIG_ADDR + 1] << 8) if all(present) else None
    if config is not None and config > ERASED:
        raise ValueError("Configuration word exceeds 14 bits. Check the PIC and HEX byte order.")
    return Firmware(raw, len(addresses), config)


def decode(word: int) -> dict[str, str]:
    def state(mask):
        return "On" if word & mask else "Off"

    return {
        "FOSC": ("LP", "XT", "HS", "RC")[word & 3],
        "WDTE": state(4),
        "PWRTE": "Off" if word & 8 else "On",
        "BOREN": state(0x40),
        "LVP": state(0x80),
        "CPD": "Off" if word & 0x100 else "On",
        "WRT": ("Lower half", "Lower quarter", "First 256 words", "Off")[(word >> 9) & 3],
        "CP": "Off" if word & 0x2000 else "On",
        "DEBUG": "Off" if word & 0x800 else "On",
    }


class DeviceIdMismatch(ValueError):
    def __init__(self, actual: int, chip: str):
        self.actual = actual
        super().__init__(f"Read chip ID 0x{actual:04X}, expected {chip} "
                         f"(0x{CHIP_IDS[chip]:04X} excluding revision).")


def require_device_id(actual: int, chip: str):
    if actual & 0xFFE0 != CHIP_IDS[chip]:
        raise DeviceIdMismatch(actual, chip)


def read_device(path: Path, chip: str) -> tuple[int, int]:
    data = read_hex(path.read_bytes())
    # picpro dump config serializes the K150 response starting at address zero.
    # Use the pinned CLI's own wire layout, distinct from an XC8 firmware HEX.
    if data.addresses() != list(range(26)):
        raise ValueError("Incomplete programmer config dump. Check the USB link.")
    config = ChipConfig.from_bytes(bytes(data.tobinarray()))
    require_device_id(config.chip_id, chip)
    return config.chip_id, config.fuses[0]


def compare_fuses(expected: int, actual: int):
    if (actual ^ expected) & FUSE_MASK:
        raise ValueError(f"Fuse mismatch. HEX 0x{expected:04X}, chip 0x{actual:04X}, "
                         f"implemented-bit mask 0x{FUSE_MASK:04X}. Check the firmware configuration.")
