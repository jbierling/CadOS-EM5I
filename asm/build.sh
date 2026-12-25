#!/bin/sh
# Assembles the two sources and prints the hex that tools/build_wb.py (wb_gain)
# and tools/wb_slots.py (wb_slots) hold.
# Usage: asm/build.sh PREFIX [list]   (PREFIX as in /opt/bin/mn10300-elf)
set -e
here=$(dirname "$0"); out=$(mktemp -d); trap 'rm -r "$out"' EXIT
prefix=$1; list=$2
symbols="--defsym LANGUAGE=0x7edf31b5 --defsym CHANGED=0x7eeb8cf3 --defsym TITLE_END=0x7eecf0d2
 --defsym SETTINGS=0x7ead05f6 --defsym READ_END=0x7eed47bf --defsym WRITE_END=0x7eed497a"
one() { # NAME LINK-ADDRESS BYTES-TO-SKIP
    "$prefix-as" "$here/$1.s" -o "$out/$1.o"
    "$prefix-ld" -Ttext "$2" $symbols -e "$4" "$out/$1.o" -o "$out/$1.elf"
    "$prefix-objcopy" -O binary -j .text "$out/$1.elf" "$out/$1.bin"
    printf '%s: ' "$1"; tail -c +$(($3 + 1)) "$out/$1.bin" | od -An -v -tx1 | tr -d ' \n'; echo
    [ -z "$list" ] || "$prefix-objdump" -d "$out/$1.elf"
}
one wb_gain 0x7E657780 1 wb_gain
one wb_slots 0x7EDB0000 0 picture
"$prefix-nm" -n "$out/wb_slots.elf" | grep -E ' t (title|read|write|all|text$)'
