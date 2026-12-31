# Job 1, e003fda: helmet, gloves, trim material

1. MUST. **The arm covers the road when the wheel is turned.** The sleeve is 28 cm long and bolted to the wheel, so it swings up with it. V10, Marrow Bay, real
   lap, wheel at 83 degrees (reached twice in 30 s, and that is the keyboard's 0.62 ratio; his Moza turns 1:1): the whole left half of the screen is cream sleeve from
   the bottom edge to above the horizon. At 137 degrees it covers the right half up to the top of the screen.
   Pictures: r/cockpit/out/shots/zz_cockpit_2__formula_turn.png, zz_cockpit_3__sheet.png (columns: 0.8, 1.45, 2.4 rad).
   Fix now: aim each sleeve every frame from the wrist to a fixed elbow (low, outside, about [±0.3, eye - 0.45, eye z + 0.05]) as in your plan, or cut it to a 6 cm stub until the
   arm step lands. Rule to test against: with the wheel at 0, 45, 90, 135 and 180 degrees both ways, nothing but the hands may rise above 6 degrees under the horizon.
2. MUST. **The sleeve is inside out.** 0 of 936 faces, and 0 normals, point away from the arm (both sides; checked by winding against the axis). That is why there is a flat black
   disc where the wrist should be and the arm looks like a hollow tunnel (gt_turn, formula_turn). Swap the ring direction in sleeveGeo (`-sin`), or u and v. Look at the join again after.
3. MUST (small). **Low quality got heavier.** Interior at level 0: GT 3.5k -> 8.5k triangles, V10 6.4k -> 11.4k; the rule is "as light as today". The sleeve is 26 x 18 at every level
   (1.9k for two) and a glove is 2.4k. Something like 8 x 8 and cell 0.012 brings it back.
4. SHOULD. **The yellow pad has a torn edge** and a bite out of its lower side where the wrist blend eats it (skin__glove_close). It is the brightest thing on the hand and at 3440 wide it is 200 px across.
   A rounded rectangle with a clean outline, smaller, or in the glove colour with only the knuckles bright. At level 0 the edge is a saw blade.
5. SHOULD. **At 90 degrees the GT's fist sits on the display and hides the gear** (zz_cockpit_2__gt_turn). True to life, but it breaks "a glance lands on the gear". Your hands-stay, rim-slides idea solves
   it if the hands stop at about 60 degrees; keep that in mind for the wheel step. In 21:9 the GT's hands are otherwise half below the screen, so a little higher or smaller is free to try.
6. SHOULD. Helmet: a small notch on the crown in the outline (skin__helmets, top row) and, at level 0, a hard vertical line above and below the visor's end. Average the normals at the pole and at that column.

Keep: the hand itself reads as a hand at once, thumb and seams are lovely, the helmet from outside is far better than before and the chalk car's dark one looks great.
Fine for me: load cost (gloves cached per level), disposal, quick check passes. The grey ball of a torso from outside is still the old one; I take it that comes in step 9.

VERDICT: FIX e003fda

# Job 2, 6b6b5b7: helmet on the driver, skin.js for the crew, trim material, node renderer

All three MUSTs of job 1 are answered: wheel and hands are the old ones, interiors at level 0 are exactly as light as main (3.5k / 3.8k / 6.4k), the driver there is 998 triangles.
Full check passes (0.41 ms GT, 1.48 ms V10 in one run; that jump is most likely machine noise, but look at it once). Repaint, dispose and levels 0 to 3 tried in node: no bad numbers.

1. SHOULD. **The two brow vents look like eyes.** From above (every trackside and replay camera) a white helmet has two small black slits above the visor: a cartoon face, and
   one leans while the other stands upright (zz_cockpit_5__crown.png). Make them helmet coloured with only the slot dark, lower and flatter, or drop them.
2. SHOULD. `dress()` makes new colour and surf buffers at every repaint; the old ones on the card wait for the garbage collector. Write into the existing arrays and set
   needsUpdate if they are there. Matters when he flicks through liveries.
3. SHOULD (tiny). Helmet levels 1 and 2 have one vertex with a zero normal (at 0.081, 0.073, -0.097, the end of the rear lip). It sits in a triangle without area, so nothing shows today;
   but normalize(0) is NaN, and in an HDR picture with bloom that is not something to leave around. Let the lip start one step in.
4. SHOULD, for step 9. The bare white ball of a torso now looks poorer next to the good helmet, most of all in the V10 from above.

Not reviewed as a picture: the windows, lamps, spill and fine texture in trim.js. Nothing uses them yet (the helmet runs with level 0), so they get their real review with the GT.
Keep: the helmet reads at once in all three cars, and the dark one on Chalk and red is the best thing in that picture.

VERDICT: PASS 6b6b5b7
