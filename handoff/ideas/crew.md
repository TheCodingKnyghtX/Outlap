# Pit crew: ideas (round one)

## What is wrong today
- Figures are 5 boxes and a ball, with stick arms fixed straight out. They slide instead of walking, and "work" by squashing to 62 % height.
- They work around the painted box, not the car. You may stop up to 2.2 m long and 2.0 m wide of centre, so they often work on thin air
  (you can see it in the baseline picture: the wheel men are not at the wheels).
- The car never moves, no wheel ever comes off, all four "new tyres" are plain black drums. The wheel gun sound runs on a timer, not on the action.
- Bugs found while reading: crew suits keep the OLD livery if you change paint without changing circuit (crew is built only when the scene is
  rebuilt); in a replay the crew stays frozen in whatever pose it last had, because `crew.update` only runs in `drive()`.
- Cost now: 18 meshes, 24 draw calls with shadows.

## Test already run (tools/sc/crew_proto.mjs in w/crew, throwaway, no source touched)
Nine lofted figures with 144 bones in ONE skinned mesh: +2 draw calls in all (one drawn, one shadow), 19.3k triangles, 0.05 ms of script to pose
everybody. Even this rough version reads as people in race suits at pit distance. To fix from the picture: limbs a bit thin, colour bands blur
where rings are shared, hands need a real grip, suit is too smooth ("morph suit") and needs collar, cuffs, folds and print.

## Ideas

1. **One skinned crew, lofted bodies.** 1.70 to 1.86 m people, slightly heroic: helmet about 8 % large, broad shoulders, big gloves and boots so poses
   read from the chase camera. Four builds (tall, stocky, short, broad) and three heads: full-face helmet (tyre crew), open helmet with goggles and
   balaclava (fuel), cap and headset (crew chief).
   *Build:* squarish ring lofts along a 16-bone skeleton, two weights per vertex, every person merged into one SkinnedMesh with one shared bone
   texture. *Cost:* 1 draw + 1 shadow for everybody, about 2.6k triangles each (1.0k at level 0).

2. **Race suits in the livery.** Base colour suit, accent yoke, sleeve stripe and knee panel, third colour piping; belt, collar, shoulder straps,
   cuffs, boots with pale soles, knee pads for the wheel men. "Outlap" on the back, small Halden Oil and Norbrook on the chest, position number on the
   helmet. Reflective tape at ankle and upper arm that lights up at night.
   *Build:* crisp seams by doubled rings, folds pushed into the rings at waist, elbow and knee, one small canvas atlas (512) for print, one
   per-vertex "roughness, metal, glow" attribute so cloth, helmet gloss, visor, steel and lamps share a single material. *Cost:* 0 extra draws, 1 texture.

3. **Real movement.** Pose library (wait, ready crouch, kneel at wheel, pull, carry, lift on, jack down/up, plug fuel, hold board, wipe, cheer...)
   blended with overshoot, two-bone IK so hands stay on the gun, wheel, handle or pole and feet stay planted, a run cycle driven by distance covered
   (no sliding), breathing, weight shifts, and heads that follow the car. *Build:* plain math on preallocated arrays, no clips, no allocation; frozen
   when the box is out of range. *Cost:* 0 draws, about 0.1 to 0.15 ms only near the box.

4. **A stop you can follow, and different for each car.** Fitted to the real numbers in `serviceTimes`, choreographed backwards from `P.total` so
   everybody is clear before release. No change to stop length.
   - *Formula (2.6 s):* 12 people. Front and rear jacks, a gun and a wheel carrier at each corner, all at once. Fuel hose on during the tyres.
   - *GT (9 s):* 7 people. Air lance in, the car rises with a hiss on its own jacks, two gunners and two carriers do one side, sprint round, do the
     other. Then fuel, with the extinguisher held ready and the windscreen wiped (you see that from the cockpit).
   - *Club (14 s):* 5 people. Trolley jack lifts one side, then the other, so the car leans. Friendlier, scruffier, sleeves rolled.
   *Cost:* 0 extra draws.

