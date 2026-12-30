# Smoke, dust, spray, sparks: ideas and plan (smoke)

## What is wrong today (from the pictures and the code)
- Each puff is a round fade of one flat grey. No sun side, no shaded side, no evening colour, no fog, no depth sorting.
- Growth is 2.6 to 4.6 m a second, so old puffs are wide, faint discs stacked many layers deep. Costly, and it reads as fog on the lens.
- The puff is cut in a straight line where it meets ground and walls.
- Rain spray is nearly invisible: at 92 mph in heavy rain the picture shows none.
- At most one puff per wheel per frame, by chance. At speed the trail has gaps, and it changes with frame rate.
- Slow motion replays run the smoke at full speed, and crash dust and impact sparks are missing from replays.
- Gravel stones are soft discs. Sparks are round dots.
- The whole buffer (all puffs, alive or not) is uploaded and drawn every frame, even with nothing in the air.

## What I tested this round
A throwaway prototype, not in src: `w/smoke/scratch/bake.mjs`, `look.mjs`, `sim3.mjs`. Picture: `w/smoke/out/shots/look__sheet.png`
(top left today, the other three the lit puffs, same 120 puffs in the same places).
- Technique 1 works: the puffs read as solid, lit by the sun, and turn gold at evening.
- Building the puff shapes in script took 93 to 316 ms over several runs on this machine (first run is the slow end).
- Moving, wake, depth sorting and packing 1600 puffs: 0.05 ms a frame here (1100: 0.04, 260: 0.01).
- Still wrong in the test: puffs in a row look like cotton balls, the plume does not shade itself, and it throws no shadow. Techniques 3, 4 and 5 are for that.
- Not tested: GPU cost on a real card, the half resolution pass, spray. Overdraw figures below are targets, not measurements.

## Techniques

**1. Lit puffs from a baked volume (six-way light).**
- Build: at load, make 8 lumpy 3D density shapes in script. For each pixel store how much light arrives from right, top, front, left, bottom, back, plus opacity and depth. Two 512x256 RGBA textures in one atlas. The shader turns the sun and the sky direction into the puff's own rotated frame and blends the six values. One draw call for all puffs, premultiplied.
- Cost: 2 texture reads per pixel, about 1.4 MB of texture, 0.1 to 0.3 s once at load, about 3 KB of code.
- Level 0: 4 shapes at 64 px, one texture, light and shade worked out at the quad corners.

**2. Soft edges against the world.**
- Build: read sky's linear depth in my shader and fade over a distance tied to puff size. The baked depth bulges the puff, so the join is uneven, not a straight line. Also fade within 1.5 m of the camera.
- Cost: 1 more texture read per pixel. No script time.
- Level 0: no depth. Each puff remembers the ground height where it was born and fades above that. Walls: puffs are pushed along the wall in script, so they rarely cross it. The prototype already uses the ground fade and it looks right.

**3. Break-up and turbulence.**
- Build: a puff does not just fade. Its opacity is eaten away from the thin parts as it ages, using the shared noise texture, and the texture lookup is pushed about by slow noise so it seems to roll. Path wobble comes from a few sine waves in the vertex shader.
- Cost: 1 texture read. No script time.
- Level 0: eating away only, using the puff's own opacity. No extra read.

**4. Emission by distance, sorting and packing.**
- Build: puffs are laid at a fixed spacing along the path the tyre took since the last frame, so no gaps at 180 mph and the same look at 30 or 144 fps. Size, spin, stretch and density vary per puff so a row never looks like beads. Only live puffs are uploaded, sorted far to near.
- Cost: 0.05 ms for 1600 (measured). Nothing uploaded or drawn when the air is clear.
- Level 0: same code, wider spacing, 260 puffs.

**5. A plume that shades itself and the ground.**
- Build: draw the puffs once from the sun into a 256x256 map. Puffs deep inside or under a plume read it and go darker. Sky's shared material code reads it too, so smoke throws a soft shadow on road, walls and car.
- Cost: 1 small draw call, one read per puff corner. Levels 2 and 3 only.
- Fallback: level 1: flat dark blobs on the ground along the sun direction, 1 draw call. Level 0: a darker underside by height only.

**6. Wake and vortices.**
- Build: young puffs within about 12 m behind the car are dragged along, then rolled by two counter-rotating swirls (stronger on the Formula car, upwash in the middle). Lock-up smoke curls round the front tyre and out of the arch. Burnout smoke shoots back and fills the space behind. Wind takes over after about 0.8 s.
- Cost: inside the 0.05 ms above.
- Level 0: same.

**7. Lamp light in smoke and spray.**
- Build: tail, brake, rain light and the two headlight beams are worked out per puff corner: colour, distance fade, cone for the headlights, brighter when looking into the light. Street lamps through sky's lampLight.
- Cost: vertex work only.
- Level 0: tail light only.

