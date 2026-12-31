# Sound, gearing and gear changes: ideas and plan

## What I measured today
I ran the shipped `Sound` class in an offline audio context, fed with 25 s of a real Kestrel lap per car, and ran laps with changed
ratios. No source was changed. Scratch scripts and pictures: `/tmp/snd` (spectrograms of today: `/tmp/snd/now.png`).

| finding | number | what it sounds or feels like |
|---|---|---|
| Neighbouring engine loops are not in step with each other | firing note swings **14 dB (V8), 23 dB (V10), 15 dB (six)** depending on chance, measured halfway between two loops | the engine goes hollow or loud at random between two loops |
| The six has one exhaust group in the code | orders 1.5 and 4.5 are 25 dB or more down | a clean buzz, no howl or rasp |
| Limiter is the same on all cars | 17, 19 and 15 cuts per second | no character |
| Gear whine follows wheel speed only | same pitch in every gear | reads as an electric hum, not a gearbox |
| V10 first gear reaches **93 mph** (150 km/h) at the limiter | 25 of 76 s at Kestrel and 30 of 68 s at Marrow in first; 7th never used | see the gearing table. (The brief says 82 mph; I measure 93, auto box shifts at 91) |
| **Bug:** a second downshift while the first is running counts as an upshift | GT pushed to **10,037 rpm** (limit 8,050), no blip | fast double downshifts on the paddles |
| **Same bug with an H shifter**, because the lever passes neutral | every downshift: no blip, no over-rev guard | 3.2 coupé went to 9,450 rpm |
| V10 traction control swings the throttle 2 to 96 %, about 3 times a second | revs wobble up to 9 % out of slow corners | a surging "wow-wow" |
| Loudness | GT -17.9, V10 -15.1, coupé -17.9 LUFS | V10 3 dB louder than the rest |
| Cost | audio thread 3.5 % of a core here, 0.03 ms a frame of script | plenty of room |

Two limits for the design:
- **AudioWorklet is out.** Loading one from a blob fails when the game is opened as a file. Everything uses built-in nodes.
- **Loops can be kept in step.** Same number of engine cycles in every loop, same start, every loop steered every frame even when
  silent. After two minutes of random revs the error was still -84 dB. That fixes the 14 to 23 dB swings.

## Ideas
Cost is % of one core of this slow machine, on the audio thread, not the game's.

**1. One engine, two pipes, real firing order (all cars).** Loops hold only the dry exhaust pulses, one channel per bank or header.
The pipes are live fixed filters after that, so resonances stay put while the revs move, as in a real exhaust; today they slide with
pitch. Theory I will hold it to, one pipe alone:

| car | gaps between pulses in one pipe | what must stand out | firing note at the limiter |
|---|---|---|---|
| V8, crossplane | 180, 90, 180, 270 degrees | orders **1.5 and 2.5** (-4 dB), 0.5 and 3.5 (-11 dB), nothing at 1, 2, 3 | order 4, 537 Hz |
| V10 | even 144 degrees | order **2.5** under the main note, then 7.5 | order 5, 1,558 Hz |
| Straight six | even 240 degrees, two groups of three | orders **1.5 and 4.5** beside 3, 6, 9 | order 3, 400 Hz |

If both pipes were equal the half orders would cancel, so pipe difference is the "burble" control.
- *Build:* 5 rev layers x power and overrun, stereo loops; splitter; per pipe a short delay, 5 filters, one soft clipper. *Cost:* about 2.5 %.

**2. Three voices.**
- *V8:* deep and uneven, chest at 90 to 200 Hz, bark at 800, lumpy idle with each cylinder a little different. Hardens above 6,000.
- *V10:* thin and hollow low down, then the scream: order 5 and 10 with order 2.5 as a growl below. A narrow resonance near 1,500 Hz makes the
  last 2,000 rpm bloom. Very even pulses (jitter under 1 %), so it sings rather than buzzes.
- *Six:* smooth hum to 4,000, howl from 5,000 as the intake comes in, metallic rasp (orders 6 to 12) on top near 7,800.
- *Build:* data per car for idea 1. *Cost:* none extra.

**3. Intake against exhaust.** A second path from the same pulses through intake filters, opened by throttle. Six: six trumpets, strongest at
380 and 900 Hz, the main sound in its cabin. V10: airbox honk right behind the helmet. V8: a low gulp. Lift off and it shuts in 40 ms, which is
what makes throttle feel connected. *Build:* 4 filters, one gain, a little noise shaped by the pulses. *Cost:* 0.4 %.

