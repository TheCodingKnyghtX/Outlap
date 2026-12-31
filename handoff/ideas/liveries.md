# Liveries: ideas for round one

Tested on today's GT body in the studio (tools/sc/liveries_proto.mjs, picture in w/liveries/out/shots/liveries_proto__four.png).

## What I found
- Every car today is one drawing in five colour sets. The roof, pillars, nose, tail panel and wing are plain coloured parts, not painted.
- The player mostly sees the car from behind (picture 2). There, the paint shows only as a stripe on the rear deck and a coloured wing.
  **Rule for every design: it must be recognisable from the chase camera**, so the tail panel, rear deck, roof and wing need paint.
- Designs can be drawn in real car measurements (metres along the car, metres above the ground) and mapped onto the body. A test
  waterline at 0.50 m came out dead level round the whole car, and lettering keeps its shape. This replaces guessing pixel positions.
- Drawing time for one 2048x1024 design here (slow software drawing): 7 to 12 ms for simple ones, 80 ms for contour lines. Fine at load.
- Two limits seen in the picture: lines thinner than about 12 mm vanish from 8 m away, and near-white tops burn out in midday sun.
  So: 12 mm minimum for lines that matter, and no paint brighter than about #d6d8cf on new designs.
- The formula car reuses the same patch of texture for engine cover, sidepod and tub, so a mark on one also appears on the others.
  Different layouts there need its own texture map per part (request to cars).
- The ghost car draws a full-size livery (8 MB of canvas) that is never shown. Skipping it saves memory and time on phones.

## Originality check (applied before each design is accepted)
Avoided on purpose: pale blue with orange; white with parallel red and blue stripes; black with gold lines; red and white chevrons or a
white nose with a red rear; orange with blue or charcoal on an open-wheeler; dark green with yellow; silver with turquoise; twin centre
stripes; a different plain colour per panel; a car split left and right in two schemes; animals or dots used as an all-over print;
national flags and real signal flags. Sponsors only from TEAM.md, in our own lettering.
**Honest warning about today's set:** "Chalk and red" and "Tangerine and slate" on the formula car come close to two well-known
real colour schemes. I suggest keeping both names and colours and changing only their formula layout: chalk body with slate
engine cover and a thin red sash; slate nose and cover with tangerine sidepods. Never locked, never removed. Supervisor to decide.

## The designs
The original five stay open for ever, with today's sash, redrawn cleanly and extended to roof, tail and wing.
Fourteen new ones. All work on all three cars, with number, sponsors and main shapes placed separately per car.

| # | Name | Colours | Layout idea (what makes it different) | From behind | Best on | How you get it |
|---|------|---------|---------------------------------------|-------------|---------|----------------|
| 1 | **Waterline** | oxide red #8d3b2b, pale grey-green #cfd4c8, ink #16262c | One true level line round the whole car, like a hull. Draught marks at nose and tail | Tail split at the same height, marks climb the end plates | GT | Open |
| 2 | **Signals** | harbour blue, yellow, brick, chalk on slate keylines | Door, bonnet, roof and tail each carry one large geometric flag of our own (notches, steps, half discs) | One flag fills the rear deck, another the wing | Coupé | Open |
| 3 | **Big Figure** | sea green #3f7f86, cream #d9d2bd, ink | Only lettering: your race number, door-high, repeated across bonnet and roof, cropped by the panel edges | Number across the deck | Formula and GT | Open |
| 4 | **Your Lap** | charcoal #1b2329, coral to plum, cream line | Speed graph of *your own best lap* as a skyline from nose to tail, throttle and brake bars below, lap time by the door. Redrawn after each new best | Lap time in large figures on the tail | GT | 1 clean lap |
| 5 | **Workshop** | three primer greys, masking-tape ochre, oxide | Unfinished car: bare panels, tape edges, stencil lettering, grease-pencil notes with your stop time | Taped tail, handwritten "check wing" | Coupé | 1 pit stop with new tyres |
| 6 | **Contour** | stone #cfc9b4, moss, rust | Map contour lines over the whole surface. Peaks sit on the wheel arches, the number is the spot height | Closed rings on the deck | GT | 3 clean laps at Kestrel Ridge |
| 7 | **Rope Walk** | deep oxblood #4a1c22, hemp, off-white | One continuous three-strand rope, over the bonnet, round the number, tied off at the tail | The knot | Coupé | 10 miles at Marrow Bay, clean or not |
| 8 | **Works Drawing** | drafting blue #234a68, chalk lines | The car drawn on itself: centre lines, section marks, real wheelbase and track figures of that car | Rear view dimensions | Formula | Finish a lap in all three cars |
| 9 | **Downpour** | slate #35454d, mint grey, one signal red | Long drops blown back from the front arches, sparse at the nose, dense at the tail | Solid pale tail with gaps | Formula | 2 clean laps on a wet track |
| 10 | **Harbour Lights** | night indigo #171b33, lamp amber, water green | A town skyline along the sills with its reflection below it. Windows glow faintly after dark | Lighthouse and beam across the deck | GT | 2 clean laps at night |
| 11 | **Cadence** | sand #c8b48f, brick, ink | Upright bars, very thin at the nose, each a fixed step wider, to one broad band at the tail | Broad band and wing in brick | Formula | 3 clean laps in a row within 1 second |
| 12 | **Barred Wing** | cinnamon, cream, dark bars | Layers of long feathers fan back from the front arch, over door and roof. No bird, no eye | Tail feathers across deck and wing | GT | Bronze at Kestrel Ridge |
| 13 | **Launch** | varnished mahogany, cream, bottle green | Planked like a small wooden boat: long tapering planks, dark seams, brass pins, deep gloss | Transom with the car's name | Coupé | Silver at Marrow Bay |
| 14 | **Engraver** | pewter and pale champagne, real metal finish | Fine rosettes like a trophy or banknote, turning round the number and both circuit outlines | Rosette on the deck, plain metal wing | all | Gold on any circuit |

