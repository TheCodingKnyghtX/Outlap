# Cars, exterior: ideas and plan (round one)

## What I measured
Script: `w/cars/tools/sc/cars.mjs` (prints the counts, two pictures). Level 2, one car, everything included.

| car | meshes (= draws, shadow pass comes on top) | of those body / wheels / interior | cast shadow | triangles | vertices bent in a crash |
|---|---|---|---|---|---|
| GT | 109 | 69 / 28 / 12 | 48 | 41.2k | 19.8k |
| Coupé | 98 | 56 / 28 / 14 | 38 | 38.1k | 18.1k |
| Formula | 81 | 47 / 28 / 6 | 44 | 26.3k | 7.5k |

- One car is about a third of the game's 270 to 330 draws, because every strake, fin and mirror is its own mesh. Detail is
  affordable if we merge first.
- The dark inner side of the shell is a second copy of the same 6k vertices, bent and uploaded twice.
- `deformCar` costs roughly 10 to 35 ms a call here (noisy, busy machine) and runs up to 20 times a second in a crash. New vertices
  must not make that worse.
- In the chase view the GT's rear is a flat fan of triangles with boxes stuck on it, and the body hangs so low behind the
  wheels that **no tyre is visible from behind**. That, more than missing detail, is why it reads as a blank block.
- The formula paint sheet overlaps itself: engine cover, sidepods and tub share the same texture area, so one number shows up in
  two places. `liveries` cannot fix that alone.
- Carbon weave scale changes from part to part (UVs come from the box size), which gives the stripes on the splitter.

House rules from this: shape first, then shut lines, then small hardware. Detail sits where a designer would put it: edges, openings
and joints. Large panels stay calm so the livery can breathe. Every idea is judged from the chase camera and the menu orbit.

## The three building tools everything below uses
- **Bins.** `put(geo, material, { group, anchor, frail })` collects parts and emits one mesh per material and per group (body, front
  wing, rear wing). A new vertex-coloured `trim` material takes all small dark, rubber, red and yellow bits in one draw.
- **`cut(outline, depth)`.** The body is a smooth function of (z, distance round the section). I slide the nearest grid points onto
  an outline *along that surface*, drop the cells inside, and pull the open edge inwards as a wall. Result: a real pocket with a
  crisp edge, the paint and its highlights untouched around it. **Damage:** wall and skin share exact positions, so they bend
  together and no crack can open.
- **`stick(z, x or arc)`.** Gives position and normal on the skin, for hardware that sits on it. **Damage:** each part has an
  *anchor* on the skin; the crush is worked out once at the anchor and the whole part moves with it, so it stays rigid and stays
  attached. It is also cheaper: one lookup per part instead of one per vertex. Parts marked *frail* (lamp glass, mirrors, canards,
  wipers, aerial) fold to nothing once their anchor has moved about 9 cm, leaving the socket. So a hit gives a smashed headlight.

## Ideas
Triangles are extra over today, level 2. Draws are after merging.

**1. A real tail for the GT (the view you race behind).** The flank rolls round into the back with a 5 cm radius instead of
stopping at a flat cut. Behind the rear wheels the body is trimmed up to about 44 cm, so the tyres show and the car gets its
stance. Across the back: a recessed lamp trough; a painted centre panel with a sponsor; a wide mesh outlet with a gearbox casing
visible behind it; twin centre exhausts with wall thickness and heat colour; a deep diffuser with curved strakes and end fences;
red tow eye; rain light with cells. Lamps: **four thin blades a side, each shorter than the one above**, following the haunch.
- *Build:* 5 extra section rows for the roll, then a fascia grid with `cut` pockets; diffuser lofted in z. *Damage:* fascia is a
  26 x 12 grid rather than a fan, so it crumples like metal. *Cost:* +3.5k triangles, 12 tail meshes become 0 extra (all in bins).

**2. Wheels and tyres worth looking at (all three cars).** Tapered, dished spokes with real section: GT ten twin-spokes with a
stepped lip, formula seven flat blades, coupé five split spokes with lug nuts and a cap. Centre-lock nut with a safety clip,
valve, drilled disc on a hat, curved caliper lettered "Ferro", upright and brake hose. Tyre with rounded shoulder, "Norbrook" on
the sidewall, and the compound shown as two painted arcs instead of a full hoop. Inter and wet tyres get **visible grooves**.
- *Build:* spokes are small lofts; tyre is a lathe with one 1024 x 256 sheet (tread row, sidewall row), redrawn only when the
  compound changes. *Damage:* wheels are not bent, they come off; `spin` stays one group so `detach` still works.
  *Cost:* +5k triangles, wheel draws 28 to 16, plus the blur in idea 3.

