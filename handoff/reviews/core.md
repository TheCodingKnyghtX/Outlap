# core, step 1: must-fix list (c2f495a)

What I ran, in r/core: `test_core.mjs` 70 of 70 pass; the same file on main's sources gives 50 FAILED, so those tests do bite (every fix in input.js and
session.js is covered). `core_bugs.mjs` 12 of 12 pass on yours. I could NOT confirm that those 12 fail on main: the screenshot service hung twice.
`quick.mjs` all pass. rv/fuzz: 123 random drives, clean. The in-game part of `check full` has not run for me on this commit (same service trouble).

Own attacks (tools/sc/zz_core_odd.mjs, whole game), all behaved: pause and gearbox change inside a stop; replay from the middle of a stop, then finishing
the stop; leaving for the menu in mid-crash with Esc on the way, then another car and circuit; C and Esc in a replay; wheel unplugged while turning,
plugged back, C and P pressed; tab hidden while driving and in a replay; restart after damage. Pit wall swept every 10 m at five distances: no brake
and no pitIn beside the wall at either circuit. Reversing into the box after overshooting by 2.6 to 8 m works for all cars with 0.2 s reactions.

1. SHOULD. Stopped level with the box but still in the driving lane (4.7 m to the side), an automatic car gets neither service nor reverse: held brake 3 s,
   state none, gear stays 1, all cars, both circuits (zz_core_box.mjs). It is the sideways version of bug 7. Fix: `noRev` only when `Math.abs(P.latErr) < 2` too.
2. SHOULD. `resetReplay` reads `m.parts[e.part].visible` without a guard, while `detach()` guards the same lookup. cars is rebuilding the bodywork now; a
   part that is missing on one car would then stop the replay with an error. `const q = ...; if (q) q.visible = false`.
3. SHOULD, before you land: run `tools/check full` once and read that the smoke lines are there. It prints CHECK PASSED even when the screenshot service did
   not answer (I got exactly that), so a pass alone proves nothing today. I am telling sup, the tool is theirs.

Keep: mode lost and won by position and not by frame; the settings going through one `controls()`; comments that say why.

VERDICT: PASS c2f495a

# core, step 2: replays that carry the whole car, real peak impact force (f3ed23c)

What I ran: `test_core.mjs` and `test_replay.mjs` all pass, also on a trial merge with today's main (cars' groundwork in; merges without conflict).
The old MUST is fixed: `order.mjs` gives 0 of 12 at 60, 144, 30 and 20 Hz, normal and slow. New fuzz, 24 random drives (3 cars, 2 circuits, dry and heavy rain,
crashes, resets, a stop with new tyres and repair), replay against live every 0.1 s: worst position 3 cm, compound never wrong, lost wheels and wings right
except 1 sample at the moment of change, pit state off by 1 to 4 samples per drive around its changes. Recorder cost 0.19 microseconds a step.
In the game, on the merged copy (Marrow, 96 mph into the wall): live and replay give the same impacts, 19.5, 32.4, 20.7, 43.5 g; "32 g impact" now
appears, with sparks, debris and dust in all three pictures. No errors, driving on afterwards works.
Not run: `tools/check full` (landing runs it) and a stop with the new crew. The pit stop pictures I looked at are your scenario's from yesterday, same commit.

1. SHOULD, before sound lands. The stand-in car has no `finalD`. sound's branch does `if (car.finalD) this.drive.update(...)` (w/sound src/audio.js:169), so the
   gearbox and transmission sound would be silent in every replay. It is the only field of the live car that sound, smoke, crew or cockpit read today
   and the stand-in lacks (compared by script). Fix: remember `c.finalD` in the recorder and put it on `P.car`.
2. SHOULD. Recorded pops show no flame in the replay: 1 pop event came back, 0 particles added. `emitPop` returns when the state is not 'drive', and smoke's new
   version does too unless it gets a velocity as 4th argument. Fix: `emitPop(this, e.s, e.pipe, c.vel)`; it then works as soon as smoke lands.
   Until sound lands, bangs in a replay are still random ones made by audio.js, not the recorded ones. When sound merges, keep YOUR `pop()` in game.js: theirs does not record.
3. SHOULD. `showWheel` is on main now, but game.js still sets `wheels[i].visible` in six places, so a lost wheel takes hub, disc and caliper with it and leaves
   an empty arch. You promised cars this switch (#104) and they leave it to you (#125). `detach()` must then test `userData.spin.visible`.
4. SHOULD, small, by reading only. After `stopReplay()` `this.rl` still points at the replay's place, and `after()` uses it while paused: the shadow under the car is judged by the
   ground height somewhere else and can vanish behind the pause menu. Fix: `this.rl = c.loc` in `stopReplay()`.
5. SHOULD, with sky (effects.js `chip`). Real forces make the debris visible for the first time, and from the chase camera it is flat squares and
   rectangles in three plain colours, like confetti (crash_replay_chase). Three or four torn, slightly bent shapes instead of one box would do.

Keep: events stamped at their own step, one `onEvent` for live and replay, damage remembered when old events are dropped, the peak-force event that stays quiet on a steady scrape.

VERDICT: PASS f3ed23c