**4. Load and overrun.** Power: fat pulses, more clipping, open top end. Overrun: thin uneven pulses, 6 to 9 dB quieter, gearbox and axle come forward.
Part throttle sits between, driven by engine torque (`car.torque`) and not by the pedal. Traction control becomes a quick misfire stutter.
*Build:* the two loop sets, a steered low-pass. *Cost:* 0.2 %.

**5. Pops with a reason.** Fuel builds up on a sharp lift above 60 % revs and burns off as separate bangs: V8 3 to 7 deep ones, alternating pipes;
V10 a crackle of 8 to 15 small ones plus one crack per upshift; six 1 to 3 soft ones, only when hot. Each has a strength, passed on so the flame
matches. *Build:* 3 short pre-made bangs per car, played through the pipe filters. *Cost:* 0.05 % each while sounding.

**6. Gearbox whine you can tell the gear by.** Each gear gets real tooth counts (table below). Pitch = shaft speed x teeth, so it climbs with revs and
**steps up a note at every upshift while the engine drops**. Loud with torque, softer and rougher on overrun. GT: straight-cut, always there in the
cockpit. V10: higher and thinner. Coupé: helical, nearly silent, except **reverse, which is straight-cut and whines like every old road car**.
*Build:* one looped buffer per gear, one turn of the gear with small tooth errors (gives the true sidebands). Two voices, one filter. *Cost:* 0.2 %.

**7. The gear change itself, three different events.**
- *GT:* air hiss, ignition cut you hear as a hole, hard **dog-ring clack** (three metal rings at 1.4, 2.3 and 3.6 kHz, 25 ms, plus a 130 Hz casing thump),
  crack from the pipes as it relights. Down: a blip bark, then the clack.
- *V10:* no hole. A 15 ms dip, dry tick, and a **thump** through the car as the revs drop. Down: three or four fast barks.
- *Coupé:* a sequence in time with the lever: clutch, click out of gear, gate knock, synchro rub (noise sliding with the speed difference), clunk in, bite. A rushed one crunches.
- *Build:* short strikes made once at load, 3 variants each, pitch varied 2 %. *Cost:* 0.05 % each.

**8. Limiter, idle, launch and starter.** V8: 14 hard cuts a second, revs drop 200, unburnt bangs. V10: 40 light cuts, a "brrrap" on one note. Coupé: 9 soft
cuts, head-nodding. Idle: V8 lumpy, V10 nervous blips, six calm. Launch: GT sintered clutch **chatters at about 15 Hz while slipping**. Pit stop: GT and
coupé switch off for fuel, then starter whirr, first uneven firings, catch. V10 keeps running. *Build:* mostly physics numbers, chatter is a slow wobble on gain and pitch,
starter is one loop. *Cost:* about 0.1 %.

**9. Driveline you feel.** Snap on or off the throttle and slack is taken up: a dull knock and a 7 Hz (coupé) or 13 Hz (GT) wobble that dies in 0.3 s. Axle
hum from the final drive (coupé audible around 60 mph on overrun), and **differential plates that groan and click** in tight hairpins when the rear wheels turn at
different speeds. *Build:* a tiny spring model in the sound code only, so it cannot change lap times; one oscillator, one noise burst. *Cost:* 0.15 %.

**10. Where your ears are.** Cockpit GT and coupé: low-pass, a cabin boom near 80 Hz, gearbox louder. V10: helmet, intake behind the head, wind. Chase and bonnet: exhaust or intake
leading. Trackside: distance, **pitch drop as it passes**, front sounds different from rear. *Build:* four mix presets that glide in 0.1 s, pitch factor from
camera speed on all loops. *Cost:* 0.3 %.

**11. The town answers back.** Echo from the real wall on each side: delay = twice the distance / speed of sound, louder the closer the wall, so Marrow rattles and
Kestrel is open. Under the footbridge and the stone gate a short hard bloom, about 0.15 s at speed. *Build:* two delays with filters, one 0.4 s reverb, wall
distances already in `track.wallL/wallR`. *Cost:* 1.2 %, off at level 0.

**12. Pit by event.** `sound.pit(name, i)` as crew asked: `gun` (air motor rising, then hammering at 22 a second, slowing as the nut bites), `nut`, `jackUp` (long
hiss on the GT, clicks on the trolley jack), `jackDrop` (tyre slap and spring creak), `fuelOn`, `fuelOff`, `board`, `go`. *Cost:* 0.1 % while in the box.

