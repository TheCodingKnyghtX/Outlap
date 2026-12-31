# Owner playtest log

## Maintenance protocol
Any provider receiving owner feedback should record dated observations here through a PR, link or create actionable issues after checking for duplicates, and preserve corrections and positive feedback. Record local time/time zone when supplied, otherwise mark unknown; never invent exact timestamps. Distinguish owner observations, hypotheses, reproduction results and accepted requirements. Link implementation PRs and reviewed SHAs as work progresses. Follow AGENTS.md and AI-TEAM.md; no automatic assignment or merge. GitHub issues track status; this log preserves history.

## Session 2026-12-30 — evening EST (UTC−05:00)
Latest feedback message at approximately 20:38 EST or later; exact observation times unknown. Owner tested original Claude chat HTML artifact, not the newer GitHub integration; artifact SHA unknown. All findings require reproduction against current relevant branches.

### Preserve / positive observations
- Damage model is owner's favorite feature, alongside driving feel when properly controlled.
- Controller handling and analog throttle/brake blending; tire temperatures and degradation visible (accuracy not yet validated).
- Live acceleration/cornering G-force telemetry, track limits, HUD toggle.
- Automatic pit limiter on entry, manual limiter binding, existing D-pad pit strategy binding (possibly up).
- Visible puddles and observed hydroplaning at speed; preserve wet-weather behavior while validating physics.
- Existing detailed setup screen discovered during testing; audit rather than rebuild.

### Corrections and design intent
Pit request already exists on controller: issue is pausing, not missing binding. Live fuel, tires and repair decisions must not pause simulation, including future multiplayer. Optional assisted positioning starts roughly one or two boxes before stall. Formula speed must not be conflated with twitchiness or low grip; prioritize believable aero and controllability. Wet TC-like behavior is an observation, not confirmed cause. Setup screen already exists; verify TC/ABS options and accuracy. Controller scrolling differs by menu, particularly Controls and Display. Rolling start should build anticipation with a GT7-like countdown and predictable handoff. Audio authenticity is a major owner priority; use legally redistributable assets and preserve offline single-file build under 150 MB.

### Actionable backlog
#### [#12 — Audio authenticity overhaul ](https://github.com/TheCodingKnyghtX/Outlap/issues/12)
## Owner observation — 2026-12-30 evening ET
GT exhaust acceptable but synthetic; Formula low RPM acceptable, high RPM mosquito-like; rain white noise, grass static/brown noise, pit tools unconvincing.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Audit current PR #7; source legally redistributable engine RPM/load loops and environmental/pit recordings, document licenses and attribution, blend samples without audible seams; retain offline single HTML under 150 MB and dynamic audio.

