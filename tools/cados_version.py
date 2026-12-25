"""Shows "CadOS" and a build's own number in place of "Body 2.3" on the firmware page.

    import cados_version
    cados_version.apply(image, "0.1.0")     # image: build_wb.Image, before the final checks

E-M5 (E097) only. Only the page changes: the version tag inside the file, which the
updater compares, stays 2.3. Every build gets its own: releases a number (0.1.0), test
builds a letter at the end (0.1.A). They are listed in docs/versions.md.
The code is asm/version.s. It uses 0x7EDAFF00-0x7EDAFFFF, at the end of the
peaking work's space, so a build must also make segment 2 longer (0x7E5E64A9).
"""

import re
import struct

BASE = 0x7E421020
CODE = bytes.fromhex(
    "fac85a06c80cdd601d0700b010df000cfcdd34ffda7edd54240700f018df000caf00c908fcdd60ffda7edd40240700f018df000c"
)
PLACE, NAME, NUMBER = 0x7EDAFF00, 0x7EDAFF34, 0x7EDAFF60
END = 0x7EDB0000
CALLS = [  # (address, replaced call, new routine)
    (0x7EE6B0CB, "dd9b6bfbffb010", 0x7EDAFF00, "label on the firmware page"),
    (0x7EE6B494, "ddd66efbfff018", 0x7EDAFF20, "number on the firmware page"),
]


def apply(image, version):
    if not re.fullmatch(r"\d{1,2}\.\d{1,2}\.(\d{1,2}|[A-Z])", version):
        raise ValueError(f"{version}: a version looks like 0.1.0, a test build like 0.1.A")
    data = CODE.ljust(NAME - PLACE, b"\0")
    data = (data + "CadOS".encode("utf-16-le")).ljust(NUMBER - PLACE, b"\0")
    data += version.encode("utf-16-le") + b"\0\0"
    data += b"\0" * (-len(data) % 4)
    image.replace(PLACE, b"\xff" * len(data), data, "firmware page: code and texts")
    for site, old, target, what in CALLS:
        new = b"\xdd" + struct.pack("<i", target - site) + b"\x00\x0c"
        image.replace(site, bytes.fromhex(old), new, what)
