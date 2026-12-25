# Four one-touch white balance slots, E-M5 (E097) firmware 2.3

Test build wb-2, 2026-12-25, itself never flashed. The same slots are in CadOS 0.1.B: **slots 3 and 4 work there (camera-tested 2026-12-25)**, with one fault, fixed in 0.1.D.

## Fault in wb-2, 0.1.B and 0.1.C
The white balance symbol at the right edge of the live view screen was wrong for Cloudy, Incandescent and slots 2 and 4 (green box) and missing for Auto and Underwater (camera-tested in 0.1.B). Each such screen element points to a list of pictures and to a list of color tables that follows it. The builder moved the pictures but not the color list, so the camera read other data as color numbers. For Kelvin it read a number outside the list, so the symbol there may be wrong too (analysis). The builder now adds the color list; in 0.1.D the symbols are right again (camera-tested 2026-12-25).

Do not use wb-2, 0.1.B or 0.1.C any more.

## The wb-2 file

- File: `dist/wb-2/OLY_E_097_2300_0000_0000.BIN`
- SHA-256: `5571c452d9e216577bcca92aa0cebca9cc8cffbd0aa19e2f5cfcce38a6444a35`
- Made with: `python3 tools/build_wb.py OLY_E_097_2300_0000_0000.BIN dist/wb-2 --slots`
- Contains everything in wb-1 (Kelvin from 1000 K, see `white-balance.md`). Without `--slots` the builder still makes wb-1, byte for byte.

## What changes for the photographer
- One-touch white balance has slots 1, 2, 3 and 4 in the white balance picker.
- Slots 3 and 4 work like 1 and 2: choose the slot, press INFO, photograph white or gray paper. Each has its own amber/green fine tuning, and "All Set" and "All Clear" include them.
- Slots 1 and 2 keep their symbols as names. Slots 3 and 4 are named "One Touch WB 3" and "One Touch WB 4" (in Japanese ワンタッチWB3 and 4), because the camera's fonts have no symbols for them.
- Custom menu G, WB: from CadOS 0.1.F the list has slots 3 and 4 too, each with its fine tuning page (RIGHT). 0.1.F showed them by name; the owner asked for the symbol, so 0.1.H shows the drawn symbol in the list and in the menu G row, like slots 1 and 2. (camera-tested by the owner 2026-12-25)
- Playback: photos taken with slots 3 and 4 already carry their own numbers, 258 and 259 (slots 1 and 2: 256 and 257; emulator-only, the shooting code was asked). The original playback code knows only 256 and 257, so 0.1.D shows "WB AUTO" for the others (camera-tested by the owner 2026-12-25). 0.1.F fixed one place that reads the number, and the owner's camera still showed "WB AUTO" (camera-tested 2026-12-25). A photo from slot 3 holds 258, as it should. Two playback screens read the photo on their own; 0.1.H fixes those as well. (camera-tested by the owner 2026-12-25: the symbols are right)

## What is left out
- The Live Guide code starts from the Auto fine tuning when slot 3 or 4 is set. (analysis)

## What changes in the firmware
wb-2: 147 edits, all in the main program. The original already has storage, loading and calculation for four slots; only the screens and the saving step stopped at two.

