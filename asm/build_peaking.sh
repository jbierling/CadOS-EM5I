#!/bin/sh
# Assembles peaking.s and writes peaking.json for tools/build_peaking.py.
# Needs GNU binutils configured for mn10300-elf in $TC (default: on the PATH).
set -e
cd "$(dirname "$0")"
AS="${TC:+$TC/}mn10300-elf-as"; LD="${TC:+$TC/}mn10300-elf-ld"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
"$AS" -o "$W/p.o" peaking.s
DEFS=$(grep -o 's_[0-9a-f]\{8\}' peaking.s | sort -u | sed 's/s_\(.*\)/--defsym=s_\1=0x\1/')
"$LD" $DEFS --section-start=.stub=0x7e655707 --section-start=.early=0x7e655720 --section-start=.late=0x7ed6c000 \
    --no-relax -e 0 -o "$W/p.elf" "$W/p.o"
PRE="${TC:+$TC/}" python3 - "$W/p.elf" <<'P'
import json, os, subprocess, sys
pre, elf = os.environ["PRE"], sys.argv[1]
def section(name):
    out = elf + name
    subprocess.run([pre + "mn10300-elf-objcopy", "-O", "binary", "-j", name, elf, out], check=True)
    return open(out, "rb").read().hex()
names = subprocess.run([pre + "mn10300-elf-nm", elf], check=True, capture_output=True, text=True).stdout
symbols = {n: int(a, 16) for a, _, n in (l.split() for l in names.splitlines()) if n.startswith("T_")}
import re
used = sorted({int(a, 16) for a in re.findall(r"s_([0-9a-f]{8})", open("peaking.s").read())})
json.dump({"stub": section(".stub"), "early": section(".early"), "late": section(".late"), "symbols": symbols, "firmware": used}, open("peaking.json", "w"), indent=1)
print("early", len(section(".early")) // 2, "bytes, late", len(section(".late")) // 2, "bytes")
P
