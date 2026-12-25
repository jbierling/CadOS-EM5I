#!/usr/bin/env python3
"""Builds the E-M5 focus peaking test firmware from the official 2.3 file.

    python3 tools/build_peaking.py OFFICIAL.BIN dist/NAME VERSION [--with-wb | --with-slots] [--with-ring]

VERSION is this build's own number, such as 0.1.0, or 0.1.A for a test build. The camera shows it as "CadOS
VERSION" (tools/cados_version.py). Take the next one in docs/versions.md.
--with-wb puts the 1000 K white balance edits of tools/build_wb.py in first.
--with-slots does that too, and adds the four one-touch slots of tools/wb_slots.py.
--with-ring adds the Panasonic aperture ring of tools/ring.py.

E-M5 (E097) only. Needs Python 3.9 or later, tools/build_wb.py (file format) and
asm/peaking.json (assembled by asm/build_peaking.sh). The official file is only read. A
build that fails any check is not written.

What it changes, all in the main program (block 0):
- new code in unused space at the end of segment 2, which is made longer, and in
  place of one debug-shell command;
- jumps from the live view, Key Line, MF Assist, menu and text routines to it;
- the menu: MF Assist becomes a submenu with five items. The tables that need
  new rows are copied to the new space first, as they are in the image, so other
  edits made before this one stay.
"""

import hashlib
import json
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_wb as base  # noqa: E402
import cados_version  # noqa: E402
import ring  # noqa: E402
import wb_slots  # noqa: E402

BASE, need, BuildError = base.BASE, base.need, base.BuildError
CODE = json.loads((Path(__file__).resolve().parent.parent / "asm" / "peaking.json").read_text())

SEGMENT_END = 0x7E5E64A9  # literal: where the loader stops copying segment 2
OLD_END, NEW_END = 0x7ED6BC88, 0x7EDC3000
SPACE = (0x7ED6C000, cados_version.PLACE)  # agreed with the white balance work
SHELL = (0x7E655707, 0x7E655AE6)  # debug-shell command, replaced
SHELL_SHA256 = "38fc9f62d16410a92a9e96212f4c3d70afd1ff3e2e42d336e0408b65986703dd"
STUB, EARLY, LATE = 0x7E655707, 0x7E655720, 0x7ED6C000
TEXTS, LISTS, DATA = 0x7ED6E000, 0x7ED6E080, 0x7ED6E100

TEXT_GETTER = 0x7EDF319E  # both the slots and this build jump from here; see code_edits

