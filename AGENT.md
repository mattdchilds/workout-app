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
| `app.js` | ALL logic, ~6.6k lines, single file. Section map below. |
| `routine-seed.json` | The data seed: goals, tags, families, main move pool, warm-up/cool-down/daily modules, prose `structure` notes that document the selection rules. Carries the data-schema `"version"`. |
| `index.html` | Static shell only; app.js renders everything into it. Its Content-Security-Policy says what the page may run and reach. |
| `styles.css` | All styling. |
| `sw.js` | Service worker. `const CACHE = 'tumble-trainer-vX.Y.Z'` is the human-facing release version. |
| `smoke.js` | The test (see Verification). Not part of the app: no release bump for a change to it. |
| `SPEC.md` | Running changelog/spec, newest last: a later section outranks an earlier one. Append one `## vX.Y — Title` section per release (match prior sections' style). |
| `HOW-TO-RUN.txt` | Serving, phone install, cache-refresh instructions. |
| (not in the repo) | The user's own to-do list is `I:/todo-inbox` on the PC: `python I:/todo-inbox/todo.py` prints this project's queue, `done ID "result"` takes a finished one off. He adds to it on the Go page (PC and phone); this app has no button for it. |

## Two independent version numbers

1. **Release version** — `sw.js` `CACHE` string. Bump on every shipped change or installed
   PWAs serve stale assets forever.
2. **Data-schema version** — `routine-seed.json` `"version": N` plus a matching
   `migrateRoutineVN(r, seed)` in app.js, with its line in the list `MIGRATIONS`. It changes `r`, a copy;
   `updateRoutine` runs it for older versions only and stamps the new one.

### Release checklist
1. Edit `routine-seed.json` (bump `version` if data changed).
2. Add `migrateRoutineV{N}` + its line in `MIGRATIONS` — seed edits do NOT reach
   existing installs otherwise (see gotchas).
3. app.js feature work.
4. Bump `sw.js` CACHE.
5. Append `## vX.Y` section to SPEC.md.
6. Verify (see below). Commit message style: `Short description - vX.Y.Z`.

## app.js section map (search these identifiers; line numbers drift)

- **Constants/state**: `V2_KEY` (localStorage `tumbleTrainer.v2` holds everything;
  OpenAI key separate under `tumbleTrainer.openaiKey`, excluded from backup export),
  transient `ui` object, `READINESS_LEVELS`, `defaultReadiness`/`normalizeReadiness`,
  `freshState(routine)`.
- **Migrations**: `migrateRoutineV3`…`V29`, the list `MIGRATIONS` and `updateRoutine`, then `normalizeState` (that + settings
  repair). A step that a later one undoes goes out.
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
- **Rendering**: Gym/Today tab (the check-in `renderGauges`, the dots at the end of its row `renderDots` and what they
  open `renderAdjustPanel`, block cards; `cardTags` / `renderTags` for the goal tags; `renderFrame` the frame of every card, `renderSetDots` its dots), cool-down/daily cards,
  Moves (`renderMoveRow`: one line a move, `ui.openMoves` the ones opened; `renderDoseBoxes` the dose to type over, saved by `setMoveDose` without a redraw; `renderAddMoveForm` behind a button), Settings (`renderFold`: rows that open, `ui.openSettings` the ones opened; `renderSlider`, `renderSwitch`), Coach (chat with Claude on his PC, else OpenAI; context
  builders summarize state into prose).
- **Action dispatch**: one delegated click handler switching on `data-action`.
- **Mutations**: `setReadiness`, mode cyclers, `finishSession` (logging,
  progression tally, readiness reset).
- **Bootstrap + test hook**: localStorage load at the bottom; `module.exports` exposes pure
  functions for Node smoke tests — add to it freely.

## Domain model in one paragraph

Moves carry `loads` (0–3 per LOAD_KEY — the biomechanical gating data), `fatigue`,
`goalScores` (per training goal), optional `tags`, `family`, `dose`, optional
`progression` ladder, `bar` (what the bar weighs in lb; `perSide` puts the plates on the card), and (v4.9) an optional `enjoyment` 1–5 — how much the athlete likes
the move, omitted at the neutral default 3, worth a gentle ×0.7…×1.3 in `selectMoves` only;
v4.10: 6 = **Always**, picked first in every session (see `alwaysBudgets` for what outranks it).
The pre-session **readiness check-in** (`state.readiness`) is a set
of per-region session dials — shins/knee/foot/back/wrist, each `good`/`light`/`skip` —
transient, reset by `finishSession`, repaired by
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
  moves by name — see V19/V21 for the pattern).
