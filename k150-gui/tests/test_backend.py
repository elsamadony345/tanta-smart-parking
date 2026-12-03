from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import MagicMock, patch

from picpro.PicPro import MemoryType, PicPro, Target
from picpro.protocol.ChipConfig import ChipConfig

from firmware import DeviceIdMismatch, read_device
from k150_backend import checked_write, identified_connection
from test_firmware import SAMPLE, hex_bytes


def session(chip_id, model=3, protocol=b"P18A"):
    connection = MagicMock()
    connection.__enter__.return_value = connection
    connection.programmer_version.return_value = model
    connection.programmer_protocol.return_value = protocol
    interface = connection.get_programming_interface.return_value.__enter__.return_value
    interface.read_config.return_value = ChipConfig(chip_id, bytes(8), [0x3FFF] * 7, 0)
    return connection, interface


class BackendTests(TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(StringIO()))

    def test_good_preflight_then_different_chip_in_destructive_session(self):
        target = Target("FAKE", "16F877A")
        for action in ("erase", "program"):
            with self.subTest(action=action):
                before, _ = session(0x0E28)
                later, interface = session(0x0E08)
                with patch("k150_backend.Connection", side_effect=[before, later]) as connect:
                    service = PicPro(connection_factory=identified_connection)
                    dump = service.read_memory(target, MemoryType.CONFIG)
                    with TemporaryDirectory() as tmp:
                        path = Path(tmp) / "config.hex"
                        path.write_bytes(hex_bytes(dict(enumerate(dump))))
                        self.assertEqual(read_device(path, target.chip_name)[0], 0x0E28)
                    with self.assertRaises(DeviceIdMismatch) as refused:
                        checked_write(action, target.port, target.chip_name, SAMPLE)
                    self.assertEqual(refused.exception.actual, 0x0E08)
                    self.assertEqual(connect.call_count, 2)
                    interface.read_config.assert_called_once()
                    interface.erase_chip.assert_not_called()
                    interface.program_rom.assert_not_called()
                    later.__exit__.assert_called_once()

    def test_wrong_programmer_blocks_detect_erase_and_program_before_interface(self):
        for model, protocol in ((2, b"P18A"), (3, b"P018")):
            for action in ("identify", "erase", "program"):
                with self.subTest(action=action, model=model, protocol=protocol):
                    connection, interface = session(0x0E28, model, protocol)
                    with patch("k150_backend.Connection", return_value=connection), self.assertRaisesRegex(ValueError, "K150"):
                        if action == "identify":
                            with identified_connection("FAKE"):
                                self.fail("Incorrect programmer was accepted")
                        else:
                            checked_write(action, "FAKE", "16F877A", SAMPLE)
                    connection.get_programming_interface.assert_not_called()
                    interface.erase_chip.assert_not_called()

    def test_matching_revision_allows_erase_and_program_in_checked_session(self):
        data = PicPro().inspect_hex("16F877A", SAMPLE)
        for action in ("erase", "program"):
            with self.subTest(action=action):
                connection, interface = session(0x0E3F)
                interface.read_rom.return_value = data.rom_data
                interface.read_eeprom.return_value = data.eeprom_data
                interface.program_id_fuses.return_value = None
                with patch("k150_backend.Connection", return_value=connection) as connect:
                    self.assertTrue(checked_write(action, "FAKE", "16F877A", SAMPLE))
                connect.assert_called_once_with("FAKE")
                self.assertEqual([call[0] for call in interface.method_calls[:2]], ["read_config", "erase_chip"])
                if action == "program":
                    interface.program_rom.assert_called_once_with(data.rom_data)
