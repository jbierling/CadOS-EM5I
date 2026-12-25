# E-M5 (E097, firmware 2.3): load order, free space, updater and emulator

2026-12-24. Nothing here is camera-tested. Each part is marked **emulator-only** or **analysis**.
Official file SHA-256: cb158dbdd8092856e8060354b008369f7d33dff32a1204e966ef0d5bce85e535.

## In short
- The firmware starts in the emulator and reaches the shooting screen. The Super Control Panel and the menus show, and the buttons work. (emulator-only)
- There is about 357 KB of usable room for new code, loaded only on a normal start. (emulator-only)
- The card updater runs before that code is loaded. A mistake in that code should therefore leave the updater reachable. (emulator-only; a real camera may differ)
- The updater rewrote four of the file's five parts. It read the fifth, the start-up loader, but did not write it, even when the copy in flash was damaged. (emulator-only)

## The file's five parts (checksums all correct)
| Kind | Flash address | Length | Written by the emulated updater |
|---|---|---|---|
| 0x0100 main program | 0x902C0000 | 14,155,712 | yes |
| 0x0107 start-up loader | 0x40060000 | 65,472 | **no** |
| 0x0101 | 0x92E40000 | 23,068,608 | yes |
| 0x0106 | 0x94440000 | 2,490,304 | yes |
| 0x0104 | 0x946A0000 | 6,815,680 | yes |

After an emulated update with the official file, all five parts matched the file byte for byte.
In a second run one loader byte was flipped first (+0x5020): it was still wrong afterwards. So do not count on the official file to repair a damaged loader.
**Rule: never change this part in any build.** The main program also calls about 45 routines in it.

## Load order (analysis, confirmed emulator-only)
Main program run address = 0x7E421020 + file offset. Core 0 starts in the loader at 0x40060020. The main program's first byte is the second core's entry.

| Time (ms, emulator) | Loaded | When |
|---|---|---|
| 0.06 | 0x7E421000-0x7E4219B1 | always |
| next | 0x7E430000-0x7E4EEF60 kernel, then data images 0x7EA0C000-0x7EA217E0, 0x7EA24800-0x7EA26C64, 0x7F14B000-0x7F14B820 | always |
| 1.01 | segment 1: 0x7E517000-0x7E9DF718 (includes the updater) | always |
| 31.2 | segment 2: 0x7EA27000-0x7ED6BC88 | normal start only |
| 37.4 | part 4: 0x7F043000-0x7F065CC8 | normal start only |
| 37.5 | part 5: 0x7F0CB000-0x7F13ECC8 | normal start only |
| 38.3 | segment 3: 0x7EDC3000-0x7F013818 | normal start only |

**Rule: code loaded early must never jump to code loaded late.**

## Updater
- With OK held, the start task takes the update branch (0x7E5E619B, task started at 0x7E5E620A) and segments 2 to 5 are not loaded. Without OK it takes the normal branch (0x7E5E61A4). (emulator-only)
- Card layout that worked: `DCOLYMP/E0979999.BIN`. The program holds the name pattern `E097????BIN`. (emulator-only; not checked on a camera)
- Leave unchanged in every build: updater 0x7E623A29 to about 0x7E624FEA, its table 0x7E87ADC0 and strings, start task 0x7E5E5538 up to the branch, OK check 0x7E5E6C94, flash driver 0x7E448xxx-0x7E44Bxxx, sub-processor link 0x7E4610xx-0x7E4628xx, and the whole loader. This list may be incomplete. (analysis)

## Free space
| Range | Bytes | Verdict |
|---|---|---|
| 0x7ED6BC8B-0x7EDC3000 | 357,237 | **Best choice.** Needs segment 2's end value raised (0x7ED6BC88, literal at 0x7E5E64A7). Filled with junk, the run was identical to the original. |
| 0x7E43008C-0x7E438000 and 0x7E438010-0x7E440000 | 32,628 and 32,752 | Unused in the test, but among the interrupt start pages and loaded on every start. A mistake here could stop the updater too. Avoid. |
| 0x7E4C2A64-0x7E4C2BAC | 328 | Unused in the test, also loaded on every start. Avoid. |
| 0x7E44006C-0x7E441000 | | **Not free**: its last bytes are read at start. |
| 0x7F14B820-0x7F1A0FE0, 0x7E9DF718-0x7EA0C000 | | **Not safe**: used as working memory (analysis). |

Verdicts come from about 3 seconds of emulated time. The test was repeated with the screen working, with the same result. Shooting, live view and movies are not covered and could use this memory.

## Emulator limits
- Two cores start and the shooting screen appears, no crash in 3 s. Error entry 0x2A001001 appears at 27.6 ms; the E-PM2 run shows the same one.
- The sub-processor is a simple stand-in. It answers a made-up version (1.18), because with version 0 the screen set-up waits forever. The firmware also logs "[SCPU]TESTLAND ERROR!!" because of it.
- USB and HDMI count as unplugged. An earlier version had them plugged in by mistake, which kept the screen blank.
- MENU, OK, INFO and the arrows work. Presses go in at the firmware's own key routines, not through the real wiring.
- Without a memory card image the screen says the card cannot be used. Menus are in Japanese by default.
- No live picture. Dials, capture, live view and movies are not tried.
- The emulated flash always succeeds. It says nothing about power loss or a failed write on a real camera.

Recovery of an E-M5 that will not start has not been proven by anyone.

## Files
Emulator port and scripts: `emulator/`. Based on om-emu (MIT).