**Sum:** about 7 to 8 % of a core here at High (3.5 today), under 0.06 ms a frame of script, under 0.4 s at load. Level 0: no echo, 4 rev layers, at or
below today's cost.

## Gearing
Ratios are real tooth pairs, so gearing and whine come from one table. Top speed is at the limiter. Tested in the simulation, not only on paper.

| gear | GT, final 41:11 | mph | V10, final 7.0 | mph | Coupé, final 47:13 | mph |
|---|---|---|---|---|---|---|
| 1 | 36/13 = 2.77 | 65 | 40/13 = 3.08 | **67** (was 93) | 46/11 = 4.18 | 40 |
| 2 | 32/15 = 2.13 | 84 | 37/16 = 2.31 | 89 | 43/17 = 2.53 | 67 |
| 3 | 31/18 = 1.72 | 104 | 35/19 = 1.84 | 112 | 40/22 = 1.82 | 93 |
| 4 | 29/20 = 1.45 | 124 | 32/21 = 1.52 | 136 | 36/25 = 1.44 | 117 |
| 5 | 27/22 = 1.23 | 146 | 30/23 = 1.30 | 158 | 35/29 = 1.21 | 140 |
| 6 | 25/23 = 1.09 | 165 (was 187) | 29/25 = 1.16 | 178 | 32/31 = 1.03 | 163 (was 183) |
| 7 | | | 28/27 = 1.04 | 199 (was 245) | | |
| revs after an upshift | 6,090 to 7,000 | | 13,800 to 16,450 | | **4,720**, then 5,600 to 6,670 | |
| whine at the limiter, first to top | 1.74 to 3.09 kHz | | 2.03 to 4.21 kHz | | quiet, 1.47 to 4.13 kHz | |

Why these:
- **V10.** The lap maximum is 191 mph, so seventh now ends just above that and first covers the hairpins (Summit 39 mph, Lighthouse 32 mph). First gear falls from
  25 to 8 s a lap at Kestrel and from 30 to 14 s at Marrow. All seven gears are used, the engine bottoms out at 11,200 rpm at Summit
  (8,200 now) and 9,100 at the Lighthouse (6,600 now), and there are 6 to 8 more upshifts a lap. He will hear and use the gearbox much more.
- **GT.** First is right for both hairpins already. Top gear was too long to matter (2 s a lap); now it is used on both straights. Steps shrink
  steadily (1.30 to 1.13), so it always lands in the fat of the V8. An endurance racer's box: even and unhurried.
- **Coupé.** A road car's box: big gap from first to second that drops out of the power (you feel it and hear it), then closer. Second does most
  tight corners, first is only for pulling away and the Lighthouse. Sixth is rarely needed, as on the road.

**Lap times barely move** (scripted driver, same line, new minus old): GT +0.02 / +0.04 s, V10 +0.02 / +0.01 s, coupé -0.12 / +0.03 s for Kestrel / Marrow.
A real driver shifting by hand may gain or lose a little more. I will rerun `tools/ghosts.mjs` once at the end if the supervisor wants fresh reference laps.

## Shift behaviour
| | GT, sequential paddles | V10, seamless-style paddles | Coupé, H-pattern |
|---|---|---|---|
| Up | 50 ms (45 now) | 18 ms, **never in neutral** (25 now) | 190 ms straight pull (1-2, 3-4, 5-6), 230 ms across the gate (200 now) |
| Down | 90 ms (85) | 45 ms (50) | 210 ms straight, 250 across, 280 into first (220) |
| Torque in the change | cut to nothing | dips to about 40 % | gone, clutch open |
| Blip on the way down | strong, automatic, overshoots a little | very sharp | gentle and automatic; **with a clutch pedal bound it is your right foot's job** |
| Quick presses | second press waits its turn, 110 ms apart | same, 60 ms | lever sets the pace |
| Clutch | grabby, chatters at launch | bites almost at once, wheelspin if rushed | long smooth take-up |
| Refused gear | dogs stay out, one knock, dash can flash | short buzz | synchro holds the lever |
| Limiter | 14 a second, 200 rpm drop | 40 a second, 120 rpm drop | 9 a second, 250 rpm drop |

**Missed shifts, coupé only, and only with a real shifter and clutch pedal:** lever in without the clutch: crunch, it stays in neutral until the clutch goes down. Too early on
the synchro: a rub and 60 ms longer. Wrong gate at speed: up to 15 % over the limit it goes in, the rear wheels chirp and the engine takes a little
damage (if damage is on); beyond that the synchro refuses. Stall below 500 rpm in gear with the clutch up, restart by itself when the clutch goes down. With keys, pad or automatic none of this can happen.

