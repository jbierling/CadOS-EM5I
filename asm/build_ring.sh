#!/bin/sh
# Assembles ring.s and writes ring.json for tools/ring.py.
# Needs GNU binutils configured for mn10300-elf in $TC (default: on the PATH).
set -e
cd "$(dirname "$0")"
P="${TC:+$TC/}mn10300-elf-"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
"${P}as" -o "$W/r.o" ring.s
DEFS=$(grep -o 's_[0-9a-f]\{8\}' ring.s | sort -u | sed 's/s_\(.*\)/--defsym=s_\1=0x\1/')
"${P}ld" $DEFS -Ttext=0x7e603d18 --no-relax -e 0 -o "$W/r.elf" "$W/r.o"
"${P}objcopy" -O binary -j .text "$W/r.elf" "$W/r.bin"
"${P}nm" "$W/r.elf" > "$W/r.sym"
python3 - "$W/r.bin" "$W/r.sym" <<'P'
import json, re, sys
code = open(sys.argv[1], "rb").read()
names = {n: int(a, 16) for a, _, n in (l.split() for l in open(sys.argv[2]))}
json.dump({"code": code.hex(), "firmware": sorted({int(a, 16) for a in re.findall(r"s_([0-9a-f]{8})", open("ring.s").read())}),
           "symbols": {n: a for n, a in names.items() if n.startswith("T_") or n in ("RING", "ACTIVE")}},
          open("ring.json", "w"), indent=1)
print(len(code), "bytes of 393")
P
