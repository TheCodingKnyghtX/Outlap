# Round 1: groundwork (039373c, and 1ec31f9 with main merged in)

Compared with the version before (main 5918e21) from the same 12 views and with the same physics crashes. One thing to fix, about ten minutes; the rest is ready for the others to build on.

1. **MUST: the formula car has lost its readable number.** Picture: reviews/img/cars_1_formula_number.png (old, new, old, new). Before: a big 27 high on an accent-coloured engine cover. Now: a small, narrow 27 low on the cover, cut off by the tub, printed a second time on the tub end below it, and half behind the exhaust. All five liveries have it (out/shots/zz_cars_dent__formulas.png). Cause: formulaPaint in liveries.js draws it at row 118, which is only about 0.6 m up; the visible cover is about rows 25 to 85 (0.70 to 0.90 m). Row 118 also lies on the stretch that tub and cover share, hence the double. Fix: centre it near row 60, about 60 px, and stretch it about 1.4 in x (the sheet has about 475 px/m along the car but 335 px/m round it). Keep it clear of the shared stretch.
2. SHOULD, same edit: the cover's colours have swapped, accent with a pale crown before, pale with an accent crown now, and the slanted front edge of the pod colour became a straight vertical cut. Start the accent higher on the cover (your line runs from row 44 to 112) and slant the pod edge again. If liveries redraws this within a day, fix only item 1.
3. SHOULD: test_cars.mjs skips z -0.82 to -0.46 on the formula and leaves 'cover' out of the overlap test. That is exactly where the double number is. Either give tub and cover separate room, or put the shared stretch in HOLES so liveries keeps words off it.
4. SHOULD, before step 3 (wheels): game.js hides the whole wheel group (`w.visible = false` in detach, refit and the replay code), so in the game no hub or disc stays behind yet, although studio.dent shows it. Hook 4 of your plan is still open.

What I checked and found as before:
- GT and coupe: no difference I can see apart from the announced quarter window. Mirror glass on the formula is good.
- Damage: GT, coupe and formula hit front and rear, old and new side by side, the same dents and the same parts off (reviews/img/cars_1_dent.png). Repair puts back every vertex.
- In the real game (GT): bending through the frame loop, splitter and wheel off, the replay starts clean and shows both again at the right time, state correct after the replay, repair clean.
- Ghost: 45 meshes, all on the ghost material, visible beside the car.
- Repaint: five formula cars swapped livery and number correctly at level 0. I did not try repaint on the GT or coupe.
- Disposal: five cars disposed give back 248 geometries and 20 textures; GT to formula and back in the game does not grow.
- tools/check full passes: 204 and 205 draw calls, 0.9 and 1.0 ms of script. Level 0 has the same mesh and triangle count as High, as before.

VERDICT: FIX 039373c
VERDICT: FIX 1ec31f9

# Round 2: groundwork (183856a)

The MUST is fixed: one number, high on the cover, readable in all five liveries and after repaint, at level 0 too. The accent cover and slanted pod edge are back, and the shared stretch is in holes. Car tests pass; damage and disposal unchanged with the new sky merged in. I did not repeat the full check on this commit: `land` runs it.

1. SHOULD, later: showWheel in game.js still depends on core's replay branch. Check after both have landed that a lost wheel leaves its hub in the real game, and that a tyre change and a repair bring the wheel back.

VERDICT: PASS 183856a

# Round 3: GT exterior (b5616aa)

Clearly better than what he has: tail lamps, exhausts, wing, nose and vents read at once from the chase camera, in the evening at Marrow and at Low. Nothing on it reminds me of a real car. One quick MUST.

1. **MUST: the door mirrors are hollow hoops from behind, on the GT and on the coupe.** Pictures 1, 2, 3 and 5 of reviews/img/cars_2_mirror_wheeloff.png: from the cockpit, the chase side and trackside you see a yellow ring with the road through it. Cause: in coupe.js the glass faces forward (triangle normal z +0.98; on main it was -1.00, towards the driver), so it is culled, and the dark lining behind it does not show either. Fix: turn the winding of the glass, which has `.reverse()` on its rings, and check the lining the same way. Keep the texture coordinates right for cockpit's live mirrors. Add one line to test_cars.mjs: every mesh in out.mirrors must face -z. The formula is fine.
2. SHOULD: a hard frontal hit gives rows of even points, like fish scales (img/cars_2_dent_scales.png; studio.dent 30 m/s at 1.4). From the other side and at the rear it does look like metal. The two sine ripples have wavelengths near the grid spacing, so they show as a regular zigzag. Use a longer wave (30 to 50 cm) for the big folds, plus a weaker short one with uneven spacing, and less of it on the nose face.
3. SHOULD: in the chase view the diffuser looks like a comb hanging under the car: eight separate grey teeth with road between them (img/cars_2_game.png, 1 and 5). It is the view he looks at most. Make the strakes darker than the carbon panel, end the inner ones higher, and let the dark diffuser roof or floor be seen behind them so they belong to one part.
4. SHOULD: words are cut through by the new body edges: "Outlap" behind the rear wheel loses its lower half at the hem, "Halden Oil" is cut by the sill, "Norbrook" by the side vent. If liveries' new paint (bb33a8d) lands first and avoids them, nothing to do; look once after merging.
5. SHOULD, small: with a rear wheel off, a black six-sided tongue sticks out behind the arch (last picture of cars_2_mirror_wheeloff.png). It looks like the end of the closing plate under the bumper. Pull it in to the skin.

Checked and fine:
- Real game at Marrow, crash through the physics with splitter and all four wheels off: replay starts whole, state comes back after it, repair puts back every vertex, repaint to another livery and number works.
- Hubs now stay behind when a wheel is off (tried in the studio only).
- Low: 36k triangles, less than main. High: 63k. tools/check full passes: 216 draws, 1.42 ms of script for the GT on this busy machine.
- Bending costs about 6 ms a call at High against 1.5 on main, once warm, on this machine; Low is unchanged. Acceptable, but do not let it grow.
- Not tried: rain, and disposal of the new GT over several car changes.

VERDICT: FIX b5616aa