5. **Wheels that come off, car that lifts.** Nut off, old wheel pulled and rolled to the wall, new one with the ORDERED compound's band pushed on, nut
   on, thumbs up. Car rises 7 to 9 cm, wheels droop, small bounce when it drops; you feel it in the cockpit view.
   *Build:* loose wheels are baked from `wheelMesh()` itself (so they always match the cars helper's design) into one InstancedMesh of 8; the car's own
   wheel hides while its hub is bare. The fitted loose wheel stands in until the `newTyres` event, so the colour never jumps.
   *Cost:* 1 draw + 1 shadow, about 12k triangles.

6. **Anticipation and reaction.** Car enters the lane: chief looks up, points, crew jogs from the garage wall to their marks and crouches; chief
   shows the board where to stop, waves you forward, or waves you back if you overshoot. Penalty being served: everyone stands with hands off, chief
   taps his wrist. After release: jump clear, watch the car go, fist bump, one drops to hands on knees; a fumbled nut now and then (looks only, never
   costs time). Anybody within 1.2 m of a moving car hops out of the way, so you never drive through a person. *Cost:* 0.

7. **Lollipop and release light.** Chief stands beside the nose on the garage side, board held across in front of you: "STOP" face while working,
   turns to "1st GEAR" for the last second, lifts to go. A red, amber and green lamp on the gantry says the same, readable from chase and cockpit.
   *Build:* board and lamps are parts of the crew mesh on their own bones, lamp glow through the glow attribute. *Cost:* 0 extra draws.

8. **A box that looks used.** Slim overhead arm from the garage at 3.1 m with lamps and gun hoses hanging down; tyre rack with the fresh set and its
   compound bands; jack, tool cart, nitrogen bottles, fuel tower with sight tube that drains as litres go in, extinguisher, floor mat, chalk marks.
   Hoses are flexible: 5 bones each, solved as a sagging curve from arm to gun. *Build:* one merged static mesh, same material. *Cost:* 1 draw + 1
   shadow, about 9k triangles (3k at level 0, no arm).

9. **Repairs and damage you can read.** If the front wing is gone, two people bring a new one and offer it up; bodywork damage gets tape and a mallet;
   steaming engine gets the extinguisher man first. *Build:* new poses and a stand-in nose or wing cloned from `model.parts`. *Cost:* 1 to 2 draws, only
   during such a stop.

10. **Cues by event, and the same people elsewhere.** The crew emits cues the moment something happens (gun on, nut tight, jack up, jack drop, fuel
    on, fuel off, shout "go") for sound, dust and rumble. And the figure kit is exported, so marshals at the posts, neighbours in other pit boxes or
    people on the quay all look like they belong to the same game. *Cost:* static groups are 1 draw each, about 1k triangles a person.

**Total:** about 6 to 8 draw calls with shadows (24 today), 50k triangles drawn plus the same again in shadow at High, about 12k at level 0 (6 people).

## Plan, in build order
1. Figure kit: bodies, suits, heads, gloves, single material, livery colours, print. Judge in the studio, close and at pit distance. (ideas 1, 2)
2. Skeleton driver: poses, blending, hand and foot IK, run cycle, look-at. (3)
3. Work around the real car pose; wheels off and on, lift, guns and hoses, formula timeline first (hardest), then GT, then club. (4, 5)
4. Chief, board, release light, arriving, leaving, dodging, penalty. (6, 7)
5. Box equipment and the overhead arm. (8)
6. Cues to sound and smoke, replay support, level 0 version, disposal, speed check. (10)
7. If time allows: damage repairs (9), neighbours and marshals with the town helper (10).

A complete, better-looking stop exists after step 3; everything later adds character. Steps 1 to 6 are the promise, 7 is extra.

Rules I set myself: nobody taller than a crouch in the wedge directly behind the car (the chase camera sits 5.3 m back at 1.55 m), nobody in front of
the nose at release, nothing of mine lower than 3 m over the lane.

## What I need from others
- **sup (game.js, about 10 lines):**
  - `crew.update(dt, S.pit, c, model)` with the car and the model, still after `pose()` and before `view()`. I then raise `model.root`, droop the
    wheels and hide or show `model.wheels[i]` myself, and put everything back if a stop is cut short. Physics stays untouched.
  - Cockpit view: the eye POSITION already follows `model.root`, so the lift is felt for free. Its DIRECTION comes from the physics car (`this.q1`), so
    the coupe leaning on its trolley jack only shows if `view()` takes the direction from `model.root.quaternion` in the inside views. One line.
  - Build the crew before `sky.bake(world)` and with its group visible, so the box equipment lands in sky's static shadow map.
  - Call `crew.dress(livery, spec, number)` whenever the car or paint changes (fixes the old-suit bug).
  - Read `crew.cues` each frame ({ name, i, x, y, z }) and hand them to `sound.pit` and smoke's `emitCue`; this replaces the timed `gun:` flag.
  - Replays: record pit state and `P.t` (2 more floats per frame) and call `crew.update` in `playReplay`. Otherwise I hide the crew in replays.
- **cars:** when a wheel is hidden, leave a hub, disc and caliper on the car. Keep `wheelMesh(...)` exported. Give each car `out.pit = { fuel: [x,y,z],
  jackF: z, jackR: z, air: [x,y,z] }`; I use guesses from `spec.dims` until then.
- **liveries (agreed):** every design carries `base`, `a`, `b`, `suit` and `glove`; I read those.
- **cockpit (agreed):** they build the shared helmet and gloves first in `src/render/skin.js` (`helmetGeo(level)`, `skin(capsules, ...)`). I start
  with my prototype helmet and swap theirs in when it is merged. In return I export a seated driver body from my kit for the outside view.
- **town (agreed):** 4.5 m of apron stays clear and 3.4 m high, garage door open, their rooms line up with the boxes. They want my figures for
  marshals and neighbours, so the kit exports a posed static figure: `figureGeo(livery, pose, level)`. Tyre racks and tool walls inside the garage are
  theirs; I keep only what stands outside, so there are not two of everything.
- **sound:** `sound.pit(name, i)` for: `gun` (loosen or tighten), `nut`, `jackUp` (air hiss for the GT), `jackDrop`, `fuelOn`, `fuelOff`, `board`, `go`.
- **smoke (agreed):** `emitCue(G, name, x, y, z)` from particles.js for the puff when the car drops and sparks at the gun.
- **sky (agreed):** two lamps at the hose arm go into `ctx.lamps` (reach 7, power 0.6, '#eaf2ff') and are baked, so the box is lit at night with no real
  light. My lamp glow is 6 to 10. The crew and loose wheels are the only casters drawn every frame (2 meshes, `userData.live = true`); the
  equipment stands still and goes into the static map.

## Open question
Should a stop be allowed to look different from what the timer says? My answer is no: fumbles are looks only, and stop times stay as they are.
