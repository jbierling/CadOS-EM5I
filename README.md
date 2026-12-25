# CadOS for the Olympus OM-D E-M5 (Mark I)

Extra features for the original E-M5 from 2012 (model code E097), built on the official firmware 2.3. Not for the E-M5 Mark II or Mark III.

**Use at your own risk.** Nobody has proven that an E-M5 that will not start can be recovered. Read [docs/flashing.md](docs/flashing.md) first: always use a full battery and keep a separate restore card with the official 2.3 file.

## What is in 0.1.0
- White balance from 1000 K
- Four one-touch white balance slots instead of two
- Focus peaking in white, black, red or yellow
- A 3x level for MF Assist Magnify
- The aperture ring of Panasonic lenses, in A and M

Camera-tested on one E-M5. Known issue: at 3x, peaking also marks parts that are not in focus. For exact focus use 5x or higher.

## Build
No firmware is included. You need your own copy of the official 2.3 file, `OLY_E_097_2300_0000_0000.BIN`, SHA-256 `cb158dbdd8092856e8060354b008369f7d33dff32a1204e966ef0d5bce85e535`, and Python 3.9 or later:

    python3 tools/build_peaking.py OLY_E_097_2300_0000_0000.BIN dist/cados-0.1.0-final 0.1.0 --with-slots --with-ring

The result must have SHA-256 `be9d1ea958c3505cce54809c901ebe2c305c58003f35cb6c64a3101a32e327ba`. The version number inside the file stays 2.3, so the official file can go back on.

## More
- [docs/versions.md](docs/versions.md): all builds and camera results
- `docs/`: one page for each feature
- `asm/`, `tools/`: the new code and the builders
- `emulator/`: the E-M5 port of om-emu, and the checks
- [NOTICE](NOTICE): credits and licences of the work this uses

Not connected with Olympus or OM Digital Solutions.