My three best: **Your Lap** (nobody else has the same car), **Contour** (tested, reads well), **Waterline** (tested, simple and strong).
Later, cheap extras: a gold pin by the number for each of the six circuit-and-car pairs with a gold time, on any design; and a
second colour set per earned design.

## Unlock rules
- Everything uses facts the game already has when a lap ends (time, valid, wet, car, circuit, time of day) or when a stop ends.
- Clean lap = the lap counts today (no track limits, no reset, no pit stop). Driving aids do not matter.
- Medals keep today's limits: gold = reference time, silver 2.5 % slower, bronze 6 % slower, dry laps only. The sums move from
  menu.js to progress.js so board and unlocks can never disagree.
- A beginner in the GT at Kestrel Ridge should have Your Lap after the first clean lap, Contour after three, Workshop after one stop.
  That is three in roughly eight laps (my estimate, to be checked by playing), with no speed needed. Only numbers 12 to 14 ask for pace.
- Distance is counted when a lap is finished, clean or not. Nothing runs per frame.
- Earned is earned: deleting a record or a later rule change never takes a design away.
- Records from the first version count: on the first start, saved best laps give the clean laps, cars, medals and wet laps they prove.

## How progress is kept: src/progress.js
- One small entry, `outlap.prog`, beside the settings: `{ v, laps: { 'kestrel.gt': [all, clean, wet, night] }, dist, stops, run, best, got: { contour: date }, seen }`.
- Rules are a table: `{ id, need, have(p), text }`. The same table gives the unlock test, the progress bar and the sentence on the card.
- `progress.on(event, sel)` is called once from `handle()` in main.js and returns what was newly earned.
- `cfg.paint = { gt, formula, club }` remembers one design per car. Old `cfg.livery` is copied into it, unknown or locked ids fall back to petrol.
- Storage may be blocked in a sandboxed frame. Then progress lasts until the page closes, and the paint page says so in one line.

## Picker
- Drive page: the five swatches become one row: small side view of your car, design name, "Choose paint", a dot when something new waits,
  and the number field. Shorter than today, so weather moves up.
- "Choose paint" swaps the sheet's content (not a pop-up, which would cover the car). The car stays in view and changes at once.
- Page: back button and car name; "Ready" group, then "To earn" group; three cards per row (two under 380 px). Card: side view of the
  *actual* car in that design, name, and for locked ones a small lock, a bar and "2 of 3". Locked designs are shown in full colour, a little
  dimmed. Seeing the goal is the point.
- Mouse: hover shows it on the car after 0.15 s, click picks. Touch: tap picks. Keyboard and controller: arrows move and show, Enter or A picks,
  Escape or B goes back. Cards are normal buttons, so controller navigation finds them as it is. The keyboard has only Tab and Enter in the
  menu today, so I add arrow keys and Escape on this page (through the same `nav`). Targets at least 44 px high.
