"""Four one-touch white balance slots for the E-M5 (E097), used by build_wb.py.

The original firmware stores four one-touch slots but its screens offer two.
This adds slots 3 and 4 to the white balance choices, gives them pictures and
names, and lets the camera save a captured white balance in them.

New data and the two lookups of asm/wb_slots.s go in the unused space at
0x7EDB0000, which is loaded on a normal start only, after the start-up code.
The pictures are made at build time from the camera's own slot 1 picture, so
no Olympus picture is stored here. The digits are drawn below.
"""

import struct

SPACE, SPACE_END = 0x7EDB0000, 0x7EDC3000
LOAD_END_AT = 0x7E5E64A9  # end address of the part that is loaded on a normal start
LOAD_END_OLD = 0x7ED6BC88
SLOTS = (0x0F, 0x10)  # the choice numbers the firmware already uses for slots 3 and 4
AFTER = 0x0E  # slot 2

# asm/wb_slots.s, assembled by asm/build.sh
CODE = bytes.fromhex(
    "811da500c837240370f191c423244470f191c51cfcdcf801db7e84f8e00728fdf8c504f8e107e5e4"
    "54f160de0000fca00ca02b601c54f160de00009000de000082dd7431040000001454fcdc109e2b60"
    "f3801e2c0370a2c4302c2470a2c52afa201c03f060fcdc2002db7ea040c804202088f8e2072afd56"
    "f168f8c401f8e018f160f000df800856f388df80082e1370982c440104dd5e8c1000801404a4c804"
    "8501fa16a800982c480104dd488c1000801404a4c8048501dc1af011002e1470982c450104dd2e8c"
    "1000801404a4c8048501fa16a800982c490104dd188c1000801404a4c8048501dceaef1100dd0905"
    "d2ff0004f0083df82a04f1d62a04f1e92c4401f0f25804f053dded04d2ff00042c4801dcac461200"
    "ddde04d2ff0004f0083df82a04f1d62a04f1e92c4501f0f25804f053ddc204d2ff00042c4901dc81"
    "461200f04bddb104d2ff0004f00812f00af1e92c440104f0f2f84b01dd9a04d2ff0004122c4801dc"
    "13481200f04bdd8804d2ff0004f00812f00af1e92c450104f0f2f84b01dd7104d2ff0004122c4901"
    "dcea4712002c470104f0f2f04bdd5904d2ff0004f00812f00af1e92c440104f0f2f04bdd4304d2ff"
    "0004f00812f00af1e92c450104f0f2f1eff04bdd2b04d2ff0004f00812f00af1e92c480104f0f2f0"
    "4bdd1504d2ff0004f00812f00af1e92c490104f0f2dff014"
)
TITLE = (0x7EDB008D, 0x7EDB00BD)  # addresses of its parts, as asm/build.sh prints them
READ = (0x7EDB00ED, 0x7EDB0118)
WRITE = (0x7EDB0143, 0x7EDB016C)
ALL = 0x7EDB0195
PICTURE_LIST = SPACE + len(CODE)  # 8 words, then the text list, 16 words

# Digits: '#' full, '+' and '-' softer edge
LARGE = ((
    ".-####+-.....", ".########-...", ".#########-..", ".+#########..", ".....-+####+.",
    ".......+####.", "........####.", "....++--####.", "...#########.", "..+########-.",
    "..#########-.", "..##########.", "...#########+", "....++-.+####", ".........####",
    "........-####", "........####+", ".....-+#####-", "+##########+.", "###########..",
    "#########+...", "-######+.....",
), (
    ".......####..", "......+####..", "......#####..", ".....+#####..", ".....######..",
    "....+######..", "....#######..", "...+#######..", "...########..", "..+########..",
    "..####+####..", ".+####.####..", ".####+.####-.", "#############", "#############",
    "#############", "#############", ".......####..", ".......####..", ".......####..",
    ".......####..", ".......####..",
))
MEDIUM = ((
    ".+###+....", ".######+..", ".#######-.", ".....####.", "......###.", "......###.",
    "..-######.", "..######+.", ".-#######.", "..#######+", "...--.-###", ".......###",
    "......+###", ".....+###-", "#########.", "########..", "+####+-...",
), (
    ".....+##+.", ".....###+.", "....+###+.", "....####+.", "...+####+.", "...#####+.",
    "..+#####+.", "..######+.", ".+##++##+.", ".###.+##+.", "##########", "##########",
    "##########", ".....+##+.", ".....+##+.", ".....+##+.", ".....+##+.",
))
SMALL = ((
    ".###+...", "-#####..", ".++####.", "....+##.", ".....##-", "..+++##.", ".+#####.",
    ".+#####.", "..#####+", ".....###", ".....+##", ".....##+", "-+++###-", "######+.",
    "+###+...",
), (
    "....###.", "....###.", "...+###.", "...####.", "..+####.", "..#####.", ".+#####.",
    ".###+##.", "-##++##.", "########", "########", "++++###+", "....+##.", "....+##.",
    "....+##.",
))