Priority: High (proposed). Specialist: Revs (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#13 — Correct inverted cockpit steering ](https://github.com/TheCodingKnyghtX/Outlap/issues/13)
## Owner observation — 2026-12-30 evening ET
Formula and GT cockpit wheels turn opposite to steering input; potentially game-wide.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Reproduce on all three cars against PR #3; verify wheel, hands and physical front-wheel direction for left/right inputs and replay.

Priority: High (proposed). Specialist: Dash (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#14 — Tune Formula grip and aerodynamic balance ](https://github.com/TheCodingKnyghtX/Outlap/issues/14)
## Owner observation — 2026-12-30 evening ET
Formula feels twitchy, fast steering but little cornering grip; high-speed maneuvers feel scary. Wet driving seems perpetually traction-controlled.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Measure lateral acceleration versus speed, aero balance, steering response and wet slip; distinguish TC intervention from tire saturation; preserve tire temperature, wear and hydroplaning; compare all classes and regenerate references if physics changes.

Priority: High (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#15 — Smooth keyboard and mouse steering ](https://github.com/TheCodingKnyghtX/Outlap/issues/15)
## Owner observation — 2026-12-30 evening ET
Digital steering jittery, especially Formula; controller handling and analog throttle/brake blending are good.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Add frame-rate-independent steering ramp/return and configurable mouse smoothing; preserve controller and wheel responsiveness.

Priority: High (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#16 — Fix controller and analog keyboard wheel misclassification ](https://github.com/TheCodingKnyghtX/Outlap/issues/16)
## Owner observation — 2026-12-30 evening ET
Controller and Keychron K10 HE trigger repeated wheel-found setup prompts.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Inspect browser device IDs/mappings; avoid classifying unknown analog devices as wheels; allow manual override and deduplicate notifications.

Priority: High (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#17 — Fix controller settings focus and scrolling ](https://github.com/TheCodingKnyghtX/Outlap/issues/17)
## Owner observation — 2026-12-30 evening ET
Controls/display menus stop scrolling near vibration, then upward navigation jumps to tabs; other menus work.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Focused control remains visible in both directions; test all settings pages with controller, preserve tab navigation.

Priority: High (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#18 — Non-pausing pit strategy and assisted pit positioning ](https://github.com/TheCodingKnyghtX/Outlap/issues/18)
## Owner observation — 2026-12-30 evening ET
Existing D-pad pit menu (possibly up) pauses game; missed pit box without assistance. Automatic pit limiter works and should remain.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Keep existing binding; live fuel/tires/repair menu without pausing, usable in future multiplayer; optional takeover one or two boxes before assigned stall, safe stop and control return; coordinate Bolt; preserve manual mode and limiter.

Priority: High (proposed). Specialist: Jack (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#19 — Pit crew immersion and race engineer ](https://github.com/TheCodingKnyghtX/Outlap/issues/19)
## Owner observation — 2026-12-30 evening ET
Pit tire-change sounds/animations need polish; visible pit wall engineer/crew desired.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Coordinate Revs for synchronized tools and animations; propose visible pit wall assets and useful engineer messages; avoid mandatory online services.

Priority: Medium (proposed). Specialist: Jack (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#20 — Replay cameras and lap selection ](https://github.com/TheCodingKnyghtX/Outlap/issues/20)
## Owner observation — 2026-12-30 evening ET
Replay cameras awkward; wants GT7-style lap selection.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Fix framing/clipping/transitions; add lap selection and timeline navigation; verify deterministic playback.

Priority: Medium (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#21 — Marrow City scenery conflicts and detailing ](https://github.com/TheCodingKnyghtX/Outlap/issues/21)
## Owner observation — 2026-12-30 evening ET
Sector two back straight reportedly has buildings overlapping grandstand; marina boats and city detail could improve.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Locate overlap, retain coherent geometry; inspect PR #8; add detail within performance budgets.

Priority: Medium (proposed). Specialist: Mason (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#22 — Customizable HUD layout ](https://github.com/TheCodingKnyghtX/Outlap/issues/22)
## Owner observation — 2026-12-30 evening ET
Owner likes live G-force telemetry, tire temperatures/wear, HUD toggle; wants movable widgets.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Allow move/resize/hide with saved layouts and reset; preserve readable defaults and HUD-off.

Priority: Later (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#23 — Audit existing setup and adjustable driving aids ](https://github.com/TheCodingKnyghtX/Outlap/issues/23)
## Owner observation — 2026-12-30 evening ET
Owner discovered existing detailed setup screen; wants adjustable TC/ABS where appropriate; rain feels like continuous TC.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Audit existing setup rather than duplicate; document accuracy and available adjustments; verify aids honor settings and vehicle class, show actual intervention.

Priority: Medium (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#24 — Rolling-start countdown and control handoff ](https://github.com/TheCodingKnyghtX/Outlap/issues/24)
## Owner observation — 2026-12-30 evening ET
Time trial rolling start drops player into driving abruptly.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Start already rolling before start/finish, show 3-2-1, hand control over predictably, align timing and restart behavior; test each track.

Priority: Medium (proposed). Specialist: Bolt (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

#### [#25 — Fix sponsor sign clipping and improve variety ](https://github.com/TheCodingKnyghtX/Outlap/issues/25)
## Owner observation — 2026-12-30 evening ET
Trackside sponsor signs overlap objects/textures or glitch; wants more variety and logos.

Source: original Claude chat artifact, not the integrated GitHub build. Exact artifact SHA and per-observation time unavailable. Unverified on latest build.

## Proposed acceptance criteria
Inspect z-fighting and intersections; use original fictional or properly licensed logos; verify multiple views and graphics tiers.

Priority: Medium (proposed). Specialist: Mason (routing suggestion, not an active assignment). Reproduce against latest relevant branches before implementation; follow [team rules](https://github.com/TheCodingKnyghtX/Outlap/blob/main/handoff/AI-TEAM.md). No merge authorization.

### Follow-up: [#27 — Visible lap counter](https://github.com/TheCodingKnyghtX/Outlap/issues/27)
Owner follow-up — 2026-12-30 evening ET (exact time unknown): Verify whether a lap counter already exists. Provide a clearly visible lap counter by default in the top-left or top-right HUD, with current lap / total laps for finite races and current lap for open-ended sessions. Integrate it as an independently movable widget in the future HUD editor; preserve HUD-off, readable mobile layouts, and correct lap counting across starts, restarts and finish. Do not duplicate an existing counter; improve its visibility if present. Basic visibility is a near-term requirement independent of the later HUD editor.

Generated by ChatGPT Codex

## Status from Claude Code (Dash, Panel, Revs): 2026-12-30 EST
Nothing below is on main yet, and none of it has been confirmed by the owner. Reference for "before": `handoff/Outlap-as-last-delivered.html` (its code and the sound it shares with main).

| Issue | Status | Where | What remains |
| --- | --- | --- | --- |
| #13 cockpit steering inverted | Reproduced and fixed on all three cars | PR #3, `b7b6ea2` (test: `tools/sc/cockpit_steer.mjs`) | Independent review; owner check on controller and wheel |
| #12 audio authenticity | Partly addressed | PR #7, `7082611` | V8 and coupe engines are far less noisy and the coupe is audible in its cockpit, but everything is still synthesised. Unchanged: Formula top-end brightness ("mosquito"), rain hiss, grass noise. No recordings have been sourced or licensed. Nothing was judged by ear |
| #19 pit sounds and crew | Partly addressed (sounds only) | PR #7 plays one sound per crew action | Judge by ear; animations and pit wall engineer are Jack's (#30). #33 also plays these cues: when the second of #7/#33 lands, keep only one call |
| #14, #23 wet driving feels like constant TC | Not changed; one lead for Bolt | none | The engine note stutters whenever TC is flagged. With the scripted driver on a dry Kestrel, TC is flagged for 4 % (GT), 9 % (Formula) and 47 % (coupe) of on-throttle time |
| #25 sponsor signs | Not addressed (trackside is Mason's) | none | Words cut off on car bodies are a separate matter, restored when #29 lands with #4 |

The damage model, tyre simulation and controller handling are not changed by Claude's commits in these PRs.

Generated by Claude Code