# (address, routine, bytes replaced, what)
HOOKS = [
    (0x7E795DBB, "T_LATCH", 5, "live view frame"),
    (0x7E79639A, "T_REC", 5, "movie frame"),
    (0x7E79483F, "T_RECSTART", 7, "movie start"),
    (0x7E7950F5, "T_RESTART", 5, "live view restart"),
    (0x7E79B110, "T_MODE", 5, "picture mode"),
    (0x7E7959B6, "T_EXPOSE", 10, "picture mode choice"),
    (0x7E79D784, "T_FILTER", 8, "filter type"),
    (0x7E796A32, "T_JOB", 5, "picture settings"),
    (0x7E79D71A, "T_COPY", 10, "line job copy"),
    (0x7E79D119, "T_SEND", 7, "line job choice"),
    (0x7E79D15C, "T_LINE1", 5, "line job start"),
    (0x7E79D18B, "T_LINE2", 6, "line job end"),
    (0x7E79CD20, "T_KIND", 5, "art job kind"),
    (0x7E793552, "T_RATE", 6, "frame time"),
    (0x7E7FE862, "T_PASS3", 7, "Key Line pass 3"),
    (0x7E7FEB06, "T_PASS5", 6, "Key Line pass 5"),
    (0x7EC769F6, "T_ZOOMON", 7, "MF Assist on"),
    (0x7EC769C3, "T_ZOOMOFF", 7, "MF Assist off"),
    (0x7EDC93A3, "T_RING", 5, "focus ring"),
    (0x7EEB803E, "T_OPEN", 8, "menu page"),
    (0x7EEB4E49, "T_LIST", 6, "menu list"),
    (0x7EEE4DA1, "T_DESC", 5, "menu list contents"),
    (0x7EDF319E, "T_TEXT", 6, "text"),
    (0x7E760941, "T_THROUGH", 5, "3x: live view kind"),
    (0x7E7BB58A, "T_ENLARGE", 6, "3x: enlarge"),
    (0x7E796B10, "T_RATIO", 9, "3x: never shrink the magnified picture"),
    (0x7E7981F0, "T_ASPECT", 10, "3x: fill the screen"),
    (0x7EC76FCE, "T_CHANGED1", 9, "3x: level changed, panel 1"),
    (0x7EB81B7F, "T_CHANGED2", 9, "3x: level changed, panel 2"),
    (0x7E75DBB9, "T_AFFRAME", 5, "3x: autofocus frame"),
    (0x7EB81C1D, "T_LEVEL1", 9, "3x: level to percent, S-AF"),
    (0x7EA93CE1, "T_LEVEL2", 7, "3x: level check"),
    (0x7EC7763B, "T_LEVEL3", 9, "3x: level to percent, MF Assist"),
    (0x7EA926CD, "T_LEVEL4", 8, "3x: percent to level"),
    (0x7EA91271, "T_LEVEL5", 7, "3x: frame size"),
    (0x7EE08944, "T_LEVEL6", 10, "3x: frame level"),
    (0x7EE095DE, "T_LEVEL7", 8, "3x: arrows"),
]
MEMORY_CALLS = [  # calls to the work memory chooser 0x7E7E0435
    (0x7E7943DC, "T_MEMSTART"), (0x7E7AAEEE, "T_MEMKEEP"),
    (0x7E795D47, "T_MEM"), (0x7E79B3E7, "T_MEM"), (0x7E79D2A7, "T_MEM"),
    (0x7E79D40C, "T_MEM"), (0x7E79D4F0, "T_MEM"),
]
CHOOSER = 0x7E7E0435

# menu
OFF, ON, NORMAL, HIGH, LOW, MF_ASSIST, MAGNIFY = 1355, 198, 616, 267, 284, 172, 1104
(PEAKING, COLOR, INTENSITY, DIM, WHITE, BLACK, RED, YELLOW, HELP) = range(1800, 1809)
ENGLISH = [
    "Peaking", "Peaking Color", "Highlight Intensity", "Image Brightness Adj.",
    "White", "Black", "Red", "Yellow",
    "Magnify the image or show\r\nthe edges in focus when the\r\nfocus ring is rotated in MF mode.",
]
JAPANESE = [
    "ピーキング", "ピーキングカラー", "強調度", "画像の明るさ調整",
    "ホワイト", "ブラック", "レッド", "イエロー",
    "MF時にフォーカスリングを\r\n回すと、画像を拡大または\r\nピントの合った輪郭を強調します。",
]
SUBMENU = 80
MAGNIFY_ROW = (107, 425, MAGNIFY, [(OFF, 0), (ON, 1)])
NEW_LISTS = [  # panel, setting, name, values
    (81, 359, PEAKING, [(OFF, 0), (ON, 1)]),
    (82, 246, COLOR, [(WHITE, 0), (BLACK, 1), (RED, 2), (YELLOW, 3)]),
    (83, 564, INTENSITY, [(NORMAL, 0), (HIGH, 1), (LOW, 2)]),
    (84, 176, DIM, [(OFF, 0), (ON, 1)]),
]
ROWS = [MAGNIFY_ROW] + NEW_LISTS

