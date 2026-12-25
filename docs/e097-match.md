# E-M5 2.3 matched against E-PM2 1.6

24 December 2026. Everything here is **analysis**: read from the two official files. Nothing was built, run in an
emulator or flashed. E-PM2 addresses are only a guide to where to look; each E-M5 address below was read in the E-M5 file.

## Files

| File | SHA-256 | Use |
| --- | --- | --- |
| OLY_E_097_2300_0000_0000.BIN | cb158dbdd8092856e8060354b008369f7d33dff32a1204e966ef0d5bce85e535 (matches the project rule) | The only base for builds |
| OLY_E_101_1600_0000_0000.BIN (E-PM2) | 34d339ac3986ba8c10f494dbe2e4ae8f143ebf5bbfaa356e3ff9b7f40fc3e300 | Comparison only |

Both came from the official update server. The E-M5 main program is block 0: 14,155,712 bytes, SHA-256
4edb88f3b552ef2fb9066ce7d1ca8bf5b44494f4c21865ac02dcac39e833fcf9, load address 0x7E421020.

## Overall

The tools found 73,129 functions in the E-M5 and 74,553 in the E-PM2, and paired 47,858. Of those, 38,073 are the same
apart from addresses and large numbers. A few hundred pairs are weak guesses, and some "functions" are really data.

## Focus peaking

EPM2Mod's `peaking-direct-4` changes 16 places in existing code. This table covers those 16, not the menu row,
the colours or the later fixes.

| Hook | E-PM2 | E-M5 | State |
| --- | --- | --- | --- |
| ON, MF Assist starts | 0x7EB7D46C | 0x7EC769F6 | Same code |
| OFF, MF Assist ends | 0x7EB7D43B | 0x7EC769C3 | Same code |
| M, image memory chooser | 0x7E7149B6 | 0x7E7E05B8 | Same code |
| K, strength of the lines | 0x7E726767 | 0x7E7FEB06 | Same bytes (Key Line pass 9 there, pass 5 here) |
| J, picture under the lines | 0x7E726421 | 0x7E7FE862 | Same steps, one register differs (pass 7 there, pass 3 here) |
| B, colour tone, exit | 0x7E6CC14E | 0x7E79B110 | Same bytes; the function around it differs |
| D1, job setup, early exit | 0x7E6C7596 | 0x7E796982 | Same steps, smaller stack frame |
| F, art packet, skip test | 0x7E6CCE6D | 0x7E79D0E6 | Same test; the code after it differs |
| C, picture mode setter | 0x7E6C614C | 0x7E7959B6 | Same test, written differently. Needs its own hook |
| D2, job setup, normal exit | 0x7E6C764E | in 0x7E7968C5 | Function known, place not found yet |
| E1, E2, line job | 0x7E6CD9CF, 0x7E6CDAC6 | in 0x7E79D6DB | Same purpose, built differently. Needs new work |
| I, image type | 0x7E6DAF37 | in 0x7E7AA7EE | Function known, place not found yet |
| H, frame time | 0x7E6C3868 | probably in 0x7E793522 | Found through its caller only |
| G, art packet kind | 0x7E6CCA81 | perhaps 0x7E79CD20 | Weak match |
| A, the per-frame switch | 0x7E6ECF91 | not found | No twin. Needs a new place |

Count: 8 good matches, 1 that needs its own hook, 5 where only the function is known (one of them through its caller),
2 open.

What it means:

- The E-M5 has the parts peaking is built from: Key Line in live view, its line picture, and the pass that lays the lines
  over the picture (same values: mode 2, strength 256 and 0xFF00).
- Key Line is an older version here: 6 passes instead of 10. The live-view record is 128 bytes, not 136.
- So the E-PM2 patch cannot be moved over by changing addresses. It has to be rebuilt around the older version.
- Not looked at: the viewfinder, speed at the viewfinder's frame rate, the menu row.

## White balance from 1000 K

The E-M5 allows 56 Kelvin values, 2000 to 14000. Found so far:

| Place | Address | What it is |
| --- | --- | --- |
| Allowed values | 0x7E980D70, 56 x 16 bit. Its entry in the settings table (pointer and byte length 0x70) is at 0x7E982270 | Values the setting accepts |
| Limits in the colour code | function 0x7E65CCD8: 2000 at 0x7E65CCDC, 14000 at 0x7E65CCE8 | Holds the value between 2000 and 14000 |
| Screen table | 0x7EFC9A84, 56 pairs | Read by the screen code at 0x7EE7DE8F; it also tests for the first and last value |
| Menu rows | 0x7F00AF5A to 0x7F00B55E, 56 rows, 28 bytes apart, highest first | One row per value |
| Two more lists | 0x7EFE614A and 0x7EFEA6BC | No reader found yet |

- Corrected 2026-12-24: the limit function does not act on the Kelvin setting. It limits a separate fine adjustment, so it
  stays as it is.
- Below 3300 K the colour formula (0x7E657781) carries on in a straight line. Red reaches zero near 1600 to 1750 K on
  published E-M5 values, so the formula needs a correction too. See white-balance.md.
- The lists have no spare room. The simple version swaps some existing values for 1000 to 1950 K. The full version moves
  the lists to free space and makes them longer.

## Still to prove before any build

1. How the main program is loaded in stages on the E-M5, and which free areas are safe. There are 14 runs of 256 or more
   0xFF bytes (about 1.8 MB), but none is proven safe to use.
2. That a build leaves the card updater and start-up code unchanged.
3. Recovery of an E-M5 that will not start is still unproven by anyone.

## Credits

Method and E-PM2 positions: EPM2Mod (MIT). E-M5 load address and block hash also published by Mark One (MIT).
