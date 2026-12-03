import tempfile
import unittest
from io import StringIO
from pathlib import Path

from intelhex import IntelHex

from firmware import CHIP_IDS, compare_fuses, decode, inspect, read_device

SAMPLE = Path(__file__).parent / "fixtures" / "servo-16f877a.hex"


def hex_bytes(data):
    output = StringIO()
    IntelHex(data).write_hex_file(output)
    return output.getvalue().encode("ascii")


def device_dump(chip_id, config):
    # picpro 0.5 stores two ID bytes, eight user-ID bytes, seven fuse words and CAL.
    payload = chip_id.to_bytes(2, "little") + bytes(8) + config.to_bytes(2, "little") + bytes(14)
    return hex_bytes(dict(enumerate(payload)))


class FirmwareTests(unittest.TestCase):
    def test_project_hex(self):
        raw = SAMPLE.read_bytes()
        fw = inspect(raw, "16F877A")
        self.assertEqual(fw.raw, raw)
        self.assertEqual(fw.data_size, sum(int(line[1:3], 16) for line in raw.splitlines() if line[7:9] == b"00"))
        self.assertEqual(fw.config, 0x2F4A)
        self.assertEqual(decode(fw.config), {
            "FOSC": "HS", "WDTE": "Off", "PWRTE": "Off", "BOREN": "On", "LVP": "Off",
            "CPD": "Off", "WRT": "Off", "CP": "Off", "DEBUG": "Off"})
        self.assertEqual(fw.warnings, [])

    def test_missing_config(self):
        fw = inspect(hex_bytes({0: 0xB9, 1: 0x28}), "16F877A")
        self.assertIsNone(fw.config)
        self.assertEqual(fw.expected, 0x3FFF)
        for warning in ("Missing", "LVP", "RC oscillator", "Watchdog"):
            self.assertIn(warning, " ".join(fw.warnings))

    def test_active_levels(self):
        fw = inspect(hex_bytes({0: 1, 1: 0, 0x400E: 0x80, 0x400F: 0}), "16F877A")
        for name in ("PWRTE", "LVP", "CPD", "CP"):
            self.assertEqual(decode(fw.config)[name], "On")
        for warning in ("LVP", "Code protection", "EEPROM protection"):
            self.assertIn(warning, " ".join(fw.warnings))
        self.assertEqual([decode(n << 9)["WRT"] for n in range(4)],
                         ["Lower half", "Lower quarter", "First 256 words", "Off"])

    def test_reject_malformed_or_wrong_image(self):
        for raw in (b"not hex", b":02000000B92800\n:00000001FF", b":02000000B9281D",
                    hex_bytes({0x400E: 0, 0x400F: 0}), hex_bytes({0: 1, 0x400F: 0}),
                    hex_bytes({0: 1, 1: 0xFF}), hex_bytes({0: 1, 0x400E: 0, 0x400F: 0x40}),
                    hex_bytes({0: 1, 0x2000: 1})):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                inspect(raw, "16F873A")

    def test_device_id_revision_and_fuse_layout(self):
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "config.hex"
            for chip, base_id in CHIP_IDS.items():
                cfg.write_bytes(device_dump(base_id | 8, 0x3F7A))
                self.assertEqual(read_device(cfg, chip), (base_id | 8, 0x3F7A))
            for raw in (device_dump(0, 0), device_dump(CHIP_IDS["16F876A"], 0), hex_bytes({0: 0})):
                cfg.write_bytes(raw)
                with self.assertRaises(ValueError):
                    read_device(cfg, "16F877A")

    def test_implemented_bits_only(self):
        compare_fuses(0x2F4A, 0x3F7A)
        for bit in (0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 13):
            with self.subTest(bit=bit), self.assertRaisesRegex(ValueError, "Fuse mismatch"):
                compare_fuses(0x2F4A, 0x3F7A ^ (1 << bit))

    def test_hs_pwrte_fixture_and_masked_readback(self):
        fw = inspect(SAMPLE.with_name("hs-pwrte-16f877a.hex").read_bytes(), "16F877A")
        self.assertEqual(fw.config, 0x3F72)
        fuses = decode(fw.config)
        self.assertEqual([fuses[key] for key in ("FOSC", "WDTE", "PWRTE", "BOREN", "LVP")],
                         ["HS", "Off", "On", "On", "Off"])
        for actual in (0x2F42, 0x3F72, 0x2F72, 0x3F42):
            self.assertEqual(actual & 0x2FCF, 0x2F42)
            compare_fuses(fw.config, actual)

    def test_only_one_final_well_formed_eof(self):
        rom = b":020000000000FE\n"
        eof = b":00000001FF\n"
        for raw in (rom, rom + eof + eof, rom + eof + rom,
                    rom + b":00000101FE\n" + b":020002000000FC\n" + eof,
                    rom + b":00000101FE\n"):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                inspect(raw, "16F877A")

    def test_reject_invalid_record_length_type_checksum_and_address(self):
        for record in (b":0200020000FC", b":00000006FA", b":02000200000000",
                       b":020001020000FB", b":020001040000F9", b":020000050000F9",
                       b":0400010300000000F8"):
            raw = b":020000000000FE\n" + record + b"\n:00000001FF\n"
            with self.subTest(record=record), self.assertRaises(ValueError):
                inspect(raw, "16F877A")

    def test_rom_words_may_be_sparse_but_must_be_complete(self):
        image = {0: 0x52, 1: 0x27, 0x100: 0xA0, 0x101: 0x30}
        self.assertEqual(inspect(hex_bytes(image), "16F877A").data_size, 4)
        for address in image:
            partial = image.copy()
            del partial[address]
            with self.subTest(address=address), self.assertRaisesRegex(ValueError, "Incomplete ROM"):
                inspect(hex_bytes(partial), "16F877A")

    def test_reserved_and_read_only_words(self):
        for address in range(0x4008, 0x400E):
            with self.subTest(address=address), self.assertRaisesRegex(ValueError, "memory map"):
                inspect(hex_bytes({0: 0, 1: 0, address: 0}), "16F877A")

    def test_eeprom_word_boundaries_and_orphan_high_bytes(self):
        for chip, end in (("16F873A", 0x42FE), ("16F874A", 0x42FE),
                          ("16F876A", 0x43FE), ("16F877A", 0x43FE)):
            image = {0: 0, 1: 0, 0x4200: 0xAB, 0x4201: 0, end: 0xCD, end + 1: 0}
            self.assertEqual(inspect(hex_bytes(image), chip).data_size, 6)
            for addr in (0x4200, end):
                partial = image.copy()
                del partial[addr]
                with self.subTest(chip=chip, addr=addr), self.assertRaisesRegex(ValueError, "EEPROM high byte"):
                    inspect(hex_bytes(partial), chip)
            with self.assertRaisesRegex(ValueError, "memory map"):
                inspect(hex_bytes({**image, end + 2: 0}), chip)