**8. Spray as its own look.**
- Build: three layers. Dense low plumes off each tyre, a thinner mist that the wake lifts to roof height and leaves hanging for 2 to 3 s, and fast streaks of water thrown sideways through puddles. Clear in front of the camera, thick behind and in trackside shots, so it never hides the road ahead.
- Cost: the largest overdraw of all. Held by technique 10.
- Level 0: the tyre plumes only.

**9. Sharp things stay sharp.**
- Build: sparks and droplets are thin streaks stretched along their speed, cooling from white-yellow to dark red, bouncing on the ground, at full resolution in the main scene and bright enough (6 to 20) for sky's bloom. Exhaust pops: a short flame shape plus a small puff. Gravel stones, grass clods and glass grains are small tumbling solids, lit like everything else.
- Cost: 2 draw calls, tiny area, about 0.02 ms (estimate).
- Level 0: a third of the number, no bloom, a slightly wider streak.

**10. Overdraw governor, half resolution.**
- Build: soft puffs are drawn at half size (sky's pass). While sorting I add up the screen area of all puffs. Above a limit, new puffs get rarer but denser and the oldest go first. Eight-sided quads trim the empty corners.
- Target limits, in layers over the whole screen at the resolution drawn: 10 at High, 14 at Ultra, 6 at Medium.
- Level 0: no separate pass, limit of 3 layers. Today there is no limit at all.

**Not doing:** trail ribbons (the chase camera looks straight down them, where a ribbon is a thin line; stretched puffs do the job), ray-marched smoke per pixel (too heavy for a phone and for ultrawide), smoke in the car's shadow map (noisy), heat haze (another full-screen read for little; maybe at the end).

## Build order
1. New `Particles`: own scene, script-side motion, sort, pack, governor, `dispose()`. Old calls to `fx.add` keep working.
2. Puff atlas and lit shader with ground fade. Tyre smoke and lock-ups. This alone fixes the crash picture and works before sky's pass exists.
3. Emission by distance, break-up, wake. Grass, gravel and wall dust, engine smoke.
4. Join sky's pass: depth fade, half resolution, sun shadow, air fog, street lamps.
5. Spray, with tail and headlight tint.
6. Sparks, flame, stones, clods.
7. Self-shadow map. Then tune every quality level against the picture and the clock.

Test scenes: lock-up from the side and into the sun, burnout, gravel trap, wall hit at the harbour, heavy rain chase and trackside, night brake lights, all at levels 0 and 2.

## Settled with sky
- I give `fx.scene` (its own THREE.Scene, soft puffs only) and `fx.any` (false when the air is clear).
- Sky gives `post.render(scene, cam, fx)`: scene to HDR with depth, then my scene at half size (maybe 0.75 at Ultra), premultiplied, laid over with clean car edges, before bloom and grade.
- In `U`: uDepth (linear metres, half size, sky = 1e5), uDepthOn, uFxRes, uSunDir, uSunCol, uSkyCol, uGndCol, uFogCol, uFogDen.
- From `LIGHT_GLSL` in sky.js: sunVisible, lampLight (both in my vertex shader), airFog (on colour before premultiply).
- Bloom starts at 1.6. Smoke stays under about 1.2, sparks and flame sit at 6 to 20.
- Level 0 or no post: the game draws the scene, then mine straight on top.
- Smoke shadow map (technique 5): sky said yes, levels 2 and 3. I give `fx.shade(renderer)`, which sky calls before the main pass when fx.any, plus
  uSmokeMap (RGBA8, 256x256: R = total depth of smoke towards the sun, G B A = three slices for the plume's own shade), uSmokeMat, uSmokeOn
  (0 at levels 0 and 1). Sky multiplies the sun by it in every standard material.

## What I need from others
- **sup** (game.js, a few lines, next round):
  a. replays: pass `dt * P.speed` to emitEffects, fx.update and debris.update;
  b. replays: put `impact` events in `rec.ev`, and record engine health and exhaust pops, so dust, sparks and smoke show there;
  c. let me move the crash dust loop from onEvent into particles.js as `emitImpact(G, e, vel)`;
  d. pass the camera to `fx.update(dt, wx, wz, cam)`, call `fx.dispose()` in dropScene, drop the uLight line;
  e. until post exists, draw `fx.scene` after the main scene. tools/studio.js needs the same line.
- **cars**: lamp positions in model space, `out.lamps = { tail: [[x,y,z],...], head: [...], rain: [x,y,z] }`; keep `out.exhaust`; add the lowest rear floor point for sparks.
- **sound**: if pops get a strength, call `G.pop(strength)` so the flame matches the bang.
- **cockpit** asked for the amount of spray at the car: I give `fx.spray` (0 to 1), and keep all puffs at least 1.5 m from the driver's eye.
  Mirror image: draw `fx.scene` on top with uDepthOn = 0, so smoke and spray show in the mirrors. Sorting is for the main view, which is good enough there.
- **crew** asked for a puff when the car drops and sparks at the wheel gun: I export `emitCue(G, name, x, y, z)`, called from the crew's cues.
- **town**: nothing now. Walls come from the track data I already have.
