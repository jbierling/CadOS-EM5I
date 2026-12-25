"""Panasonic aperture ring for the E-M5 (E097).

    import ring
    ring.apply(image)     # image: build_wb.Image, before the final checks

In aperture priority and manual, the aperture ring of a Panasonic lens sets the aperture; at its A
position the camera sets it as usual. The code is asm/ring.s (assembled by asm/build_ring.sh).
It takes the place of the help text of the "lens" debug command, 0x7E603D18 to 0x7E603EA0, which
is loaded together with the lens code. No other new space is used.
"""

import hashlib
import json
import struct
from pathlib import Path

BASE = 0x7E421020
CODE = json.loads((Path(__file__).resolve().parent.parent / "asm" / "ring.json").read_text())
HELP = (0x7E603D18, 0x7E603EA1)
HELP_SHA256 = "c427f927b9a9c914cc381199c4999e811a2632b20b37a5d3ece02b15b9489886"
GETTER = 0x7E44ED1C

JUMPS = [  # (address, original bytes, routine, what)
    (0x7E60D05F, "2c0020cd0154e010", "T_ASK", "request to the lens"),
    (0x7E602554, "174e0cf8ef02", "T_ANSWER", "answer of the lens"),
    (0x7E778CCA, "81190cadc01b", "T_THIRD", "1/3 EV steps"),
    (0x7E778CEE, "81190cadc017", "T_HALF", "1/2 EV steps"),
    (0x7E778D0E, "180ca000c013", "T_FULL", "1 EV steps"),
]
CALLS = [0x7E663742, 0x7E664194]  # the exposure code reads the set aperture value


def apply(image):
    code = bytes.fromhex(CODE["code"])
    old = bytes(image.data[HELP[0] - BASE : HELP[1] - BASE])
    if hashlib.sha256(old).hexdigest() != HELP_SHA256 or len(code) > len(old):
        raise ValueError("ring: the debug help is not the original, or the code is too long")
    image.replace(HELP[0], old, code.ljust(len(old), b"\xcb"), "ring: code")
    for site, stock, name, what in JUMPS:
        stock = bytes.fromhex(stock)
        if any(site < used < site + len(stock) for used in CODE["firmware"]):
            raise ValueError(f"ring: {what}: the new code goes back into bytes that were replaced")
        new = b"\xdc" + struct.pack("<i", CODE["symbols"][name] - site)
        image.replace(site, stock, new.ljust(len(stock), b"\xcb"), f"ring: {what}")
    for site in CALLS:
        old = b"\xdd" + struct.pack("<i", GETTER - site) + b"\xc0\x0c"
        new = b"\xdd" + struct.pack("<i", CODE["symbols"]["T_APERTURE"] - site) + b"\xc0\x0c"
        image.replace(site, old, new, "ring: set aperture value")