**Automatic box, coupé:** does not take first above 20 mph. Two to four fewer changes a lap, same time.
**Shift times cost:** GT +0.04 s a lap, coupé +0.1 s or less, V10 about 0.1 to 0.2 s faster.

## Chosen plan, in build order
Each step is one commit that leaves the game working.
1. **Gear change logic.** Fix the double-downshift and H-shifter bug, queue presses, clear shift phases (`car.shiftDur`, `car.lever = { from, to, p }`), events
   that say what happened (`up`, `down`, `clack`, `grind`, `refuse`). Existing names keep their meaning for the cockpit.
2. **Listening bench.** `tools/listen`: laps, sweeps and single events through the real sound code offline, numbers and pictures out.
3. **Engine voices** (1, 2, 4), V8 first until it passes, then V10, then six.
4. **Ratios, shift times, limiters** from the tables. Laps before and after on the board.
5. **Gearbox** (6, 7): his direct request, so before any atmosphere.
6. **Intake and ear positions** (3, 10), then **pops** (5).
7. **Launch, starter, driveline** (8, 9) and **pit events** (12), once crew's cues exist.
8. **Echo and bridge** (11), trackside pitch drop.
9. **Final mix**, level 0, Firefox check, reference laps.

If I run short: 11 goes first, then the differential in 9. Steps 1 to 5 are the job.

## How I will prove it without ears
All in `tools/listen`, repeatable, same seed:
- **Orders against theory.** Slow sweep per car, level of each order from 0.5 to 20. Pass: the orders in the table of idea 1 within 3 dB, the ones that should be missing at least 20 dB down.
- **Smooth through the revs.** Firing note on a slow sweep: no bump or hole over 3 dB between layers (14 to 23 today).
- **Loops:** jump at the seam below the largest normal step, no 1 to 3 Hz repeat in the loudness.
- **Clicks.** Any sample jump over 4 times the local norm must match a planned event.
- **Spectrograms I look at** for every car: sweep, lap, each gear change zoomed to 300 ms. Gear changes must show the right gap: 50, 0 and 200 ms.
- **Whine:** measured pitch within 0.5 % of teeth x shaft speed, in every gear.
- **Three different cars.** Spectral centre, half-order share and roughness must differ clearly at equal revs share, and the change sounds may not correlate above 0.5.
- **Loudness.** Lap at -18 to -16 LUFS, cars within 1.5 of each other, peaks under -1 dB, gear change 4 to 8 dB over the engine in its own band. No more than 25 % of the energy in 2 to 5 kHz over a lap, so an hour of V10 is not tiring.
- **Cost:** render time against real time, script per frame, load time.
- **Driving:** `tools/laps.mjs`, `tools/quick.mjs`, plus new tests: ten fast downshifts, H lever through neutral, limiter rate.

The numbers can show it is right and clean. Whether it is *beautiful* needs Knyght's ears, so I will also make a 60 s sound file per car that the supervisor can send him early.

## What I need from others
- **sup, decisions:** (a) OK for the new ratios and shift times? (b) May I calm the V10's traction control loop in `car.js`? It would change lap times more than anything else here. (c) OK for over-rev damage and stalling, only with shifter and clutch?
- **sup, hooks in game.js:** pass `level`, the camera name, camera position and speed, and the car position to `sound.update`; pass whole shift events to `sound.shift(e)`; in replays pass `gear` and store shift, pop and pit events; replay speed for pitch in slow motion; drain `crew.cues` into `sound.pit`. In `session.js`: engine off during fuel for GT and coupé. In `ffb.js`: a small wheel jolt from `car.shunt` on each change.
- **cockpit:** the lever follows `car.lever` (`p` 0 to 1 through the gate, `from` and `to` gears), about 0.19 to 0.28 s. `gear` is no longer 0 during a V10 upshift, so use `shiftT > 0` for paddle clicks. `engine.red` stays 7,900 / 18,400 / 7,800.
- **crew:** yes to `sound.pit(name, i)` with your eight names. Please send `gun` with how long the nut takes, so the hammering ends on your `nut`.
- **smoke:** the pop call becomes `onPop(strength 0..1, pipe 0|1)`, so flame size and side match the bang.
- **cars:** pipes: GT's twin centre exits sound fine as two pipes; coupé two tips at one side is one pipe for me.
- **town:** the track positions (s) of the footbridge and the stone gate as one list on the track, `track.over = [{ s, len }]`.
- **review:** gear changes move lap times slightly. Please compare laps before and after step 4, not across it.
