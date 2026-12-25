# White balance from 1000 K, E-M5 (E097) firmware 2.3

First made as test build wb-1, 2026-12-24, and in every build since, including the CadOS 0.1.0 release. **Camera-tested 2026-12-25: the colours from 1000 to 1800 K look right on the owner's camera.** The build used was not reported. The checks below are emulator-only.

- File: `dist/wb-1/OLY_E_097_2300_0000_0000.BIN`
- SHA-256: `eafaabeea9990b7332ec12b56a74d894793aee410036196a20932d47282c0bd0`
- Made with: `python3 tools/build_wb.py OLY_E_097_2300_0000_0000.BIN dist/wb-1`

## What changes for the photographer
- New Kelvin values: 1000, 1100, 1200, 1300, 1400, 1500, 1600 and 1800 K.
- They take the places of 2050, 2150, 2250, 2350, 2450, 2550, 2650 and 2750 K. The list still has 56 values.
- Everything from 2000 K up that is still in the list gives the same colour as before.

## What changes in the firmware
41 edits, 2,540 bytes, all in place in the main program. No new code area, nothing at start-up.

1. **The Kelvin lists.** Setting list 0x7E980D70; screen tables 0x7EFC9A84, 0x7EFCC564, 0x7EFCDDD0; menu lists 0x7EFE614A, 0x7EFE61BC, 0x7EFEA6BC, 0x7EFEA72C; menu rows from 0x7F00AF5A.
2. **The colour routine** at 0x7E657781 (`asm/wb_gain.s`), rewritten inside its own 316 bytes.

Why the routine had to change: the original follows a straight line below 3300 K. With published E-M5 colour values (someone else's camera, from darktable), red reaches zero at roughly 1600 to 1750 K, and a later routine divides by it. The new routine follows a curve below 2000 K that never reaches zero. Blue is unchanged.

## Checks
| Check | Result | Label |
|---|---|---|
| Colour routine, every value 2000 to 14000 K, seven made-up calibrations | Same as the original | emulator-only |
| Red below 2000 K | Never zero, unless the original is already zero at 2000 K | emulator-only |
| Firmware's own next and previous routines | Walk the whole new list and stop at 1000 and 14000 K | emulator-only |
| Kelvin steps on screen, Super Control Panel picker and custom menu G | Every value is drawn correctly from 5400 K down to 1000 K in both places, and up to 14000 K in the picker; the original stops at 2000 K | emulator-only |
| Choosing 1000 K | The Super Control Panel then shows CWB 1000 | emulator-only |
| Normal start, 3 s | Same instruction count and trace as the original | emulator-only |
| Card update from the official file to this build | Written correctly | emulator-only |
| Card update from this build back to the official file | Written correctly | emulator-only |
| Header, version 2.3, start-up loader, updater, other four parts | Unchanged | checked in the file |

## Not known
- How the screens look over a live picture, in other languages than the emulator's Japanese, and on the viewfinder.
- Whether colours below 2000 K look right on other E-M5s. The curve is a reasoned guess and each camera has its own calibration.
- Behaviour while shooting, in live view, in movies, and with saved Mysets.

## Good to know
- If the saved Kelvin value is one that was removed (such as 2050), the first turn of the dial jumps to 13000 or 14000 K. (emulator-only)
- The same happens after going back to the official file with 1000 to 1800 K still set. Set 5400 K first.

## Before any flash
Recovery of an E-M5 that will not start has not been proven by anyone. This build adds no code that runs at start-up, but any flash carries that risk. Use a full battery and keep a separate restore card with the official 2.3 file ready.
