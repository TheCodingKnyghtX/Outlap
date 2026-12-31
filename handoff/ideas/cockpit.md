# Cockpits: ideas and plan

## What I measured (studio, 21:9, the game's own eye point and 50 degree view)
- All three cars together use very little: GT interior 3.5k triangles in 12 meshes, coupé 3.8k in 14, formula 6.4k in 6.
- The view reaches about 27 degrees below the horizon, so what fills the screen is: dash top, instruments, the upper 20 cm of
  the fascia, the top half of the wheel, door tops, pillars, header rail. On his ultrawide the whole passenger side of the
  dash and the right pillar are in view too. Seats, floor and pedals only show when looking sideways or from outside.
  Detail goes where the driver looks. The coupé's gear knob is currently about 35 degrees down, so it is off screen.
- At horizon height the left pillar, its solid black corner and the cage tube together hide about 15 degrees.
- The black pillar is only the cabin **liner** in carmesh.js. With that mesh and the front cage tubes hidden, the view opens up
  completely and nothing breaks, because the painted skin is one-sided. So one line in carmesh.js gives me the pillars.
- The GT screen pod's top edge sits 3 degrees below the horizon and hides the road nearer than about 17 m. The bonnet only
  hides the nearest 8 or 9 m.
- Everything inside is near-black with no shadow or occlusion, so shapes cannot be read. That is half of why it looks like boxes.

House rules from this: nothing in front of the driver higher than 6 degrees below the horizon; pillar plus cage no wider than
6 degrees; trim base colours in the #23292d to #3a4145 range, never black.

## Ideas

**1. Three dash architectures, each its own shape language.**
- *GT, "a tool"*: flocked anti-glare shelf with a shallow brow, a slim carbon spine, a small display pod on two stalks, a switch
  panel angled at the driver, exposed cage hugging the pillars, bare passenger side with fire bottle, ECU box, looms and a cooling
  hose, carbon door skin with pull strap and window net.
- *V10, "a glove"*: carbon tub walls close on both sides, padded rim, low clear wind deflector, bulkhead with two bolts and a cable
  run, brake-bias lever on the left, no dash as such. The wheel is the instrument panel.
- *Coupé, "a road car someone tuned"*: soft dash that curves towards the driver, stitched seam, hooded cluster of five round dials,
  round vents, three small gauges where the radio was, glovebox, cloth door inserts, rear half cage only, so no tubes in front.
- Build: sweep profile curves across the car with the existing `grid`/`spline` (24 to 40 sections, profile varies with x), rounded
  boxes with real bevels for pods and panels, everything merged. Cost: 25k to 45k triangles per car, 6 to 10 draw calls, no
  textures beyond one shared atlas.

**2. One interior material with real surface kinds.** One MeshStandardMaterial patched once: vertex colour plus a small attribute
for roughness, metalness and surface kind (moulded grain, suede, carbon twill, webbing, brushed metal, flock). Detail comes from one
256 px tiling height texture as a fine bump, fading out with distance. Stitching is geometry: short capsules along a seam curve in
the livery's accent colour. Cost: one texture fetch, and it cuts draw calls because most trim becomes one mesh.

**3. Sunlight that moves through the cabin.** The light most cockpits live on, and we have none. In that same material, trace from
each pixel towards the sun and test it against the car's own window openings (windscreen, side glass, rear glass as flat rounded
quads). Gives sharp pillar and roof shadows sweeping over the dash with no shadow-map crawl (map texels are 4.5 cm). Sky's
`sunVisible()`, taken in the vertex shader from a point above the roof, still darkens the cabin under trees and bridges, and its
`lampLight()` through the same window test lets street lamps sweep across the dash at night. Baked occlusion in vertex
colours for corners, under the brow and behind the wheel. Cost: about 20 shader instructions, 0 draw calls, roughly 50 ms at load
at Medium and up, cached per car. Low quality: baked occlusion only.

