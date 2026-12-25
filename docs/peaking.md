# Focus peaking, E-M5 (E097) firmware 2.3

Newest build: CadOS 0.1.0 (release), 2026-12-25, `dist/cados-0.1.0-final/`, with the same peaking as 0.1.L and 0.1.M. **Camera-tested in 0.1.L**, with one known issue: at 3x, peaking also marks parts that are not in focus. Its peaking is that of wb-1-pk-2, which is camera-tested, with a faster picture (since the early 0.1.0 test build) and a 3x magnify level (camera-tested in 0.1.H, but with thick lines; 0.1.J draws them fine but also where focus is rough, 0.1.L tests sharpness, see `docs/magnify-3x.md`). All numbers are in `docs/versions.md`.

| Build | File | SHA-256 |
|---|---|---|
| CadOS 0.1.L: peaking, 3x magnify, 1000 K white balance, four slots | `dist/cados-0.1.L/` | `c5fd0322698ebc784674332b0af7f41a6fa00a96d8da045d3036f7b149ce33fb` |
| The one before, without a number | `dist/wb-1-pk-2/` | `64fd94006af16b5ffa032d8700dd513fd11779b48302656d6fa2b965df2bfbf1` |

Made with `asm/build_peaking.sh`, then `python3 tools/build_peaking.py OLY_E_097_2300_0000_0000.BIN dist/NAME 0.1.L --with-slots`. `--with-wb` instead leaves out the four one-touch white balance slots.

## Camera results
| Date | Build | Result | Label |
|---|---|---|---|
| 2026-12-25 | wb-1-pk-1 | The owner flashed it from the card without problems. With peaking on, the picture was posterized and the edges had no colour. | camera-tested |
| 2026-12-25 | wb-1-pk-2 | Works. Red is red, yellow is yellow, photos come out normal. | camera-tested |

Cause: the filter's picture and line steps check whether a job is for live view. pk-1 looked for number 2, as on the E-PM2. The E-M5 uses 3 (0x7E79CC94; its own pass 7 also tests for 3). So both changes were skipped and the plain Key Line filter showed. The emulator test had the same wrong number in it. It now asks the firmware for the number, and pk-1 fails it.

## For the photographer
Custom menu A, MF Assist now opens a page:

| Item | Choices | When new or reset |
|---|---|---|
| Magnify | Off, On | Off |
| Peaking | Off, On | Off |
| Peaking Color | White, Black, Red, Yellow | White |
| Highlight Intensity | Normal, High, Low | Normal |
| Image Brightness Adj. | Off, On | Off |

- Turn the focus ring in MF or S-AF+MF, as for the original MF Assist. With only Peaking on, the lines should stay for 150 frames after the last turn (a few seconds). With Magnify on too, they should stay as long as the picture is magnified.
- Different from the E-M10 II: colour, intensity and brightness are on the same page as Peaking, not in a separate Peaking Settings page.
- No lines during movies.
- With a lens that has no electronic focus ring (adapted old lenses), the camera can't notice the turning, so the lines will probably not come by themselves. (analysis)
- English and Japanese texts. Other languages show the new items in English.

## How it works
It uses the camera's own Key Line art filter to find edges, on top of the normal picture. White and black are made by the image hardware. Red and yellow are painted by the processor, dot by dot, where the line image is strong enough. It searches every second row, so a line one dot high can be missed.

- Frame time: the filter normally plans 85 ms a picture (10 a second). CadOS 0.1.0 plans 50 ms (15 a second), a step the camera already uses for other filters and for this one in some cases (0x7E79B224). If a picture takes longer to make, the next one simply comes later. On an E-PM2, someone else's camera, late pictures did no harm.
- New code in two parts. The early part replaces a debug command (0x7E655707) that nothing on the camera calls. The late part and the menu tables are in unused space from 0x7ED6C000; the segment end value at 0x7E5E64A9 is raised to 0x7EDC3000.
- Live view can start before the late part is loaded, so the early part goes there only after a flag that only late code sets.
- The choices are kept in four existing settings: 359, 246, 564 and 176.
- It can be put on top of the white balance build; the edits do not overlap.

## Checks
| Check | Result | Label |
|---|---|---|
| Menu in English and Japanese, all lists, choices reach the code | Works | emulator-only |
| `peak097.mjs`: each jump with lines off against the original, lines on, latch, focus ring, painting, memory | 1018 of 1018 pass | emulator-only |
| Normal start, 3 s | Same tasks and error entries as the original, the count differs by 5 of 43.8 million instructions | emulator-only |
| Card update from official to this build, and back | Written byte for byte | emulator-only |
| Together with the white balance build | Same checks pass | emulator-only |
| Version 2.3, start-up loader, updater, other four parts | Unchanged | checked in the file |

The checks found one bug, now fixed: with peaking off, the art filter job type was wrong. The builder now refuses that kind of mistake.

## Not known
- How much faster live view really is. 15 pictures a second is the most this change can give. White and black need less work than red and yellow. In dim light the picture may be darker or noisier, because each one gets less time.
- The hooks were read from the code, the image hardware is not in the emulator.
- Whether lines appear in the viewfinder at the high frame rate, and if they linger on a half-press.
- A photo taken while lines show uses a different work memory layout. Single photos are fine (camera-tested), a burst was not reported.
- Whether the choices stay after switching off and in Mysets.
- Whether anything on the camera or in a service tool still uses the four borrowed settings or the replaced debug command. None was found.

## Before any flash
**Recovery of an E-M5 that will not start has not been proven by anyone.** This build adds code that is loaded at start-up and runs in every live view frame, so it carries more risk than the white balance build. In the emulator the start-up loader is never rewritten.

Flashing is done by the camera's owner. The steps and the order are in `docs/flashing.md`.
