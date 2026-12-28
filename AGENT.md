# AGENT.md — Tumble Trainer orientation for AI agents

Read this first. It replaces most exploratory reading of app.js.

Before you draw or change anything Matthew sees, one line of text too: read `I:/go/DESIGN.md` (on this PC), his guide for all his apps. What this file and SPEC.md settle goes first.

## What this is

Single-user vanilla-JS PWA workout coach (gymnastics / tumbling / joint care) for Matthew.
No build step, no dependencies, no framework. Deployed to GitHub Pages
(https://mattdchilds.github.io/workout-app/) — a `git push` deploys in ~1 min, but phones
only pick it up if the service-worker cache name was bumped.

## Files

| File | Role |
|---|---|
| `app.js` | ALL logic, ~7.0k lines, single file. Section map below. |
| `routine-seed.json` | The data seed: goals, tags, families, main move pool, warm-up/cool-down/daily modules, prose `structure` notes that document the selection rules. Carries the data-schema `"version"`. |
| `index.html` | Static shell only; app.js renders everything into it. Its Content-Security-Policy says what the page may run and reach. |
| `styles.css` | All styling. |
| `sw.js` | Service worker. `const CACHE = 'tumble-trainer-vX.Y.Z'` is the human-facing release version. |
| `smoke.js` | The test (see Verification). Not part of the app: no release bump for a change to it. |
| `SPEC.md` | Running changelog/spec. Append one `## vX.Y — Title` section per release (match prior sections' style). |
| `REDESIGN.md` | v4 architecture plan of record. Only touch when the plan itself changes. |
| `HOW-TO-RUN.txt` | Serving, phone install, cache-refresh instructions. |
| (not in the repo) | The user's own to-do list is `I:/todo-inbox` on the PC: `python I:/todo-inbox/todo.py` prints this project's queue, `done ID "result"` takes a finished one off. He adds to it on the Go page (PC and phone); this app has no button for it. |

## Two independent version numbers

1. **Release version** — `sw.js` `CACHE` string. Bump on every shipped change or installed
   PWAs serve stale assets forever.
2. **Data-schema version** — `routine-seed.json` `"version": N` plus a matching
   `migrateRoutineVN(routine, seed)` in app.js, dispatched in `normalizeState`.
   Each migration is version-gated and idempotent (`if ((routine.version||0) >= N) return`).

### Release checklist
1. Edit `routine-seed.json` (bump `version` if data changed).
2. Add `migrateRoutineV{N}` + dispatch line in `normalizeState` — seed edits do NOT reach
   existing installs otherwise (see gotchas).
3. app.js feature work.
4. Bump `sw.js` CACHE.
5. Append `## vX.Y` section to SPEC.md.
6. Verify (see below). Commit message style: `Short description - vX.Y.Z`.

## app.js section map (search these identifiers; line numbers drift)

- **Constants/state**: `V1_KEY`/`V2_KEY` (localStorage `tumbleTrainer.v2` holds everything;
  OpenAI key separate under `tumbleTrainer.openaiKey`, excluded from backup export),
  transient `ui` object, `READINESS_LEVELS`, `defaultReadiness`/`normalizeReadiness`,
  `freshState(routine)`.
- **Migrations**: `migrateRoutineV7`…`V24` chain, then `normalizeState` (dispatch + settings
  repair + `saveState`).
- **Move metadata**: `LOAD_KEYS = ['impact','shin','knee','foot','wrist','elbow','lumbar']`,
  `moveLoad`, `moveFatigue`, `isArmSupport`, `GENERATOR_BUDGETS`.
- **Readiness engine**: `readinessCaps` (light → cap 1, skip → cap 0; back→lumbar; wrist
  light→wrist1+elbow1, skip→wrist0+elbow1), `passesReadiness` (hard filter: any capped key
  where moveLoad > cap drops the move), `sessionBudgets`, `bustsBudget`. Care promotion
  (v4.8): `readinessLightKeys`/`moveHelps` + move `helps` metadata — a light region
  pre-picks its best helper in `selectMoves` and boosts a possible second (×2, max 2);
  `READINESS_CARE_MODULES` pins prep modules into the warm-up. Light only, never skip.
- **Generators**: `selectMoves` (scored pool picking: goalScores × goal weights × tag
  priority multipliers, recency boost, section diminishing returns), `buildWarmup`,
  `buildCooldown`, `buildDaily`, `buildSession`, `buildFutureSession`. All apply
  `passesReadiness`. The three module blocks go through `assembleModules`: a rule for all of them goes there, one for a
  single block into its builder's `choose` or `fits`.
- **Completed work** (v4.11): `state.doneToday` keeps each ticked card as it was; `syncDone` (start of
  `render`) records it, `selectToday` / `keepDone` / `supersetPlan` put it back into any later
  rebuild. Never let a plan change drop, re-dose or regroup a completed card, and never let a tick
  reshuffle the unfinished ones. Log doses through `loggedDose` and draw them through `cardDose` /
  `renderDose` (both give the dose a move was completed at), never `effectiveDose` (the ladder step it is on now).
- **Rendering**: Gym/Today tab (the check-in `renderGauges`, the dots in the header `renderDots` and what they
  open `renderAdjustPanel`, block cards; `cardTags` / `renderTags` for the goal tags), cool-down/daily cards, Settings, Coach (OpenAI chat; context
  builders summarize state into prose).
- **Action dispatch**: one delegated click handler switching on `data-action`.
- **Mutations**: `setReadiness`, mode cyclers, `finishSession` (logging,
  progression tally, readiness reset).
- **Bootstrap + test hook**: localStorage load at the bottom; `module.exports` exposes pure
  functions for Node smoke tests — add to it freely.

## Domain model in one paragraph

Moves carry `loads` (0–3 per LOAD_KEY — the biomechanical gating data), `fatigue`,
`goalScores` (per training goal), optional `tags`, `family`, `dose`, optional
`progression` ladder, and (v4.9) an optional `enjoyment` 1–5 — how much the athlete likes
the move, omitted at the neutral default 3, worth a gentle ×0.7…×1.3 in `selectMoves` only;
v4.10: 6 = **Always**, picked first in every session (see `alwaysBudgets` for what outranks it).
The pre-session **readiness check-in** (`state.readiness`) is a set
of per-region session dials — shins/knee/foot/back/wrist, each `good`/`light`/`skip`, plus
`energy` and `classSoon` — transient, reset by `finishSession`, repaired by
`normalizeReadiness` on load. Dials are NOT injuries or chronic conditions; the coach
prose says so explicitly. Gating = loads vs `readinessCaps`. Persistent per-move state
(progression level, disabled) is keyed by move NAME — renaming a move needs migration care.
The log keeps old names: read it by move with `loggedNames` (its name and `was`, the names before the Coach renamed it).

## Gotchas

- **Two similarly-named jump moves**: `"Jump tucks"` (main pool, day-B plyo) and
  `"Tuck jumps"` (daily stim module) — plus warm-up `"Tuck jumps (crisp)"`. Check which
  one a bug report means.
- **Seed modules are installed by migration, then never re-synced.** Editing
  warmup/cooldown/daily modules or move metadata in routine-seed.json only affects fresh
  installs; existing installs need a `migrateRoutineVN` stamping the same change (find
  moves by name — see V13/V19 for the pattern).
- The `"Misc"` warm-up shoulder move is intentional (user's own entry) — not a bug.
- A whole routine or state from outside (history, raw editor, backup) goes in through `normalizeState`, and is
  validated after it: `validateRoutine` knows only the current data version.
- The app may be open twice on one store. Any code that puts another object in `state` goes through `saveState`,
  which tells the other copy; `adoptStored` replaces `state` whole, so hold no reference into it across a wait.
- `render()` makes every box anew and empties it. Code that runs without a tap of his (an answer, an event) redraws only
  the tab it concerns. A box gets back what was in it only if that is kept in `ui` (`coach.draft`, `newMove`, `keyDraft`,
  `routineDraft`), and `startNewRelease` waits for it: do the same for a new box.
- All apps on mattdchilds.github.io share one localStorage and one set of caches. Touch only what is named
  `tumbleTrainer.` or `tumble-trainer-` (and `home-page`, the way back to Home, which they share: `findHome`), and expect another app to delete the cache.
- The page runs only its own files and reaches only itself and OpenAI (the policy in `index.html`): no `<script>` or `onclick=` in
  HTML, and a new address (a font, a picture, an API) goes in the policy too. All text and numbers out of `state` go through `escapeHtml`.
- `state.readiness` and settings fields are NOT schema-versioned — they're repaired on
  every load by `normalizeReadiness` / `normalizeState`. Only `routine` uses migrations.
- Tag `gym-only` + `settings.tagPriority` (1 = hard-exclude … 5 = ×2.5) is how at-home
  sessions drop equipment moves. v4.9: At gym they also get a slight ×1.15 nudge, applied in
  `tagScoreFactor` (NOT as a fractional priority — `TAG_PRIORITY_MULT` is an integer lookup
  table, so 3.3 would silently fall through to ×1). Day A/B tags are soft auto tags, never sliders.
- Files are LF; git warns about CRLF on Windows — harmless, ignore.

## Verification

```
node --check app.js        # syntax
node smoke.js              # the real app in headless Edge: 3 days of seeded random clicks, 1 to 3 min on a busy PC
node smoke.js 10 200 7     # more: days, clicks per day, seed
```
`smoke.js` serves the folder itself on a free port, with a throwaway browser profile; its header lists what
it proves. Run it before every push. A failure prints the seed, which replays it exactly. It knows nothing
of a new feature: for that, `require('./app.js')` in Node and assert on the engine functions, or add a check
to it, and see the check fail on a copy of the app with the fault put in. A change to the rules of the
session (dials, budgets, families, Always, the slider) is also made in its `broken`, which has them written out; one to what a pick goes by (goals, hearts, tags, turns, supersets) in `steers`. To look with your own eyes, serve
the folder (`python -m http.server PORT`) and open it in the browser pane.

Note: what is behind the dots (`renderAdjustPanel`) is not in the page until they are pressed.

## Recent history (details in SPEC.md)

- v4.0–v4.2: generator v2 (loads/families/budgets), readiness check-in, 24h feedback loop.
- v4.3–v4.5: warm-up engine, cool-down engine, daily practice engine (module/mode/role model).
- v4.6: readiness overhaul — levels renamed good/light/skip (session dials, not injuries),
  all five regions 3-level, `arms`→`wrist`, joint-stress tags removed (loads+readiness
  replace them), 24h feedback / regionStatus feature REMOVED (readiness supersedes it),
  daily Tuck jumps given full leg loads so leg readiness gates it.
- v4.7: gym-only slider → hardcoded At gym / At home toggle (`settings.atGym`); readiness +
  adjust panels on the Daily tab (`dailyMovePassesGoals`).
- v4.8: readiness care promotion — `helps` move metadata, light regions guarantee+boost
  their low-load helpers in `selectMoves`, warm-up pins prep modules, two new wrist
  capacity moves (`wrist-forearm` family).
- v4.9: slight at-gym preference for `gym-only` moves; per-move `enjoyment` 1–5 (Moves-tab ♥
  cycler + coach `set_enjoyment`); data-schema 22 (prose-only re-stamp).
- v4.9.1: coach history context spells out REST (nothing-logged) days; `supersetPairOk` lets a
  plyo (impact ≥ 1) pair with a no-impact quality-sensitive move; Tibialis raises gets `muscle`
  (data-schema 23).
- v4.10: ♥ Always (`enjoyment: 6`) forces a move into every session (data-schema 24, prose-only).
- v4.10.1: `todo.txt` is gone; the to-dos live on the PC (Files, last row). Its link in Settings went in v4.13.2.
- v4.11: completed cards stay as they were for the rest of the day (`state.doneToday`); Explain asks only
  what the move is and how to do it. v4.11.1: the log keeps the dose a move was completed at.
- v4.12: a completed card shows the dose it was done at, and "next time 3 × 9" once ▲ / ▼ moves it on.
- v4.12.1: a superset with rounds done stays together, dots and all, when the plan changes (`supersetPlan` reads `state.setsDone`).
- v4.12.2: an app left open overnight starts the new day when it comes back into view (`onResume`), not at the first tap.
- v4.12.3: a move put back (roll back, Coach, editor) is no longer deleted again at the next start; a roll back and an
  import of an older data version go through `normalizeState` (`adoptRoutine`, `importFile`).
- v4.13: goal tags show weight × score (0 to 100), strongest first, none for a goal at weight 0; a superset shows the average.
- v4.13.1: the Coach's Apply makes its edits on the routine as it is by then (`coachReplay`), so nothing changed
  meanwhile is undone; its card lists the edits of every round.
- v4.13.3: a roll back also sets the tag priorities, and a move it brings back has its ladder step (`forgetMove` keeps it);
  the history never holds the same version twice in a row (`pushHistory`).
- v4.13.4: two open copies no longer undo each other (`adoptStored`); an unreadable store is left alone (`showUnreadable`);
  a failed save is said in the header; a move the Coach renames keeps its step and today's ticks (`renameMove`).
- v4.13.5: a question to the Coach that fails goes back into its box (`ui.coach.draft`) with the reason; its answer
  redraws the Coach's tab only.
- v4.13.6: opens without a network also when another app deleted its cache (`sw.js`, HTTP cache); an app left open asks
  for a new release (`onResume`) and starts it on the next new day (`startNewRelease`).
- v4.13.7: the look ahead plays today's session through with today's dials (`buildFutureSession`).
- v4.13.8: the add-a-move form survives every other tap on the Moves tab and refuses a name in use;
  a move the Coach renames keeps its history (`was`).
- v4.13.9: the add-a-move form survives a look at another tab (`ui.newMove`); a roll back of a rename keeps the step, the
  ticks and the history of the move (`undoRenames`).
- v4.13.10: the key box and the raw routine editor keep what is typed; an edit is saved on top of what was changed since it
  was begun (`mergeEdits`); the athlete profile is saved when the app goes out of view.
- v4.13.11: fewer moves are offered only when the main moves were left undone, at the number set now; a session the Coach
  changed for the day (`tweaked` in the log) counts for neither offer (`volumeNudge`).
- v4.13.12: a dose the Coach sets puts the move at step 1 of its ladder (`setSteps`; the history entry keeps the step for a
  roll back); a module that gets another name stays done today (`renameModules`).
- v4.13.13: the Coach and the raw editor take no move without a name, the editor none with the name of a move in another
  block (`moveErrors`; not in `validateRoutine`, so that an old backup with that fault still loads).
- v4.13.14: the Coach is told what is so of today, renamed moves, ladders and the Daily modules (`coachSystemPrompt` and the
  `coach...Context` functions: what you change in the planner or the log, change there too); At home also drops an equipment
  move the Coach added for the day.
- v4.13.15: a card whose dose comes down to the sets already done is done (`completeFull`: call it wherever a dose changes
  other than by ▲ / ▼).
- v4.13.16: the Coach is refused a field the app does not read, and part of a dose (`COACH_FIELDS`: add a new field of a move or
  module there too); `validateRoutine` refuses what no tab can be drawn with; stored data that cannot be drawn gets `showUnreadable`.
- v4.13.17: no row wider than a 360 px phone (`.mv-row-head`), and room for the phone's own bars comes on top of the tab bar's
  and the header's height (`env(safe-area-inset-...)`: do the same for anything new that sticks to an edge).
- v4.13.18: data of any old version loaded in one step (backup, roll back) gets all a new install has. Old migrations look moves up
  in today's seed: when you take a move or a field out of the seed, `smoke.js` (`oldInstalls`) says which of them miss it.
- v4.13.19: each tab opens where he left it (`setView`, `ui.scroll`), a new day at its top (`rolloverNewDay`).
- v4.13.20: the Coach's `..._daily_move` tools run as the `..._module_move` ones (`applyCoachTool`); no change on screen.
- v4.13.21: the Coach's proposal says a changed dose as "3 × 10, now 3 × 14 reps", the first as the card shows it (`doseChange`).
- v4.14.0: the check-in is a row of gauges, a tap takes the next level; Coach review, the look ahead, class, intent and
  Adjust session are behind the dots in the header (his pick). Nothing new goes before the first move.
- v4.14.1: a clock set back over midnight (a flight west) ends no session (`rolloverNewDay`).
- v4.14.2: a day without gym work clears all that a finished session does (`clearDay`: new state of one day only goes there).
- v4.14.3: a Content-Security-Policy guards the OpenAI key (`index.html`; Gotchas).
- v4.14.4: no number freezes the app: a ladder has 1000 steps at most (`LADDER_MAX`), a stored dose goes through `isDose`.
- v4.14.5: whose rest clock it is goes by the moves of a card (`restsOn`, `endRest`), not by the card's name, which changes with the plan.
- v4.14.6: the Coach's history says of a past day what was set for it (`coachDayMarks`; `stampDay` puts intent and dials on both logs).
- v4.15.0: a Home button first in the header (`renderHome`); a new box whose text is only in memory goes in `unsaved`.
- v4.15.1: Import takes no backup that no tab can be drawn with (`canDraw`); with more sets done than dots, the last dot takes one back (`setDone`).
- v4.15.2: a move a dial keeps out of a `pick` module gives its turn to the next one (`moduleMoves`).
- v4.15.3: Short is two moves fewer than the day has without it, no longer than the slider says (`effectiveMoveBudget`).
- v4.15.4: ▲ / ▼ and the line under them go by the move in the routine, not by the card (`ladderMove`): a card may hold a dose for today only.
- v4.15.5: one move more or fewer is offered only when it changes how long a normal day is (`changesLength`).
- v4.15.6: warm-up, cool-down and daily practice share one engine (`assembleModules`); no change on screen.
- v4.15.7: a logged session has its own copy of the settings, without the athlete profile (`finishSession`).
