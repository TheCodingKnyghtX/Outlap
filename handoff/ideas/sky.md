# Sky, light, shadows and finish: ideas and plan (round one)

## What is wrong today (from the baseline pictures and the code)
- Sky: a flat noise pattern on the dome. No volume, no bases or tops, and it costs 15 noise layers per sky pixel every frame.
- Horizon does not match: the sky goes through the tone curve, but three adds fog *after* the tone curve, so far hills fade to another colour.
- Shadows stop 46 m from the car. Beyond that the whole land is evenly lit. Edges crawl with a dot pattern, clearest at night.
- One dark fuzzy plane under the car makes a halo 1.5 car widths wide, also over sunlit road.
- Night is one white moon at noon strength. Street lamps light nothing.
- Bright red goes peach (brake lights, pit stop picture) because the tone curve washes out strong colours.
- Dry road is speckle. Wet road mirrors only the sky, never the lamps, cars or walls.

## Tested this round (scenarios `w/sky/tools/sc/sky_idea.mjs`, `sky_idea2.mjs`, throwaway)
- HDR half-float target with 4x MSAA and a depth texture works in r188, no GL errors. So does a noise volume drawn on the GPU.
- Clouds ray-marched into a 1024x384 dome texture already read as real clouds in four weathers: `w/sky/out/shots/sky_idea__sheet.png`.
  Still too soft and too large overhead; that is tuning.
- Three sun maps (idea 2): shadows now cross the whole landscape, and each frame draws *less*: 121 calls instead of 140, 329k
  triangles instead of 402k (level 1, Kestrel, morning). Picture: `w/sky/out/shots/sky_idea2__sheet.png`.
- **Not measured: GPU time.** This machine draws in software. All GPU times below are my estimates for 3440x1440 on his card and must be
  checked on his PC. I will build a small GPU timer read-out (EXT_disjoint_timer_query) for that.

## Techniques

**1. Clouds with volume.** A 64-cube noise volume is made on the GPU at load. Clouds are marched (56 steps, 5 light steps towards the sun)
into a dome texture, 8 rows a frame, so the sky renews about every 1.6 s. Two textures cross-fade, both moved by the wind, so nothing ghosts.
On screen it is two reads plus a fine noise that sharpens the edges.
- Weather sets cover, base height, thickness and density: clear = scattered fair-weather heaps and thin high streaks; drying and changeable =
  broken cloud with blue gaps; overcast = textured deck; rain = low dark base, ragged shreds under it, grey rain curtains on the horizon.
- Time sets colour: gold rims in the evening, moonlit at night, a warm glow on the cloud base over Marrow Bay.
- Cost: 3072x768 dome, about 0.2 ms. Less than today's sky per pixel. Level 1: 2048x512.
- Level 0: the same, 512x192, 24 steps, one row every other frame. One texture read per pixel, cheaper than today.

**2. Sun shadows in three layers.** (a) Whole circuit, 4096 map, drawn once at load, about 37 cm per texel. (b) A sharp 120 m window of static
things, 2048, redrawn only after 20 m of travel. (c) Moving things only (car, crew, debris) in a tight 28 m box every frame, about 1.4 cm per
texel. Smooth 5x5 filter instead of dots. On top: drifting cloud shadows (256 map from the cloud field) and smoke's plume shadow.
- Build: three ordinary three.js lights with their own layers; my light code reads the three maps for one sun. No fork of three.
- Cost: fewer draws than today; about 0.4 ms more reading, 100 MB of depth maps. A redraw of (b) is one frame in about 25.
- Level 0: exactly today's single 1024 map.

**3. HDR scene and one final grade.** Scene goes to RGBA16F, 4x MSAA. One last pass does exposure, tone curve, colour grade, very light vignette
and dither. The curve keeps hue, so brake lights stay red and liveries look like the paint chips; sunlit white lands near 0.93, not burnt.
Grade per time and weather: morning cool shadows and pale gold, midday clean, evening warm light with petrol-blue shadows, night deep blue
against amber lamps, rain a little less colour but never grey mud.
- Cost: 0.3 ms resolve, 0.3 ms last pass, about 300 MB at his resolution.
- Level 0: no target, no pass. The same curve and grade are compiled into the materials through three's custom tone mapping slot, so the look matches.

**4. Bloom.** Half-size copy, six steps down and up, soft knee. Judged by the strongest of r, g, b, so red lamps bloom too. Starts at 1.6, full at
3.2. Small and tight by day, wider at night and in rain. Cost 0.3 ms. Level 0: none; lamps keep their bright cores.

**5. Ambient light that knows where it is.** (a) A baked "how much sky is overhead" map of the circuit, so streets, stands and forest edges are
darker than open grass; one read, stable, levels 1 to 3. (b) Half-size screen AO from depth, 8 reads plus blur, levels 2 and 3, about 0.4 ms,
faded out under 1.6 m so cockpits stay clean. (c) Car contact in the road shader: four tyre patches and the floor, darkening ambient light
only. Replaces the halo plane on every level and saves its draw.

**6. Lamp light map for the night.** Every lamp in `ctx.lamps` (about 250) is painted once at load into a two-layer top-down map: colour, and
direction with height. Every material reads it and gets one proper light, so pools of light slide over the bodywork at speed. Moon falls to a third.
- Cost: two reads, night only; 5 or 500 lamps cost the same. Limit: where two lamps overlap, their direction is averaged.
- Level 0: today's moon.