**3. Wheels that blur.** Above about 40 mph the spokes fade into a soft smeared disc made from the same spoke layout. Without it ten
spokes flicker and seem to turn backwards. *Build:* one ring, texture drawn by rotating the spoke shape 24 times, opacity from
wheel speed. *Cost:* 200 triangles, 1 draw per wheel and only while moving. Off at level 0.

**4. Eyes and mouth: headlamps and nose.** Recessed lamp pockets with a dark housing, projector barrels with bezels, a thin
always-on light line, and a clear cover flush with the skin. GT: two stacked projectors beside a **stepped light line** that
echoes the tail. Coupé: one round lamp and a **soft square ring**, same shape as its tail lamps. GT nose: full-width lower mouth
with real depth, mesh, radiator behind it, brake duct inlets at the corners, splitter with stays and a turned-up edge. Coupé
nose: slim upper slot, wide lower intake, plate recess, tow eye cover.
- *Build:* `cut` pockets, cylinders and strips in them; the mesh is an alpha-tested tile (geometry bars at level 0). *Damage:* pocket
  bends with the skin, cover and barrels are frail. *Cost:* +2.4k triangles, +2 draws (light line, clear cover).

**5. Panel lines with depth.** Doors, bonnet, boot, bumpers, fuel flap, sill joints, rivet rows: one list of lines, used twice, as
ink in the livery and as a fine height map, so the sun catches the edge of every gap. *Build:* one 2048 x 768 single-channel
height texture shared by both sides (about 2 MB on the card), `bumpMap` on the paint only, levels 1 and up. *Damage:* it is texture, it goes with the
skin. *Cost:* 0 triangles, 0 draws, one texture read.

**6. Hardware, per car and in moderation.**
- *GT:* four bonnet pins, louvre banks over the front wheels, extractor in the bonnet, NACA duct, fuel fillers on both rear haunches,
  red tow straps, wiper, aerial, side exit vents behind the front wheel, sill blade, air-jack socket, dive planes with a turned
  edge, swan-neck wing stays, slotted wing end plates with a trailing flap.
- *Coupé:* it is a **road car**, so: door handles, rubber window seals, two wipers, washer jets, side repeaters, badge "Tarn 32", rear
  plate, twin tailpipes at one side, towing eye, proper mirrors on a foot, small duck tail with a high brake light.
- *Build:* `stick`; louvres are `cut` slots with a tilted slat. *Damage:* anchored; aerial, wipers, mirrors frail. *Cost:* GT +4k,
  coupé +3k triangles, 0 extra draws except wipers (1) and mirror glass (2).

**7. Formula car, one more level of form.** Undercut sidepods with real inlets and a radiator face inside, cooling chimneys, gills,
flip-ups ahead of the rear wheels, roll-hoop inlet with a splitter, camera pod, exhausts that exit in shaped fairings. Three-element
front wing whose chord grows outwards, curved end plates with a foot; rear wing with slotted end plates and lower beam; flat
wing-shaped suspension arms in place of round rods; brake ducts; turning vanes in two steps; crash structure with the rain light;
curved diffuser; wheel tethers.
- *Build:* the pod section gets an undercut curve, foils take per-station chord and height, arms are flattened lofts. *Damage:* same
  bins; wings stay in `parts.frontWing` and `parts.rearWing`; small fins frail. *Cost:* +17k triangles, body draws 47 to about 18.

**8. Under the car and behind the wheels.** Skid plank, exhaust run, gearbox and subframe on the floor, wheel-well liners that are
round and closed, a coil spring seen through the arch. You see it when a car rolls, jumps a kerb or sits on jacks. *Build:* boxes and
tubes in `trim`. *Damage:* floor points barely move, simple anchors. *Cost:* +1.4k triangles, 0 draws.

**9. Better materials, same count.** Weave at one true size everywhere (planar UVs in metres, twill pattern that fades to flat
instead of shimmering), a slightly deeper clear coat, heat-tinted steel on exhausts, satin black for trim, glass with a dark printed
edge. Soft dirt low on the flanks could come later. *Cost:* 0.

Considered and dropped: opening doors, folding aero, one mesh per shut line, normal maps from files, dirt that builds up by lap.

