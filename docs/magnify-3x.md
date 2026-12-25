# 3x level for MF Assist Magnify, E-M5 (E097)

In CadOS 0.1.A and later. **Camera-tested 2026-12-25:** in 0.1.B, 3x crashes the camera. In 0.1.D it works, but the picture has black left and right sides. 0.1.E and 0.1.F did not cure it on the camera, because they missed the back screen. 0.1.G covers it, and in 0.1.H 3x fills the screen on the camera. There the peaking lines were much thicker at 3x than from 5x up; 0.1.I thinned them, but on the camera they were still more prominent than at 5x and the picture was slower. 0.1.J matches 5x in thickness and smoothness, but shows at least twice as many lines. It also marks parts that are only roughly in focus. 0.1.L tests how sharp the picture is, but on the camera it still marks parts that are not in focus. See Known issue.

## The black sides in 0.1.D
The camera shows live view in an area of 720 x 480 on some screens. A 4:3 picture is only 640 wide there, so normal live view has black sides. The back screen (type 0) works the same way: it is 3:2 with a 640 x 480 picture, and 4:3 takes only 568 of the 640. From 5x up the original cuts a 3:2 piece out of the picture and fills the area (`0x7E799671`, called at `0x7E797D44`). 3x is made from the normal live view, so it skipped that and also followed the aspect setting.

`T_ASPECT` (`0x7E7981F0`) now picks the shape at 3x: 3:2 for the back screen and the 720 x 480 area, 4:3 for a full 800 x 600 screen, whatever the aspect setting. That is the same path as normal live view with that aspect setting. A little is cut off at the top and bottom, as from 5x up. Photos keep the aspect setting.

## The crash in 0.1.B
Found by analysis; the emulator has no live picture, so the crash itself was not reproduced. When the level changes while the picture is magnified, the original only changes the scale. It does not start live view again. So on the way from 5x to 3x the camera stayed on the sensor's 5x picture and got a scale of 300 / 500 = 60 percent, where 100 is the least the original ever uses. The first version only handled 3x when magnify was switched on.

The fix has two parts: `T_RATIO` (`0x7E796B10`) never lets that scale go below 100, and `T_CHANGED1` / `T_CHANGED2` (`0x7EC76FCE`, `0x7EB81B7F`) ask for live view again, through the camera's own routine `0x7EB1D728`, when a change of level goes to or from 3x.

## Thick peaking lines in 0.1.H
The line image goes through the same three times enlargement as the picture (analysis: both jobs carry `usDigitalZoom` 300), so the lines are enlarged too. From 5x up the lines come from the sensor's own enlarged read-out.

The image hardware can't thin a line, so at 3x the processor paints all four colors, White and Black too. With Image Brightness Adj. on, White is then a light grey. The other levels are drawn as before.

0.1.I painted the middle of each line, about 2 dots wide. It read the images dot by dot, and those reads are slow because they do not go through the cache.

0.1.J (`thin` in `asm/peaking.s`):
- A line must be twice as strong as at the other levels (0x80, High 0x40, Low 0xC0; the others have 0x40, 0x20, 0x80). At 3x one dot of the source covers more of the sensor, so the same edge gives a stronger line (analysis).
- A dot is painted only where the line image is higher than right beside it, or than two rows up and down. Made-up lines of 5 to 11 dots come out 1 to 1.6 dots wide, without gaps.
- Only every second row is read, and a group of four dots without a line costs one read. On the same made-up picture that is 4,916 image reads, against 16,888 in 0.1.I and 8,848 for Red at the other levels (emulator-only).

0.1.K only asked for stronger lines and was not flashed. Strength is not sharpness: at 3x a dot of the source is about 3 x 5 dots of the sensor, so a blurred edge still gives a strong line.

0.1.L goes back to the strengths of 0.1.J and adds `sharp`. For each ridge it reads the plain picture, seven dots across the edge and two along it. It compares the steepest part of the edge with its whole height, so contrast does not matter: a sharp edge rises within about two dots, a blurred one is spread out. Highlight Intensity also sets how strict this is: Low 6/8 (strictest), Normal 5/8, High 4/8. The dots are painted after the search, because the test needs the unpainted picture.

- In simulated 3x pictures (3 x 5 binning, noise, all angles), plain edges blurred over 14 dots of the sensor or more are left out on Low and most sharp ones are kept. In between it is gradual. Blur of less than about 5 dots can't be seen at 3x; 5x shows it. So 3x can never be as strict as 5x.
- A made-up picture with half its edges blurred, run through the camera's code on Low: 500 dots painted in the sharp half and 65 in the blurred half, against 831 and 821 with 0.1.J.
- The test costs time: about twice the image reads of 0.1.J on that very busy picture. All of this is emulator-only.

## For the photographer
Magnify as usual and turn the dial down past 5x. The levels are 3x, 5x, 7x, 10x and 14x.

- 3x is always the center of the picture. The frame can't be moved, unlike 5x and up.
- 3x is softer than 5x. The sensor has one enlarged read-out, about 5x; the camera makes 7x to 14x from it. 3x can't come from it, so it is the normal live view, enlarged.
- Autofocus works as without magnification.
- Before going back to the official firmware, choose 5x or higher. The original does not know 300 as a level.

## How it works
- Setting 245 holds the level in percent. 300 is new: in the value list, in the dial table (in place of an unused row for 540) and in seven places that turn numbers into percent and back.
- `0x7E760941` (`T_THROUGH`): magnified live view at 300 is started as normal live view, and `WIDE` is set. All other requests clear `WIDE`.
- `0x7E7BB58A` (`T_ENLARGE`): while `WIDE` is set, each live view frame gets the values of the digital teleconverter with 300 percent. Photos read the teleconverter settings themselves, which do not change.
- `0x7E75DBB9` (`T_AFFRAME`): autofocus is told that nothing is magnified.
- The frame's range is zero at 300, so it stays in the center.

## Checks (emulator)
- `node bin/level097.mjs OFFICIAL.BIN BUILD.BIN`: 307 checks. The old levels act as in the original, 300 gives the values above, the dial and the camera's own list code reach all five levels.
- The 1018 peaking checks (thin lines at 3x included) and the white balance check still pass. Start-up is the same as the official file's.
- Update from the early 0.1.0 test build and back to the official file: all parts exact, start-up loader untouched.

## Known issue: peaking at 3x is too lax
Also in the 0.1.0 release, which has the same code.

Camera-tested 2026-12-25, 0.1.L: lines still show on parts that are clearly not in focus. The owner accepts this for now; 3x stays on. For exact focus use 5x or higher. The cause is not known. The sharpness test did leave out blurred edges in simulated pictures, so the real live view picture must differ from them. A next try should start from a real 3x picture, not from another guess at the limits.

## Not known
- There is no live picture in the emulator: size, sharpness and speed at 3x, and whether the live view chip accepts 300 percent (the original uses 200 there).
- Whether the live view's own processing blurs the 3x picture so much that Low leaves out sharp edges too. Then Normal or High should work better.