**4. Hands that look like hands.** Build a hand as a smooth union of capsules (palm, four fingers of three joints wrapped round the
rim, thumb, cuff) and extract one continuous skin with surface nets, so there are no lumps. Vertex colours give a palm patch,
knuckle pad, finger seams and a wrist strap, and a race-suit sleeve runs to a fixed elbow. Two poses: rim grip and gear knob. Hands
stay at a quarter to three and let the rim slide through once the wheel is past about 110 degrees, instead of spinning with it.
Cost: 6k triangles per hand, 20 to 30 ms once at load, mirrored for the other side. The helper is shared (see needs).

**5. A steering wheel per car, with parts that move.** GT: flat-bottomed, open top so the display is never covered, moulded grips,
carbon plate, 10 backlit keys, 3 rotaries, magnetic paddles. V10: small butterfly wheel with the screen in it, light strip on the
top edge, four paddles. Coupé: round three-spoke leather wheel, stitched, with a yellow marker at 12 o'clock, plain horn boss.
Paddles click 4 degrees on every shift; the rotary turns when a setup value changes. **Hidden wheel mode** (he has a Moza R3): a
finished column shroud with a bare quick-release hub stays, and the V10 gets a small bulkhead display, since its only screen is on
the wheel. Cost: 8k to 12k triangles, 3 to 4 draw calls.