- A locked design can be tried on in the garage, with the rule under it. "Go to track" then uses your last owned design.
- A fixed line above the yellow button names the design and its story or rule. Screen readers get the same text, state is never colour alone.
- Lap board gets one quiet line when a lap moves something on: "Contour 2 of 3". Records page gets "Paint earned 9 of 19".

## The moment
On track: 5 seconds, right side, after the lap board has left, never in the middle of the view: side view of the car, "New paint: Contour",
the reason, two rising notes. Several at once queue up.
Back in the garage: a line above the yellow button, "New paint: Contour. Put it on". The new paint then sweeps from nose to tail behind a
band of light, about 0.8 s (instant with reduced motion).

## How designs are drawn
- A design is one function `draw(p)`; p is a small painter in metres: `p.side(z, y)`, `p.top(z, x)`, `band`, `level`, `text`, `field`, and per car
  anchors (arches, door centre, number spots, sponsor spots). It runs per side, so text is never mirrored.
- One texture per car with every painted part in it (shell, roof and pillars, nose, tail, wing, end plates, mirrors). Fewer materials, so
  slightly fewer draw calls. Damage keeps working because marks belong to the surface.
- Each design also gives `base, a, b, num`, `suit`, `glove`, `trim` and `finish` (gloss, satin, raw, metal) for crew, cockpit and materials.
- Changing paint redraws the same canvas and recolours materials. The car is not rebuilt, and browsing
  designs in the garage makes no new textures.

| | Now | New, Medium and up | New, Low (phones) |
|---|---|---|---|
| GT and coupé | 2048x1024, 10.7 MB | 2048x1536, 16 MB | 1024x768, 4 MB |
| Formula | 1024x1024, 5.3 MB | 2048x1024, 10.7 MB | 1024x512, 2.7 MB |

(With mipmaps. No bigger size at Ultra.) Low is lighter than today, and draws a quarter of the pixels. On Low the canvas is released when you go to the track.
- Harbour Lights has one extra 512x256 glow texture (0.7 MB) from Medium up, brightness 0.5 to 1.3, below the bloom start.
- Card pictures: draw the design small once (512x384), then look up each pixel of a 274x100 side view through the same map. No 3D rendering.
  Made one per idle moment after the menu is up, kept only for the current car: 19 cards, about 2 MB.
- Added code: about 20 to 25 KB, no images.

## Build order
1. progress.js with rules, medals, old records and a Node test; `cfg.paint`. Nothing visible yet, safe to merge first.
2. Painter in metres, redraw without rebuild, the five originals. Contact sheet scenario: every design from front, side and chase camera.
3. Waterline, Big Figure, Contour, Your Lap on the GT, then the other two cars. Look, fix, then go on.
4. Picker page with card pictures, all four input ways tested, phone upright and sideways.
5. Unlock message, garage line, lap board line.
6. The other ten designs, two or three at a time, each checked on all three cars at midday, evening, night and rain.
7. If time allows: light sweep, gold pins, second colour sets.
If the new texture map is late, steps 1, 4 and 5 and the GT and coupé flanks can go ahead on today's map.

## What I need
- **cars** (the one real dependency): (a) one paint texture with separate, non-overlapping room for shell, roof and pillars, nose, tail panel, wing,
  end plates, mirrors and, on the formula, tub, engine cover, each sidepod and wings; (b) an exported `skin(carId)` that turns car metres into
  texture position, from the same curves that build the body, so paint follows any shape change; (c) `model.repaint(design, number)`; (d) paint
  materials that take `finish`; (e) an option to build the ghost without paint, next to cockpit's
  "without interior". I can write (b) and (c) if cars prefers.
- **crew**: crew.dress(livery) as they planned (today the suits keep the old colours after a paint change). All designs will carry base, a, b
  and suit.
- **cockpit**: use `glove` and `trim` from the design, not a test for one exact base colour as carmesh.js does today.
- **sky**: sunlit pale paint must stay under the bloom start (they report about 1.25 against 1.6, good) and still show 12 mm lines.
- **town**: the finished Marrow Bay outline (lighthouse, clock tower, crane, gables) for Harbour Lights, which they offered. Their material for
  the header over the player's garage follows the livery's base and accent colour.
- **sound**: a short two-note "earned" sound, or leave to sound.tone.
- **sup**: small hooks in main.js (one call in `handle`, progress store, `sel()` reading `cfg.paint`) and game.js (repaint instead of rebuild when
  only paint or number changed); a decision on the two formula layouts above.
