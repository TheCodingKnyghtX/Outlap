# Town: Marrow Bay, and the pits and stands at both circuits

Figures marked (m) were measured this round. All other costs are estimates to check while building.

## 1. What the town is

Marrow Bay is a small, old, working harbour. Painted houses stand shoulder to shoulder along a stone quay and climb the hill behind it.
Nothing is taller than four floors except the things sailors steer by: the lighthouse, the Customs House clock, the church spire, the slipway crane.
The boats are real work boats, the warehouses still have their hoists, and for one weekend the barriers go up and the whole place comes out to watch.

You could tell a friend: "You brake for the clock tower, squeeze past the chandler's, run the length of the ropewalk, drop to the lighthouse,
come back along the water past the painted warehouses, then go through the old town gate."

**The sponsors live here.** The fictional sponsors become town businesses, so boards, liveries and streets belong to one world:
Pell & Rowe are the ship chandlers. Kite Aero is the sail loft. Ferro Brakes is the foundry with the tall chimney. Halden Oil is the fuel quay.
Norbrook Tyres has the garage in the old boathouse. Lumen makes the lighthouse lamp. Tessel is the tile works. Outlap is the harbour newspaper.

## 2. What is wrong today

- One box type in four paints, all with flat roofs. Random towers up to 64 m tall make the skyline a modern city, not a harbour.
- `keepOut` reserves room for Kestrel's three corner stands at Marrow too. That empties 705 m (m) of left-hand frontage, at Customs House,
  Lighthouse and Tollgate, which are the corners that should look best.
- The lighthouse is hidden behind a block of flats. Only its top shows on the approach (m, screenshot).
- The quay grandstand at s 1822 is built inside the houses behind it (m, screenshot). `town.js` does not know where the stands are.
- Pit garages do not line up with the pit boxes. The player's box is 1.25 m off the middle of its garage at Kestrel and 5.25 m off at Marrow (m), which puts it almost at a pillar.
- Night windows light only half of each pane, because the glow picture and the window picture do not match.
- The quay is a bare 18 m apron with no edge, and the boats are scattered at random angles.

## 3. The main idea: every braking zone ends on a landmark

I checked the view straight ahead from 60 m before each corner. In all ten cases there is a free spot behind the outer barrier, 56 to 148 m ahead,
clear of every barrier and every trackside camera line (m). The one at Breakwater is tight, room for about 20 m; the one at Slipway is over water, so it needs its own pier. Those spots get the landmarks, so the player learns the lap by looking up.

| s (m) | district | character | landmark, at x, z |
|---|---|---|---|
| 2730 to 190 | **Exchange Row** (pit straight) | formal stone and stucco, parapets, flags; pits in converted brick goods sheds | race control tower at the line |
| 190 to 520 | **Customs Hill** | granite, then shopfronts with awnings and hanging signs | **Customs House**, clock tower and green copper dome (-283, 69). **Pell & Rowe Chandlery**, round-cornered shop with lettering all round and a big anchor (23, 50) |
| 520 to 830 | **The Ropewalk** (highest ground, 11 m) | red brick workshops, sawtooth roofs, chimneys | **Ropewalk**, one 110 m brick hall along the straight, ending in a water tower (22, 283). Ferro foundry chimney |
| 830 to 1160 | **The Point** | low whitewashed cottages, slate roofs, garden walls, gaps with sea views | **Lighthouse**, alone on a rocky point (173, 665) |
| 1160 to 1712 | **Boatyard** | tarred timber lofts, tin sheds, hulls on props; open water on the right | sail loft (187, 300), stone **breakwater** with a green beacon, **slipway crane**, boatshed and a hull on its cradle (376, 119) |
| 1712 to 2340 | **The Quay** (the postcard) | tall narrow painted warehouses, stepped and pointed gables, hoists, cafes below; moored boats on the right | old three-master moored as a museum ship, iron footbridge at s 2012 |
| 2340 to 2460 | **Fish Market** | awnings, crates, ice carts | **Market hall**, iron and glass, glowing at night, dead ahead at the end of the quay (-105, -407) |
| 2460 to 2730 | **Tollgate** | oldest part, rubble stone, crooked roofs, bits of town wall | **Town gate**, a stone arch over the road at s 2512, and the toll house (-267, -644) |
| hill and inner blocks | **Upper Town** | small gabled houses in rows up the slope | **church spire**, seen from most of the lap, so you always know where you are |

## 4. Twelve ideas

Costs are whole-circuit totals at High unless stated. "0 extra calls" means the shapes merge into the street meshes.