ITEM_ROW, ITEM_OLD = 0x7EFF6A4C, (0, 172, 425, 6, 429, 107, 0)
CHILD_ROW, CHILD_OLD = 0x7EFF7D40, (107, 425)
PANEL_ROW, PANEL_OLD = 0x7EFF9A20, (113, 0xFFFFFFF1, 23, 1, 1, 0, 0, 0, 0, 0)
FORMATS = 0x7F012DB8
SUBITEMS, SUBITEM_ROWS = 0x7EFEDD28, 183
SUBITEM_REFS = [0x7EEC7547, 0x7EEC754F, 0x7EEC75C6, 0x7EEC75E8, 0x7EEC75F2, 0x7EEC764E,
                0x7EEC7829, 0x7EEC783A, 0x7EEC7BF1, 0x7EEC8189, 0x7EEC8192]
SUBVALUES, SUBVALUE_ROWS = 0x7EFEEB88, 553
SUBVALUE_REFS = [0x7EEC793C, 0x7EEC7A25, 0x7EEC7A73, 0x7EEC7BD2]


def branch(opcode, site, target):
    return bytes([opcode]) + struct.pack("<i", target - site)


class Space:
    """The new room at the end of segment 2. Filled front to back."""

    def __init__(self, start, end):
        self.start, self.end, self.data = start, end, bytearray()

    def put(self, address, data):
        at = address - self.start
        need(at >= len(self.data) and address + len(data) <= self.end, "the new space is too small")
        self.data += b"\0" * (at - len(self.data)) + data

    def add(self, data):
        address = (self.start + len(self.data) + 3) & ~3
        self.put(address, data)
        return address


def peek(image, address, size):
    return bytes(image.data[address - BASE : address - BASE + size])


def code_edits(image, space):
    symbols = CODE["symbols"]
    stub, early, late = (bytes.fromhex(CODE[k]) for k in ("stub", "early", "late"))
    old = peek(image, SHELL[0], SHELL[1] - SHELL[0])
    need(hashlib.sha256(old).hexdigest() == SHELL_SHA256, "debug command: not the original")
    need(STUB + len(stub) <= EARLY and EARLY + len(early) <= SHELL[1], "the early code is too long")
    new = (stub.ljust(EARLY - STUB, b"\xcb") + early).ljust(len(old), b"\xcb")
    image.replace(SHELL[0], old, new, "early code")
    getter, rest = TEXT_GETTER, symbols["T_TEXTREST"]
    if peek(image, getter, 1) == b"\xdc":  # the white balance slots already jump from here: go on there
        target = getter + struct.unpack("<i", peek(image, getter + 1, 4))[0]
        at = rest - LATE
        late = late[:at] + branch(0xDC, rest, target) + late[at + 5 :]
    space.put(LATE, late)
    need(LATE + len(late) <= TEXTS, "the late code is too long")

    for site, name, size, what in HOOKS:
        need(not any(site < used < site + size for used in CODE["firmware"]),
             f"jump: {what}: the new code goes back into bytes that were replaced")
        new = branch(0xDC, site, symbols[name]) + b"\xcb" * (size - 5)
        image.replace(site, peek(image, site, size), new, f"jump: {what}")
    for site, name in MEMORY_CALLS:
        old = b"\xdd" + struct.pack("<i", CHOOSER - site) + b"\xf0\x20"
        new = b"\xdd" + struct.pack("<i", symbols[name] - site) + b"\xf0\x20"
        image.replace(site, old, new, "work memory call")


def moved_table(image, space, address, row, rows, extra, refs, what):
    """Copy a table with new rows before its end row, and point the code to it."""
    body, end = peek(image, address, row * rows), peek(image, address + row * rows, row)
    need(b"\xf1\xff\xff\xff" in end, f"{what}: the end is not where it should be")
    if peek(image, wb_slots.SPACE, 1) != b"\xff":  # the four white balance slots are in this build
        body = wb_slots.menu_rows(address, body)
    new = space.add(body + b"".join(extra) + end)
    for ref in refs:
        image.replace(ref, struct.pack("<I", address), struct.pack("<I", new), what)


