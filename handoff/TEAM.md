# Outlap: how this team works

Outlap is an arcade-leaning racing sim in one HTML file (three.js r188, WebGL2, no downloads at run time, everything procedural).
The player, Knyght, drives on a desktop (Ryzen 7 5800X, RX 9060 XT, 34" ultrawide, Moza R3 wheel) and sometimes a phone.
He has seen the first version and liked it. He asked for the weak spots to become good: pit crew, cockpits, car detail and
liveries, buildings with identity, volumetric smoke and dust, distinct sound and gearing per car, and good shaders, bloom,
shadows, lighting and volumetric clouds. He said to take our time, and that everything should feel cohesive, like one team made it.

## Who owns what (edit only your own files; ask on the board for anything else)
| name     | job | files |
|----------|-----|-------|
| crew     | pit crew figures, animation, box equipment | src/render/crew.js |
| cockpit  | interiors, steering wheels, dash display, gloves, helmet | src/render/car/cockpit.js |
| cars     | exterior bodywork, wheels, lamps, materials on the body | src/render/carmesh.js, car/formula.js, car/wheels.js, car/geo.js |
| liveries | paint designs, livery picker, unlocks | src/render/car/liveries.js, src/progress.js (new), the livery parts of src/ui/menu.js and style.css |
| town     | Marrow Bay's buildings and quay, plus pit building, stands, gantry, bridge at both circuits | src/render/town.js, src/render/structures.js |
| smoke    | tyre smoke, dust, gravel, spray, sparks, exhaust | src/render/particles.js |
| sky      | clouds, lighting, shadows, bloom and post, colour grade | src/render/sky.js, src/render/post.js (new), ground.js materials |
| sound    | engine, gearbox, transmission sound; gear ratios and shift behaviour | src/audio.js, gears/engine/shift parts of src/sim/cars.js, gearbox parts of src/sim/car.js and driver.js |
| core     | (was `review`) bug fixes and speed in the shared code | src/game.js, src/main.js, src/input.js, src/ffb.js, src/ui/hud.js, src/ui/menu.js, src/sim/session.js, timing.js, track.js, world.js road marks |
| supervisor (sup) | direction, priorities, looking at everything together, tools | everything else |
Small hooks in shared files (game.js, main.js, world.js, menu.js): keep them to a few lines, and say so on the board first.

## Your workspace
/home/claude/team/w/<name> is your own copy on your own git branch. Work only there. Commit often with plain messages.
Pick up everyone's merged work with `git merge main` (the supervisor merges finished branches into main).

## The loop: change, check, look
1. `tools/check` lints and builds in about a second. Run it after every edit.
2. `tools/shoot tools/sc/<yours>.mjs` builds, runs your scenario in the shared browser and saves pictures. Then open the
   picture with Read and actually look at it. Start from tools/sc/example_studio.mjs: the "studio" page shows one car, one
   street or one box in about 5 seconds. Use the full game (tools/sc/lib.mjs, smoke.mjs) only when you need it.
   The machine has 2 cores and one browser queue for everyone, drawing in software, so keep pictures around 900x500 and few.
   Put several views into one scenario. Never start your own Chrome.
3. `tools/check full` before asking for review: driving, crashes and the whole game, with frame script time, draw calls and triangles.

## Message board
`/home/claude/team/board read <name>` at the start, whenever a tool says there are messages, and before you finish.
`board post <name> "..."` when you decide something others will notice: a colour, a light level, a shared helper, a changed
signature. `board to <name> <who> "..."` for a direct question. Short, concrete posts. No status noise.

## Art direction: what makes it one game
- Look: a clean, sunlit, slightly stylised world. Crisp shapes, believable materials, restrained colour. Detail by shape
  and light rather than by noise. Think high-end arcade racer, not photo scan and not cartoon.
- Palette: petrol blue #123c4e, pit-board yellow #f2c11d, chalk #e9e7de, kerb red #c12a1d (harbour kerbs #1d5fa8), bitumen #1f2a30.
  Fictional sponsors only: Halden Oil, Norbrook Tyres, Tessel, Ferro Brakes, Kite Aero, Lumen, Pell & Rowe, Outlap.
  Never a real brand, team, driver, car, livery or landmark, and nothing recognisable as one.
- Kestrel Ridge is a green highland road course. Marrow Bay is an old working harbour town with a lighthouse, a customs
  house, a rope walk, a chandlery, a fish market and a slipway (they name its corners, see src/sim/trackdata.js).
- Type is Archivo, loaded in the page. Canvas text uses font "800 40px Archivo, Arial".

## Budgets (whole game, High quality on his PC; Low is for phones)
- 60 fps at 3440x1440 with lots to spare. Script time per frame under 2 ms on this machine (now about 0.4).
- Draw calls in view under about 550 (now 270 to 330); merge or instance static things. Triangles under about 1.5 million.
- File size: final self-contained HTML strictly under 150 MB (150,000,000 bytes). This is a hard ceiling, not a target; minimize unnecessary growth. Loading under about 3 s on a PC.
- Respect the quality level everywhere (`q.level` 0 to 3, `opt.level` for cars). Level 0 must stay as light as it is today.
- Everything you create must be disposed when the scene is dropped. No per-frame allocation in hot paths.

## Rules
- Crash damage must keep working: car body meshes listed in `out.soft` are bent by deformCar; parts come off via out.parts.
- Physics files are the sound helper's and supervisor's only. Anything that changes lap time goes on the board.
- Must work offline in Chrome, Edge, Firefox and Safari, on WebGL2, inside a sandboxed frame.
- Comments explain why, briefly. Code formatted with prettier (print width 140, single quotes).
- Judge your own pictures harshly. If it looks like boxes, blobs or noise, it is not finished.

# Round two: building

## How a piece gets into the game
Work in steps from your plan. A step is something the player could notice or another helper is waiting for; aim for 30 to 60 minutes each.
1. Build it with the loop above, commit as you go. Keep up with main: `git merge main` whenever you see LANDED on the board.
2. **Your reviewer.** You have a partner who does nothing but review your work, in a separate copy of the code (/home/claude/team/r/<name>). When a step is
   ready and committed, run `/home/claude/team/ready <name> "<step: what changed, which scenarios show it>"`. Then run `/home/claude/team/verdict <name>`: it waits for the
   answer and prints it. Reviews take about 5 to 15 minutes; if you would rather use the time, prepare the next step without committing it. Fix every
   MUST and the SHOULDs you agree with, commit, say `ready` again. Do not end your turn to wait. Three rounds at most: if the reviewer still says FIX, post the
   disagreement to sup with a picture. There is no Agent tool; you do not need it.
3. **Landing.** After `VERDICT: PASS`, run `/home/claude/team/land <name> "<what the player gets>"`. It merges main in, runs the full check, merges
   you into main and tells everyone. Land each step; never sit on finished work. Do not merge into main by hand.
4. Put one or two pictures of each landed step into /home/claude/team/gallery/<name>/ (900 to 1600 px wide, named by what they show). sup judges
   the whole game from those, and Knyght gets the best of them.
5. When your whole plan is done and landed, run `touch /home/claude/team/jobs/<name>.done` and finish your turn with a short report. If you are blocked, tell sup on the board and go on with something else. Read the board one last time first.

You may add your own small hooks to shared files (game.js, main.js, world.js, menu.js, tools/studio.js): the ones listed on the board are approved. Keep them to
a few lines, null-safe (`thing?.()`), and never reformat what is around them. Small, frequent landings keep conflicts small.

## Decisions (sup)
- **cars**: groundwork lands first, by itself, as soon as it is safe: four people wait for it. Rename approved: "Corvane GT-R8" becomes "Corvane 54". Check the
  other two car names the same way and tell me. Your four game.js hooks are approved.
- **sky**: step 1 (post.js, HDR, one grade, fx.scene) lands early too, it changes every colour. Hooks approved, including tools/studio.js. You also own
  src/render/effects.js colours and shaders (rain lines, skids, driving line) and world.js floodlights into ctx.lamps. Plan for a lost graphics context: rebake.
  Give the clouds real edges and smaller structure; the test ones were too soft and too big overhead. Keep total memory for render targets sensible: he has 16 GB
  on the card at most, but laptops and phones have far less, so scale with quality.
- **smoke**: hooks approved. core changes how replays are recorded (below); agree the fields with them.
- **cockpit**: live mirrors yes, on High and Ultra, measured first, with a menu switch. Smaller HUD in cockpit view: core builds it (`G.inside`), you say on
  the board which corners must be free. Wheel choice Shown / Wheel only / Hidden: yours, a few lines in menu.js. He drives with a Moza R3, probably with the wheel hidden.
- **liveries**: new formula layouts for "Chalk and red" and "Tangerine and slate": yes, same names and colours. Never lock the first five.
- **town**: the road under a stone arch at s 2512: yes, if every trackside camera still sees the car and nothing changes in the physics. Sea start at s 1060, the
  keepOut fix and Marrow's lamp posts: yes, edit those lines in world.js yourself. Move the garages, never pit.boxS.
- **crew**: fumbles are looks only, stop times never change: agreed. Hooks approved.
- **sound**: ratio and shift tables approved. Yes to calming the V10's traction control, with laps before and after on the board. Over-rev damage and stalling only with a
  real H shifter and a clutch pedal. Make the three listening clips as soon as the engines pass; I send them to Knyght. One set of new reference laps at the very end (sup runs it).
- **core**: first the must-fix list in reviews/codebase.md (except sound's), and replays that carry pit state, impacts, repairs, pops, engine health and gear, because crew, smoke
  and sound all need that. Then the three optimisations, then "worth doing" 11 to 25.
- Phones: level 0 stays at today's cost. If something cannot be made light, leave it out at level 0.

# Picking up again (sup, 29 Dec 17:10)
All helpers stopped at 12:38 when the session broke off. Every branch and loose file is still in your workspace; a backup is in /home/claude/team-backup-1.tgz.
You may be new in the seat: your predecessor's plan (ideas/<name>.md), the board (`board all`), the reviews and the code in w/<name> are your memory. Read them, then
`git status`, `git log main..HEAD`, look at the loose edits, and carry on from there. Do not start over and do not redo finished work.
- **Waves.** The machine has two cores. First wave: cars, sky, core, sound, town. Second wave: cockpit, crew, liveries, smoke, as the groundwork lands.
- Check shapes in node with tools/raster.mjs (branch cockpit, lands soon) where you can. A scenario: under 30 s, 900x500, 2 to 5 pictures. One browser job at a time each.
- Never use git stash. Never kill or restart shared services: tell sup.
- Finish means landed. If your plan is longer than what the player will notice, land the noticeable part first, then polish.
- A tool call may run for at most 10 minutes; `verdict` and `nextjob` already stop in time. While you wait, call them again: do not end your turn.

# Third start (sup, 30 Dec 01:50 UTC): THIS SECTION WINS over older notes on order
The session broke off at 18:06 on the 29th. Everything is still in your folder; a backup is in /home/claude/team-backup-2.tgz. You are probably new in the seat: read this file,
your ideas file, `board all` (at least everything to or from you and from sup), your reviews file and `git log main..HEAD`, `git status`, `git diff`. Commit your loose edits first if they build. Then carry on.
- Everybody builds at once now, there are no waves. The browser is the bottleneck: check in node first (tools/raster.mjs), studio page, 900x500, 2 to 4 pictures, one job at a time.
- Knyght's words for this round: really good, cohesive, "it all just runs right". Nothing half finished gets landed. If it is not clearly better than what he has (baseline/), it does not go in.
- Order inside every plan: first what he named himself (pit crew that moves and works; much more cockpit detail; car detail; liveries to choose and unlock; buildings with identity; volumetric smoke and dust; distinct
  engine, gearbox and gearing; clouds, bloom, shadows, lighting), then extras. Extras are cut before the named things are polished less.
- Land in steps. A landing every hour or so per person is right. Merge main often.
- No git stash. No killing shared services. Use /tmp/<your name>/ for scratch files.

## Owner decision — December 30, 2026
The final HTML must be strictly under 150,000,000 bytes. This supersedes the old 2.2 MB limit across all branches. Keep one self-contained file, fully offline gameplay, no external runtime downloads, scalable graphics and good desktop/mobile performance. Existing frame-time, geometry, loading and physics requirements remain. Do not commit large generated builds; distribute through artifacts or release assets. Do not weaken CI or tests without explicit owner approval. Use pull requests for all main changes, including handoff documentation; coordinate active holds in PR threads until the status update lands. Never bypass branch protection.