## Original, not borrowed
Avoided on purpose: twin nose openings side by side, four round tail lamps, three upright tail bars, one full-width light bar, a
kinked rear side window, a central fin with a crest. The stepped blades (GT) and soft square ring (coupé) are ours and appear at
both ends of each car. Badges use our own names only.
**For `sup`:** the name "Corvane GT-R8" strings together two real model names (GT-R, R8) and sounds close to a third. I would rename it before
I put a badge on the car, for example "Corvane 54" after its 5.4-litre engine.

## Budget
| | triangles now | High and up | Medium | Low (and ghost) | draws now | draws after |
|---|---|---|---|---|---|---|
| GT | 41k | 60k | 50k | 38k or less | 109 | about 60 |
| Coupé | 38k | 55k | 47k | 36k or less | 98 | about 60 |
| Formula | 26k | 50k | 38k | 26k or less | 81 | about 50 |

Interior counted at today's size (it is `cockpit`'s to change). Shadow casters drop from 48 to about 15 per car. Build time per car
under 160 ms on this machine (now 40 to 120). Source about 35 KB more. Crash bend per call no slower than today.

## Build order (each step is one commit and leaves the game working)
1. **Groundwork, almost no visible change.** Bins, anchors, shared shell for the liner, `sheet.js` with `paintMap()` and a numbered test
   sheet, `repaint`, `out.pit`, `out.mirrors`, `out.lamps`, `showWheel`, `opt.ghost`. Check with a before/after crash picture. This
   unblocks `liveries`, `cockpit`, `crew` and `smoke`, so it goes to review by itself and gets merged first.
2. **GT tail and wing** (1), judged from the chase camera.
3. **Wheels and tyres** (2, 3) for all cars, `wheelParts` for `crew`.
4. **`cut` and the faces** of GT and coupé (4).
5. **Panel lines** (5) with `liveries`.
6. **Formula form** (7).
7. **Hardware** (6), GT then coupé, plus the coupé's tail.
8. **Underbody, weave, frail parts** (8, 9), then a Low pass and full check.
Fixed cameras (bonnet, nose, roof) sit close to the skin; no new part comes within 15 cm of them. Today's formula camera pod does.

Main risk: `cut` on slanted lamp outlines may pinch grid cells. It is tried alone at the start of step 4; the fallback is a raised
lamp surround that covers the join, which needs no cutting.

## Contracts

### With `liveries`: the paint sheet
Read `ideas/liveries.md` and changed my first draft to fit it: you draw in metres, so you get a map function and separate room per part.
I own the layout in one new small file, `src/render/car/sheet.js`. You own every pixel.

*What stays fixed*
- The flank and bonnet ("shell") of the closed cars keeps today's mapping, so your prototypes keep working. Canvas pixels, origin top left:
  x = (z - z0) / (z1 - z0) x 2048 with z0, z1 frozen at KZ (GT -2.28 to 2.42, coupé -2.20 to 2.10);
  y = distance round the section from the centreline / 1.72 x 512, left side down from y = 0, right side up from y = 1024.
- Crown, shoulder and waist of the shell move by no more than about 1.5 cm. If a shape needs more, I post it first.
- `M.paint` is the only material that samples the sheet. `M.solid` (base) and `M.acc` (accent) stay for small unpainted parts.

*What changes (once, in step 1 of my build order)*
- Closed cars: sheet becomes **2048 x 1536**. Rows 0 to 1024 as today; the new 512 rows hold, each with its own room:
  roof and pillars (x 0 to 1056, both sides, centreline at y 1280), tail panel (about 990 x 256, 1.80 x 0.45 m), nose panel (512 x 128),
  rear wing top (480 x 128), wing end plates and mirrors (the remaining 990 x 128).
- Formula: new sheet **2048 x 1024, no overlaps**. x = (z + 1.95) / 4.3 x 2048 as now. Per side: rows 0 to 288 engine cover (z below -0.48) and tub;
  rows 288 to 512, x 190 to 1129, sidepod; the free block x 1140 to 2048, y 288 to 736 holds rear wing, end plates, front flaps, mirrors.
- `paintMap(id)` in `sheet.js` is your `skin(carId)`, renamed because `cockpit` has a `skin.js`. It is computed from the curves that build the
  body, so paint follows any reshaping:
  `{ w, h, parts, side(z, height, s), top(z, x, s), on(part, a, b), inverse(px, py) }`, results in sheet pixels. `parts` lists clip outlines
  and true sizes. Low uses the same numbers at half scale.