def menu_edits(image, space):
    # texts and lists have fixed places, the code knows them
    pointers, strings = [], b""
    lists_at = len(NEW_LISTS) * 4
    start = DATA
    for text in ENGLISH + JAPANESE:
        pointers.append(start + len(strings))
        strings += text.encode("utf-16-le") + b"\0\0"
    need(len(pointers) * 4 <= LISTS - TEXTS and LISTS + lists_at <= DATA, "text table too long")
    space.put(TEXTS, struct.pack(f"<{len(pointers)}I", *pointers))

    body = strings + b"\0" * (-len(strings) % 4)
    descriptors = []
    for panel, setting, _, values in NEW_LISTS:
        items = b"".join(struct.pack("<14H", 0x200, text, 0, 0, 0, 0, 2000, 0, value, 0, 192, 0, 197, 0)
                         for text, value in values)
        items_at = DATA + len(body)
        body += items
        descriptors.append(DATA + len(body))
        body += struct.pack("<2H3I", setting, len(values), 0, 1, items_at)
        format_at = DATA + len(body)
        body += b"".join(struct.pack("<6I", value, 2, text, 0, 0, 0) for text, value in values)
        body += struct.pack("<6I", 0xFFFFFFF1, 0, 0, 0, 0, 0)
        image.replace(FORMATS + 4 * panel, b"\0" * 4, struct.pack("<I", format_at), "value names")
    space.put(LISTS, struct.pack(f"<{len(descriptors)}I", *descriptors))
    space.put(DATA, body)

    kids = b"".join(struct.pack("<2I", panel, setting) for panel, setting, _, _ in ROWS) + b"\0" * 8
    kids_at = space.add(kids)
    image.replace(PANEL_ROW, struct.pack("<10I", *PANEL_OLD),
                  struct.pack("<10I", SUBMENU, 0xFFFFFFF1, 7, 1, 1, kids_at, 0, 0, 0, 0), "submenu page")
    image.replace(ITEM_ROW, struct.pack("<2HI4H", *ITEM_OLD),
                  struct.pack("<2HI4H", 0, MF_ASSIST, 1, 6, HELP, 0, 1), "MF Assist row")
    image.replace(CHILD_ROW, struct.pack("<2I", *CHILD_OLD),
                  struct.pack("<2I", SUBMENU, 2240), "MF Assist row target")

    rows = [struct.pack("<2H2I4H", SUBMENU, MF_ASSIST, setting, 2, 7, 1, name, 0)
            for _, setting, name, _ in ROWS]
    moved_table(image, space, SUBITEMS, 20, SUBITEM_ROWS, rows, SUBITEM_REFS, "submenu rows")
    rows = [struct.pack("<8I", setting, value, 2, text, 0, 0, 0, 0)
            for _, setting, _, values in ROWS[0:1] + NEW_LISTS for text, value in values]
    moved_table(image, space, SUBVALUES, 32, SUBVALUE_ROWS, rows, SUBVALUE_REFS, "submenu values")


def level_edits(image, space):
    """The 3x level: value list, dial, arrows and the room the frame can move in (none)."""
    values = space.add(struct.pack("<5H", 300, 500, 700, 1000, 1400))
    image.replace(0x7E98257C, struct.pack("<3I", 0x7E980EFE, 0, 0x20008),
                  struct.pack("<3I", values, 0, 0x2000A), "3x: value list")
    # dial records: message, percent, level, next level, level before; 540 was not in the value list
    old = [(0x2000009, 500, 1, 2, 1), (0x2000009, 540, 1, 2, 1)]
    new = [(0x2000009, 500, 1, 2, 5), (0, 300, 5, 1, 5)]
    for at, (a, b) in enumerate(zip(old, new)):
        image.replace(0x7EA16FE4 + 20 * at, struct.pack("<5I", *a), struct.pack("<5I", *b), "3x: dial")
    ranges = space.add(b"".join(bytes([shape, 0, 0, 0, 0]) for shape in range(1, 7)) + b"\xff" * 5)
    for at, stock in ((0x7EA15384, 0x7ED0ACDC), (0x7EA153BC, 0x7ED0ADA4),
                      (0x7EA153F4, 0x7ED0AE6C), (0x7EA1542C, 0x7ED0AF34)):
        image.replace(at, struct.pack("<I", stock), struct.pack("<I", ranges), "3x: frame stays in the center")
    image.replace(0x7EE095B9, b"\x2e", b"\x3b", "3x: 5x has a lower level now")
    image.replace(0x7EE8B4D7, bytes.fromhex("facbf401"), bytes.fromhex("facb2c01"), "3x: lowest level")


