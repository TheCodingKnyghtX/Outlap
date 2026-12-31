# Code review: what the player would notice

Reviewed at commit ac3f5e7. No source file was changed. Test scripts are in `/home/claude/team/w/review/tools/rv/` (node)
and `tools/sc/rv_bugs.mjs`, `rv_mem.mjs` (whole game).

How to read the evidence:
- **Game**: seen in the running game through the screenshot service. **Node**: the real sim, input or scenery code run in node.
- **Read**: found by reading only, not reproduced.
- Times are from this 2-core machine. The player's PC is faster, so trust the ratios more than the milliseconds.
- I could not measure loading in a real browser, draw calls including the shadow pass, graphics context loss or stuck touch
  pedals: the screenshot service was down from 04:55 (a scenario of mine crashed it). See "Not checked".

Result of general stress: 187 random 40-second drives (both circuits, all cars, five weathers, 1 ms and 2 ms steps, resets,
wrong gears, random pit orders) gave no NaN, no car outside the walls and no impossible speed.

## Must fix

1. **Wheel and pedals go dead after any keyboard key on a fast screen.** `src/input.js:81` and `:156`. Owner: sup.
   Any key pressed while driving (C for camera, Esc to pause) switches to keyboard mode. The wheel only takes over again if it
   turns more than 0.004 or the throttle moves more than 0.05 *in one frame*, so the faster the screen, the harder it is.
   Node, 540 degree wheel, long corner with 79 deg/s corrections: 60 Hz loses nothing. 144 Hz ignores wheel and pedals for all
   10 of the next 10 s, and the same after Esc, resume and a normal 0.45 s throttle press. A quick turn (over about 155 deg/s) ends it.
   Fix: switch to keys only for driving keys (throttle, brake, left, right, hand), and compare the wheel with its position when
   the mode was lost, not with the last frame. Test: `tools/rv/wheelkey.mjs`.

2. **Full brakes on the racing side of the pit wall.** `src/sim/session.js:119`. Owner: sup.
   "In the pit lane" only means 1.2 m past the white line, and the pit wall stands 2.7 m past it. Running wide along the wall
   switches on the limiter, brakes the car, voids the lap and adds a 5 s penalty.
   Node, both circuits, centre of the car 1.3 m past the line, full throttle from 60 m/s: 50 m/s after half a second, brake 1.00,
   events pitIn and speeding. At 1.0 m past the line it drives on normally.
   Fix, tested: `lane` is false while `s` is inside `t.islands[0]` and `side < Math.abs(island.d0)`.

3. **Changing the gearbox while paused breaks the car.** `src/game.js:177-186` and `:540-575`. Owner: sup.
   Paddles read the live setting, the automatic reads a copy made at the start of the run.
   Game: manual to automatic, resume, 4 s flat out: still in gear 1, on the limiter at 8,086 rpm, and nothing can shift it.
   Automatic to manual: the automatic keeps shifting (gear 3, `autoGear` still true).
   Fix: update `aids.autoGear`, `autoReverse`, `hpattern`, `manualClutch` in `app.resume()` (also `car.opt`).

4. **"Wheel rotation" and "Steering curve" do nothing until a restart.** `src/game.js:184`, `:186`. Owner: sup.
   Same cause as 3. Game: 540 to 1080 degrees while paused leaves the front wheels at 4.43 degrees for the same input.
   The force feedback end stop (`:477`) does use the new value, so the two disagree. The page has no note about restarting.
   Fix: same place as 3.

