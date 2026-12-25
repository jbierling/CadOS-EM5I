#!/usr/bin/env python3
"""Builds the E-M5 white balance test firmware from the official 2.3 file.

    python3 tools/build_wb.py OFFICIAL.BIN dist/NAME [--slots]

E-M5 (E097) only. Needs Python 3.9 or later and nothing else.
The official file is only read. A build that fails any check is not written.

What it changes, all in the main program (block 0):
- the Kelvin list: eight of the 50 K steps between 2050 and 2750 K give way to
  1000, 1100, 1200, 1300, 1400, 1500, 1600 and 1800 K;
- the colour gain routine (asm/wb_gain.s): same results from 2000 K up, and a
  red gain that never reaches zero below that;
- with --slots: four one-touch white balance slots instead of two (wb_slots.py).

The file format code follows EPM2Mod (MIT, see NOTICE).
"""

import hashlib
import struct
import sys
from pathlib import Path

import wb_slots

OFFICIAL_SHA256 = "cb158dbdd8092856e8060354b008369f7d33dff32a1204e966ef0d5bce85e535"
OUTPUT_NAME = "OLY_E_097_2300_0000_0000.BIN"
BASE = 0x7E421020  # run address of the first byte of block 0
WORD = 0xFFFFFFFF
LANES = (1, 3, 0, 2, 6, 4, 7, 5, 11, 10, 9, 8, 13, 14, 12, 15)
INVERT = bytes(range(255, -1, -1))

STOCK = (
    list(range(2000, 2850, 50)) + list(range(2900, 4001, 100))
    + list(range(4200, 7001, 200)) + list(range(7400, 9801, 400))
    + [10000, 11000, 12000, 13000, 14000]
)
DROPPED = [2050, 2150, 2250, 2350, 2450, 2550, 2650, 2750]
ADDED = [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1800]
KELVIN = sorted(set(STOCK) - set(DROPPED) | set(ADDED))

GAIN_START, GAIN_END = 0x7E657781, 0x7E6578BD
GAIN_STOCK_SHA256 = "33fd714350dcea97683efe93997c401f166b5a3a0637c218a31aed1022dba7a2"
# asm/wb_gain.s, assembled by asm/build.sh
GAIN_CODE = bytes.fromhex(
    "f8fefc4200f1e6fcce40420f00f2d2f262fcdf2078657ef06facc2062308caf9f86f02f10ef84f06"
    "f84304f847059bf163f166f062f067f104f248f2d0f26cf066e4a000c20300f070f86202f86702f1"
    "04f248f2d0f26cf86602e4a000c20300f0715800fac8d007c231f06ff062f103c3292c71fff24cf2"
    "d08536f264f066e4c319fac271fff24e8536f241e6f244f268a000c9048001f070f8fe04dff01070"
    "17a60058482100b414bc0048401600c012d00040381400cc10e800382818003c0f00012818180010"
    "0e150118101500e40c2f0110081a000000650108003600"
)

# Start-up code, updater and flash routines. No build may touch them.
# (docs/e097-load-order.md; the start-up loader is block 1 and is compared whole.)
PROTECTED = [
    (0x7E421020, 0x7E4EEF60, "first code, kernel, flash driver, sub-processor link"),
    (0x7E5E5538, 0x7E5E8000, "start tasks and OK button check"),
    (0x7E623A29, 0x7E625000, "card updater"),
    (0x7E87AD00, 0x7E87B800, "card updater tables and texts"),
]


class BuildError(Exception):
    pass


def need(condition, message):
    if not condition:
        raise BuildError(message)


def word_sum(data):
    return sum(struct.unpack(f"<{len(data) // 4}I", data)) & WORD


def descramble(data):
    out = bytearray(len(data))
    for plain, stored in enumerate(LANES):
        out[plain::16] = data[stored::16].translate(INVERT)
    return bytes(out)


def scramble(data):
    out = bytearray(len(data))
    for plain, stored in enumerate(LANES):
        out[stored::16] = data[plain::16].translate(INVERT)
    return bytes(out)


def parse(data):
    """Return ([(header, plain payload, trailer)], tail)."""
    blocks, at = [], 0
    while data[at : at + 2] == b"OE":
        header = data[at : at + 32]
        length = struct.unpack_from("<I", header, 12)[0]
        end = at + 64 + length
        need(length % 16 == 0 and end <= len(data), "damaged block in the file")
        payload = descramble(data[at + 32 : at + 32 + length])
        trailer = data[end - 32 : end]
        total = word_sum(header) + word_sum(payload) + word_sum(trailer)
        need(total & WORD == 0, f"wrong checksum in block {len(blocks)}")
        blocks.append((header, payload, trailer))
        at = end
    return blocks, data[at:]


def serialize(blocks, tail):
    out = bytearray()
    for header, payload, trailer in blocks:
        partial = word_sum(header) + word_sum(payload) + word_sum(trailer[:28])
        out += header + scramble(payload) + trailer[:28]
        out += struct.pack("<I", -partial & WORD)
    return bytes(out) + tail


