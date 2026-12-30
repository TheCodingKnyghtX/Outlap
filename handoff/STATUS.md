# Status at handoff (Dec 29, 2026, paused by the player)

Written by the supervising Claude from the helpers' own board posts and reviews, not by each helper.
Full detail: `board.jsonl` (all messages), `reviews/<area>.md` (verdicts and exact defects), `ideas/`, `gallery/`, `TEAM.md`.
In the old files, paths like `/home/claude/team/w/<name>` mean that area's git branch, and `./board`, `land` do not exist here.
Every branch below passed `tools/check` (lint + build) when saved. None of the unmerged work has passed the full check on a merged tree.
`[WIP]` commits are unreviewed.

## Already in main
Game core fixes; full replays; new gear changes, three gearbox types and ratios; HDR picture with one tone curve; car-body
groundwork (about half the draw calls); driver helmet; Marrow Bay harbour town first step (check `git log main`).
Reference laps and medal times are NOT yet redone for the new gearing.

## Areas
| name (area) | branch | Held by | state | what it was doing / what is next |
|---|---|---|---|---|
| Nimbus (sky: clouds, light) | `sky-clouds` (newest), `sky` | Codex (`codex/sky`) | [FIX]/[WIP] | Shadows over whole circuit, lit street lamps, fog; a fix for 3 review MUSTs at 6782109 awaits re-review. Clouds built on sky-clouds. Next: rain sky structure, bloom, colour grade. `sky-next` is an older side branch. |
| Jack (crew: pit crew) | `crew` | Codex (`codex/crew`) | [REVIEW] 904ce45 + [WIP] | First complete moving stop for all three cars. Next: roll old wheels away before GO, give idle men jobs/poses, hands touch tools, set userData.live on the group, pose tweaks. Cameras should take view direction from model.root so jacking is visible. |
| Dash (cockpit: interiors) | `cockpit-next` | Codex (`codex/cockpit`) | [WIP] | GT interior (dash, live screen, lamps, switches, cage, hands), just short of review; unlit lamps looked lit by day. Formula and coupe interiors not started/finished. This is the furthest behind. |
| Panel (cars: exteriors) | `cars` | Codex (`codex/cars`) | [FIX] b5616aa + [WIP] | GT exterior done, see reviews/cars.md for fixes. WIP on deeper, dished wheels. Then coupe and formula. |
| Pinstripe (liveries) | `codex/liveries` → `liveries` | free | [REVIEW][liveries][codex] [PR #1](https://github.com/TheCodingKnyghtX/Outlap/pull/1) · `2dea370` | Fixed Formula reveal, fast picks, wet/dry credit and Your Lap fallback. One Marrow gold correctly earns three designs. Incremental review and `tools/check full` passed, 57 car/paint combinations tested. Next review Claude’s base and integrate after core, before GT. Preserve wingBack orientation and rerun full checks. Physical devices and other browsers still untested. |
| Mason (town: buildings) | `town`, `town-ridge` | Codex (`codex/town`) | [PASS] partly / [WIP] | Quay, boats, breakwater, street life on `town`; `town-ridge` gives Kestrel corners landmarks (watermill, pond, barn, quarry, tower). Nothing may block trackside cameras or distract at braking points. |
| Puff (smoke and dust) | `smoke` | Codex (`codex/smoke`) | [REVIEW] 5757350 + later commits | Volumetric smoke, dust, spray, sparks; second review pending. Includes crew.cues hook for sound and smoke: crew must empty crew.cues at the start of update(). |
| Revs (sound) | `sound-next` (newest), `sound` | Codex (`codex/sound`) | [FIX] 9a3d8d1 | New engine voices: V8 and six had too much hiss, coupe drowned in cockpit, level 0 cost doubled. Fixes in progress on sound-next; check the sound worktree WIP too and reconcile. Never heard by a person; only measured. |
| Bolt (core: bugs, speed) | `core` | Codex (`codex/core`) | [REVIEW] ca1be4a + [WIP] | Smaller corner HUD panels in cockpit view, torn debris. WIP in game, world, track, menu, studio. |

## Then
Merge in this order: core, liveries, cars, crew/smoke, town, sky, sound, cockpit. After each: `tools/check full`.
At the end: `node tools/ghosts.mjs`, retest driving, crashes, pit stops, controllers, phone layout.
Never tested on real hardware: GPU frame time, wheel, controller, Firefox, Safari, phone.