# (picture data of slot 1 and slot 2 in block 2, digits, first column to redraw,
#  column and row of the digit, outline as squared distance -> colour)
SHADED = ((5, 16), (9, 17), (13, 18))
OUTLINED = ((2, 16), (5, 17), (8, 18))
PICTURES = (
    (0x0F81AC, 0x0F8774, LARGE, 44, 46, 22, SHADED),
    (0x0FC2E0, 0x0FC698, MEDIUM, 34, 36, 17, OUTLINED),
    (0x81CAB0, 0x81CDA0, SMALL, 29, 31, 14, OUTLINED),
    (0x358334, 0x3587C8, LARGE, 44, 46, 22, ()),
    (0x96A810, 0x96AA38, SMALL, 28, 29, 14, ()),
)

# name, title of the fine tuning page, short name
ONE_TOUCH = ("One Touch WB %d", "One Touch WB %d @A003@", "One Touch %d")
ONE_TOUCH_JAPANESE = ("ワンタッチWB%d", "ワンタッチWB%d WB補正", "ワンタッチWB%d")


def need(condition, message):
    if not condition:
        raise ValueError(message)


def words(*values):
    return struct.pack(f"<{len(values)}I", *(v & 0xFFFFFFFF for v in values))


def bus(address):
    """The uncached form the screen code uses for pictures."""
    return address & ~0x40000000 | 0x80000000


# --- pictures ---------------------------------------------------------------

def unpack_picture(data, at):
    """Run-length format 3: ten bits each, colour * 4 + (length - 1), six in 8 bytes."""
    head = int.from_bytes(data[at : at + 4], "little")
    lines, width = (head & 0xFFF) + 1, (head >> 12 & 0xFFF) + 1
    need(head >> 24 == 3, "unexpected picture format")
    pixels, at = bytearray(), at + 4
    while len(pixels) < lines * width:
        group = int.from_bytes(data[at : at + 8], "little")
        for shift in range(0, 60, 10):
            run = group >> shift & 0x3FF
            pixels += bytes([run >> 2]) * ((run & 3) + 1)
        at += 8
    return width, lines, pixels[: lines * width]


