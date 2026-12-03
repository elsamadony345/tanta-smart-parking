"""K150 subprocess entry point for picpro 0.5.0."""
import argparse
from contextlib import contextmanager
from pathlib import Path
import sys

from picpro.bin.picpro import _display_event, main as picpro_main
from picpro.PicPro import ChipConfigEvent, PicPro, Target
from picpro.protocol.p18a.Connection import Connection

from firmware import require_device_id


class ProgrammerMismatch(ValueError):
    pass


@contextmanager
def identified_connection(port):
    with Connection(port) as connection:
        model = connection.programmer_version()
        protocol = connection.programmer_protocol()
        print(f"Firmware version: {model}\nProtocol version: {protocol.decode('ascii', 'replace')}", flush=True)
        if model != 3 or protocol != b"P18A":
            raise ProgrammerMismatch("Expected a K150 with firmware ID 3 and protocol P18A.")
        yield connection


def checked_write(action, port, chip, image=None):
    def on_event(event):
        if isinstance(event, ChipConfigEvent):
            # picpro emits this synchronously, before it issues the erase command.
            require_device_id(event.config.chip_id, chip)
        _display_event(event, action)

    service = PicPro(connection_factory=identified_connection, on_event=on_event)
    if action == "program":
        return service.program(Target(port, chip), image).success
    if action != "erase":
        raise ValueError("Unknown write operation.")
    definition = service.get_chip(chip)
    with identified_connection(port) as connection:
        with connection.get_programming_interface(definition) as interface:
            require_device_id(interface.read_config().chip_id, chip)
            print("Erasing chip.", flush=True)
            interface.erase_chip()
    print("Done!", flush=True)
    return True


def main():
    command = sys.argv[1:2]
    if not command or command[0] not in ("identify", "program", "erase"):
        picpro_main()
        return
    action = command[0]
    parser = argparse.ArgumentParser(prog=f"picpro-cli {action}")
    parser.add_argument("-p", "--port", required=True)
    if action != "identify":
        parser.add_argument("-t", "--pic_type", required=True)
    if action == "program":
        parser.add_argument("-i", "--hex_file", required=True, type=Path)
    args = parser.parse_args(sys.argv[2:])
    try:
        if action == "identify":
            with identified_connection(args.port):
                return
        if not checked_write(action, args.port, args.pic_type, getattr(args, "hex_file", None)):
            sys.exit(1)
    except ProgrammerMismatch as error:
        print(f"Refused: {error}", file=sys.stderr)
        sys.exit(3)  # Tell the GUI to discard its cached identification.
    except ValueError as error:
        sys.exit(f"Refused: {error}")


if __name__ == "__main__":
    main()
