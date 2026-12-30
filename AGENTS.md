# Outlap: guide for any coding agent (Codex, Claude, others)

Outlap is a racing sim in one offline HTML file (three.js r188, WebGL2, everything procedural).
The player is Knyght: desktop with a wide monitor and Moza R3 wheel, sometimes a phone. Arcade-leaning looks are fine; physics stays realistic.
Read `handoff/STATUS.md` next: who did what, and what is unfinished.

## Commands
    npm install
    tools/check                      # lint + build to out/outlap.html (seconds). Run after every edit.
    node tools/shotd.mjs &           # screenshot service on 127.0.0.1:7707. Set CHROME=/path/to/chrome if needed; needs `npm i --no-save playwright` if it is missing (never prune saved deps).
    tools/check full                 # adds driving, crash and in-game tests (needs the service)
    tools/shoot tools/sc/<name>.mjs  # pictures from a scenario
    node tools/ghosts.mjs            # rebuild reference laps and medal times (needed after gearing changes)
`tools/drivetrain.mjs` has a hardcoded `/home/claude/outlap` path; fix it if you use it.

## Rules
- Branch from the branch that holds the work (see STATUS), not straight into `main`.
- `main` only takes work that passes `tools/check full` AND has been reviewed by someone other than its author (`handoff/REVIEWER.md`).
- Only land what is clearly better than what is there. Look at pictures, do not trust code alone.
- Stay in your area's files (ownership table in `handoff/TEAM.md`); keep hooks in game.js, main.js, world.js, menu.js tiny.
- Budgets: built file under 2.2 MB; watch draw calls and frame script time printed by the full check.

## Tags (commit subjects and STATUS.md)
`[WIP]` unfinished, unreviewed. `[REVIEW]` ready for review. `[FIX]` review asked for changes. `[PASS]` reviewed. `[LANDED]` in main.
Then the area, then who: `[REVIEW][crew][codex] second pit stop pass`.

## Tag-teaming
One agent works an area at a time. Before starting, set "Held by" for that area in STATUS.md and push; clear it when you stop,
leaving what you did, what is next and what is broken. Always `git pull` first. Never force-push.
