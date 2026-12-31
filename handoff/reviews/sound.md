# sound, step 1: gear change logic and ratios (6bfc370)

My tests, yours to rerun (plain node, `<file> <root of a copy>`, run on this commit and on old main):
/tmp/rvsnd/gear1.mjs (ten down pulls, fuzz without a pedal, standstill, launches), gear2.mjs (cases below), top.mjs (top gear).

1. **MUST. A double pull down throws you into neutral at speed, and the up paddle will not get you out.** All three cars. In 2nd, just too fast
   for 1st, two pulls 80 ms apart: the first waits as `wish = 1`, the second asks for `wish - 1 = 0`, and neutral is never "too fast", so it goes in at
   once. Then one pull up asks for 1st, `tooFast(1)` compares with `lastGear` 2 and refuses. GT at 73 mph, formula at 75, club at 45: neutral
   from 0.18 s, up pulls at 0.8 and 1.3 s both refused, engine on the limiter, no drive to the end of the test (2.5 s). Old main: both pulls refused, stays
   in 2nd, up pulls work. In normal play: V10, ten down pulls 70 or 120 ms apart into a hairpin give 4, 3, 2, 0.
   Fix: never let a wish pass over a gear that was refused; paddles give neutral only below about 3 m/s; from neutral while rolling, the up
   paddle picks the lowest gear that is not too fast.
2. **MUST. The engine stalls for someone who has no clutch to press, and stays dead.** game.js:182 sets `manualClutch` when a clutch is bound,
   whether or not a shifter is bound and whatever he is driving with. In the real game (tools/sc/zz_sound_h.mjs in my copy), gearbox H, clutch
   bound, no shifter bound: keyboard and controller both stand on the grid at 0 rpm, engine off, and full throttle for 14 s does nothing. A controller
   has no clutch at all. sup's decision was stalling only with a real H shifter and a clutch pedal. Fix: stall, over-rev and the open clutch need
   `binds.clutch && binds.gear1` and `input.mode === 'wheel'`, checked while driving since he can pick up a pad at any time.
   (Without a clutch bound it is right: 4 minutes of random input per car and mode, engine never off, never NaN, peak 103 % of the limit.)
3. **MUST. The gear change has gone quiet in the engine note.** The cut moved from `thrEff` to `burn`, but audio.js:253 still reads only `thrEff`. Throttle the
   sound sees through a full-power upshift, every 8 ms: GT was 0.94 0.60 0.38 0.24 0.15 0.10 0.27, now 1.00 all the way through. This is the thing he
   asked for, and this commit would land without it. One line: multiply by `car.burn`.
4. SHOULD. V10 seventh is a touch short. Normal wings, Kestrel: it touches the limiter on every lap at s 150 to 300 (190 mph, 180 ms in all),
   because the driven tyres turn about 5 % faster than the road. The plan says it ends just above top speed. Two or three per cent taller would do it.
5. SHOULD. R to 1st, or 1st to 2nd, standing still: revs dive to 30 % of idle (GT) and 52 % (club), because `we` is pulled to a sync speed of 0. Old main did it too,
   but now the sound will follow it. Never pull below idle.
6. SHOULD. The menu text for H-pattern (menu.js:465) should say that with shifter and pedal the engine can stall and be over-revved.

Good, keep: no false upshift in any rhythm, peak under 103 %, idle now sits exactly on idle. Lap times confirmed on my own laps, old to new: GT +0.0 to +0.3 s,
V10 -0.1 to -0.2 s; rain laps the same within 0.1 s, no new spins. The club at grip 0.8 and 0.92 crashes the scripted driver on some laps in old and new alike, so I draw nothing from those.
VERDICT: FIX 6bfc370

# sound, step 1, second look (91237b2)

All three MUSTs and all three SHOULDs are fixed; I reran the old tests, the in-game H-box scenario and a new one (/tmp/rvsnd2/odd.mjs `<root>`).
- Double pull down in 2nd: stays in 2nd, one refusal, the up paddle works at once, all cars. Five up/down flicks at five spacings end in the right gear, or stay put where the lower gear would over-rev.
- Clutch bound without shifter, on keys and on a pad: engine alive, drives away, never stalls. With shifter and pedal: clean up and down changes, stall, restart on the clutch, money shift 4 to 1 refused.
- Cut as the sound sees it (thrEff x burn): GT 0 for the full 50 ms, V10 0.32 to 0.34, club a long fade. V10 seventh never on the limiter, 194 mph.