1. **New part**, 0x7EDB0000 to 0x7EDB3F8B (to about 0x7EDB4A2B in 0.1.H): code (`asm/wb_slots.s`), pictures, names and longer tables. The pictures are made at build time from the camera's own slot pictures, with the digits 3 and 4 drawn in `tools/wb_slots.py`.
2. **End of the part loaded on a normal start**, 0x7E5E64A9: 0x7ED6BC88 becomes 0x7EDC3000. This is the only byte change in a protected area. It is not used on an update start.
3. **Tables** of pictures, names and choices now point to copies with two more rows.
4. **Tests** "is it slot 1 or 2" become "is it slot 1 to 4", also when a capture is saved (0x7EDD07FC).
5. **Custom menu G** (from 0.1.F): the rows of its list (page 152) and their fine tuning values, in two menu tables that `build_peaking.py` moves anyway; the choice of each row (0x7EFF30C8), the page behind each row (0x7EFF8308) and the choice of each fine tuning page (0x7EFF5EC0).
6. **Playback** (from 0.1.F): photo value to number (hash table 0x7ED1CE14: 258 gives 11, 259 gives 12), number to screen number (jump table 0x7ECD0364: 16 and 17 are new), screen number to symbol (0x7EFD2A48: states 13 and 14).
   From 0.1.H also the two playback screens that read the photo themselves: photo value to screen number (hash tables 0x7ED47FCC and 0x7ED48138: 258 gives 16, 259 gives 17), screen number to symbol (jump tables 0x7EF12088 and 0x7EF120C8, limits at 0x7EDFF8CB and 0x7EE0015C), and two more picture lists (0x7EF77C44, 0x7EF80BF8).
7. **Symbols in the menus** (from 0.1.H): pictures 0x7043 and 0x7044, made from the menu pictures 0x26D and 0x26E of slots 1 and 2.

## Checks
| Check | Result | Label |
|---|---|---|
| Picker, control panel, fine tuning page for slots 3 and 4 | Right picture, name and values, in Japanese and English; picker and page also in simplified Chinese | emulator-only |
| Fine tuning of slots 2, 3 and 4 | Each can be set and is shown again; changing slot 2 leaves slot 3 alone | emulator-only |
| "All Set" in custom menu G | Slot 3 gets the values too | emulator-only |
| Saving a capture, started by hand from the camera's own code | Slot 3 writes to the third place, slot 4 to the fourth | emulator-only |
| Custom menu G list (0.1.F) | Slots 3 and 4 can be chosen and are shown as the setting; RIGHT opens the page with the right title; the values are kept, each for its own slot; the Kelvin row still works; English and Japanese | emulator-only |
| Photo values 0, 16, 256 to 260, 512 through the playback code (0.1.F) | 258 and 259 give the symbols of slots 3 and 4, 260 still gives Auto, the others are as before | emulator-only |
| 23 photo values through both playback screens (0.1.H) | 258 and 259 give the symbols of slots 3 and 4; the other 21 values are as in the original, which gives Auto for 258 and 259 | emulator-only |
| Menu G symbols (0.1.H) | Slots 3 and 4 show their symbol in the list and in the WB row, English and Japanese | emulator-only |
| Value the camera writes for slots 2, 3 and 4 | 257, 258, 259 | emulator-only |
| Taking the capture photo itself | Cannot be tried without a live picture | not checked |
| Kelvin steps 5400 to 1000 K | As in wb-1 | emulator-only |
| New part is never read before it is loaded | Loaded at 31 ms, first read at 362 ms, normal start | emulator-only |
| Card update from official to this build, and back | Written correctly | emulator-only |
| Official firmware when a slot 3 value is met | Shows Auto, keeps working | emulator-only |
| Header, version 2.3, start-up loader, updater, other four parts | Unchanged | checked in the file |

## Compared with other cameras
The manual page for the E-M10 (original model) describes four one-touch slots, chosen in the picker and captured with INFO, a photo of white or gray paper, and a confirmation. That is the same flow. The E-M10 II manual itself was not found. (someone else's description, hint only)

## Good to know
- Before going back to the official file, or to wb-1, choose a normal white balance and set Kelvin to 5400 K.
- New code is loaded at a normal start, after the start-up code, so this build carries more risk than wb-1. Flash wb-1 first.

## Before any flash
Recovery of an E-M5 that will not start has not been proven by anyone. Use a full battery and keep a separate restore card with the official 2.3 file ready.

## Together with peaking
CadOS 0.1.B (dist/cados-0.1.B) holds these slots, the Kelvin change, focus peaking and the 3x magnify level. Made with `python3 tools/build_peaking.py OFFICIAL.BIN dist/cados-0.1.B 0.1.B --with-slots`. The menus, fine tuning, peaking checks (812), 3x checks (207) and the update both ways passed. (emulator-only)
