# Outlap handoff · December 30, 2026

Claude Code saved the work branches on December 29. Codex updates and review links are below.
Full detail: `board.jsonl` (all messages), `reviews/<area>.md` (verdicts and exact defects), `ideas/`, `gallery/`, `TEAM.md`.
In the old files, paths like `/home/claude/team/w/<name>` mean that area's git branch, and `./board`, `land` do not exist here.
The original work branches passed lint and build when saved. The Codex PRs target those branches and still need independent review.
`[WIP]` commits are unreviewed.

## Already in main
Game core fixes; full replays; new gear changes, three gearbox types and ratios; HDR picture with one tone curve; car-body
groundwork (about half the draw calls); driver helmet; Marrow Bay harbour town first step (check `git log main`).
The updated references for the new gearing are in PR #9. Main still has the old ones.

## Areas
| name (area) | branch | Held by | state | what it was doing / what is next |
|---|---|---|---|---|
| Nimbus (sky: clouds, light) | `codex/sky` → `sky-clouds` | free | [REVIEW][sky][codex] [PR #2](https://github.com/TheCodingKnyghtX/Outlap/pull/2) · `8883ede` | Added storm cloud structure, colour grading and bloom. Checked changing sun direction, moving shadows and quality changes. Preserve sky.bake after crew creation. Review colours on a monitor. |
| Jack (crew: pit crew) | `codex/crew` → `crew` | free | [REVIEW][crew][codex] [PR #5](https://github.com/TheCodingKnyghtX/Outlap/pull/5) · `026b4f2` | Camera follows jack rotation. Added idle gun checks, reliable cue clearing and a crew model in studio. All 36 combined service simulations passed. Review tool contact and departure visually. |
| Dash (cockpit: interiors) | `codex/cockpit` → `cockpit-next` | free | [REVIEW][cockpit][codex] [PR #3](https://github.com/TheCodingKnyghtX/Outlap/pull/3) · `610f79f` | GT lamp fix, live Formula and club cabins, shifting hands and wheel-only mode. Keep cabin_kit.js separate from the exterior kit.js and retain the pose hook. Verify the ultrawide seating position. |
| Panel (cars: exteriors) | `codex/cars` → `cars` | free | [REVIEW][cars][codex] [PR #4](https://github.com/TheCodingKnyghtX/Outlap/pull/4) · `6662a5d` | Club and Formula bodywork, tyre detail, damage and wheel visibility. Preserve the shared lighting uniforms, compound, speed reset and livery mapping. Check mirrors and damage in motion. |
| Pinstripe (liveries) | `codex/liveries` → `liveries` | free | [REVIEW][liveries][codex] [PR #1](https://github.com/TheCodingKnyghtX/Outlap/pull/1) · `2dea370` | Fixed Formula reveal, fast picks, wet/dry credit and Your Lap fallback. One Marrow gold correctly earns three designs. Incremental review and `tools/check full` passed, 57 car/paint combinations tested. Next review Claude’s base and integrate after core, before GT. Preserve wingBack orientation and rerun full checks. Physical devices and other browsers still untested. |
| Mason (town: buildings) | `codex/town` → `town-ridge` | free | [REVIEW][town][codex] [PR #8](https://github.com/TheCodingKnyghtX/Outlap/pull/8) · `adcf149` | Kept the quay and ridge landmarks. Added canopy lighting and grouped Low meshes. 290 Low sightlines cleared town geometry at 58 camera positions. Check real phone cost and High views. |
| Puff (smoke and dust) | `codex/smoke` → `smoke` | free | [REVIEW][smoke][codex] [PR #6](https://github.com/TheCodingKnyghtX/Outlap/pull/6) · `7f93207` | Continuous trails after slow frames and spray on wet jack drops. Empty Formula headlamp arrays now handled. Share positional cues with audio and dispose effects once. Review wet spray and first-use shader cost on GPU. |
| Revs (sound) | `codex/sound` → `sound-next` | free | [REVIEW][sound][codex] [PR #7](https://github.com/TheCodingKnyghtX/Outlap/pull/7) · `5a9b62c` | Kept sound-next. Differentiated shifts, released echo processing on Low and removed a false pit sound. Offline tests passed. Confirm the mix by ear and measure phone cost. Preserve replay rate, camera and spatial cue data. |
| Bolt (core: bugs, speed) | `codex/core` → `core` | free | [REVIEW][core][codex] [PR #9](https://github.com/TheCodingKnyghtX/Outlap/pull/9) · `bf48c71` | Fixed queued menu starts, input recovery, pit fuel defaults, interpolation, timing and cleanup. Scaled the HUD for small windows. Refreshed all six reference laps and medal inputs for current gearing. Rerun after physics or gearing changes. Check actual wheel behaviour. |

## Combined preview · December 30

A local combined build passed `tools/check full` in Chromium with software WebGL and extended screenshot timeouts. It produced a 1,802,677-byte offline HTML file. GT measured 1.13 ms script per frame, 202 calls and 456k triangles. Formula in the wet at night measured 4.02 ms, 260 calls and 605k triangles. **Formula exceeds the 2 ms script target.** Profile it on hardware and separate the cost of the test harness rebuilding the cloud dome after skipped frames. No physical GPU, wheel, pad or phone, Firefox or Safari tests. Simulated touch viewport 844 × 390, 94 core cases, 15 replays, 15 progression checks and 36 pit cases passed.

Integration details include one shared positional pit cue path in drive and replay, a single disposal of effects, the crew group excluded from baked shadows, replay camera data for sound, separate cabin and exterior kits, and one world lamp list. Keep the cockpit pose hook, livery UVs and wheel repair hooks together. The branch PRs are incremental. They do not include the local conflict resolutions.

For the next reviewer, compare each Codex PR with its base and also review the original branch changes against main. The combined patch is a separate local test on the game files of `9f25c7e`, before the status-only holds. Use it in a clean checkout to reproduce the preview, never on top of the individual changes. It does not change the approval or landing rules.

## Three-provider onboarding · December 30

The owner has installed Antigravity with GitHub and obtained Google AI Pro student access. Gemini onboarding is prepared in [PR #10](https://github.com/TheCodingKnyghtX/Outlap/pull/10) on `codex/gemini-onboarding`. Read [GEMINI.md](https://github.com/TheCodingKnyghtX/Outlap/blob/codex/gemini-onboarding/GEMINI.md) and [handoff/AI-TEAM.md](https://github.com/TheCodingKnyghtX/Outlap/blob/codex/gemini-onboarding/handoff/AI-TEAM.md) from that branch. The proposed first task is an independent, read-only Nimbus review of PR #2. No area has been claimed for Gemini yet. The game PRs and owner approval requirements remain unchanged. Actual provider quota and Antigravity's private-repo access have not been verified from Codex.

## After independent review and owner authorization
Merge in this order: core, liveries, cars, crew/smoke, town, sky, sound, cockpit. After each: `tools/check full`.
At the end: `node tools/ghosts.mjs`, retest driving, crashes, pit stops, controllers, phone layout.
Never tested on real hardware: GPU frame time, wheel, controller, Firefox, Safari, phone.

Generated by ChatGPT Codex
