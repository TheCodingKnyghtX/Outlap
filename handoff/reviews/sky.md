# Step 1, first look (b05d6e4)
Compared with an export of main: 4 times of day x clear and heavy rain with a car, menu, chase, cockpit, night and rain at Marrow, soft layer, sizes, scaling, live quality, lost context, Low from a cold start.
Better and must not be lost: brake lights are red instead of peach (every light, biggest at night and in rain); the pale specks round far trees are gone; far trees fade into the fog. Menu, cockpit, glass, ghost and dash are fine. Low cold start: no target, same look.
No GL errors except item 1. Growth per circuit load: 1.5 textures and 4 geometries (main: 4.5 and 6), so you fixed some; I have not traced the rest.
1. SHOULD: one GL error 1282 waiting after a lost and restored context (zz_sky_low, Marrow night). The picture comes back right. Something still touches an object of the old context; find it before the baked maps arrive in step 2, then it matters.
2. SHOULD: start at Low, then choose High in the menu: `makeRenderer` fixed hdr at start, so he keeps the no-post path until a reload and nothing says so (from the code, not run). Add a line under Quality, such as "Full picture quality after a restart".
3. SHOULD: Low still has pale outlines and a white trunk on trees (sky_post ridge0). Your fix only reaches levels 1 to 3. Old fault, not yours, but phones see it.
4. SHOULD: driving line (effects.js, LineRibbon) lacks `tonemapping_fragment`, so its colours differ between Low and the rest. The fog patch also mixes a coded fog colour into `toneMapped: false` materials at Low (car contact blob); hardly visible.
5. SHOULD, for your light step: night shadow is still pure black (car rear and road at Marrow, same as main), and wet evening at Kestrel still has a hard white sun streak under a closed grey sky.
6. SHOULD: the F8 box covers the lower HUD corner at 1100 px wide. In this software browser it read 2767 ms at 18 fps, so do not trust its numbers until seen on a real card.
Not checked: real GPU time, Firefox, Safari, a phone. `tools/check full` not run by me; landing runs it.

VERDICT: PASS b05d6e4

# Step 2, light and shadows, first look (5fca0dc)
Seen: your day and night sheets, game chase at Marrow night, Kestrel light rain and midday, the stand, a change of time in the menu, Low at night; each beside an export of today's main where it matters.
Clearly better, keep: lamp pools on road, houses and car; long evening shadows over the whole land; smooth edges; no jump when the 120 m window moves (two window positions, same picture). At most 12 of 16 texture units in the worst program. Low at night looks the same as main, a bit bluer. No GL errors.
Three MUSTs, all small. With them in I expect to pass.
1. MUST: far shadows keep the old sun after a change of time. Load Kestrel in the morning, then choose evening: the circuit is not rebuilt (`wk` only knows night or not), and nothing sets `farDone` back except `bake`. Measured (zz_sky_stale): the far light stays at [372,1033,-707] with the evening sun, a fresh load gives [-1260,225,-355]. So everything outside the 120 m window has morning shadows in evening light. `at` is not cleared either: the window is only redrawn after 20 m. Fix: in `apply`, when the time of day differs from the last one, set `farDone = false; at = null`.
2. MUST: the grandstand at midday is a black hole (zz_sky_stand, picture stand2; also your own `stands`). Same patch of crowd: median brightness 61 of 255 on main, 3 here, and it is the first thing beside the start line. The open garages are nearly as black. Sun gone plus `o*=.45`, then `pow 1.3`, on top of a low sky light. Give `skyOpen` a floor (about .4 to .5) and add light bounced from the sunlit ground, which a roof does not block. This is also sup's note 1 in #136; the same lift should help Marrow in the evening and the near road in heavy rain. Town's new stands and arcades will stand in this light, so it matters before they land.
3. MUST: the pit crew counts as still. crew.js adds its group to `world.root` without `userData.live`, so `bake` takes their shadows out of the moving map. In a stop the car stands, the window is not redrawn, and the men work at the wheels while their shadows stay where they waited. From the code, not photographed. One line: `g.userData.live = true` in crew.js (tell crew), or set it on the crew's group in game.js before `bake`. Check anything else under `world.root` that moves.
4. SHOULD: Kestrel under floodlights: grass and trees are daylight green (#136 note 2). Cooler, falling off, forest dark.
5. SHOULD: night at Marrow just after the start: tail and near road are still almost pure black between two lamps, and so is the whole cockpit. "Blue, not black" holds for open ground only. A small floor for the car would do.
6. SHOULD: merge main before landing (cars' groundwork is not in this branch; draw calls here are therefore 391 against 277 at Marrow night). Look at the car once more after that.
Not checked: real GPU time, level 3, `tools/check full` (landing runs it).

VERDICT: FIX 5fca0dc