1. SHOULD (keep for the sound step). While a refused gate is held, `refuse` repeats every 0.35 s without end. Fine as logic, but the sound should play it once or fade it, or it will nag.
VERDICT: PASS 91237b2

# sound, steps 2 and 3: engine voices (9a3d8d1)

Measured with my own code on audio recorded from real Chrome (tools/sc/zz_sound_pcm.mjs, zz_sound_cost.mjs) and in Node (/tmp/rvs3/m/*.mjs, /tmp/rvs3/*.py), old main beside new.

1. **MUST. The V8, and partly the six, is more hiss than engine.** Share of the energy that sits in engine orders at 35 / 60 / 95 % revs, full throttle:
   GT 45 / **30** / 47 %, coupé 70 / **42** / 75 %, V10 84 to 90 %. (Old loops 99 %, too clean the other way.) Inside 80 to 250 Hz, the V8's chest, GT tone against noise is
   0 to -7 dB, so the firing order you built so carefully is heard as gravel or wind. In the Chrome spectrogram (/tmp/rvs3/ch.png) the GT is fog where the V10 has lines.
   Cause found: `hiss`. With hiss 0 the same loops give 96 to 99 %; without jitter and vary nothing changes (46 / 30 / 48 %). It is white noise put in before the pulse
   shape, so it comes out as low rumble. Fix: hiss to about a third, or high-pass it above 1 kHz so it is breath and not rumble. A third, with half the jitter, gives
   GT 82 / 74 / 81, coupé 94 / 83 / 95. Aim for 75 to 90 %. Add this share to your sweep report: order levels alone do not show it.
2. **MUST. The coupé's engine drowns in its own cockpit.** Same Kestrel lap from s 700, 20 s, engine against everything else (wind, road, tyres), dB(A) per half second, median: cockpit
   **-7** (main +2), chase -3 (main 0); below the rest for 55 % of the time. GT 16 and V10 14 in the cockpit are fine, but were 28 and 18. Total loudness matches because
   the noise fills it up. Fix after 1: raise the coupé's cockpit engine and intake (inhale is 0.17 against 0.36 and 0.62), or lower squeal and wind there. Goal: at least +3 median, never worse than main.
3. **MUST. Level 0 costs almost twice what it did.** Same browser, same drive, audio thread, quiet second pass: old 2.4 % of a core, new level 0 4.3 %, new level 2 5.4 to 5.5 % (both cars).
   TEAM.md: level 0 stays as light as today; your plan says the same. Fewer layers saves little, so the cost is in what all levels share. Try at level 0: shorter or mono pipes,
   no 2x oversampling, intake through one or two plain filters instead of a second convolver. Level 2 is fine.
4. SHOULD. Replays: core's new replays (shifts, engine) have just landed on main, so merge now. Then pass `rate` (slow motion 0.25 plays the engine at full pitch), and the limiter: `limiterT: 0` there means it never stutters.
5. SHOULD. The first load of a car blocks for 0.26 to 0.48 s in Chrome here (level 0: 0.07 to 0.12). Fine alone, but keep it inside the loading picture; at 192 kHz sound cards it is 1.7 s (GT, Node), mostly the bangs in pops.js, which grow with the square of the rate.
6. SHOULD. GT order 4 almost vanishes near 3,800 to 4,500 rpm (pipe comb, about 10 dB under its neighbours). Overall level stays even, so it may be character. Look again once the hiss is down.

Good, keep: layers really are in step (dry firing note climbs without a hole at every layer and midpoint, levels 0 and 2). Orders 1.5 and 2.5 in the V8, 2.5 and 5 in the V10. The three cars are
clearly different. Laps -16.6 to -17.7 LUFS, peaks under -3 dB. 2 to 5 kHz: V10 17 % of the energy, worst second 33 %, the others 5 % or less. Limiter 14.2, 39.9, 9.2 a second in Chrome and the same at 30, 60 and 144 fps.
Pause is silent and comes back in step, stall fades to nothing, trackside pass rises and falls cleanly. Random input: no NaN, peak 0.51. The sharp steps my click test finds are pulse fronts under load, no loop seams.
VERDICT: FIX 9a3d8d115374feaa31edcb372a784e1837702b22
