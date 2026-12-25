# E-M5 (E097) start-up port for om-emu

Based on om-emu (MIT, see LICENSE-om-emu), branch e101, commit 39a1bec. Credit om-emu in NOTICE. No firmware is included.
Copy `src/` and `bin/` over om-emu's `emu/` folder, then run from there with your own copy of the official 2.3 file:

- `node bin/boot097.mjs FILE 3000`: normal start
- `node bin/upd097.mjs FILE CARDDIR 3000 [no-ok]`: update start. CARDDIR holds `DCOLYMP/E0979999.BIN`. `HURT=1` flips one byte of the start-up loader in the emulated flash first.
- `node bin/space097.mjs FILE 3000 stock|junk|junk2`: free-space test
- `node bin/shot097.mjs FILE`: start and save the screen to `/tmp/m5.png`
- `node bin/play097.mjs FILE OUTDIR STEP...`: press buttons and save screens, for example `OK RIGHT OK LEFT INFO walk:DOWN:90 shot:low`. Keys: MENU OK INFO UP DOWN LEFT RIGHT
- `node bin/gain097.mjs OFFICIAL BUILD`: compares the colour routine for every Kelvin value
- `node bin/dial097.mjs FILE`: turns the Kelvin setting through its list

`make/` holds the scripts that generated `src/boot/e097.mjs` from the E-PM2 version. They need the address pair files and are kept for reference; their paths need adapting.

`src/boot/e097.mjs` was then edited by hand: the pin list (`e.pins`: USB, HDMI and video cable unplugged, OK on pin 0xE0). Running the generator again loses that edit.
