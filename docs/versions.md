# CadOS versions, E-M5 (E097)

Every build that is made for the camera gets its own version, whichever feature it is for. Releases have three numbers (0.1.0). Test builds end in a letter in place of the last number, and each new test build takes the next letter: 0.1.A, 0.1.B, and so on. The camera shows it on the firmware page (Setup Menu, Firmware) as "CadOS 0.1.0" in place of "Body 2.3". The version tag inside the file, which the updater compares, always stays 2.3, so the official file can go back on.

Builders call `cados_version.apply(image, "0.1.0")` from `tools/cados_version.py` before their final checks.

## Release: CadOS 0.1.0
- SHA-256 `be9d1ea958c3505cce54809c901ebe2c305c58003f35cb6c64a3101a32e327ba`
- File: `dist/cados-0.1.0-final/`. Card folder: `dist/cards/19-cados-0.1.0-final/`.
- Made with `python3 tools/build_peaking.py OLY_E_097_2300_0000_0000.BIN dist/cados-0.1.0-final 0.1.0 --with-slots --with-ring`.
- It is 0.1.M with another number on the firmware page: one byte of the program differs, plus one checksum byte.

**Two builds show "CadOS 0.1.0" on the camera.** The first one, `b69856c9`, was an early test with far fewer features. Its folders are now `dist/old-early-0.1.0-do-not-use/` and `dist/cards/5-old-early-0.1.0-do-not-use/`. To tell them apart on the camera: only the release has One Touch WB 3 and 4 and the 3x magnify level.

What is in the release:
- white balance from 1000 K (colors from 1000 to 1800 K look right: camera-tested 2026-12-25, build not reported) and four one-touch slots (`white-balance.md`, `white-balance-slots.md`)
- focus peaking and a 3x level for MF Assist Magnify (`peaking.md`, `magnify-3x.md`)
- the aperture ring of Panasonic lenses in A and M (`aperture-ring.md`)

Known issue: at 3x, peaking also marks parts that are not in focus. For exact focus use 5x or higher.
Saved for later: electronic shutter.

## All builds
| Number | Date | Contents | SHA-256 | Camera |
|---|---|---|---|---|
| (none) | 2026-12-25 | wb-1-pk-2: white balance from 1000 K, focus peaking | `64fd94006af16b5ffa032d8700dd513fd11779b48302656d6fa2b965df2bfbf1` | camera-tested: peaking works, red and yellow right, photos normal |
| 0.1.0 (early test, do not use) | 2026-12-25 | the same as wb-1-pk-2, plus the CadOS line and a faster picture with peaking lines | `b69856c90f0d8db87908665ac84054ae8b88de248d57e001cca1c42fe0babba5` | emulator-only |
| 0.1.A | 2026-12-25 | the same as the early 0.1.0, plus a 3x level for MF Assist Magnify | `3351156e670fce18bc001fb5b4e2b62e595630db4d69856e11978f594f0b976e` | not reported on its own; has the 3x fault of 0.1.B. Do not use |
| 0.1.B | 2026-12-25 | the same as 0.1.A, plus four one-touch white balance slots | `313c1159f42182f54ac9c3a89d17e1144fc0a7e04d96fbb3956a110b3cf1d226` | camera-tested 2026-12-25: 3x crashes the camera, slots 3 and 4 work, viewfinder text looks inverted for slots 2 and 4 |
| 0.1.C | 2026-12-25 | the same as 0.1.B, with the likely cause of the 3x crash fixed | `fb28cfcc13a2495f01011b23fad44bdbdcab1516c7155fb8104a3626ebbb3272` | emulator-only |
| 0.1.D | 2026-12-25 | the same as 0.1.C, with the white balance symbol at the right edge of the screen in its right colors again | `b98f3bbe3d4a138885f0f2e9c0a59f799f5947fd57a9b129c91c7b61294f5192` | camera-tested 2026-12-25: 3x no longer crashes, but its picture has black left and right sides; white balance symbols right |
| 0.1.E | 2026-12-25 | the same as 0.1.D, with 3x filling the screen like the other levels | `c33419bcef2dfa3c86d487e9b2c3c554e8258456eacce7078a86311c29fec019` | emulator-only |
| 0.1.F | 2026-12-25 | the same as 0.1.E, with one-touch slots 3 and 4 also in the white balance list of custom menu G and on the playback screen | `a204e260ca281206ff2ee71d5a6f2f24935ab68eecaa60f0f44afb68ea665601` | emulator-only |
| 0.1.G | 2026-12-25 | the same as 0.1.F, with 3x also filling the back screen (0.1.E and 0.1.F did this only for the viewfinder) | `c5d4816f3a3de1b3f06beed325dcc6a439cf5fba0e89b6e13d8161c7dd8d8a7f` | emulator-only |
| 0.1.H | 2026-12-25 | the same as 0.1.G, with the symbols of one-touch slots 3 and 4 on the playback screens (0.1.F missed two of them) and in custom menu G instead of their names | `3216fb81816669066315d7cb0d229e3bcd6fa8d1b51f476db466e0bf2ac59118` | camera-tested 2026-12-25: playback and custom menu G symbols right, 3x fills the screen; peaking lines are much thicker at 3x than at 5x and above |
| 0.1.I | 2026-12-25 | the same as 0.1.H, with thin peaking lines at 3x | `e4cfda86c21ab2cf15d3fc96847e7c0cc64bfc18fd6bdfbe8d198ad9caf15622` | camera-tested 2026-12-25: lines at 3x still more prominent than at 5x, and the picture is slower |
| 0.1.J | 2026-12-25 | the same as 0.1.I, with finer and fewer peaking lines at 3x and less work for the camera there | `a96575df4f203e7c364a9c3d00f66ab973efd825c3a217119ac0696ddd61142f` | camera-tested 2026-12-25: at 3x the lines are as thin and the picture about as smooth as at 5x, but there are at least twice as many lines |
| 0.1.K | 2026-12-25 | the same as 0.1.J, with only stronger edges marked at 3x | `9706114c8c30e06774002a2eb22faceb9406a5d617a67aa3d2de384fc69b5124` | emulator-only, not flashed: 0.1.L replaces it |
| 0.1.L | 2026-12-25 | the same as 0.1.J, but at 3x it marks an edge only where the picture is sharp | `c5fd0322698ebc784674332b0af7f41a6fa00a96d8da045d3036f7b149ce33fb` | camera-tested 2026-12-25: runs, but peaking at 3x still marks parts that are not in focus (known issue, see `docs/magnify-3x.md`) |
| 0.1.M | 2026-12-25 | the same as 0.1.L, plus the aperture ring of Panasonic lenses in A and M | `167bbe74e39aebc3d1effa803d41f02a8f8da76188e763997426c82fb1f1a4c4` | camera-tested 2026-12-25 with the DJI 15mm lens: the ring sets the aperture in A and M, does nothing in P and S, and the dial works with the ring at A; another lens works as before |
| **0.1.0 (release)** | 2026-12-25 | the same as 0.1.M, with the number 0.1.0 | `be9d1ea958c3505cce54809c901ebe2c305c58003f35cb6c64a3101a32e327ba` | camera-tested 2026-12-25: starts normally and takes a normal photo; its features were camera-tested in 0.1.M and earlier builds |
