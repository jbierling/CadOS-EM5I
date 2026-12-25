# Panasonic aperture ring, E-M5 (E097)

2026-12-25, first in CadOS 0.1.M, and in the 0.1.0 release. **Camera-tested** on the owner's E-M5 on 2026-12-25 with the DJI 15mm lens, no problems:
- another lens focuses and takes a normal photo in A;
- in A and M the F-number on the screen follows the ring and matches the photo;
- in P and S the ring does nothing;
- with the ring at A, the dial sets the aperture.

Not reported: custom modes, changing lenses with the ring on a number, and other lenses with a ring.

## What it does
- On a Panasonic lens with an aperture ring, the ring sets the aperture in A and M, also when a custom mode uses A or M.
- At the ring's A position, the camera sets the aperture as usual.
- In P, S and the other modes, and with other lenses, the camera works as in the original firmware.
- Movie mode's own A and M are not covered.

## How it works (analysis, checked in the emulator)
1. The E-M5 asks the lens for its state all the time (request kinds 69, 81 and 84, built at 0x7E60CD6B). Bit 0 of the request flags adds the ring's value to the answer. The original never sets it. The build sets it only for a Panasonic lens (0x7E600F39) that reports a ring: bit 7 of 0x605045E8.
2. The reader of the answer (0x7E6024BD) takes the two extra bytes: 256 = 1 EV, 0x8000 = A. If the answer is too short to hold them, it is read as in the original and no ring is used.
3. The two places in the exposure code that read the set aperture value (0x7E663742, 0x7E664194) get the ring's value when the exposure program is A (4) or M (6).
4. While the ring is in use, F-numbers go to the nearest step (0x7E778CCA, 0x7E778CEE, 0x7E778D0E). Otherwise they are as in the original.

The code is `asm/ring.s`, 349 bytes. It replaces the help text of the "lens" debug command (0x7E603D18), which only that command calls. It is loaded together with the lens code. The start-up loader, start-up code and updater are unchanged.

## Build and check
    TC=folder-with-binutils asm/build_ring.sh
    python3 tools/build_peaking.py OFFICIAL.BIN dist/NAME VERSION --with-slots --with-ring
    node bin/ring097.mjs OFFICIAL.BIN BUILD.BIN ring.json      (in the emulator folder)

The check runs the firmware's own routines with made-up lenses and answers. The emulator has no real lens, so the talk with the lens, the exposure and the photo are only proven by the camera test above.