**7. A road that is right dry and wet.** One baked asphalt tile (stones, normal, roughness) replaces six noise reads. Polished racing line with a
sheen against low sun, tar seams, repairs, rubber where cars brake, grit off line. Wet: dark film, ripples near the camera, sharp mirror
puddles exactly where the physics `puddle()` puts them, matt drying line. Reflections march 12 steps through *last* frame's half-size
picture and depth, moved to today's camera, then stretch downwards into long wet streaks for lamps, brake lights and walls. Misses fall back to the cloud
environment map.
- Cost: dry is cheaper than today; reflections about 0.5 ms, only when wet, levels 2 and 3. Level 1: environment only. Level 0: environment and baked tile.

**8. Air.** Fog takes the sky's colour in the view direction, glows towards the sun and lies lower in the morning. Light shafts from the sun through trees,
streets and cloud gaps: one quarter-size blur of 24 reads, only when the sun is on screen, levels 2 and 3, 0.1 ms. Level 0: plain fog, colour corrected.

**9. Reflections with a real sky.** The environment map holds the marched clouds, a horizon line, dark land or skyline band and road below, without the
sun disc (today it counts twice). In changing weather it is redone about every 20 s, not on every small step as now, which can hitch.

**10. Resolution scaling inside the target.** The canvas stays full size; only the scene target shrinks and is sharpened when enlarged. Text stays crisp.
Changes in four fixed steps.

Total estimate, his PC at High: about 6 to 7 ms GPU of 16.7. Script: under 0.15 ms extra.

## What must keep working, and how
| thing | handling |
|---|---|
| Glass, skids, fences, blending | now blended in linear light, so dark marks look a little different; I retune them with their owners |
| Cockpit near geometry | near and far are read every frame; no AO under 1.2 m; no depth of field or motion blur |
| Menu view offset | everything is worked out from the camera's real projection matrix, never from field of view |
| Resizing | targets rebuilt once per change; last-frame reflections off for one frame |
| MSAA and tree edges | 4 samples in the target; last pass writes solid alpha, which should also stop the pale specks on far trees (cause suspected, not proven) |
| No float targets on a device | falls back to the level 0 path |
| Switching quality live | canvas anti-aliasing is only made when starting at level 0; a later switch to 0 draws through a plain 8-bit MSAA target |

## Plan, in build order
1. `post.js`: target, linear depth, last pass, sizes and scaling, `fx.scene`, matching level 0, fog fix. **Merge early: every colour in the game shifts slightly here.**
2. Shared light code: uniforms, `LIGHT_GLSL`, `cabinVis`, `skyVis`, three sun maps, lamp map, sky-overhead map.
3. Clouds, cloud shadows, environment map.
4. Bloom, exposure and grade: four times by six weathers, one contact sheet.
5. Road dry and wet, reflections, ripples, car contact.
6. AO and light shafts. 7. Speed pass, level 0 check, GPU timer on his PC.
If time runs short, drop in this order: shafts, AO, reflections at level 2 (keep at 3).

## Interface
**Uniforms in `U`** (added by sky.js at load; keep `Object.assign(s.uniforms, U)` first in your own `onBeforeCompile`; materials without one get it by themselves)
| name | meaning |
|---|---|
| `uSunDir` | vec3, towards the sun, or the moon at night |
| `uSunCol` | colour x strength, already dimmed by cloud cover |
| `uSkyCol`, `uGndCol` | ambient from above and below, x strength, environment included |
| `uFogCol`, `uFogDen` | fog colour, linear, and density |
| `uExposure` | already applied in the last pass; for information only |
| `uDepth`, `uDepthOn` | half-size scene depth in metres along the view axis, sky = 1e5; valid only inside `fx.scene` |
| `uFxRes` | pixel size of the target `fx.scene` is drawn into |
| `uSmokeMap`, `uSmokeMat`, `uSmokeOn` | from smoke; I multiply the sun by exp(-2 R), levels 2 and 3 |

**GLSL, `LIGHT_GLSL` from sky.js** (fine in a vertex shader): `float sunVisible(vec3 wp)` static and cloud shadow, 1 = lit; `vec3 lampLight(vec3 wp)` street lamps,
0 by day; `vec3 airFog(vec3 rgb, vec3 wp)` on straight colour, before premultiplying.
**Per pixel in built-in materials**, set after `normal_fragment_maps`: `cabinVis` scales sun and lamps, `skyVis` scales ambient and reflections. Simple parts: `material.userData.sky = 0.35`.
**World:** `ctx.lamps.push({ x, y, z, color, reach, power })`, y = lamp head in world metres. Everything under `world.root` counts as static unless `userData.live = true`.
**JS:** `post.render(scene, cam, fx)`, `post.size(w, h, pixelRatio, scale)`, `post.dispose()`, `sky.bake(world)` once after the world and crew are built. I call `fx.shade(renderer)` before the main pass.
**Texture units:** 16 per material. My shared code uses up to 8, so keep your own to 7 or fewer.

**Brightness (linear, strongest channel, sunlit white paint about 1.25, bloom 1.6 to 3.2)**
| 0.5 to 1.3 no bloom | 1.5 to 2.2 a hint | 3 to 6 clear glow | 6 to 20 strong |
|---|---|---|---|
| windows, dash screens, boards, running tail lamps | shop fronts, signs, warning lamps | brake lights, shift lights, head lamps, garage tubes | lamp heads 10, lighthouse 14, sparks, flame, release light |

Never use `toneMapped: false`: with one last pass it does nothing. Pale paint stays at or under #d6d8cf.

## Settled with others, and open
- smoke: interface above agreed, both ways. town: lamps, static shadows and window levels agreed. cockpit: `cabinVis`, no AO near the eye. crew and cars: lamp levels fit.
- sup, hooks (about 12 lines): game.js (make Post, size, render, bake), world.js (`ctx.lamps`, floodlights push into it, return it), tools/studio.js through the same Post.
- **Open:** who owns rain lines, skids and driving line in effects.js? Each needs a line or two for HDR. I can do it.