class Image:
    """Block 0 by run address. Every edit names the bytes it expects."""

    def __init__(self, payload):
        self.data = bytearray(payload)
        self.edits = []

    def replace(self, address, old, new, what):
        need(len(old) == len(new), f"{what}: the length changes")
        at = address - BASE
        need(self.data[at : at + len(old)] == old, f"{what}: unexpected bytes at {address:#x}")
        self.data[at : at + len(old)] = new
        self.edits.append((address, address + len(new), what))


def list_edits(image):
    def pack(code, values):
        return struct.pack(f"<{len(values)}{code}", *values)

    def pairs(values):
        return [v for value in values for v in (value, value)]

    image.replace(0x7E980D70, pack("H", STOCK), pack("H", KELVIN), "values the setting accepts")
    for address in (0x7EFC9A84, 0x7EFCC564, 0x7EFCDDD0):
        image.replace(address, pack("I", pairs(STOCK)), pack("I", pairs(KELVIN)), "screen table")
    for address in (0x7EFE614A, 0x7EFEA6BC):
        image.replace(address, pack("H", STOCK), pack("H", KELVIN), "short menu list")
    for address in (0x7EFE61BC, 0x7EFEA72C):
        image.replace(address, pack("I", STOCK), pack("I", KELVIN), "long menu list")
    for row, (old, new) in enumerate(zip(reversed(STOCK), reversed(KELVIN))):
        if old != new:
            address = 0x7F00AF5A + 28 * row
            image.replace(address, pack("H", [old]), pack("H", [new]), "menu row number")
            image.replace(address + 14, pack("I", [old]), pack("I", [new]), "menu row value")


def gain_edit(image):
    size = GAIN_END - GAIN_START
    old = bytes(image.data[GAIN_START - BASE : GAIN_END - BASE])
    need(hashlib.sha256(old).hexdigest() == GAIN_STOCK_SHA256, "colour gain routine: not the original")
    need(len(GAIN_CODE) <= size, "colour gain routine: too long")
    image.replace(GAIN_START, old, GAIN_CODE.ljust(size, b"\xff"), "colour gain routine")


def build(official, slots=False):
    need(hashlib.sha256(official).hexdigest() == OFFICIAL_SHA256, "this is not the official E-M5 2.3 file")
    blocks, tail = parse(official)
    need(serialize(blocks, tail) == official, "the file does not survive unpacking and packing")
    need(len(STOCK) == len(KELVIN) == 56, "the Kelvin list must keep 56 values")

    image = Image(blocks[0][1])
    list_edits(image)
    gain_edit(image)
    if slots:
        wb_slots.slots_edit(image, blocks[2][1], BASE)
    for start, end, what in image.edits:
        if slots and (start, end) == (wb_slots.LOAD_END_AT, wb_slots.LOAD_END_AT + 4):
            continue  # the one planned change there: load the new part as well
        for low, high, name in PROTECTED:
            need(end <= low or start >= high, f"{what} touches protected code: {name}")

    header, payload, trailer = blocks[0]
    output = serialize([(header, bytes(image.data), trailer)] + blocks[1:], tail)
    check(official, output, image.edits)
    return output, image.edits


def check(official, output, edits):
    """Compare the finished file with the official one, from the bytes alone."""
    need(len(output) == len(official), "the file size changed")
    old, old_tail = parse(official)
    new, new_tail = parse(output)
    need(old_tail == new_tail and len(old) == len(new) == 5, "the file layout changed")
    for index, (a, b) in enumerate(zip(old, new)):
        need(a[0] == b[0] and a[2][:28] == b[2][:28], f"block {index}: header or version changed")
        if index:
            need(a == b, f"block {index} changed")
    a, b = old[0][1], new[0][1]
    for start, end, _ in edits:
        b = b[: start - BASE] + a[start - BASE : end - BASE] + b[end - BASE :]
    need(a == b, "something outside the planned edits changed")


def main(arguments):
    slots = "--slots" in arguments
    arguments = [a for a in arguments if a != "--slots"]
    if len(arguments) != 2:
        print(__doc__)
        return 2
    source, folder = Path(arguments[0]), Path(arguments[1])
    target = folder / OUTPUT_NAME
    try:
        need(not target.exists(), f"{target} already exists; use a new folder")
        output, edits = build(source.read_bytes(), slots)
        folder.mkdir(parents=True, exist_ok=True)
        target.write_bytes(output)
        need(target.read_bytes() == output, "the written file reads back differently")
    except (BuildError, ValueError, OSError) as error:
        print(f"FAILED: {error}", file=sys.stderr)
        return 1
    print(f"{target}\nSHA-256 {hashlib.sha256(output).hexdigest()}")
    print(f"{len(edits)} edits, {sum(e - s for s, e, _ in edits)} bytes, all in the main program")
    print("Kelvin values:", *KELVIN)
    print("NOT camera-tested.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