- The `"Misc"` warm-up shoulder move is intentional (user's own entry) — not a bug.
- A whole routine or state from outside (history, raw editor, backup) goes in through `normalizeState`, and is
  validated after it: `validateRoutine` knows only the current data version.
- The app may be open twice on one store. Any code that puts another object in `state` goes through `saveState`,
  which tells the other copy; `adoptStored` replaces `state` whole, so hold no reference into it across a wait.
- `render()` makes every box anew and empties it. Code that runs without a tap of his (an answer, an event) redraws only
  the tab it concerns. A box gets back what was in it only if that is kept in `ui` (`coach.draft`, `newMove`, `keyDraft`,
  `profileDraft`, `routineDraft`), and `startNewRelease` waits for it: do the same for a new box.
- All apps on mattdchilds.github.io share one localStorage and one set of caches. Touch only what is named
  `tumbleTrainer.` or `tumble-trainer-` (and `home-page`, the way back to Home, which they share: `findHome`), and expect another app to delete the cache.
- The page runs only its own files and reaches only itself, his PC (`COACH_PC`) and OpenAI (the policy in `index.html`): no `<script>` or `onclick=` in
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
node smoke.js              # the real app in a hidden Chromium (Playwright's; Edge last): 3 days of seeded random clicks, about half a minute
node smoke.js 10 200 7     # more: days, clicks per day, seed
```
`smoke.js` serves the folder itself on a free port, with a throwaway browser profile; its header lists what
it proves. Run it before every push. A failure prints the seed, which replays it exactly. It knows nothing
of a new feature: for that, `require('./app.js')` in Node and assert on the engine functions, or add a check
to it, and see the check fail on a copy of the app with the fault put in. A new check in the page is a function in `__smoke` that gives back what is wrong, called
by `test('name')` in `main`; what most need (`tap`, `tab`, `slide`, `coachDoes`, `undo`, `openAI`, `download`) stands at the top of `inPage`. A change to the rules of the
session (dials, budgets, families, Always, the slider) is also made in its `broken`, which has them written out; one to what a pick goes by (goals, hearts, tags, turns, supersets) in `steers`. To look with your own eyes, serve
the folder (`python -m http.server PORT`) and open it in the browser pane.

Note: what is behind the dots (`renderAdjustPanel`) is not in the page until they are pressed.

## What past faults have taught

Each line is a rule that still binds; the fault behind it is in SPEC.md under its version. A release adds a line here only when
it leaves such a rule, and a line that a later one replaces goes out.

**Completed work and the day**
- A tick, a set or a round is saved by `render(true)`, once with what `syncDone` makes of it: no `saveState()` before it (v4.18.11).
- Call `completeFull` wherever a dose changes other than by ▲ / ▼: a dose down to the sets already done is done (v4.13.15). So is a completed card
  whose last dot is taken back, when its step has come down since: `completeFull(name)`, for that card only (v4.22.10).
- The log has a move as done when it is ticked or all its sets are (`loggedMove`, v4.22.4): a superset left unfinished has no ticks.
- State of one day only is cleared in `clearDay`, for days with and without gym work alike (v4.14.2).
- The Gym and the Daily tab (behind the dots of the Gym tab since v4.22) share the tick of a card both show; with a gym session logged that day it is of that session, else of the Daily day (v4.18).
- The day turns in `rolloverNewDay`, also when the app comes back into view (`onResume`, v4.12.2); a clock set back ends no session (v4.14.1).
- A superset with rounds done stays together (`supersetPlan` reads `state.setsDone`, v4.12.1). Whose rest clock it is goes by the moves of
  a card (`restsOn`, `endRest`), not by its name, which changes with the plan (v4.14.5).
- ▲ / ▼ and the line under them go by the move in the routine (`ladderMove`): a card may hold a dose for today only (v4.15.4).

**The planner**
- Same state, same session: no chance and no clock in what builds one, a new input goes in `state`. The look ahead, and each redraw of today, build on it (v4.0).
- Short, and the offer of a move more or fewer, go by how long the day really is, not by the slider: the moves that fit may run out
  first (`changesLength`, v4.15.5). Sessions with a dial or a change by the Coach (`tweaked`) count for no offer.
- In a `pick` module a move that a dial keeps out gives its turn to the next one (`moduleMoves`, v4.15.2).
- How long the warm-up or cool-down is, ask `blockLength`, not the setting: the Daily tab has one length for all.
- With core work among the main moves the gym warm-up has no core activation, so `buildWarmup` wants the moves of the session as its third argument (v4.22). With a move of wrist load 2
  or more among them (`onHands`) the Wrists module is always in, on Standard in place of a card in turn (v4.23).
- The Daily tab's turn goes by the days done on it (`dailyRotationIndex`, v4.19.1), the Gym tab's by the sessions: add the two and days repeat. A warm-up
  card ticked on one tab has the moves done there, at the dose done, on the other too (`syncDone`, v4.19.2); so has a cool-down module with a `pick` (`moduleMoves`).
- A module move that jumps on a region or bears weight on it says so in its `loads`, or a dial at Skip lets it through (v4.19). Pinned care has none, on purpose.
- The look ahead plays today through with today's dials, the days after without (`buildFutureSession`, v4.13.7).

**The routine, its history and backups**
- A routine comes in through `adoptRoutine`; what is about to be replaced goes to `pushHistory`, tag priorities too (v4.13.3), steps by `setSteps` (v4.13.12).
  Whatever gives a move another dose calls `keepStep` first, or a roll back finds no step for the old one (v4.25.1).
  The steps a roll back brings back are named as in their own entry: `adoptRoutine` finds what the move is called now, and keeps the steps it changes itself (v4.21.4).
- A move that gets another name: `renameMove`, and `undoRenames` for a roll back; a module: `renameModules`. A deleted one: `forgetMove`, which keeps its step.
- A name is not a move: in one go of the Coach's one may take the name of another. Whose step a move has: `stepOf` in the trial (v4.15.8). What is changed
  of it for today goes along in the trial too (`renameTweaks`, v4.15.9), and goes away with a deleted move, whoever deletes it (v4.18.1).
- An edit in the raw editor is saved on top of what was changed since it was begun (`mergeEdits`, v4.13.10); the Coach's Apply makes its
  edits on the routine as it is by then (`coachReplay`, v4.13.1). Both may meet a move renamed or a tag made meanwhile: `namedAsNow`, and the `id` a staged edit made (v4.22.3).
- Refuse what no tab can be drawn with: `validateRoutine`, and `canDraw` for a backup. Names are checked in `moveErrors`, so that an old backup still loads.
- No number may freeze the app: a ladder has `LADDER_MAX` steps at most (a weight has `WEIGHT_TIERS` rises, so no end he reaches: say no "of N" there), a stored dose goes through `isDose` (v4.14.4).
- A migration that changes a move finds it by `loggedNames`, not by its name alone: the Coach may have renamed it (v4.25).
- When you take a move or a field out of the seed, `smoke.js` (`oldInstalls`) says which old migrations miss it: they look moves up in today's seed (v4.13.18).
- A logged session has its own copy of the settings, without the athlete profile (`finishSession`, v4.15.7); the dials by `stampDay`.

**The Coach**
- A button or label that moves or gets another name: change it in `COACH_SCREEN` too, from which the Coach says where things are (v4.21.1). `structure` in the
  seed goes to the Coach as well: after a change of its text `migrateRoutineV28` takes the new version's number.
- A ladder step is a number: on another ladder it is another dose. What gives a move another `progression` finds it its step anew (`stepUnder`, v4.22.5).
- A new field of a move or module goes in `COACH_FIELDS` too, else the Coach is refused it (v4.13.16).
- What you change in the planner or the log, change in `coachSystemPrompt` and the `coach...Context` functions too (v4.13.14).
- What the Coach is told goes in the first message of `input`, never in the field `instructions`: the model charges that in full in every round (v4.19).
- Claude on his PC answers first, on his plan; OpenAI, which costs by the question, gets the question from the start when the PC gives no answer (v4.21). The server is his Meal
  Planner's (`/ask` in `I:/food-tracker/tools/pc-copy/serve.py`): keep to its form, and what only this Coach needs said goes in the talk (`coachPcFetch`). Its edits and words come in one answer.
- OpenAI keeps nothing (`store: false`, v4.18.2): what the model needs again, its reasoning items too, goes along whole in `coachRun`.
- Its answer redraws the Coach's tab only; a question that fails goes back into its box (`ui.coach.draft`, v4.13.5).

**The screen**
- Nothing new goes before the first move on the Gym tab (his pick, v4.14.0). No row wider than a 360 px phone.
- Text on a tint of its own colour is that colour with 40 % white, as in `.tag`: the plain colour cannot be read there (v4.18.10).
- Anything that sticks to an edge adds the phone's own bars to its size (`env(safe-area-inset-...)`, v4.13.17).
- Each tab opens where he left it (`setView`, `ui.scroll`), a new day at its top (v4.13.19).
- `render` gives the keyboard back to the control that had it, found by its `data-...`, its id and the move it is for (`controlKey`, v4.22.8): two controls of one tab never have both alike.
- A closed row of Settings keeps its boxes in the page, and says "not saved" when one holds text (v4.19).
- A box whose text is only in memory goes in `unsaved`: Home (v4.15.0) and a new release (`startNewRelease`, v4.13.6) ask it first.

**Gone on purpose, do not bring back:** the 24 h feedback (`regionStatus`) and the joint-stress tags (v4.6: readiness and `loads` do it), the skip-swap
(v4.8.1), Energy, class within 24 h and the session intent (v4.22: he never touched them), the Finish button (v4.8.9: the day ends by itself), the to-dos in the app (v4.13.2). The superset bias is hidden, its code kept (v4.8.5).