def pack_picture(width, lines, pixels):
    """Return (data, length in the picture's header)."""
    runs = []  # a run never continues on the next line
    for start in range(0, len(pixels), width):
        at, end = start, start + width
        while at < end:
            length = 1
            while length < 4 and at + length < end and pixels[at + length] == pixels[at]:
                length += 1
            runs.append(pixels[at] << 2 | length - 1)
            at += length
    out = (lines - 1 | width - 1 << 12 | 3 << 24).to_bytes(4, "little")
    for first in range(0, len(runs), 6):
        group = sum(run << 10 * place for place, run in enumerate(runs[first : first + 6]))
        out += group.to_bytes(8, "little")
    last = len(runs) % 6
    return out, len(out) - (8 - (last * 10 + 7) // 8 if last else 0)


def draw_slot(resources, spec, digit):
    one, two, digits, split, left, top, outline = spec
    width, lines, pixels = unpack_picture(resources, one)
    shading = unpack_picture(resources, two)[2]
    edge = {16, 17, 18}
    ink = {}
    for y in range(lines):
        for x in range(split):
            value = pixels[y * width + x]
            if value and value not in edge:
                ink[x, y] = value
        for x in range(split, width):
            pixels[y * width + x] = 0
    for row, text in enumerate(digits[digit]):
        y = top + row
        full = shading[y * width + left : y * width + width]
        full = max(v for v in full if v not in edge) if outline is SHADED else min(
            v for v in full if v and v not in edge)
        soft = {"#": full, "+": full + 1, "-": full + 2}
        if outline is SHADED:
            soft = {"#": full, "+": 112 if full < 116 else 116, "-": 108}
        for column, mark in enumerate(text):
            if mark != ".":
                ink[left + column, y] = pixels[y * width + left + column] = soft[mark]
    for y in range(lines):
        for x in range(split, width):
            if (x, y) in ink or not outline:
                continue
            near = [(x - i) ** 2 + (y - j) ** 2 for i in range(x - 4, x + 5)
                    for j in range(y - 4, y + 5) if (i, j) in ink]
            for limit, value in outline:
                if near and min(near) <= limit:
                    pixels[y * width + x] = value
                    break
    return pack_picture(width, lines, pixels) + (width, lines)


# --- the new part -----------------------------------------------------------

class Space:
    def __init__(self):
        self.data = bytearray(CODE) + bytes(4 * (10 + 16))

    def add(self, data, align=4):
        self.data += bytes(-len(self.data) % align)
        address = SPACE + len(self.data)
        self.data += data
        return address


def grow(rows, size, new, match):
    """Insert the rows made by new(last row) after the row that match() finds."""
    parts = [rows[i : i + size] for i in range(0, len(rows), size)]
    places = [i for i, row in enumerate(parts) if match(row)]
    need(len(places) == 1, "slot 2 not found once in a table")
    place = places[0] + 1
    return b"".join(parts[:place] + new + parts[place:])


def number_range(old, first):
    """Three tests "first, other, first + 1" (18 bytes) become "other, first to first + 3"."""
    op = old[:2]  # compare a number with d0 or d1
    numbers = [struct.unpack_from("<H", old, i)[0] for i in (2, 8, 14)]
    jumps = [6 * i + 4 + struct.unpack_from("b", old, 6 * i + 5)[0] for i in range(3)]
    need(old[6:8] == old[12:14] == op and op in (b"\xfa\xc8", b"\xfa\xc9"), "unexpected number test")
    need(numbers[0] == first and numbers[2] == first + 1, "unexpected number test")
    need(old[4] == old[10] == 0xC8 and jumps[0] == jumps[1], "unexpected number test")
    yes = jumps[0]
    if old[16] == 0xC8:  # "equal: yes", then more tests
        need(jumps[2] == yes, "unexpected number test")
        below, last, goal = 18, 0xC7, yes
    else:  # "not equal: no", then the yes part
        need(old[16] == 0xC9 and yes == 18, "unexpected number test")
        below, last, goal = jumps[2], 0xC5, jumps[2]

    def test(number, branch, target, at):
        return op + struct.pack("<HBb", number, branch, target - at)

    return (test(numbers[1], 0xC8, yes, 4) + test(first, 0xC4, below, 10)
            + test(first + 3, last, goal, 16))


# Two tables of the menus, which build_peaking.py moves as well:
# address, row size, places that point to it
MENU_ITEMS = (0x7EFEDD28, 20, (
    0x7EEC7547, 0x7EEC754F, 0x7EEC75C6, 0x7EEC75E8, 0x7EEC75F2, 0x7EEC764E,
    0x7EEC7829, 0x7EEC783A, 0x7EEC7BF1, 0x7EEC8189, 0x7EEC8192))
MENU_VALUES = (0x7EFEEB88, 32, (0x7EEC793C, 0x7EEC7A25, 0x7EEC7A73, 0x7EEC7BD2))
AMBER_GREEN = ((0x144, 0x148), (0x145, 0x149))  # setting numbers of slots 3 and 4; slot 2 has 0x143, 0x147


def menu_rows(address, rows):
    """The rows of one of the two menu tables, with slots 3 and 4 after slot 2."""
    if address == MENU_ITEMS[0]:  # white balance list of custom menu G: page 152, its name, setting, picture
        slot2 = struct.pack("<2H2I4H", 152, 281, 0x143, 1, 7, 1, 0x26E, 0)
        new = [struct.pack("<2H2I4H", 152, 281, amber, 1, 7, 1, picture, 0)
               for (amber, _), picture in zip(AMBER_GREEN, (0x7043, 0x7044))]
    elif address == MENU_VALUES[0]:  # the fine tuning shown next to each name
        slot2 = words(0x143, 0x147, 7, 11, 0, 0, 0, 0)
        new = [words(amber, green, 7, 11, 0, 0, 0, 0) for amber, green in AMBER_GREEN]
    else:
        return rows
    return grow(rows, len(slot2), new, lambda row: row == slot2)


def slots_edit(image, resources, base, move_menu_tables=True):
    """Make all edits on image (block 0); resources is block 2, only read.

    With move_menu_tables off, the caller moves the two menu tables and uses menu_rows().
    """
    space = Space()

    def read(address, length):
        return bytes(image.data[address - base : address - base + length])

    def change(address, old, new, what):
        image.replace(address, bytes.fromhex(old) if isinstance(old, str) else old, new, what)

    def point(places, old, new, what):
        for place in places:
            change(place, words(old), words(new), what)

    # names
    texts = []
    for pattern in ONE_TOUCH, ONE_TOUCH_JAPANESE:
        for text in pattern:
            for number in 3, 4:
                texts.append(space.add((text % number + "\0").encode("utf-16-le")))
        texts += [0, 0]
    # pictures
    pictures = []
    for spec in PICTURES:
        for digit in 0, 1:
            data, length, width, lines = draw_slot(resources, spec, digit)
            start = space.add(data, 32)
            header = struct.pack("<4H", 14, width, lines, 8) + words(0, length, bus(start))
            pictures.append(bus(space.add(header)))
    at = len(CODE)
    new = words(*pictures, *texts)
    need(len(new) == 4 * (10 + 16), "wrong number of pictures or texts")
    space.data[at : at + len(new)] = new

    # tables of {choice, value}
    def table(old, count, values, places, what, counts=()):
        rows = read(old, 8 * count)
        new = grow(rows, 8, [words(n, v) for n, v in zip(SLOTS, values)],
                   lambda row: row[:4] == words(AFTER))
        address = space.add(new)
        point(places, old, address, what)
        for place, opcode in counts:
            change(place, bytes([opcode, count]), bytes([opcode, count + 2]), what + ", length")
        return address

    names, titles = (0x7003, 0x7004), (0x7013, 0x7014)
    states = (0x0D, 0x0E)
    table(0x7EFC8288, 11, states, [0x7EE7D28F], "status picture", [(0x7EE7D293, 0x85)])
    table(0x7EFC9A1C, 3, (0xC3, 0xC3), [0x7EE7DDBA], "INFO button hint", [(0x7EE7DDBE, 0x85)])
    table(0x7EFC9A34, 10, names, [0x7EE7DE22], "name in the picker", [(0x7EE7DE26, 0x85)])
    table(0x7EFCA494, 11, (0x7013, 0x7014), [0x7EFCB2A0], "picker, medium picture")
    table(0x7EFCA4EC, 11, (0x7003, 0x7004), [0x7EFCB2A4], "picker, large picture")
    change(0x7EFCB2A8, words(11), words(13), "picker, length")
    table(0x7EFCBB44, 11, states, [0x7EE7FA94], "status picture", [(0x7EE7FAB6, 0x85)])
    table(0x7EFCBCDC, 11, titles, [0x7EE809B3], "fine tuning title")
    # its length comes from shared code; go to the nearby copy that says 13
    change(0x7EE809B7, "ccb000", b"\xcc\xdb\x00", "fine tuning title, length")
    need(read(0x7EE80A92, 2) == b"\x85\x0d", "the shared length 13 has moved")
    table(0x7EFCC41C, 11, states, [0x7EE80DC3], "control picture", [(0x7EE80DC7, 0x85)])
    table(0x7EFCDC88, 11, states, [0x7EE83DE4], "control panel picture", [(0x7EE83DE8, 0x85)])
    table(0x7EFCFBD0, 11, (0x7013, 0x7014), [0x7EFD0300], "second picker, medium picture")
    table(0x7EFCFC28, 11, (0x7003, 0x7004), [0x7EFD0304], "second picker, large picture")
    change(0x7EFD0308, words(11), words(13), "second picker, length")
    status = table(0x7EFD0F50, 11, states, [0x7EE89D48], "status picture", [(0x7EE89D4C, 0x8A)])
    point([0x7EE89D6F], 0x7EFD0F58, status + 8, "status picture without auto")
    change(0x7EE89D73, "8a0a", b"\x8a\x0c", "status picture without auto, length")
    # the camera copies these two to RAM at start; the screen code reads the new ones here
    for old, ram, values, place, count in (
        (0x7EA1D130, 0x602BAC70, (0x144, 0x145), 0x7EE7C544, 0x7EE7C554),
        (0x7EA1D188, 0x602BACC8, (0x148, 0x149), 0x7EE7C56A, 0x7EE7C57A),
    ):
        new = grow(read(old, 88), 8, [words(n, v) for n, v in zip(SLOTS, values)],
                   lambda row: row[:4] == words(AFTER))
        point([place], ram, space.add(new), "fine tuning setting")
        change(count, "aa0b", b"\xaa\x0d", "fine tuning setting, length")

    # screen numbers that open the fine tuning page: a hash table of {number - 120, code}
    # with free places; each number goes in the first free place after its own
    amber, green = 0x7EE96E7A, 0x7EE96E95
    for place, number, target in ((19, 0x144, amber), (20, 0x145, amber),
                                  (27, 0x148, green), (31, 0x149, green)):
        change(0x7EFD4F28 + 8 * place, words(0, 0x7EE96F1E), words(number - 120, target),
               "fine tuning page")

    # that page asks "is it one of these numbers" 14 times; two single numbers become ranges
    for first, places in (
        (0x142, (
            0x7EE95D70, 0x7EE95E44, 0x7EE95F19, 0x7EE95FEE, 0x7EE960E1, 0x7EE961B9, 0x7EE96300,
            0x7EE963D8, 0x7EE9667A, 0x7EE96754, 0x7EE96829, 0x7EE96A79, 0x7EE96BEA, 0x7EE96FE4)),
        (0x146, (
            0x7EE95DAC, 0x7EE95E80, 0x7EE95F55, 0x7EE9602A, 0x7EE9611D, 0x7EE961F5, 0x7EE9633C,
            0x7EE96414, 0x7EE966B6, 0x7EE96790, 0x7EE96865, 0x7EE96AB5, 0x7EE96C26, 0x7EE97020)),
    ):
        for place in places:
            change(place, read(place, 18), number_range(read(place, 18), first), "fine tuning page")
    # its title, and reading and storing its two values: jump tables by choice number
    for start, end, codes in ((0x7EFF5F50, 0x7EECF0D8, TITLE), (0x7EFFD1F8, 0x7EED4803, READ),
                              (0x7EFFD244, 0x7EED49B2, WRITE)):
        for choice, code in zip(SLOTS, codes):
            change(start + 4 * choice, words(end), words(code), "fine tuning values")
    change(0x7EED4B7F, "2c470104f0", b"\xdc" + struct.pack("<i", ALL - 0x7EED4B7F),
           "same fine tuning for all")

    # pictures of the screen elements: 11 rows of {-1, x, y, picture}, then the
    # colour table of each picture (u16, 0 = its own colours). The element points to both.
    for places, slot2, new in (
        ((0x7EF2EEEC, 0x7EF3CE88, 0x7EF61CA4, 0x7EF62D4C, 0x7EF724DC, 0x7EF7BA08,
          0x7EF77C44, 0x7EF80BF8), 0x184, 0x7013),
        ((0x7EF6A050, 0x7EF6C73C, 0x7EF6C794, 0x7EF6C7EC, 0x7EF6C844), 0x519, 0x7023),
        ((0x7EF87560,), 0x7FD, 0x7033),
    ):
        for place in places:
            start, end = struct.unpack("<2I", read(place, 8))
            need(end - start == 11 * 16, "unexpected screen element")
            need(not any(read(end, 11 * 2)), "unexpected colours of a screen element")
            rows = read(start, 11 * 16)
            slot = [r for r in (rows[i : i + 16] for i in range(0, 176, 16)) if r[12:] == words(slot2)]
            need(len(slot) == 1, "slot 2 picture not found once")
            extra = b"".join(slot[0][:12] + words(new + n) for n in (0, 1))
            address = space.add(rows + extra)
            colours = space.add(bytes(13 * 2))
            change(place, words(start, end), words(address, colours), "screen element")
            change(place - 4, words(0xB02), words(0xD02), "screen element, length")

    # the choice list of the white balance setting
    choices, numbers = read(0x7E97AC3C, 11 * 64), read(0x7E979AE8, 44)
    new = [words(2, 0, 1, n) + bytes(48) for n in (3, 4)]
    need(choices[9 * 64 : 10 * 64] == words(2, 0, 1, 2) + bytes(48), "unexpected slot 2 choice")
    choices = choices[: 10 * 64] + b"".join(new) + choices[10 * 64 :]
    numbers = grow(numbers, 4, [words(n) for n in SLOTS], lambda row: row == words(AFTER))
    change(0x7E9814B0, words(0x7E97AC3C, 0x7E979AE8) + struct.pack("<H", 11 * 64),
           words(space.add(choices), space.add(numbers)) + struct.pack("<H", 13 * 64), "choice list")

    # current value shown in lists: rows of 32 bytes {setting, choice, kind, text or picture, ...}
    start, end = 0x7EFF6F5C, 0x7EFF6F5C
    while read(end, 4) != words(-15):
        end += 32
    new = [words(0x0B, n, 1, t, 0, 0, 0, 0) for n, t in zip(SLOTS, (0x7043, 0x7044))]
    rows = grow(read(start, end + 32 - start), 32, new, lambda r: r[:8] == words(0x0B, AFTER))
    point([0x7EED14BE, 0x7EED152D], start, space.add(rows), "value list")

    # the white balance list of custom menu G: its rows, and the choice of each row
    if move_menu_tables:
        for start, size, places in MENU_ITEMS, MENU_VALUES:
            end = start
            while struct.unpack("<I", read(end, 4))[0] not in (0xFFFFFFF1, 0):
                end += size
            rows = menu_rows(start, read(start, end - start)) + read(end, size)
            point(places, start, space.add(rows), "menu table")
    rows = grow(read(0x7EFF30C8, 44), 4, [words(n) for n in SLOTS], lambda row: row == words(AFTER))
    point([0x7EEC7632, 0x7EEC7CAF], 0x7EFF30C8, space.add(rows), "choices of the menu list")
    # the page that RIGHT opens on each row: {page, setting}
    rows = grow(read(0x7EFF8308, 12 * 8), 8, [words(0xFC, amber) for amber, _ in AMBER_GREEN],
                lambda row: row == words(0xFC, 0x143))
    point([0x7EFFA5C4], 0x7EFF8308, space.add(rows), "fine tuning pages of the menu list")
    choices = struct.pack("<10H", 0, 6, 8, 7, 1, 3, 18, 17, 13, AFTER)
    need(read(0x7EFF5EC0, 20) == choices, "unexpected choices of the fine tuning pages")
    point([0x7EECEE50, 0x7EECEEE2], 0x7EFF5EC0, space.add(choices + struct.pack("<2H", *SLOTS)),
          "choices of the fine tuning pages")

    # playback: photos hold 256 to 259 for slots 1 to 4, the original only knows 256 and 257.
    # Photo value -> number in the picture information: a hash table of {value + 1, code}
    for place, value, number in ((12, 258, 11), (13, 259, 12)):
        at = space.add(b"\x80" + bytes([number]))
        space.data += b"\xdc" + struct.pack("<i", 0x7EB485B7 - (at + 2))
        change(0x7ED1CE14 + 8 * place, words(0, 0x7EB485B6), words(value + 1, at), "photo value")
    # number in the picture information -> number for the screens: a jump table; 16 and 17 are new
    jumps = read(0x7ECD0364, 44)
    for number in 16, 17:
        at = space.add(bytes.fromhex("9050f16c432c80") + bytes([number]))
        space.data += b"\xdc" + struct.pack("<i", 0x7EA9058A - (at + 8))
        jumps += words(at)
    change(0x7EA9050E, "a00a", b"\xa0\x0c", "photo value, highest number")
    point([0x7EA90515], 0x7ECD0364, space.add(jumps), "photo value")
    # number for the screens -> state of the symbol on the playback screens
    rows = grow(read(0x7EFD2A48, 16 * 8), 8, [words(16, states[0]), words(17, states[1])],
                lambda row: row == words(14, 12))
    point([0x7EE8CF1D], 0x7EFD2A48, space.add(rows), "playback picture")
    change(0x7EE8CF21, "8510", b"\x85\x12", "playback picture, length")

    # the playback screens with the picture information read the photo on their own:
    # two more hash tables of {value + 1, code}, with the numbers for the screens as result
    for start, places, default, store, what in (
        (0x7ED47FCC, (17, 18), 0x7EC08BE3, 0x7EC08BE4, "photo value, first screen"),
        (0x7ED48138, (12, 13), 0x7EC093E0, 0x7EC093E1, "photo value, second screen"),
    ):
        for place, value, number in zip(places, (258, 259), (16, 17)):
            at = space.add(b"\x80" + bytes([number]))
            space.data += b"\xdc" + struct.pack("<i", store - (at + 2))
            change(start + 8 * place, words(0, default), words(value + 1, at), what)
    # number for the screens -> state of the symbol, on the same two screens: jump tables
    for limit, load, old, store, what in (
        (0x7EDFF8CB, 0x7EDFF8D2, 0x7EF12088, 0x7EDFF900, "playback state, first screen"),
        (0x7EE0015C, 0x7EE00163, 0x7EF120C8, 0x7EE00191, "playback state, second screen"),
    ):
        jumps = read(old, 16 * 4)
        for state in states:
            at = space.add(b"\x80" + bytes([state]))
            space.data += b"\xdc" + struct.pack("<i", store - (at + 2))
            jumps += words(at)
        change(limit, "a00f", b"\xa0\x11", what + ", highest number")
        point([load], old, space.add(jumps), what)

    # "is it slot 1 or 2" becomes "is it slot 1 to 4"
    for place, reg in ((0x7EE7DDC7, 0), (0x7EE968CB, 0), (0x7EE96B24, 1), (0x7EE96CA6, 1),
                       (0x7EE97184, 0), (0x7EEACD4D, 0)):
        old = read(place, 8)
        compare = 0xA0 + 5 * reg
        need(old[:7] == bytes([compare, 13, 0xC8, 6, compare, 14, 0xC9]), "unexpected slot test")
        change(place, old, bytes([0x28 + reg, 0xF3, compare, 3, 0xC5, old[7] + 2, 0xCB, 0xCB]),
               "slot test")
    change(0x7EE7B4F4, "a00dc8465d04f060f00554f301a00ec839",
           bytes.fromhex("28f3a003c744") + b"\xcb" * 11, "slot test in the picker")
    # saving a captured white balance: pass the slot (0 to 3) instead of 0 or 1
    save = bytes.fromhex("28f3a003c705cc" "9000" "420c")
    save += b"\xdd" + struct.pack("<i", 0x7EAD145D - 0x7EDD0807) + b"\x00\x04"
    save += bytes.fromhex("f004580cf82568f0f13c200cca18")
    change(0x7EDD07FC, read(0x7EDD07FC, len(save)), save, "save the captured white balance")

    # the two lookups
    for place, old, target in ((0x7EDF3161, "811da500c9", SPACE), (0x7EDF319E, "82cd160000", SPACE + 0x40)):
        change(place, old, b"\xdc" + struct.pack("<i", target - place), "lookup")

    need(SPACE + len(space.data) <= SPACE_END, "the new part is too large")
    change(SPACE, b"\xff" * len(space.data), bytes(space.data), "new part")
    change(LOAD_END_AT, words(LOAD_END_OLD), words(SPACE_END), "end of the loaded part")
    return space