1. **Terraces built from a kit of parts.** Walk along each barrier and lay plots 5 to 11 m wide that touch, with an alley every 4 to 6 plots, instead of
   dropping boxes at random. Each plot is a recipe: width, floors, roof (street gable, side gable, stepped gable, hip, mansard, parapet), ground floor
   (shop, cafe, warehouse door, arcade, garage, house), upper parts (balcony, bay window, shutters, hoist), wall and colour. Each district is one table of weights.
   *Build:* a small writer that pushes quads straight into typed arrays (no BoxGeometry per part), merged into 16 meshes of about 200 m of lap, so what is behind you is not drawn.
   *Cost:* about 390 plots at 700 triangles = 270k in total, 100 to 130k in view, 6 to 9 calls.
2. **Real depth in facades.** Street fronts get windows set 18 cm into the wall, with sills, lintels, cornices, eaves and downpipes as shapes. Side walls stay flat.
   Corners, eaves and wall bases are darkened in vertex colour, so shape still reads beyond the reach of the moving shadow.
   *Cost:* about 18 triangles a window plus 12 for sill and lintel, included in idea 1. 0 extra calls.
3. **One tile set for the whole town.** One texture array of 20 square layers. 8 repeat (brick, rubble, dressed stone, stucco, boards, tarred boards, tin, slate) and
   12 hold windows, doors, shopfronts, shutters and sign lettering. The alpha channel says "glass" or "lit at night", so one texture gives colour, shine and glow and they always match.
   Panes, curtains and lights are picked per window, so no two fronts repeat. *Cost:* one material. 28 MB at High (512 px layers), 7 MB at Medium (256), 1.75 MB at Low (128), the same as today's facades.
4. **Rooflines.** Six roof types with chimney stacks, dormers, skylights, weather vanes, and a height limit of four floors. This matters most at 180 mph.
   *Cost:* 20 to 90 triangles a roof, included in idea 1.
5. **Shopfronts and street life.** Awnings, hanging signs, cafe parasols, chairs, crates, planters, parked vans and scooters, bunting across alleys, people at windows and on balconies.
   Kept within 3.2 m of the ground and checked with `blocks`, so no camera is covered. *Cost:* 25 to 30k triangles, 0 extra calls. Flags and bunting: 1 call, moved in the vertex shader.
6. **Nine landmarks.** Written by hand from the same kit plus turned profiles (domes, towers, the arch): 2 to 5k triangles each, about 30k, 0 extra calls.
   The Tollgate arch is the one you drive through: 7.5 m clear in the middle, 5.5 m at the edges, piers 1.8 m behind the barriers like today's footbridge.
7. **A real quay.** Stone quay wall with coping, steps, ladders, bollards, tyres and rope, a rail crane, nets, fish boxes and the Halden fuel berth. Boats are moored in order: trawlers alongside,
   dinghies on two pontoons, a ferry and the three-master. *Build:* 4 boat types as instances that rock in the vertex shader. *Cost:* 4 calls, about 40k triangles. The quay itself merges, 12k.
8. **Breakwater and lighthouse point.** A curved stone mole about 180 m long closes the bay and gives the water an edge. The tower stands on rocks with a cottage and a white wall, with nothing tall within 45 m.
   At night and in rain two soft beams turn slowly. *Cost:* 8k triangles, 1 call for the beams (vertex shader, no script time).
9. **Night that glows from the street.** Lamp pools come from sky's light map. I add spill lamps at shops, wash lights on landmarks, strings of bulbs along the quay and long light streaks on the water below them.
   About a third of windows are lit, most shops, and the market hall glows like a lantern. *Cost:* 2 calls, 3k triangles, no real lights.
10. **Pit building with open garages.** Bays line up with the boxes. Each garage is a real room 7 m deep with tool walls, tyre racks, lit strips and a half-raised shutter, in 3 variants; the player's own has a header panel
    in the team colour. Above: glazed lounge with mullions, balcony with rail and spectators, stairs, roof plant, race control tower. Two characters: Kestrel is timber, glass and grey stone under a long
    folded roof; Marrow is arched brick goods sheds. *Build:* instanced bays (38 at Kestrel, 25 at Marrow (m)). *Cost:* 4 to 5 calls, about 25k triangles.
11. **Grandstands with people in them.** Stepped rows, each with a strip of cut-out spectators, so rows slide past each other as you go by instead of smearing. Some stand and wave (vertex shader). Steel frames, stairs,
    a ribbed roof, a back wall with sponsor boards. At Marrow also people on balconies and rooftops. *Cost:* 2 calls, 10k triangles, 2.8 MB (0.7 MB at Low, as now).