5. **Quick double downshift counts as an upshift and skips the over-rev guard.** `src/sim/car.js:327-348`. Owner: sound
   (found it too, board #58). While a shift runs, `gear` is 0, so the guard and `shiftUp` are both wrong.
   Node, GT at 60 m/s, four presses 40 ms apart: 5th to 1st, none refused, 14,970 rpm (limit 8,050). At 400 ms: refused correctly.
   Fix: use `this.gear || this.shiftFrom` in both tests.

6. **"Back to track" in a pit entry or exit throws the car out of a wall.** `src/sim/session.js:77`. Owner: sup.
   It places the car at the full lane offset, but the lane is still tapering there.
   Node, tapers sampled every 5 m: 4 bad places at Kestrel (up to 83 g), 6 at Marrow (up to 171 g).
   Fix, tested in 370 places with all cars, 0 impacts: `inPit ? t.pit.center[c.loc.i] : ...`.

7. **Stopping 2.2 to 5 m past the box, automatic cars cannot reverse.** `src/sim/session.js:106`. Owner: sup.
   Node: holding the brake for 5 s never selects reverse. The way out is to drive further on first, which nobody will guess.
   Fix, tested: block reverse only when `dist > -2.2 && dist < 5`.

8. **Beating your best on the first timed lap shows "+0.00".** `src/main.js:305-309`. Owner: sup.
   The ghost is replaced before the board compares with it. Game: 1:38.33 against a 1:33.53 reference shows "+0.00 New personal best".
   Fix: keep the old reference time on the lap in `finishLap()` before `setGhost()`, and use that.

9. **Repaired parts are missing again in the replay.** `src/game.js:647`, `:653`, `:921`. Owner: sup.
   Detach and dent events are recorded, repair, new tyres and reset are not.
   Game: rear wing lost, repaired, replay started 60 s later: wing gone. Fix: record those three and apply them in order.

10. **"Keep these" tyres with a lost wheel.** `src/sim/session.js:168-190`, `src/game.js:647`. Owner: sup.
    Two results. If the hub was bent, the repair gives the wheel back in the physics but it is never drawn again (Node for the
    physics; Read for the drawing). If not, the car leaves the box on three wheels (Game).
    Fix: count a missing wheel as repair work, and restore `wheels[i].visible` in the `repaired` case.

## Worth doing

| # | what | where, owner | evidence and fix |
|---|------|--------------|------------------|
| 11 | Uneven motion on fast screens: each frame moves a whole number of 1 ms steps | game.js:445-448, 491, sup | Node: at 144 Hz a frame covers 86 to 101 % of the true distance, at 240 Hz 96 to 120 %. Draw the car and camera at `pos + vel * acc` |
| 12 | Resolution drops for nothing on 30 Hz screens or phones in low power mode, and never recovers on 50 Hz | game.js:376-388, sup | Game: 30 Hz falls to 0.55 in 20 s without one missed frame; 50 Hz stays at 0.76 after 60 s. If a drop does not raise fps by about 8 %, undo it and stop trying |
| 13 | Graphics memory kept after a circuit, day/night or quality change | game.js:116-130, sup; sky.js | Game, Medium: each round trip adds 11 or 12 geometries and 8 textures, and the old 2048 shadow map is still allocated. By format that map is 32 MB (128 MB on Ultra); calculated, not measured. Dispose the whole scene, `sun.dispose()`, `pm.dispose()` and the ghost material |
| 14 | Smaller leaks: driving line per restart, 13 geometries per run with both wings lost, shadow blob per paint change | game.js:229-240; effects.js Debris; carmesh.js:643-658 (cars) | Game: 5 restarts +5 geometries, 5 crash runs +70, 3 paint changes +3 textures. Dispose the ribbon, cloned debris and the blob |
| 15 | Every lap keeps its full recording | timing.js `finish`, sup | Node: 0.46 MB a lap, about 50 MB in a three-hour session. Drop `frames` for laps that are not the best |
| 16 | A default pit stop adds no fuel | session.js:34, game.js:218, sup | Node: stopped in the box with an empty tank, served, still empty, engine dead. Default to enough for a few laps when low |
| 17 | Speeding counter carries over between visits | session.js:123-127, sup | Node: first visit flagged after 150 ms, second after 1 ms. Reset `P.speeding` on leaving |
| 18 | Starting a lap with all four wheels off is not punished | timing.js `begin`, sup | Node: the old lap is void, the new one counts while still off the road 80 m later. Set `off = false` in `begin()` |
| 19 | On a "Drying" track your own dry ghost is not shown | game.js:244-248, sup | Node: laps from the second on are saved as dry, the ghost is looked up as wet. Choose by water on the road only |
| 20 | New tyres without repair leave a wheel that falls off at the next touch | session.js:216-223, sup | Node: stored hits 0.5 against a limit of 0.42. Reset `w.hits` when a lost wheel is refitted |
| 21 | Pause button on a wheel pauses but cannot resume | main.js:373, sup | Read. Accept `input.padHit.has('pause')` while paused |
| 22 | Force feedback must be connected by hand after every page load | menu.js:641, sup | Read: nothing calls `connect(false)`, which needs no prompt for a wheel already allowed. Call it on Go to track |
| 23 | Esc in full screen leaves full screen without pausing | main.js, sup | Read, usual browser behaviour. Pause on `fullscreenchange` when full screen ends |
| 24 | Go within 60 ms of a menu change can leave the game in menu state with no menu | main.js:135-155, sup | Read. `clearTimeout(this.pt)` in `go()` |
| 25 | Live gap reads about 0.01 s too good | timing.js `ghostTrace`, sup | Node: a lap against its own ghost averages -8.5 ms, worst -19. Interpolate the crossing time |

## Leave alone

- **Physics speed.** 14 to 20 microseconds a step, about 0.25 to 0.35 ms per 60 Hz frame here. Even halved, nobody would see it.
- **Skid, particle, sky, crew, town and sound internals.** They are being replaced.
- **Weather gusts** (weather.js:74) average out to almost nothing at 1 ms steps. Read only; not noticeable, and a fix moves lap times.
- **Wheel forces after clicking another window** (main.js:486): stopped for one frame, then sent again. Fine for two screens.
- **Storage refused or full, sandboxed frame, missing gamepad or HID access:** all have a fallback in the code (Read).

## Not checked

- Loading time in a browser, including shader compilation. Scenario ready: `tools/sc/rv_load.mjs`.
- Draw calls with the shadow pass, from the real renderer. Scenario ready: `tools/sc/rv_draw.mjs`.
- Lost graphics context (driver reset, phone in the background) and a throttle left "held" when a phone player lifts the finger
  while paused. Scenario ready: `tools/sc/rv_ctx.mjs`. For **sky**: nothing in the code handles `webglcontextrestored`, and baked
  light maps, static shadows and the sky dome would come back empty, so plan a rebake there.

## Best three optimisations for the effort

1. **Merge the painted road marks** (world.js:674 `flat`, sup). Grid boxes and pit bays are 160 separate meshes at Kestrel and 144 at
   Marrow, with 3 materials. In view on the way to the line they are 159 of 293 scenery draw calls at Kestrel and 131 of 281 at Marrow
   (Node, same visibility test as three.js, ultrawide view, no shadow pass). Merged: about 3. About 15 lines with the existing `merge()`.
2. **Build each circuit once, and faster** (track.js, game.js:84, menu.js:113, sup). The menu builds both circuits, then the game builds the
   chosen one again: about 294 + 207 + 294 ms at start here. Sharing one cached copy saves the last 294 ms, and every later circuit change.
   Removing the modulo from three hot loops cuts 294 to 145 ms and 207 to 118 ms with bit-identical results
   (`tools/rv/track_fast.mjs`). Together about 795 to 263 ms.
3. **Merge the ghost car** (game.js:281-306, sup, with cars' `ghost: true` option). It is 97 draw calls for the GT, 84 coupe, 75 formula, all with
   one material. Body plus four wheels is 5. This helps whenever the ghost is on screen.