- `HOLES` per car lists the pockets that lose paint, in metres: lamps, bonnet vents, the vent behind the front wheel, fuel flaps. Keep words off them.
  Door, roof, bonnet centre and tail panel stay clear for you. On the GT the body behind the rear wheels ends 0.44 m above ground (z below
  -1.70), so marks there sit higher than that.
- Shut lines leave your drawing. Call my `inkPanels(g, id)` last, so ink and relief always agree. (Relief has its own UV set, `uv1`: ignore it.)
- `model.repaint(design, number)` redraws the same canvas and recolours `solid`, `acc`, `cal`, `rim`, `helmet`, `glove`, no rebuild. It calls your
  `draw`. `finish: { rough, metal, coat }` goes to the paint. The emissive slot of `M.paint` is free for your glow texture.
- Ghosts are built without paint.

### With `cockpit`: the cabin
- **Fixed:** `D.cab` (base and roof curves, wsTop, rgTop, rgBot, sideB), `D.eye`, `D.dash`, bonnet height `Hf` from z = 0.3 to 2.0 within
  0.6 m of the centre. Formula: tub opening z -0.47 to 0.34, rim height, eye point.
- Nothing of mine rises more than 1.5 cm above the bonnet in that area, and parked wipers stay under your 6 degree line.
- Yes to all five asks: cabin liner is its own mesh in `out.ext`; `cab: { C, bf, rf, skin }` is passed in; front quarter window
  (z 0.16 to 0.5) on both coupés; `out.mirrors = [left, right]`, own meshes with 0 to 1 UVs on all three cars; no interior for ghosts.
- Wipers: I build arm and blade on a pivot, `out.wipers = [{ g, park, sweep }]`; you turn `g.rotation` and use the same angle for your water.
- Formula: tub skin, rim base and the clear wind deflector (top at y 0.70 or lower) are mine, so they bend in a crash. Everything inside
  the rim is yours, padding too. The GT keeps its rear window.
- I leave `cockpit.js`, the driver and the helmet alone. Material keys you use (`inner`, `black`, `metal`, `grip`, `glove`, `visor`,
  `helmet`, `acc`) stay.

### With `crew`: wheels, jacks, fuel
- `wheels[i]` stays a posed group, `userData.spin` stays the part that turns and flies off. New: `out.showWheel(i, on)` hides tyre, rim
  and nut but **leaves hub, disc, caliper and hose on the car**. `wheels[i].visible = false` still hides all of it, as today.
- `wheelParts(spec, front, level)` returns plain geometries `{ tyre, band, rim, nut }`, axle along x, outer face towards +x, centred on the
  hub, for your loose-wheel batch. About 3k triangles at High, 1k at Low. `wheelMesh(...)` stays exported.
- `out.pit`, car space in metres (x left, y up, z forward, ground = 0 at rest), first values:
  - GT: `fuel` [+-0.80, 0.88, -1.62] on both haunches, `air` [0.30, 0.47, -2.29] beside the tow eye, `jackF` z 2.05, `jackR` z -2.00.
  - Formula: `fuel` [+-0.27, 0.60, -0.62], `jackF` z 2.20 under the nose, y 0.21, `jackR` z -1.93 under the crash structure, y 0.27.
  - Coupé: `fuel` [-0.84, 0.76, -1.45] right side only, `jackSide` [+-0.80, 0.17, 0.62 and -0.72] at the sill, `towF`, `towR`.
  Numbers will be corrected as shapes settle, names will not. The underside gets a floor with some shape (idea 8), since you lift the car.
- Lift and droop are yours. I draw arms, springs and hoses so nothing gapes with the wheels hanging up to 12 cm low.

### Small hooks I ask `sup` for (game.js)
1. `buildCar(spec, { level: 0, ghost: true })` for the ghost: no interior, no driver, no livery sheet drawn and thrown away.
2. `model.setCompound(id)` in the three places that set `M.band.color`, and it also covers hiding the band on the coupé.
3. In `pose()`: `w.userData.speed?.(s.om)` beside the spin line, for the wheel blur.
4. `model.showWheel(i, on)` where wheels are hidden or restored after a crash, so a bare hub stays.

### With `smoke`
`out.lamps = { tail, head, rain }` and `out.skid` as you asked, `out.exhaust` stays (the GT's two points move to the centre).

### With `sky`
Lamps in your scale (bloom from 1.6): brake lights 3.4, tail lights 1.0, headlamps 5, light line about 2. Lamp intensities are still driven
by `M.head`, `M.tail` and `M.rainL`.
