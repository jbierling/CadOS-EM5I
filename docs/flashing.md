# Flashing the E-M5 (E097) test builds

For the original E-M5 only, running firmware 2.3. 2026-12-25.

**Recovery of an E-M5 that will not start has not been proven by anyone.** Two builds with white balance and peaking (`99740ac4` and `64fd9400`) were flashed on the owner's camera on 2026-12-25 without problems. CadOS 0.1.B also went on without problems, but its 3x level crashes the camera. CadOS 0.1.D runs on it too: 3x no longer crashes, and the white balance symbols are right. CadOS 0.1.F runs too, but its 3x picture still has black sides. CadOS 0.1.H runs too: 3x fills the screen and the slot symbols are right, but peaking lines are too thick at 3x. CadOS 0.1.I runs too; its lines at 3x are still too prominent and make the picture slower. CadOS 0.1.J runs too, with thin lines and a smooth picture at 3x, but too many lines. It also marks parts at 3x that are only roughly in focus (seen with Highlight Intensity on Low). CadOS 0.1.L runs too, but still does that (known issue). 0.1.K was not flashed. The card method itself has worked on an E-M5, but on someone else's (Mark One's notes).

## Get ready
- The shutter works normally: ordinary photos come out fine. If not, stop here.
- **Full battery.** No USB cable, no HDMI cable.
- Two SD cards, both formatted in the camera: the **restore card** and the **test card**. Copy your photos off first.
- Write down settings you care about. Whether they survive an update is not known.
- Set white balance to CWB 5400 K, or to Auto.

Each folder in `dist/cards/` holds a `DCOLYMP` folder. Copy that whole `DCOLYMP` folder to the top level of the card. It must hold only one file, `E0972300.BIN`. Eject the card properly on the Mac.

| Step | Folder | Card | SHA-256 starts with |
|---|---|---|---|
| 1 | `1-official` | restore card, keep it as it is afterwards | `cb158dbd` |
| 2 | `2-white-balance` | test card | `eafaabee` |
| 3 | `17-cados-0.1.L` | test card, replace the old file | `c5fd0322` |
| 4 | `18-cados-0.1.M` | test card, replace the old file | `167bbe74` |
| 5 | `19-cados-0.1.0-final` | test card, replace the old file | `be9d1ea9` |

Do not use `5-old-early-0.1.0-do-not-use` (`b69856c9`). It is an early test that also shows "CadOS 0.1.0".

To check a card, type `shasum -a 256 ` in Terminal, drag the file from the card into the window, and press Return. The start must match the table.

## How to flash
1. Camera off, card in, battery full.
2. Hold **OK** and switch the camera on. Let go of OK when the orange light on the front comes on.
3. Wait. **Do not switch off, open the battery door or take out the card while the light is steady.** It takes about a minute.
4. When the light blinks quickly, wait two more minutes. Then switch the camera off and on. On one E-M5 the blinking never stopped by itself, so don't wait for it to end. If the switch does nothing at that point, take the battery out and put it back.

If the light is still steady after 10 minutes, leave the camera alone and ask first.
If the camera simply starts as usual, OK was not held long enough or the file was not found. Nothing was changed.

## Step 1: the official file
This changes nothing, but proves that the restore card works while the camera is healthy. Afterwards: normal start, firmware 2.3 in the menu, one photo. **If this step does not work, stop.**

## Step 2: white balance (wb-1)
1. Normal start, live view, a photo in Auto white balance.
2. CWB at 5400 K, then 2000 K, then 1000 K. Look at live view and take a photo at each.
3. Stop and report if the picture turns black, freezes or flickers below 2000 K. The colours there look right on the owner's camera (camera-tested 2026-12-25, build not reported).

**Already running `64fd9400`?** Skip step 2. Do step 1 at some point, so that the restore card is proven.

## Step 3: CadOS 0.1.L, white balance with four slots, peaking and 3x magnify
Setup Menu, Firmware must say "CadOS : 0.1.L" afterwards. It holds everything of the earlier builds. Do not use 0.1.A or 0.1.B (3x crashes the camera) or 0.1.C (wrong colors in the white balance symbol). 0.1.D to 0.1.F work, but their 3x picture has black sides. 0.1.H and 0.1.I work, with thick peaking lines at 3x; 0.1.I is slower there. 0.1.J marks too many edges at 3x.

This one adds code that is loaded at start-up, so it carries more risk. Only go on if step 2, or the build you run now, was fine.

1. First with Peaking **Off**: normal start, live view, a photo, a short movie, one art filter. All must be as before.
2. Custom menu A, MF Assist: Peaking On, Magnify Off. Focus mode MF, a lens with an electronic focus ring. Turn the ring slowly over something with clear edges.
3. Do lines appear, and do they go away a few seconds after you stop? Is live view smoother than before? Try it with White and with Red, in good light and in dim light.
4. Take a photo while the lines show, and a burst. Are the photos normal and free of lines?
5. Try White, Black, Red and Yellow. Do red and yellow have the right colour?
6. Magnify On and Peaking On together. Then the viewfinder.
7. The 3x level: set 5x, magnify, then turn the dial down past 5x. Do the lines at 3x now appear only where the picture is really in focus, as at 5x? If there are hardly any, try Highlight Intensity Normal and High. Is the 3x picture as smooth as without peaking? Go up to 14x and back down.
8. At 3x: take a photo (it must be the whole picture), autofocus once, then leave magnify. Is live view the normal size again?
9. Switch off and on. Are the choices still there?

If the camera freezes, take the battery out for a moment. Write down what you did just before, and whether the picture was black, frozen or gone. If it starts again, set Peaking to Off.

## Step 4: CadOS 0.1.M, the Panasonic aperture ring
Everything of 0.1.L plus the ring. Its code is loaded at start-up, and it changes how the camera talks to Panasonic lenses. Camera-tested on the owner's E-M5 on 2026-12-25 with the DJI 15mm lens, without problems (not reported: step 7 below). Setup Menu, Firmware must say "CadOS : 0.1.M".

1. First without the ring lens: put on another lens. Normal start, autofocus, a photo in A. All must be as before.
2. Camera off, change to the Panasonic lens with the ring at **A**. Start, autofocus, take a photo in A. The dial sets the aperture as usual.
3. Mode A: turn the ring through its marks. The F-number on the screen must follow the ring, and the photo's F-number must match.
4. Mode M: the same. Do the pictures get darker as you close the aperture?
5. Modes P and S: the ring must do nothing.
6. Turn the ring back to A: the dial works again.
7. Put the ring on a number, switch off, and change to the other lens. The dial must set the aperture.

If the camera freezes or shows a lens error, switch it off, take the battery out for a moment, and start with another lens or with the ring at A.

## Step 5: CadOS 0.1.0, the release
The same as 0.1.M, only the number on the firmware page is new. Camera-tested on the owner's E-M5 on 2026-12-25: it starts and takes a normal photo. If you run 0.1.M, you can go straight to this step; do step 1 first if the restore card has not been tried yet.

1. Setup Menu, Firmware must say "CadOS : 0.1.0".
2. Normal start, live view, a photo.
3. Control panel, white balance: One Touch WB 3 and 4 are there. If not, this is the early test build.

## The four one-touch white balance slots
Slots 3 and 4 work (camera-tested in 0.1.B, 2026-12-25). The symbol at the right edge had wrong colors for slots 2 and 4; 0.1.D fixed that (camera-tested, 2026-12-25). To check: in live view, go through all white balance settings, including Auto, Underwater, Kelvin and slots 1 to 4. The symbol at the right edge must be white with no colored box each time.

1. Normal start, live view, a photo in Auto white balance.
2. Control panel, white balance: One Touch WB 3 and 4 sit between slot 2 and CWB, with the digits 3 and 4.
3. Choose slot 3, press INFO, fill the picture with white or gray paper, press the shutter, confirm. Do the same for slot 4 under a different light. This is the main test: the emulator can't take the photo.
4. Switch between slots 1 to 4. Does each keep its own color, and are 1 and 2 unchanged? Take a photo with 3 and with 4.
5. Switch off and on. Are slots 3 and 4 still there with the same color?
6. Play back photos taken with slots 3 and 4, with all information showing: the symbol must be slot 3 or 4, not WB AUTO. Photos taken earlier with these slots should show it too.
7. Do peaking and the 3x level still work?

Custom menu G, WB: slots 3 and 4 sit between slot 2 and CWB and show the drawn symbol, not a name. Choose each, press RIGHT, change the fine tuning and check that it is kept.

## Going back to the official firmware
Set the magnify level to 5x or higher (the original does not know 3x), Peaking to Off and white balance to 5400 K or Auto, not one-touch slot 3 or 4. Do the same before going back to a build without the four slots. Then flash with the restore card, the same way. If the camera will not start normally, try the restore card with OK held anyway: the updater is loaded before most of the new code. That is emulator-only knowledge, not a promise.