**6. Instruments that are really live.** GT: 7-inch race display with pages (drive, tyres in the pit lane, warnings take over).
V10: LCD with big gear, delta, fuel laps, tyre temperatures. Coupé: five physical dials with needle meshes (9,000 rpm tachometer,
red from 7,800, speedometer in his chosen unit, fuel, water, oil) and an LCD strip for time and delta. Shift lights and lamps are
geometry with a brightness uniform per lamp, not canvas, so they are instant and glow properly. Canvas 512x256 redraws at 20 Hz,
only in cockpit view, 4 Hz otherwise. No `toneMapped: false` (sky's rule): screens are emissive, white at 1.0 to 1.3. Cheaper per frame than now, when it redraws every third frame in every camera.

**7. Warning lights tied to true car state.** ABS (`w.absF`), TC (`tcOn`), limiter (`pitLimiter`), low fuel, water temperature
(`engHeat`), engine damage (`engHealth`), puncture (`w.punct`), battery and oil when the engine is off, wing damage. Same lamp bank as
idea 6. After a heavy crash the display flickers and shows its fault page, and the windscreen gets a crack from the struck side
(one alpha quad, drawn on a canvas once). Cost: next to nothing.

**8. Mirrors that show what is behind.** GT: a rear-camera screen at the top centre, as closed racers with no rear window have.
Coupé: a glass mirror on the windscreen. V10: its two side mirrors. All use one 640x160 image from a camera facing backwards, far
plane about 300 m, no new shadow pass, refreshed every second frame. Cost: up to about 120 extra draw calls on those frames, so High
and Ultra only, measured before it goes in, with a menu switch. Below that: a plain sky-and-ground gradient. The closed cars' outside
mirrors use the same image if `cars` gives me glass with UVs.

**9. Rain on the glass.** Closed cars: drops, streaks that run back with speed, and a wiper that clears an arc; the shader keeps
"time since the blade passed" from the wiper angle, so no extra buffers. Also a dark dotted glass edge, a sun strip with an Outlap
sponsor, and a very faint reflection of the dash top. V10: drops on the visor that blow off with speed. Cost: one
transparent layer over the view, about 0.2 ms at 3440x1440 on his card by estimate. Low quality: wiper and edge only.

**10. Night cabin and the working gear lever.** Labels, keys and dials light up from the shared atlas (GT cool white, V10 only the
screen, coupé warm amber), and a baked "glow" value lets the screen tint nearby trim without a real light. Coupé: tall lever with a
stitched gaiter and engraved six-speed pattern, raised so the knob is in view at about 22 degrees right and 20 down; the right hand
leaves the rim, moves the lever through the true gate and returns within the 0.2 s shift. Cost: no lights, no extra passes.

## Chosen plan, in build order
Each step leaves the game working and is a commit on its own.
1. **Clear view first.** Take over the pillars and header, cage tight to them, coupé loses its front tubes, screens under the 6
   degree line. Split interior into `base` (seen from outside, close to today's cost) and `fine` (only in cockpit view).
2. **Material and light** (2, 3), tried on the GT before anything else is modelled, since it decides how all shapes read.
3. **GT complete**: dash, wheel, switches, display, lamp bank, hidden-wheel hub (1, 5, 6, 7). Review at 16:9 and 21:9, midday, low
   sun and night, with the wheel shown and hidden, at 35, 50 and 70 degrees. This sets the standard for the other two.
4. **Hands and sleeves** (4), used by all three. The helmet and glove shapes are built in step 2 already, because crew wants them.
5. **Coupé** with dials, lever and moving hand (1, 5, 6, 10).
6. **V10** (1, 5, 6), including the bulkhead display.
7. **Rain, wipers, glass edge, cracks** (9, rest of 7).
8. **Mirrors** (8), last, because they are the only expensive item and can be dropped without a hole.
9. Doors, seats, harness, passenger side extras, driver figure and helmet as seen from outside, then a Low quality pass.

Budget for the car the player sits in: at most 70k triangles and 22 draw calls inside at High (mirror pass aside), under 0.15 ms
script per frame, under 150 ms at load, about 60 KB of source. Level 0 stays at about today's cost (4k to 6k triangles, 12 to 14
meshes). The ghost car skips the interior completely.

## What I need from others
- **cars** (carmesh.js):
  1. put the cabin liner mesh in `out.ext` so it hides in cockpit view (I draw the inside);
  2. pass `cab: { C: D.cab, bf, rf, skin }` to `coupeCockpit`, so my trim follows your body when you reshape it;
  3. a real quarter window behind the front pillar (z about 0.16 to 0.5), so inside and outside agree;
  4. mirror glass as its own mesh with 0 to 1 UVs, listed in `out.mirrors`, for all three cars. The formula's have no glass now;
  5. an option to build without an interior, for the ghost.
  I can share the carbon twill so inside and outside match.
- **sup** (game.js, a few lines):
  1. `G.inside` set in `view()`;
  2. pass `dt` and `input` to `drawDash` (I keep the name and the call site);
  3. one hook before the main render for the mirror image;
  4. a smaller HUD in cockpit view when the car's own dash shows the same numbers. The lower corners cover the door and the
     coupé's gear lever at 16:9;
  5. menu: "Steering wheel" as Shown / Wheel only / Hidden, and a Mirrors switch.
- **sky**: your brightness scale suits me: screens and labels 1.0 to 1.3 (no bloom), warning lamps about 2, shift lights about 4. I use
  `uSunDir`, `sunVisible()` and `lampLight()`. One request: whatever you inject into every standard material should multiply sun and
  lamps by one overridable factor (say `float cabinVis = 1.;`), so that I can shade the inside of a car with my window test.
  Keep any ambient occlusion, depth of field and motion blur off things nearer than about 1.2 m.
- **sound**: tell me if red line, number of gears or `shiftT` / `gearTarget` / `clutchE` change. Dials, lights and the lever read them.
- **smoke**: I take water on the windscreen and visor, you keep spray in the air. A `spray` amount at the car (0 to 1) would let me
  wet the glass when following your own cloud.
- **liveries**: `suit`, `glove` and `trim` colours per livery (I use `L.a`, `L.b` until then).
- **crew**: yes to one helmet and one glove look. I build them first and export them from a new file, `src/render/skin.js`:
  `helmetGeo(level)` (shell, visor, trim as part colours) and `skin(capsules, { cell, blend })`, which turns capsules into one smooth
  skin with part colours. The driver figure seen from outside should be your lofted body in a seated pose, if your kit allows it.
  On `crew.lift`: the cockpit eye already follows `model.root`, so raising the root is enough. Adding it again would double it.

## Risks
- Idea 3 patches the same light chunk that `sky` will patch for lamp and cloud light, so we need one agreed function.
- The mirror pass is the only thing that could hurt frame time. It is measured first and dropped if it goes over.
- A detailed interior can turn busy. Test: at speed, a glance must land on the gear number and nothing else.