def apply(image):
    """All edits. The image may already hold the edits of build_wb.py."""
    space = Space(*SPACE)
    code_edits(image, space)
    menu_edits(image, space)
    level_edits(image, space)
    image.replace(SPACE[0], b"\xff" * len(space.data), bytes(space.data), "new space")
    old_end = struct.unpack("<I", peek(image, SEGMENT_END, 4))[0]
    need(old_end in (OLD_END, NEW_END), "end of segment 2: not the original")
    if old_end != NEW_END:
        image.replace(SEGMENT_END, struct.pack("<I", OLD_END), struct.pack("<I", NEW_END), "end of segment 2")


def build(official, version, with_wb=False, with_slots=False, with_ring=False):
    need(hashlib.sha256(official).hexdigest() == base.OFFICIAL_SHA256, "this is not the official E-M5 2.3 file")
    blocks, tail = base.parse(official)
    need(base.serialize(blocks, tail) == official, "the file does not survive unpacking and packing")
    image = base.Image(blocks[0][1])
    if with_wb or with_slots:
        base.list_edits(image)
        base.gain_edit(image)
    if with_slots:
        wb_slots.slots_edit(image, blocks[2][1], base.BASE, move_menu_tables=False)
    apply(image)
    if with_ring:
        ring.apply(image)
    cados_version.apply(image, version)
    spans = sorted((s, e, w) for s, e, w in image.edits)
    for (_, end, one), (start, _, two) in zip(spans, spans[1:]):
        shared = with_slots and start == TEXT_GETTER and {one, two} == {"lookup", "jump: text"}
        need(end <= start or shared, f"{one} and {two} overlap")
    for start, end, what in spans:
        if (start, end) == (SEGMENT_END, SEGMENT_END + 4):
            continue  # the one agreed exception
        for low, high, name in base.PROTECTED:
            need(end <= low or start >= high, f"{what} touches protected code: {name}")
    header, _, trailer = blocks[0]
    output = base.serialize([(header, bytes(image.data), trailer)] + blocks[1:], tail)
    base.check(official, output, image.edits)
    return output, image.edits


def main(arguments):
    with_wb, with_slots = "--with-wb" in arguments, "--with-slots" in arguments
    with_ring = "--with-ring" in arguments
    arguments = [a for a in arguments if a not in ("--with-wb", "--with-slots", "--with-ring")]
    if len(arguments) != 3:
        print(__doc__)
        return 2
    source, folder = Path(arguments[0]), Path(arguments[1])
    target = folder / base.OUTPUT_NAME
    try:
        need(not target.exists(), f"{target} already exists; use a new folder")
        output, edits = build(source.read_bytes(), arguments[2], with_wb, with_slots, with_ring)
        folder.mkdir(parents=True, exist_ok=True)
        target.write_bytes(output)
        need(target.read_bytes() == output, "the written file reads back differently")
    except (BuildError, OSError, ValueError) as error:
        print(f"FAILED: {error}", file=sys.stderr)
        return 1
    print(f"{target}\nSHA-256 {hashlib.sha256(output).hexdigest()}")
    print(f"{len(edits)} edits, {sum(e - s for s, e, _ in edits)} bytes, all in the main program")
    print("NOT camera-tested.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