12. **Gantry and bridges.** Start gantry as a steel lattice with five proper light pods and a lap board. Kestrel gets a modern truss bridge. Marrow gets a riveted iron arch bridge with stair towers and lanterns.
    *Cost:* 6k triangles, 1 call for lettering; the boards keep the existing sponsor texture.

Gulls (40 instances, 1 call, vertex shader) go in if there is room at the end.

## 5. Near and far

The cars never leave the road, so each building's detail can be fixed when the town is built. There is no switching, so nothing pops.

| | where | shape | triangles each |
|---|---|---|---|
| Near | first row, both sides | everything above, on the street front only | 500 to 1100 |
| Middle | second row, to about 90 m | floors as window quads, real roof and chimneys, no recesses | about 150 |
| Far | hill and skyline | gabled house with painted windows, rows following the slope | 20 to 26 |

About 390 near, 250 middle, 450 far. All three share one material and one colour set, so the joins do not show.

## 6. Budget

| in view, High | now | plan |
|---|---|---|
| Whole street scene, driver's eye | 50 to 90 calls, 130 to 170k triangles (m, studio page, level 1, no cars) | 80 to 125 calls, up to 350k triangles |
| Town, quay and boats alone | about 6 calls | under 30 calls, about 200k triangles |
| Building textures | 1.75 MB | 28 MB High, 7 MB Medium, 1.75 MB Low |
| Vertex data | small | about 25 MB High, under 5 MB Low |
| Build time | | aim for under 250 ms on this machine |
| File size | | about 70 KB of source |

**Level 0 stays light.** Same map, same roofs, same colours, same landmarks, so it is the same town. It drops window recesses, sills, street clutter, people on balconies, bulbs and gulls, uses 128 px tiles,
halves the far houses, and casts no shadows (as now). Target: no more calls than today, under 25k town triangles in view, 1.75 MB. That is more triangles than today's boxes, so I will compare
frame time before and after at level 0 and cut far houses first if it is slower.

## 7. Chosen plan, in build order

1. Tile set, quad writer and plot walker. Replace every box with district terraces and roofs. *This alone answers "flat boxy buildings".*
2. Pit building, garages, stands and gantry at both circuits. Kestrel gains nothing from the town work, and crew needs the garage front settled early.
3. Landmarks: Lighthouse, Customs House, Fish Market, Tollgate arch; then Chandlery, Ropewalk, Slipway, sail loft, church.
4. Quay wall, boats, breakwater, crane, bridges.
5. Shopfront life and night dressing, tuned together with sky.
6. Level 0 and 1 pass, frame time and load time, then harsh screenshots from the driver's seat and from every trackside camera.

New files next to mine: `src/render/town/kit.js`, `tiles.js`, `landmarks.js`, `quay.js`.
Every step is checked with `clear`, `keepOut` and `blocks`, plus a list of taken spots shared between stands and town so nothing overlaps again.
Trackside cameras sit 5.6 m up, just behind the barrier, so awnings pass under their view. The arch and bridge are the only things that can block one, and both get their own pictures.

## 8. What I need

- **supervisor, world.js:** (a) skip the three Kestrel corner-stand zones in `keepOut` when `street` is true. (b) start the sea about 100 m of lap earlier (from s 1060, not 1179), so the lighthouse
  stands on a point with water behind it. (c) let me draw Marrow's street lamp posts, and add `ctx.lamps = []` for sky's light map. (d) a yes or no to the road passing under the Tollgate arch.
- **sky:** settled on the board. About 250 lamps go into `ctx.lamps`; brightness as listed (windows 0.5 to 1.3, shops 1.8, lamps 10, lighthouse 14). Static buildings are drawn into a
  whole-circuit shadow map once, plus a sharper 120 m window redrawn every 20 m, so real recesses and balconies are cheap shadow casters. I set `userData.live = true` on what moves (boats, flags, gulls, beams).
- **crew:** as they asked, 4.5 m in front of the garages stays clear and 3.4 m high, your garage door is open. I build the room and its walls, you own the apron. Yes please to your figures for marshals and neighbours.
- **liveries:** two colours for the player's garage header. Changing livery does not rebuild the world, so I will export one material whose colour can be set. Please keep the sponsor names and colours stable.
  Their Harbour Lights design shows our skyline, so I will send them the outline once the landmarks stand.
- **smoke** (optional): slow chimney smoke from three points I will list.
- **sound** (optional): gulls and rigging along s 1160 to 2340, and a short echo under the arch at s 2505 to 2520.
