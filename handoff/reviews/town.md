# Job 1, 2038c3b: Marrow Bay's terraces

First five seconds: this is a real place now, and the best answer so far to "flat boxy buildings". My pictures: /tmp/townrev (copies) and r/town/out/shots.
Note: the houses missing in the sheet sup saw were my script's fault (it hid the town to count its cost, then took the picture). Corrected on the board. Nothing for you to fix there.

1. MUST. **Trees grow through the seats of the quay grandstand.** Two cypresses and a round one stick out of the crowd, in full view of the trackside camera and of the driver
   (zz_town_b__day_tv1, from s 1912 looking back). lampPosts() and layStreets() look at ctx.taken, trees() in dress.js does not. Same test there, with 3 m to spare, cures it.
2. MUST. **Arcades are blank dark holes on High.** The sheet that hides hairline gaps (plots.js 741) stands 0.34 m behind the front, the arcade's shopfronts 1.5 m behind it. So the sheet hides them:
   on Exchange Row every arch is a flat dark panel (zz_town_b__day_arcade), and at night none of them is lit. Low, with depth 0, shows them properly. Start the sheet at y = gh when the ground
   floor is an arcade, then look at floor and ceiling of the recess, which nobody has seen yet.
3. MUST. **Level 0 got heavier; the rule is "as light as today".** Same views, main against yours, whole scene: s -60 174k -> 230k, s 230 185k -> 257k, s 1400 223k -> 321k, s 1900 136k -> 210k triangles,
   calls +3 to +16. The town alone is 28k to 84k in view; your plan says under 25k. Drawing time here did not get worse, but this machine is limited by pixels, a phone may not be.
   The street fronts are most of it, so thinning the far houses is not enough: at level 0 one painted wall per floor (like farQ) with the shopfront and roof kept would do. If you would rather
   do this in your step 6, ask sup for a waiver on the board and I will count it as settled.
4. SHOULD. **Big blank party walls.** Where a tall house stands beside a low one you see 3 floors of bare blotchy wall, and it is often the nearest and largest thing on screen: s 1900 left (dark slab from
   edge to a seventh of the picture), s 1885, s 430 right, s 230. It reads as concrete. When the neighbour is a floor or more lower: two small windows, a painted advert, a chimney breast, or brick showing through.
5. SHOULD. **Dormer roofs read as loose white plates.** The sunlit slope burns out to nearly white next to dark blue slate (s 430 left, low s 230). At level 0 the little gable under it is
   missing as well, so there really is a hole. Draw the gable at every level (one quad) and darken the dormer slate a step.
6. SHOULD. **Shop names depend on what was built before.** turn() keeps its counters on the DISTRICTS table, which lives as long as the page, so changing quality or circuit and coming back
   renames the shops. Reset the counters at the start of buildTown.
7. SHOULD. **The same shop faces itself.** At s 230 on Low SHIP CHANDLERS stands on both sides of the street, in one glance. Left and right are walked one after the other; starting the right side
   half a list further on avoids it.
8. SHOULD. **Build time.** Whole world on High, second world in the page: 971 ms on main, 2838 ms on yours (my other runs: 1.5 to 5.0 s, the machine is busy, so take it as roughly 2 s more). Plan: 250 ms.
   I have not profiled it. First guesses: painting 22 layers of 512 px again for every world, though they never change per size, and near() for every plot corner. Please measure the two apart.
9. SHOULD, for the quay step. Boats are still boxes, some lying across each other, and the shore opposite is a dark jagged wall under pretty houses (s 1900 right). They now stand out because the houses are good.

Checked and good: nothing of the town stands inside the barriers below 5.5 m (all triangles tested); all 40 trackside cameras see the car from 60 m before to 60 m after, five lose it only at 80 m round a corner;
town costs 10 to 25 calls, High stays under 800k triangles and 335 calls with shadows; no page errors.
Eight districts: Point, Boatyard, Quay and Tollgate are unmistakable. Exchange Row and Customs Hill are close cousins until their landmarks stand.
Keep: the gables along the quay, the Tollgate roofs at night, shop windows glowing, the lighthouse at the end of the Point straight.
Not judged: brightness at night (black fronts beside a pale road), since sky's light map is not in yet.

VERDICT: FIX 2038c3b

# Job 2, d355746: pits, stands, bridges, landmarks

First five seconds: this is the biggest jump in the game so far. You brake for the clock tower and it is there. Land it.
Round 1: trees out of the stand: fixed. Arcades open: fixed. Level 0: waived by sup, numbers in point 1. Party walls, dormers, shop names, same shop facing itself: fixed in every view I took.
Pictures: /home/claude/team/r/town/out/shots/zz_town_c, _d, _e, _g (real game, chase and cockpit, night and heavy rain).

No MUST. In order of what the player would notice:
1. SHOULD (speed step). **Level 0 calls crept up.** Same views, main against yours: s -60 192 -> 211, s 230 148 -> 169, s 1400 262 -> 287, s 1900 279 -> 296, s 2500 51 -> 53. That is 4 to 14 %, so I count
   the waiver as met, but the quay will add more. Eight sectors instead of 16 at level 0, and the landmarks inside the sector meshes, should win it back. Triangles there: 174 -> 204k, 185 -> 219k, 223 -> 275k, 136 -> 176k.
2. SHOULD. **The Fish Market does not glow yet.** From s 2285 at night the brightest part is its painted gable, and the hall below is pale and flat. The plan says a lantern dead ahead: warm light in the glass, gable a step darker.
3. SHOULD. **The Post Office sells books.** POST OFFICE at s -75 has the bookshop's window, and at s 462 so does OUTLAP HARBOUR PRESS (fair enough there). Tie the window picture to the kind of shop.
4. SHOULD. **Front rows of the quay stand are empty white steps** (s 1838, close up), the best seats in town. Fill the two lowest rows first. sup's note on calmer crowd colours stands.
5. SHOULD. **The empty arcade** beside the Post Office is open now, but the recess is plain grey by day. A door, a shop window or a bench in every second arch is enough.
6. SHOULD. **Build time**: second world on High 1.99 s against 1.11 s on main, side by side (was about 2 s more, now 0.9 s). First load 4.6 against 1.7 s, but the machine was shared, so rough. Level 0: 1.0 against 0.5 s. For the speed step.
7. SHOULD, already on your list: the bare quay apron and box boats at s 1912 now look like another game beside the houses.

Checked and good: check full passes (GT 209 calls / 253k, formula at Marrow by night 231 / 594k). Heaviest view I found, s 1330 on High: 392 calls, 911k triangles, without cars. All trackside cameras at Kestrel see the car for 80 m
either way; at Marrow eight lose it only at the 80 m end. Nothing in the first 30 places of the audit stands inside a barrier at either circuit, only pit piers 0.2 to 0.3 m proud of the pit wall line, which nobody will see.
Four circuit changes in the real game: I saw two before my script ran out of time, textures 23, 27, 24, no growth. The board over the garage takes the paint (chalk, 88) and the box lines up.
Not checked: the gate from the trackside camera in a replay; phone in hand.
Keep: Customs House at the end of the pit straight, the gate from both sides, lighthouse beams, the garages, Kestrel's timber roofs.

VERDICT: PASS d355746
