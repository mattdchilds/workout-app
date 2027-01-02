# Tumble Trainer v2 — Feature Spec (Claude Code handoff)

The story of the app, oldest first: a later section outranks an earlier one. What holds today, in short: `AGENT.md`.

## Context
Existing app: single-file PWA (index.html = all logic/styles, sw.js offline cache,
manifest.webmanifest). State in localStorage key "tumbleTrainer.v1":
{session, skill, core, wts, mach, cool, aerial, checks, lastFinished}.
Sessions alternate A/B by parity. Variety slots rotate by session index.
Aerial flag swaps tags/descriptions on dual-purpose exercises and filters
aerial-only items from rotation pools.

Constraints that must survive v2:
- Dependency-free vanilla JS, offline-first, mobile-first
- Bump CACHE name in sw.js on every index.html change
- May split into index.html + app.js + styles.css if single-file gets unwieldy,
  but no build step and no framework

## Build order (each phase ships independently)

### Phase 1 — Structured doses + intensity controls
Convert every exercise dose from string to:
  dose: { sets: 3, amount: 30, unit: "sec" | "reps" | "reps/side" | "min" }
Render as before ("3 × 30 sec"). Add per-exercise +/- steppers (long-press or
expand-on-tap to avoid cluttering cards): adjust sets (±1) and amount
(±5 sec / ±1 rep / ±2 reps for high-rep). Persist per-exercise overrides in
state.intensity = { [exerciseName]: {sets, amount} }. Overrides survive sessions
(that IS the progression). "Reset to default" per exercise.

### Phase 2 — Session logging (the memory)
On "Finish session", append to state.log[]:
  { session, date: ISO, day: "A"|"B", settings: {skill, core, wts, mach, cool, aerial},
    exercises: [{ name, category, dose: {sets, amount, unit}, done: bool }],
    note?: string }
Optional free-text note field on the finish flow ("elbow felt off", etc.).
Add Settings screen with:
- Export state as JSON file download / Import from file (full backup/restore)
- Clear data (with confirm)
Migrate storage key to "tumbleTrainer.v2" with one-time migration from v1.
localStorage is sufficient (~1KB/session); revisit IndexedDB only if notes get long.

### Phase 3 — Routine as data (prerequisite for LLM editing)
Move the entire routine out of code into state.routine (JSON):
  { version: int,
    goals: [{ name: "Backflip power", weight: 100, active: true }, ...],
    categories: { flip: {label, colorId}, ... },  // colorIds from fixed palette
    blocks: {
      skill:   { staples: [exercise...], varietyPool: [exercise...] },
      core:    { staples: [...], varietyPool: [...] },
      weightsA: [exercise...], weightsB: [exercise...],
      machinesA: [...], machinesB: [...],
      cooldown: [...] } }
  exercise = { name, dose, category, why, aerialAlt?: {category, why},
               aerialOnly?: bool, dayLock?: "A"|"B" }
App renders whatever routine JSON says. The seed/default routine is provided
verbatim in routine-seed.json in this repo — load it as the initial
state.routine and do NOT re-derive or "improve" it; every dose, staple
assignment, dayLock, and why-string is intentional. Keep state.routineHistory = last 10 versions with timestamps
and one-tap rollback in settings. Raw-JSON editor in settings as the
no-API-key fallback for manual edits (validate on save).
Write a schema validator (plain JS, no deps) used by BOTH the manual editor
and the LLM flow: required fields, known categories, dose sanity (sets 1-6,
amount > 0), at least one staple per block, no duplicate names within a pool.

### Phase 4 — Habit heuristics (no LLM; deterministic, offline)
Compute from state.log on app open:
1. Volume nudge: if last 3 finished sessions all had 100% completion at current
   slider values → banner: "You've cleared everything 3 sessions running — raise
   weights to 3?" One-tap apply or dismiss (remember dismissals, don't nag).
   Inverse: if completion < 60% for 2 straight sessions → suggest lowering the
   least-completed block.
2. Skip detection: same exercise skipped in 2+ of its last 3 appearances →
   offer swap to another exercise of the same category from the pools.
3. Variety guarantee: variety slots pick the least-recently-COMPLETED eligible
   exercise (from log) instead of pure session-index rotation. Falls back to
   index rotation when log is empty. This guarantees baseline variety even with
   skipped sessions.
4. Progression hint: if an exercise was completed at same intensity 4+ times →
   subtle "ready to add?" marker next to its stepper.
All heuristics are suggestions, never silent changes.

### Phase 5 — Coach (LLM chat + staged routine edits)  [SHIPPED in v3.9]
A single "Coach" tab: a chat that (1) answers training questions and (2) edits the
routine through **function/tool calls**, staged for explicit user approval. This
supersedes the original 2023-era design below (single-shot "return the whole routine
as JSON" over the Anthropic API) — it was never built, then removed in v3.2. The
shipped v3.9 design:

Provider / transport
- OpenAI, model `gpt-5.6-sol` at `reasoning_effort: "medium"`, direct browser `fetch` to
  `https://api.openai.com/v1/responses` (OpenAI allows CORS). NOT chat completions:
  gpt-5.6-sol rejects function tools + reasoning_effort on `/v1/chat/completions`.
  Uses Responses-style tool calling: flat `tools: [{type:"function", name, ...}]`, reads
  `function_call` items from `output[]`, re-sends the model's output items (incl.
  reasoning items — required) plus `function_call_output` items. Does NOT send
  `temperature` (gpt-5.x rejects it); caps output with `max_output_tokens` (shared with
  reasoning tokens, so the cap is generous).
- API key: password field in Settings, stored in its OWN localStorage slot
  (`tumbleTrainer.openaiKey`), NEVER in `state` — so export/import backups never carry
  it. Settings shows a "set / not set" indicator and a Remove button. Never hardcode or
  commit a key.
- Chat history is ephemeral: `ui.coach.messages` (memory only), resets on reload. The
  request replays prior user/assistant text plus a freshly built system prompt (which
  already reflects the current, applied routine), so past tool-call plumbing is not
  re-sent.

System prompt (`coachSystemPrompt`) carries every turn: the full `state.routine` JSON,
current generation settings (training-goal weights, tag priorities, superset bias,
moves/session), a move schema description mirroring `validateRoutine`, and the editable
`state.settings.coachProfile` athlete profile.

Tools exposed (JSON schemas, `COACH_TOOLS`) — operate on `blocks.moves` (NEVER
warmup/cooldown), tags, goals, and settings:
`add_move`, `update_move`, `delete_move`, `set_move_disabled`, `add_tag`,
`set_tag_priority`, `add_goal`, `set_goal_weight`.

Edit flow (the safety mechanism), `coachRun` — an agentic loop (≤ 6 iterations):
1. Send instructions + input + tools. If the reply has `function_call` items, apply each to a **trial** deep
   clone of `{ routine, settings-slice(tagPriority) }`, then run
   `validateRoutine(trialRoutine)` after the batch.
2. Invalid (or a tool errored, e.g. name not found) → roll the trial back, reply to the
   tool calls with the errors, let the model retry ONCE; a second failure surfaces the
   error in chat and changes nothing.
3. Valid → stage `ui.coach.pending = { routine, settingsPatch, deletedNames, summary[] }`,
   reply "staged for user approval", and keep looping so the model writes its closing text.
4. The pending changeset renders as a card (summary lines + Apply / Discard). **Apply**:
   `pushHistory(state.routine)` → swap in the new routine → apply the settings patch →
   tombstone deleted moves + clear their per-move state → `saveState()` → `render()`.
   **Discard** drops it. A new user message also discards a stale pending. NEVER
   auto-applied — the model proposes; the user approves. Each staged batch replaces the
   previous pending.

Guardrails (system prompt): never touch warmup/cooldown (tools can't anyway); be
conservative with pain / rehab / `care` items and defer to a professional on symptoms;
keep move names unique; prefer small targeted edits; when the user is only asking a
question, just answer — don't force an edit.

UI (`renderCoach`): scrollable message list (user right / coach left), markdown-lite
rendering (paragraphs, `**bold**`, `` `code` ``, line breaks — no libs), textarea + Send,
a busy/typing state (`ui.coach.busy`) that disables input, a "New chat" button, inline
error display (401 → point at Settings; network fail → readable message), and — when no
key is set — a setup notice linking to Settings. Settings gains a "Coach" panel (key
field + athlete-profile textarea). The service worker ignores non-GET requests, so the
cross-origin OpenAI POST passes through untouched.

## v2.3 — Goal tags, slots, ladders, set tracking
Shipped on top of Phases 1–5. Storage stays `tumbleTrainer.v2`; a one-time
migration (`normalizeState` / `migrateRoutine`) upgrades old routines in place.
`routine.version` is now 2; `sw.js` CACHE is `tumble-trainer-v2.3.0`.

- **Unified goal tags** replace both `categories` and aerial mode.
  `routine.goals` is now `[{ id, name, weight, active, colorId }]` and every move
  carries `goals: [<goalId>, ...]` (non-empty; first id drives the card
  color/label, all ids render as chips). A move is eligible only if at least one
  of its goal tags is active. `routine.categories`, `ex.category`,
  `ex.aerialOnly`, and `ex.aerialAlt` are gone. Aerial is just a goal (off by
  default); the old "Aerial mode" toggle is replaced by a per-goal checklist in
  Settings. Migration: name-match moves against the seed to adopt goals, else map
  old category (`gen→core, flip→flip, aerial→aerial, str→str, health→recovery`),
  honoring old `aerialOnly`/`aerialAlt`; `settings.aerial→aerial goal active`.

- **Skill/Core slots = TOTAL items** (was a variety add-on). The slider is the
  total count; day/goal-eligible staples fill first, variety picks fill the rest.
  Slider ranges are `[1,5]`; defaults 4/4. Old slider values migrate `+2`
  (clamped 1–5).

- **Real warm-up block** with the Coach's prescribed moves, grouped via an
  optional `group` field (sub-headers render inside the block). The
  slow-eccentric calf raise moved here from machinesA. Warm-up is now ordinary
  editable data (no `userManaged`, no rest timer, no progression UI); the LLM
  only edits it when explicitly asked. New unit `sec/side` (behaves like `sec`).

- **Prebuilt progression ladders** replace free sets/reps steppers. Optional
  `progression: { step, max, maxSets }` per move (defaults computed from the base
  dose). `progressionLadder(ex)` generates the `{sets, amount}` ladder;
  `state.intensity[name]` is now `{ level }` (index into the ladder). The card
  shows ▼ Easier / ▲ Progress / Reset and the ladder position; the Phase-4
  "ready to add?" hint decorates the ▲ button. Old `{sets, amount}` overrides
  migrate to the nearest ladder level.

- **Per-set tracking + rest clock.** Each card renders one tappable circle per
  set (`state.setsDone`); completing the last set auto-checks the move. Tapping a
  set (outside warm-up/cooldown) starts a single global count-up rest clock
  (`state.rest`) toward an optional `rest` (seconds) target — defaults core 60,
  skill/weights/machines 90. A lone 1s ticker updates only the `#rest-timer`
  node; both fields persist across refreshes and clear on finish.

## v2.4 — Weights + splits goal
Shipped on top of v2.3. Storage stays `tumbleTrainer.v2`; a version-gated
migration (`migrateRoutineV3`, run from `normalizeState` on `routine.version < 3`)
upgrades stored routines in place. `routine.version` is now 3; `sw.js` CACHE is
`tumble-trainer-v2.4.0`.

- **Physical weight on doses.** Optional `dose.weight` (lb, > 0) and optional
  `progression.weightStep` (lb, > 0) extend the schema (validator enforces both;
  `weightStep` is ignored when `weight` is absent). `formatDose` appends
  " @ 180 lb" everywhere a dose renders (cards, ladder position, LLM diff). The
  logged/effective dose carries `weight` through.

- **Weight-aware ladders (double progression).** For a move with `dose.weight`,
  `progressionLadder` builds a 2-D ladder flattened to levels: reps climb from
  base `amount` to `max` by `step` at the base set count (maxSets ignored), then
  weight rises by `weightStep` and reps reset — five weight tiers total (base + 4),
  so length = repLevels × 5. Default `weightStep` is 5 (base < 100 lb) else 10.
  Each entry is `{ sets, amount, weight }`. Non-weighted moves keep the old
  sets/reps ladder unchanged. The Phase-4 "ready to add?" hint compares weight
  too, so a weight bump resets the streak. Stored `intensity` levels are clamped
  to the current ladder length in `normalizeState`.

- **Splits goal + Coach edits.** New `splits` goal (colorId `orange`, a new
  palette entry). Tagged onto the splits routine (splits leads) and the Bulgarian
  split squat. New moves: Cossack squat (skill variety), Couch stretch (cooldown),
  Leg extension (machinesA). Real weights + progression seeded on hex-bar
  deadlift, overhead press, leg press, Bulgarian split squat, and both leg curls.

- **v3 migration.** Adopts `dose.weight` + weight-aware progression by name
  (keeping user sets/amount overrides), adds the splits goal + tags, inserts the
  three new moves, and — fixing a v2.3 gap — adopts the real warm-up block when a
  device still shows the old placeholder and drops the slow-eccentric calf raise
  from the machine pools (it lives in the warm-up now). Runs for any
  `routine.version < 3`, including a routine already stamped version 2.

- **v2.4.1 — grouped warm-up cards** (`sw.js` CACHE `tumble-trainer-v2.4.1`). The
  warm-up block's *rendering* collapses to one card per contiguous `group` (title
  = group name, body = a compact "Name — dose[, tempoNote]" line per move, chips =
  union of the moves' goals, one checkbox per group); the data model is untouched
  (moves stay individual and LLM-visible). The session check unit and log entry
  become the group card (`state.checks['warmup:' + group]`; log `{ name: group,
  category: 'warmup', done }`), so the progress denominator counts group cards.
  Warm-up group "Feet" renamed to "Plantar fasciitis" in the seed and, idempotently
  by group value, in `normalizeState` (`renameWarmupGroups`).

## v2.5 — Ranges out, cards decluttered
Shipped on top of v2.4. Storage stays `tumbleTrainer.v2`; a version-gated
migration (`migrateRoutineV4`, run from `normalizeState` on `routine.version < 4`)
upgrades stored routines in place. `routine.version` is now 5 (see the v2.5.1
note under Auto Superset); `sw.js` CACHE is `tumble-trainer-v2.5.2` (see the v2.5.2
note for the superset rounds + per-member progression additions).

- **Dose ranges removed.** The optional `dose.range` band is gone from the schema
  and from every seed move. `formatDose` renders a single amount ("3 × 30 sec"),
  `effectiveDose` no longer passes a range through, and `progressionParams` no
  longer uses `range` as its `max` fallback (moves rely on an explicit
  `progression.max` or the computed default). The three moves that carried a range
  (Handstand wall hold, Hollow body hold, L-sit or tuck sit hold) drop it; the
  L-sit gains an explicit `progression` (`{ step: 5, max: 20, maxSets: 4 }`) so its
  old 20-sec ceiling survives. The `why` field stays in the data model, validator,
  and LLM diff/edit flow.

- **Cue text off the cards.** The Today view no longer renders the grey `why`
  line under each move (display-only removal; the `why` data stays as LLM context).

- **"Couch stretch" retired.** Removed from the cooldown block and from the
  `migrateRoutineV3` seed-insert list.

- **v4 migration.** Over every move in every block, deletes `dose.range` and (for
  the L-sit) adopts the seed's explicit `progression` when the move lacks a `max`;
  removes any cooldown move named "Couch stretch". Idempotent; runs for any
  `routine.version < 4`, including a routine already stamped version 3.

### Auto Superset
Groups same-location skill/core moves into one combined card so they're trained as
alternating rounds. Rendering-only (like the warm-up group card) — the routine data
model still stores every move individually, and session logging is unchanged.

- **New per-move fields.** Every skill and core move (staples + variety pools) gains
  `muscle` (coarse main muscle group) and `location`. As of v2.5.1 every seed
  skill/core move is `"floor"` — the field still supports other values, but the
  wall location was retired so wall moves can superset with floor moves.
  An optional `largeEquipment` string is also recognised (no seed move sets one yet).
  These live only on skill/core moves — warm-up, weights, machines and cool-down
  moves never carry them and never superset.

- **Qualification rules** (all hold within a group): every member shares one
  `location`; no two members share a `muscle`; at most one member has
  `largeEquipment`. Only skill- and core-block moves that carry both `muscle` and
  `location` ever qualify.

- **Grouping (`groupSupersets` / `supersetPlan`).** When `state.autoSuperset` is on,
  the session's skill then core exercises (session order, only those with `muscle` +
  `location`) are greedily bucketed by location: each move joins the first existing
  group it doesn't clash with (same muscle, or a second `largeEquipment`), else
  starts a new group. **No size cap** — giant sets are allowed. A group of size 1
  renders as a normal individual card in its own block.

- **Rendering.** A group of ≥ 2 renders as ONE combined card (mirroring the warm-up
  group card) placed at its earliest member's position, in that member's block;
  later members are dropped from their own blocks' rendering (a block that loses all
  its cards this way renders no section header). The card shows a **Superset** label
  (**Giant set** at ≥ 3 moves), union goal chips, one `name — sets × dose` row per
  member (each keeps its own per-move progression via `effectiveDose`), an
  "Alternate moves, rest after each round" hint, a row of round dots (v2.5.2), and a
  single check-off. Expanding the card (v2.5.2) reveals per-member progression
  controls.

- **Rounds & rest (v2.5.2).** The card shows one round dot per round, where
  `rounds = supersetRounds(card)` = the most sets any member does (`renderRoundDots`,
  reusing the `.set-dot` styles). Tapping the next dot (`roundDone`) bumps the card's
  round counter — stored in `state.setsDone[card.name]`, the same synthetic key the
  checkbox uses — and each member's `setsDone` capped at that member's own sets, then
  restarts the shared rest clock aimed at the card (`target = max` of the members'
  `restTarget`). Tapping the last-filled dot undoes: it decrements the counter and
  every member whose `setsDone` equals the round being undone (exact reverse of the
  cap-aware bump). Completing the final round auto-checks the whole card (as the
  checkbox would; no post-round clock); dropping below unchecks it. The card's rest
  clock hides once all rounds are done (mirrors `renderRestClock`).

- **Check-off & rest.** One check marks every member complete in `state.checks`
  (and syncs `setsDone`), exactly as checking each card individually would, plus a
  synthetic card key so the progress bar counts it as one unit; it also sets/clears
  the round counter (`state.setsDone[card.name]`) so the dots and checkbox never
  disagree. On check-off the single global rest clock starts with `target = max` of
  the members' `restTarget` values. `finishSession` is untouched — it logs each
  member by name from the raw build (synthetic card keys never enter the log).

- **Per-member progression (v2.5.2).** The superset card is expandable (keyed by the
  synthetic `card.name`, like an individual card keys `ui.expanded` by move name).
  When open, each member row gets the same `renderProgression` controls as its
  individual card (▼ Easier / ▲ Progress with ready-pip / Reset + "Step X of Y").
  Members aren't in `renderedExercises` (only the synthetic card is), so member
  buttons carry `data-member`; the shared `prog`/`reset` handlers resolve the member
  via `card.members[i].ex`. Changing a level re-renders that row's dose via `render()`.

- **Toggle.** `state.autoSuperset` (default ON), defaulted in `normalizeState` at
  the state level (not in the routine migration). A switch lives in Settings →
  Session. When off, the Today view renders every move as its own card, as before.

- **Migration & schema.** `migrateRoutineV4` also adopts `muscle` / `location`
  (+ `largeEquipment` if present) onto stored skill/core moves from the seed by
  name (fills missing fields only; idempotent). The validator documents and
  type-checks the three fields; the LLM edit schema lists them and asks the model to
  preserve them; `exerciseEqual` compares them so an edit that changes them surfaces
  as a modification.

- **v2.5.1 — wall merged into floor.** The three wall-tagged moves (Handstand wall
  hold, Wall handstand shoulder taps, Wall-sit hollow press) are now `location:
  "floor"` so they can superset with the other floor moves. A version-gated
  migration (`migrateRoutineV5`, run from `normalizeState` on `routine.version < 5`,
  immediately after the V4 call) rewrites `location: "wall"` → `"floor"` over every
  move in every pool and stamps `routine.version` 5. Idempotent; needed because an
  already-loaded routine is stored at version 4 with `"wall"`, so a seed edit alone
  would not reach it. `sw.js` CACHE bumps to `tumble-trainer-v2.5.1`.

- **v2.5.2 — superset rounds + per-member progression.** The combined superset card
  gains a row of round dots (`renderRoundDots` / `roundDone`, reusing the `.set-dot`
  styles) that track whole-superset rounds and drive the shared rest clock per round,
  and becomes expandable to reveal each member's own progression ladder controls
  (`renderSupersetProgression` reusing `renderProgression` with a `data-member`
  index). No data-model or `finishSession` change. `sw.js` CACHE bumps to
  `tumble-trainer-v2.5.2`.

## v3.0 — goal-weighted generator
Shipped on top of v2.5. Storage stays `tumbleTrainer.v2`; a version-gated
migration (`migrateRoutineV6`, run from `normalizeState` on `routine.version < 6`)
upgrades stored routines in place. `routine.version` is now 6; `sw.js` CACHE is
`tumble-trainer-v3.0.0`.

- **Two kinds of goal.** `routine.goals` entries gain a `kind`. **Training** goals
  (`flip`, `aerial`, `core`, `gym`) carry a 0–10 `weight` (0 = off) set by a slider
  in Settings; the old per-goal checkboxes and the `active` field are gone. **Care**
  goals (`splits`, `plantar`, `cubital`, `posture`, `sciatic`, `recovery`) are always
  on, have no slider, and live in the static warm-up / cool-down. The old `str` goal
  is removed; `gym` (general gymnastics — handstands, bridges, handspring shapes,
  rolls) is added.

- **One unified `moves` block.** `blocks` becomes `{ warmup[], moves[], cooldown[] }`.
  Every former skill/core/weights/machines exercise now lives in `moves`, each with a
  `section` (`"floor"|"weights"|"machines"`), a `goalScores` map (trainingGoalId → 0..10
  as of v3.3; was 0..3, zero entries omitted), and an optional `care` id array (display
  chips). `location` is
  dropped (Floor is implicitly one location); `muscle` stays on Floor moves for Auto
  Superset. Warm-up / cool-down entries keep their `goals` tag array.

- **Goal-weighted selection (`scoreMove` / `selectMoves`).** Pure, deterministic, no
  RNG/Date. Pool = `blocks.moves` minus disabled moves and any move a tag hard-avoids
  (see v3.7 tags — the old hard `dayLock` filter is gone). `baseScore = Σ trainingGoal.weight
  × goalScore`; moves scoring 0 are excluded. Surviving moves keep a per-tag score
  multiplier applied to the recency-boosted score. A recency boost `effective = base ×
  (1 + 0.1 × min(sessionsSince, 6))` (never-completed → 6) favours variety. `settings.moves`
  picks are then taken **greedily with per-section diminishing returns**: each pick maximizes
  `effective × SECTION_DECAY^(already-picked in that move's section)` (`SECTION_DECAY = 0.85`),
  tie-broken by pool order. The decay stops the highest-scoring section (usually Floor) from
  flooding the session so every populated section stays represented. Picks are grouped by
  `section`; page order: **Warm-up, Floor, Weights, Machines, Cool-down** (empty skipped).

- **Settings.** The four block sliders collapse into one **Number of moves** slider
  (`settings.moves`, range `[3,15]`, default 10) beside the cool-down slider and Auto
  Superset toggle (and, as of v3.5, a **Superset bias** slider). Goals panel shows a 0–10
  weight slider per training goal; a static panel lists the six care chips. `restTarget`
  for Floor is 90 s unless the move's top goal is `core` (60 s); weights/machines 90 s.

- **v6 migration.** Generic so user edits survive: rebuilds goals (drops `str`, adds `gym`;
  training weight = its default flip 8 / core 6 / gym 5 unless the old goal was *explicitly*
  inactive — missing `active` counts as on, so a v1-legacy routine never migrates to an
  all-zero empty session; aerial 0), flattens skill/core → Floor, weightsA/B → Weights,
  machinesA/B → Machines (dedupe by name, prefer A). Since v5 alternated whole weight/machine
  blocks (no per-move dayLock), the A/B parity is **synthesized**: an A-only move gets
  `dayLock:"A"`, a B-only move `"B"`, a name in both (Leg curl) none; an existing dayLock
  wins. Old tags → goalScores (`flip→{flip:3}`, `aerial→{aerial:3}`, `core→{core:2}`,
  `str→{flip:2,gym:1}`) or the seed's hand-authored scores by name; care tags → `care`;
  empty → `{gym:1}`. `settings.moves` = clamp(skill+core+wts+mach, 3, 15). Falls back to the
  fresh seed wholesale if it throws.

## v3.1 — day preview
Shipped on top of v3.0. No storage or schema change; `sw.js` CACHE is
`tumble-trainer-v3.1.0`.

- **Peek ahead from Today.** A control row (◀ / label / ▶ + "Back to today") at the top
  of the Today view steps a transient `previewOffset` (module-level, 0–13; **never
  persisted, never migrated**). 0 = today (live, editable); ◀ is disabled at 0 (no past
  preview). A refresh or finishing a session resets the offset to 0 (`finishSession`).

- **Honest rotation (`buildFutureSession(st, offset)`).** Pure, no mutation of real state.
  `offset 0` returns exactly `buildSession(st)`. Otherwise it walks a deep-cloned state
  forward: each step builds the session, appends a *simulated* completed-log entry (same
  shape `finishSession` writes, marking that session's selected moves done — recency only
  reads name + done), and advances the session index, so the recency boost that drives
  `selectMoves` is correct for the target day. Per-session swaps are dropped in the copy
  (`applySwaps` only applies at offset 0). Exported on `module.exports` and
  `window.TumbleTrainer`.

- **Read-only rendering.** In preview the normal block/card rendering is reused with all
  interaction suppressed: no checkboxes, set/round dots, rest timers, expand/progression,
  swap-suggestion chips, or Finish button; the header shows "Preview · Session N · Day X"
  with no progress bar, and `#view` gets an `is-preview` class. Preview doses render at the
  **current** intensity level — the forward simulation does not advance progression ladders,
  so a previewed weighted move shows today's load, not a projected one.

## v3.2 — supersets as half-moves, LLM removed, warm-up + tabs
Storage stays `tumbleTrainer.v2`; `routine.version` is now 7; `sw.js` CACHE is
`tumble-trainer-v3.2.0`. A version-gated `migrateRoutineV7` (run from `normalizeState`
on `routine.version < 7`) upgrades stored routines in place.

- **Supersets count as half a move.** The "number of moves" slider is now a *weighted*
  budget: with Auto Superset on, each Floor move that pairs into a superset (a group of
  ≥ 2, per `groupSupersets`) counts as **0.5** toward `settings.moves`, so a superset pair
  costs one whole move and a supersetting session pulls in more actual moves. `selectMoves`
  keeps picking (same greedy score × section-decay) while `sessionMoveCost(chosen)` (the new
  pure helper, grouping the chosen Floor moves in pool order to mirror rendering) is under the
  slider value. Auto Superset off → cost = move count (unchanged).

- **LLM integration removed.** All of Phase 5 is gone — `callClaude`, the Edit/Ask tabs and
  flows, prompts, diff/validate-retry machinery, the API-key + model Settings panel,
  `state.apiKey` / `state.model`, `ui.llm`, and the LLM CSS. `validateRoutine` and the schema
  stay (used by the raw JSON editor and now the Move viewer).

- **"Shoulders" warm-up group** ("Shoulder lifts", "Misc") added to the seed after the
  "Circles" group; `migrateRoutineV7` inserts it (by name, idempotent) into stored routines.

- **"Today" tab renamed "Gym"; new "Daily" tab** (`renderDaily`) shows just the static
  warm-up and cool-down (reusing the grouped warm-up card + cool-down rendering/check-off,
  sharing `state.checks`) plus a fixed daily **Tuck jumps** stim (`DAILY_TUCK_JUMPS`, not part
  of the generated session) after the warm-up. The tab id stays `today` (only the label
  changed); `state.view` is validated against the known views on load.

## v3.3 — goal-score fidelity 0–10 + Move viewer
Storage stays `tumbleTrainer.v2`; `routine.version` is now 8; `sw.js` CACHE is
`tumble-trainer-v3.3.0`. A version-gated `migrateRoutineV8` (run on `routine.version < 8`)
upgrades stored routines in place.

- **Goal scores rescaled 0–3 → 0–10.** The seed's `goalScores` are re-authored across the
  wider band (best-in-class moves reach 8–10 — e.g. Hollow body hold `core:10`, Handstand wall
  hold `gym:10`, Hex bar deadlift `flip:9`; solid 4–7; supportive 2–3; unrelated omitted) so
  the generator strongly favours moves that match the user's goals. `scoreMove` math is
  unchanged (linear Σ weight × score); only the validator bound (now integer 0–10) moved.
  `migrateRoutineV8` replaces each **seed-known** move's `goalScores` wholesale by name (users
  hadn't hand-edited them); user-added moves keep theirs.

- **Move viewer (new "Moves" tab).** `renderMoves` lists every `blocks.moves` entry grouped by
  section with its dose, muscle, dayLock, 0–10 goal-score chips, care chips, and why, plus an
  **Add a move** form (name, section, day, dose incl. optional weight, muscle, why, and a 0–10
  input per training goal). `addMove` validates the whole routine via `validateRoutine` before
  persisting into `state.routine.blocks.moves`; `deleteMove` confirms, removes the move, and
  **tombstones** its name in `state.deletedMoves`. Added/deleted moves persist and are
  respected by the generator immediately.

- **Deletion tombstones.** `state.deletedMoves` (a name list) is applied in `normalizeState`
  **after** all migrations, filtering `blocks.moves` so a deleted move can never be resurrected
  by a migration or a re-inserted seed move. Re-adding a move with a tombstoned name clears its
  tombstone. User-added moves survive migrations because no post-v6 migration rebuilds the pool.

## v3.4 — enable/disable moves, Gym-tab tuning, joint-friendly mode
Storage stays `tumbleTrainer.v2`; `routine.version` is now 9; `sw.js` CACHE is
`tumble-trainer-v3.4.0`. A version-gated `migrateRoutineV9` (run on `routine.version < 9`)
upgrades stored routines in place.

- **Enable / disable moves in the Moves tab.** Each move row gains an On/Off toggle
  (`mv-toggle` → `toggleMoveDisabled`). Disabling stamps `disabled: true` on the move
  object in `state.routine.blocks.moves` (the flag is **omitted when enabled**); the row
  stays listed but dims (`.mv-row-disabled`) and shows a "disabled" badge. `selectMoves`
  drops `ex.disabled` moves from the pool up front, so a disabled move is completely
  excluded from generation (Gym session and day preview) immediately and across reloads
  (it lives on the routine). The toggle mutates the live move reference (like `deleteMove`)
  and `saveState()`s. The validator accepts an optional boolean `disabled` on a move.
  Post-v6 migrations never rebuild the move pool, so the flag survives updates.

- **Goal + session controls in the Gym tab.** The moves/cool sliders and the training-goal
  weight sliders — plus the joint-friendly toggle — are extracted into shared helpers
  (`renderSettingSlider`, `renderGoalWeightSliders`, `renderJointFriendlyField`,
  `renderAutoSupersetField`) that are the **single source of truth**, composed into both the
  Settings panels and a new collapsible **"Adjust session"** panel (`renderAdjustPanel`) at the
  top of the Gym view. The panel is **default collapsed** (`ui.adjustOpen`, transient
  in-memory; `toggle-adjust` flips it) and hidden in day-preview. The controls carry the same
  `data-action` hooks (`setting` / `goal-weight` / `toggle-joint-friendly`), so the existing
  `onChange` handlers re-render and **live-regenerate the visible session** on release;
  `ui.adjustOpen` keeps the panel open across those re-renders.

- **Joint-friendly mode.** A new boolean session toggle `settings.jointFriendly` (default
  off), rendered next to the sliders in **both** the Gym Adjust panel and Settings. When on,
  `selectMoves` restricts the pool to moves whose `jointFriendly` is **not `false`**. Every
  seed move carries an explicit boolean `jointFriendly`: `false` on the high-impact /
  plyometric / deep-wrist-loading moves (Handstand wall hold, Jump tucks, Bridge push-ups,
  Wall handstand shoulder taps, Broad jump stick landing, Straight jump to fast tuck), `true`
  on the rest (holds, controlled-tempo lifts, machine work, core). The validator accepts an
  optional boolean `jointFriendly` on a move; the Add-a-move form has a joint-friendly
  checkbox (default checked), so user-added moves get an explicit flag. **Default for a
  flag-less move: allowed.** A move with no `jointFriendly` field (e.g. a user move added
  before v3.4) passes the filter — joint-friendly mode never silently hides a move the user
  created; only an explicit `jointFriendly: false` is excluded. The generated session and day
  preview react immediately.

- **v9 migration.** `migrateRoutineV9` stamps `jointFriendly` onto each **seed-known** move by
  name (only when the stored move lacks its own boolean, so a user edit survives); user-added
  moves stay flag-less (and thus allowed). Runs for any `routine.version < 9`, immediately
  after the v8 call; idempotent. `disabled` needs no migration (absent = enabled).

## v3.5 — superset bias
No storage or schema change; `routine.version` stays 9. `sw.js` CACHE is
`tumble-trainer-v3.5.0`. Adds one session knob to `state.settings`.

- **Setting.** `settings.supersetBias`, an **integer 0–10, default 5**. Defaulted in
  `freshState` and normalized in `normalizeState` beside `jointFriendly` (missing / non-number
  → 5, then `clamp(value | 0, 0, 10)`). Not part of the routine — it lives on `state.settings`
  like `moves` / `cool`, and its 0–10 range is hard-coded in the UI (**not** in
  `routine.structure.sliders`).

- **Effect on selection.** In `selectMoves`' greedy loop, when Auto superset is on **and**
  `bias > 0`, each candidate that is a Floor move carrying a `muscle` is tested with the new
  pure `wouldSuperset(chosen, cand)`: it mirrors render-time grouping exactly — the
  already-chosen floor+muscle moves plus the candidate, ordered by pool index, mapped to
  `{ ex, block:'floor' }` and run through `groupSupersets` — and returns true iff the
  candidate lands in a group of **>= 2**. When it would pair, the candidate's score is
  multiplied by **`(1 + 0.1 * bias)`** (bias 10 = 2×, bias 5 = 1.5×). The existing
  strictly-greater / earlier-pool-index tie-break is unchanged, and the O(n²) pair test per
  pick is fine over the small move pool. **`bias 0` (or Auto superset off) reproduces pre-v3.5
  selection byte-for-byte** — the multiplier is never applied, so no score changes.

- **UI.** A **Superset bias** slider (0–10, step 1, shows its value) renders right after the
  Auto superset toggle in the shared session-controls group (`renderSupersetBiasField`),
  wired through the existing `data-action="setting"` / `data-key="supersetBias"` handler, so
  it live-regenerates the session. It appears in **both** the Settings Session panel and the
  Gym **"Adjust session"** panel. The Session panel's help text notes that higher bias makes
  the generator prefer moves that pair into supersets and that it only applies while Auto
  superset is on. The slider always renders (even with Auto superset off).

## v3.6 — collapsible blocks, storage persistence, split joint-friendly
Storage stays `tumbleTrainer.v2`; `routine.version` is now **10**; `sw.js` CACHE is
`tumble-trainer-v3.6.0`. A version-gated `migrateRoutineV10` (run on `routine.version < 10`)
upgrades stored routines in place.

- **Collapsible session blocks.** Each session block (Warm-up / Floor / Weights / Machines /
  Jumps / Cool-down) has a tappable `<h2>` that toggles collapse. State lives in
  `state.collapsed` (`{ [blockKey]: true }`), **not** the DOM, so it survives the app's
  re-render on every check-off; `saveState()` persists it across reloads and `finishSession`
  clears it so a new session starts fully expanded. `renderBlock` wraps both render paths
  (`renderToday`, `renderDaily`); the collapsed header shows a done/total count computed from
  each block's slice of `renderedExercises` (skipped in day-preview). `normalizeState`
  tolerates the field being absent in older saves.

- **Storage persistence.** `init` makes a guarded, fire-and-forget
  `navigator.storage.persist()` call so the browser marks the origin persistent and is less
  likely to evict the localStorage progression data (esp. on Android). No UI; no-op where
  unsupported.

> **Editor's note (superseded).** The per-move `jointStress` array described in this
> section was retired by the **v3.7 generic tag system** (see below): it migrated into the
> `joint-stress-legs` / `joint-stress-arms` tags. `jointStress` now survives only inside the
> `migrateRoutineV10`/`migrateRoutineV11` migration code, not in the live schema. v4.0's
> per-move `loads` object (Phase 1, see the v4.0 section) is the successor concept for
> *facts about a move's joint load*; tags remain the user-steerable preference layer.

- **Split joint-friendly (was v3.4's single boolean).** The one `settings.jointFriendly`
  toggle becomes **two independent** ones, `settings.jointFriendlyLegs` and
  `settings.jointFriendlyArms` (each default off), rendered in both the Gym Adjust panel and
  Settings (`renderJointFriendlyField`, shared `toggle-joint-friendly` handler keyed by
  `data-region`). Per move, the boolean `jointFriendly` becomes an optional `jointStress`
  **array** of the region(s) a move loads (`'legs'` = knees/ankles, `'arms'` =
  shoulders/elbows/wrists); absent/empty = safe both ways. `selectMoves` drops a move when
  `(jointFriendlyLegs && stresses legs) || (jointFriendlyArms && stresses arms)` via the pure
  `jointStresses(ex, region)` helper. Seed reclassifies its six former high-impact moves:
  Jump tucks / Broad jump stick landing / Straight jump to fast tuck → `["legs"]`; Handstand
  wall hold / Bridge push-ups / Wall handstand shoulder taps → `["arms"]`. The validator
  accepts `jointStress` absent, rejects a non-array or an unknown region. The Add-a-move form
  swaps its single "joint-friendly" checkbox for two "Stresses …" checkboxes (**polarity
  flipped** — checked now means *loads that region*); both unchecked omits the field. The
  Moves-tab warn flag shows the region(s), e.g. "stresses knees/ankles".

- **v10 migration.** `migrateRoutineV10` stamps `jointStress` onto each **seed-known** move by
  name (unless the stored move already has its own array — a user edit survives); a user-added
  move still carrying `jointFriendly:false` and no seed match migrates to `['legs','arms']`
  (conservative — it was excluded before, so it stays excluded under either toggle); every
  move's retired `jointFriendly` boolean is then removed. Settings migrate separately in
  `normalizeState`: old `jointFriendly:true` → both new toggles on, then the old key is
  deleted. Runs for any `routine.version < 10`, right after the v9 call; idempotent.

## v3.7 — generic tags with 1–5 priority (replaces joint-friendly + dayLock)

- **One mechanism, two retired systems.** The two joint-friendly toggles AND the hard
  per-move `dayLock` filter collapse into a single **tag** system. The routine gains a
  top-level `tags` array of `{ id, name, auto? }`; each move carries an optional `tags`
  array of those ids. The seed ships four tags: `joint-stress-legs`, `joint-stress-arms`,
  and the two **auto** day tags `day-a` / `day-b` (`auto: "day"`). Seed `version` → **11**.

- **Priority + multipliers (`tagScoreFactor`, `TAG_PRIORITY_MULT`).** Each tag on a move
  resolves to an effective **1–5 priority**. For non-auto tags that's `settings.tagPriority[id]`
  (default 3). For an auto day tag it's derived from the session's A/B day — **today's day → 4,
  the other day → 2** — a *soft* preference, **not** a hard lock (a B-tagged move can appear on
  an A day if it still scores highest). Priority **1 excludes** the move from the pool;
  otherwise the base score is multiplied per tag: **2 → ×0.6, 3 → ×1, 4 → ×1.5, 5 → ×2.5**
  (one tunable table `TAG_PRIORITY_MULT`, in `app.js`, `tagMultiplier`). With every non-auto
  tag at 3 the product is 1, so selection is byte-identical to pre-v3.7 for non-day-tagged moves.

- **Settings.** `settings.tagPriority` maps each non-auto tag id → integer 1–5 (default 3).
  Auto (day) tags never appear. UI: one slider per non-auto tag (`renderTagPriorityFields`,
  `data-action="tag-priority"`), range 1–5, label shows the level meaning (1 Hard avoid,
  2 Lower priority, 3 No effect, 4 Slight priority, 5 Higher priority), rendered in both the
  Settings **Session** panel and the Gym **Adjust session** panel.

- **Move editor.** The Add-a-move form replaces its Day `<select>` and the two "Stresses …"
  checkboxes with a **tag-chip toggle per routine tag** (including `day-a`/`day-b`) plus a
  **new-tag** field: typing a name adds `{ id: slugify(name) (collision-safe), name }` to
  `routine.tags` and a `tagPriority` entry at 3 (`addTag`, `slugify`, `uniqueTagId`).

- **v11 migration (`migrateRoutineV11`).** Adopts the seed's tag catalog, then rewrites every
  move in the stored routine — seed-known **and** user-created — converting `jointStress ['legs'/'arms']`
  → `joint-stress-legs`/`joint-stress-arms` and `dayLock "A"/"B"` → `day-a`/`day-b`, deleting the
  retired fields. Runs for any `routine.version < 11`, right after v10; idempotent.
  routineHistory snapshots are left untouched (matching every prior migration). Settings migrate
  separately in `normalizeState`: `jointFriendlyLegs/Arms === true` → that region's tag priority 1,
  else 3; every non-auto tag is then filled to 3 and clamped to int 1–5; the retired
  `jointFriendly*` keys are deleted.

- **Superset-bias headroom.** `settings.supersetBias` range widens **0–10 → 0–30** (slider min 0
  step 1; clamp in `normalizeState`). The formula is unchanged (`×(1 + 0.1×bias)`), so 10 feels
  as before and 30 reaches 4×.

- **Validator.** `validateRoutine` validates the top-level `tags` array (each `{ id, name }`
  present, ids unique, `auto` — when present — must be `"day"`) and rejects a move `tags` id
  that isn't in the catalog, exactly as `goalScores` ids are checked.

## v3.8 — coach data update (shins goal, shin moves, gym-only tag)

- **New training goal `shins`** ("Stronger shins", weight 6, colorId **`lime`** — a new palette
  entry; all ten prior colorIds were taken). Goals are data-driven, so it picks up a 0–10 weight
  slider (Settings + Adjust-session) and goal-chip coloring automatically. Seed `version` → **12**.
- **`gym-only` tag** (non-auto) added to the catalog and applied to every weights/machines seed
  move (Hex bar deadlift, Overhead press, Face pulls, Bulgarian split squat, Chest-supported/cable
  row, Leg press, Leg curl, Leg extension, Tibialis raises). Its `tagPriority` default (3) is
  auto-filled by `normalizeState`; set the slider to 1 to hard-exclude gym gear for an at-home
  bodyweight session. Home-eligible floor/bodyweight moves stay untagged.
- **`steps` unit** added to `UNITS` (validator + Add-a-move unit dropdown) for the walking drills.
- **Move changes.** `Arch rocks` (floor, back; core 7 / gym 6 / flip 3) **replaces** the retired
  `Wall-sit hollow press`. `Hollow rocks` → 3×12 with the rep defined as one full back-and-forth,
  plus a progression. Three home shin drills added to the floor section: `Heel walks`,
  `Bent-knee (soleus) calf raises`, `Toe walks` (all serve the shins goal). `Tibialis raises`
  un-day-locked (drops `day-b`), gains `shins: 8` and a progression. Lower-back rescoring:
  `Arch (superman) hold` core 5 → 7; `Hex bar deadlift` core 3 → 4. Warm-up `Shin raises` adds
  the shins goal.
- **v12 migration (`migrateRoutineV12`).** Runs for any `routine.version < 12`, right after v11;
  idempotent. Applies all of the above to stored routines **by name** (v8 precedent): adds the
  shins goal + gym-only tag if absent; replaces Wall-sit hollow press wholesale with Arch rocks
  (skipped if the move was deleted or Arch rocks already exists); lowers Hollow rocks to 12 **only
  if currently >12** and raises core scores **upward only**, so user edits survive; inserts the
  three shin moves via `insertSeedMove` (tombstones re-filtered by `normalizeState`, so a deleted
  move never resurrects and duplicates aren't created).

## v3.9 — Coach (OpenAI chat + tool-call routine edits)
Storage stays `tumbleTrainer.v2`; no `routine.version` bump (no schema/migration change);
`sw.js` CACHE is `tumble-trainer-v3.9.0`. Reinstates Phase 5 (removed in v3.2) with an
entirely new design — see the rewritten Phase 5 section above.

- **New "Coach" tab** (`renderCoach`) between Moves and Settings; `coach` added to the
  `TABS` registry and to the `state.view` whitelist in `normalizeState`. A chat backed by
  OpenAI `gpt-5.6-sol` (medium reasoning effort) via a direct browser call to
  `api.openai.com/v1/responses` (tool calling; no `temperature`; `max_output_tokens`). Chat is **ephemeral** (`ui.coach.messages`,
  memory only). Markdown-lite rendering (`coachMarkdown`): paragraphs, `**bold**`,
  `` `code` ``, `<br>` — everything HTML-escaped first, no external libs.
- **API key in its own slot.** Stored at `tumbleTrainer.openaiKey` (not in `state`), so
  export/import backups never contain it. Settings → Coach has the password field
  (set/not-set indicator + Remove) plus the editable **athlete profile**
  (`state.settings.coachProfile`, seeded in `freshState` and back-filled in
  `normalizeState`).
- **Tool-call routine edits, always staged.** Eight function tools (`COACH_TOOLS`):
  `add_move`, `update_move`, `delete_move`, `set_move_disabled`, `add_tag`,
  `set_tag_priority`, `add_goal`, `set_goal_weight`. `coachRun` is an agentic loop
  (≤ 6 iters): tool calls apply to a trial clone, the batch is checked with the existing
  `validateRoutine`, invalid batches roll back and the model retries once, valid batches
  stage `ui.coach.pending`. The user Applies (`pushHistory` → swap routine → settings
  patch → tombstone deleted moves) or Discards; a new message discards a stale pending.
  Nothing is auto-applied. Goal weights live on `routine.goals[].weight`; tag priorities
  in `state.settings.tagPriority`; both edited on the trial and applied together.
- **Service worker unchanged for correctness:** its fetch handler already returns early on
  non-GET, so the cross-origin OpenAI POST is never intercepted. Only the CACHE name bumped.

## v3.9.1 — Coach moved to the Responses API
`/v1/chat/completions` returns 400 for gpt-5.6-sol when function tools are combined with
`reasoning_effort` ("use /v1/responses or set reasoning_effort to 'none'"). Rather than
dropping reasoning, `coachFetch`/`coachRun` now use `POST /v1/responses`: `instructions` +
`input` items instead of `messages`; flat tool definitions (no nested `function` key);
`function_call` items read from `output[]`; the model's output items (including reasoning
items, which reasoning models require back) are re-sent along with `function_call_output`
items; `max_output_tokens` replaces `max_completion_tokens`; reasoning effort is nested
(`reasoning: {effort}` — top-level `reasoning_effort` is chat-completions-only and 400s
here). Staging/validation flow unchanged. `sw.js` CACHE bumped to `tumble-trainer-v3.9.2`.
Note: no org verification needed — it gates only streaming, which the Coach doesn't use.

## v3.9.3 — Coach tab shipped + tag priorities + shins goal + moveset-audit fixes
The Coach feature (v3.9 / v3.9.1 above) and the surrounding coaching-data updates all
reached release together in this build (`sw.js` CACHE `tumble-trainer-v3.9.x`). Routine
schema advanced to **version 13**. What landed:
- **Coach tab** (OpenAI Responses API, staged tool-call edits) — see the v3.9 / v3.9.1
  sections for the full design.
- **Generic 1–5 tag priorities** (v3.7 mechanism) as the steering layer that replaced the
  old joint-friendly toggles and day-lock; `settings.tagPriority`.
- **Shins goal + shin moves** and the **gym-only** tag (v3.8 / v12 migration): heel walks,
  toe walks, bent-knee soleus calf raises, tibialis raises; Arch rocks replaced the retired
  Wall-sit hollow press; core rescoring.
- **Moveset-audit fix (`migrateRoutineV13`, routine v13).** Stamped the `joint-stress-arms`
  tag onto Overhead press and L-sit/tuck-sit hold (seed-known, by name) — arm-loading moves
  whose bodyweight peers already carried the tag. Idempotent; user-added moves untouched.

## v3.9.4 — Seven audit gap-fill moves
Routine schema **version 14** (`migrateRoutineV14`). Inserted the seven researched moves that
fill the moveset audit's coverage gaps — home pulling/posture (Prone Y-T-W raises),
anti-rotation core (Pallof press), adductor strength (Copenhagen plank), home
hamstring/quad eccentrics (Nordic hamstring curl, Reverse Nordic curl), lateral-plane plyo
(Lateral bound), and one-leg hinge (Single-leg RDL). Uses `insertSeedMove` (skips names
already present; `normalizeState` re-filters tombstones after all migrations, so a deleted
move never resurrects and duplicates aren't created). `sw.js` CACHE bumped.

## v3.9.5 — Service-worker precache bypasses the HTTP cache
No schema change. The install handler now fetches each precached asset with
`new Request(u, { cache: 'reload' })` so a new worker can't precache STALE copies served
from the browser HTTP cache (GitHub Pages sends `max-age=600`) under the new cache name.
`sw.js` CACHE `tumble-trainer-v3.9.5`.

## v4.0 — Move metadata foundation (Phase 1 of REDESIGN.md)
First phase of the capacity-and-load-planner redesign (see **REDESIGN.md** §2.1 and §6 —
the plan of record). **No generator behavior change** — this ships the data model the
Phase-2 pipeline will reason over. Routine schema **version 15**; `sw.js` CACHE
`tumble-trainer-v4.0.0`.
- **`routine.families[]` catalog** — a new top-level array of `{ id, name, phase,
  maxPerSession? }`. `phase` is one of `power | strength | skill-strength | trunk |
  accessory` (the Phase-2 ordering rank); `maxPerSession` defaults to 1 (omitted in the
  seed). Seeded with the 17 families actually used by pool moves.
- **Per-move functional metadata** on every `blocks.moves` entry: `family` (one catalog id),
  `loads` (object of load-region → integer 0–3 over
  `impact/shin/knee/foot/wrist/elbow/lumbar`, zero regions omitted), `fatigue` (integer 1–5
  session-fatigue cost), and `qualitySensitive` (bool — degrades badly under fatigue). All
  **optional** in the validator, so user-/coach-added moves without them stay valid. Warm-up
  and cool-down are untouched.
- **Validator** (`validateRoutine`): validates the optional top-level `families` array (unique
  ids, `phase` enum, positive-integer `maxPerSession`) mirroring the `tags` catalog, and the
  four optional move fields (`family` resolves into `routine.families` when that catalog
  exists; `loads` keys ⊆ the seven regions with 0–3 integer values; `fatigue` 1–5;
  `qualitySensitive` boolean). Constants `FAMILY_PHASES` and `LOAD_KEYS`.
- **Migration `migrateRoutineV15`** (gated `version < 15`, idempotent): copies the seed's
  `families` catalog onto the stored routine, then stamps `family/loads/fatigue/
  qualitySensitive` onto each seed-known move **by name** (never overwriting a field the
  stored move already carries), and sets `version = 15`. Registered in `normalizeState` right
  after V14.
- **Coach**: `COACH_MOVE_SCHEMA` gains the four fields (with LLM guidance — `family` "must
  match an existing family id"); `update_move` replaces `loads` wholesale alongside
  dose/goalScores; a new **`add_family`** tool (id slugified from name, `phase` enum, optional
  `maxPerSession`) mirrors `add_tag` and stages a summary line. Families are mentioned in the
  system prompt's capability list.
- **Moves tab**: each move card shows its family as a subtle muted `.mv-family` chip
  (`familyById` lookup). No slider or generator wiring yet.

### Generator v2 (Phase 2 of REDESIGN.md §3)
Retools `selectMoves` from a pure score lottery into a constrained planner while staying
**deterministic** (no RNG, no `Date` — `buildFutureSession` day previews depend on it) and
**pure** (all state via args). No schema change: the budgets/coverage/thresholds live in
**code constants** (`GENERATOR_BUDGETS`, `COVERAGE_SLOTS`, `COVERAGE_BOOST`, `HIGH_FATIGUE`),
tweakable without a migration. CACHE stays `tumble-trainer-v4.0.0` (bumped by Phase 1).

Pipeline per selection — **filters → budgets → coverage → score → order**:
- **Filters (unchanged):** drop `disabled`, tag at effective priority 1, and base
  goal-weighted score ≤ 0. Recency boost, tag multiplier, `SECTION_DECAY`, superset-bias
  multiplier and the greedy strictly-greater / earliest-pool-index tie-break all survive.
- **Family caps (hard):** track picks per family; once a family reaches `maxPerSession`
  (default 1) its remaining candidates are ineligible. Structurally prevents
  hollow-hold + hollow-rocks sessions instead of tuning it away with scores.
- **Load budgets (hard, session totals):** a candidate whose addition would exceed a budget
  is skipped this pass (the loop continues with others). Budgets:

  | Budget | Limit |
  |---|---|
  | Σ `moveLoad(impact)` | `{0 classes: 4, 1: 3, 2: 2}[weeklyClasses]` |
  | moves with `fatigue ≥ 4` | 2 |
  | arm-support moves (`wrist ≥ 2` OR `elbow ≥ 2`) | 2 |
  | moves with `lumbar ≥ 2` | 2 |

  A move whose single-key load already exceeds a budget can never be selected under it — e.g.
  an `impact`-3 move is excluded outright at `weeklyClasses` 2 (impact budget 2). Intended: the
  classes supply that week's impact.
- **Coverage boost (soft):** an ordered 7-slot template (1 trunk control [`trunk-anti-extension`,
  `gymnastics-shape`] · 2 anti-rotation [`trunk-anti-rotation`] · 3 shin/ankle [`shin-dorsiflexion`,
  `calf-soleus`] · 4 squat/single-leg [`squat-knee`, `single-leg`] · 5 hinge [`hinge-hamstring`] ·
  6 pull [`horizontal-pull`, `posture-accessory`] · 7 gymnastics-specific [`gymnastics-shape`,
  `handstand-support`]), each a list of families. Active slot count = `min(7, max(3, settings.moves
  − 2))`. While an active slot
  has no chosen move from its families, candidates in those families get ×1.5 on their
  effective score. Slots are preferences, never quotas — a slot with no eligible candidate is
  simply never satisfied (no deadlock); one pick satisfies every slot its family appears in.
- **Ordering pass:** in `buildSession`, within each section block, moves stable-sort by family
  phase rank (`power 0 → strength 1 → skill-strength 2 → trunk 3 → accessory 4`; unknown →
  strength). Power / quality-sensitive work lands fresh; low-fatigue accessories close.
- **Termination:** the greedy loop breaks cleanly when no eligible candidate remains, even
  under budget.

**Missing metadata** (user/coach moves): `moveLoad` defaults 0 per key, `moveFatigue` 3,
missing/unknown family → no cap, matches no coverage slot, ordering rank strength.

**Superset compatibility** — one shared predicate `supersetPairOk(a, b)` used directly by
`groupSupersets` (render bucketing) and transitively by `wouldSuperset` (bias scoring, which
delegates to `groupSupersets`) so they can't drift. A move may join a group only if, versus
every member: different family (missing = compatible), no shared muscle + same location + ≤1
largeEquipment (existing), fatigue sum ≤ 6, not both `qualitySensitive`, not both arm-support,
not both `impact ≥ 1`. Because `groupSupersets` is order-sensitive (greedy first-fit) and the
Floor block renders **phase-ordered**, both the bias predicate (`wouldSuperset`) and the
move-cost budget (`sessionMoveCost`) phase-order the Floor moves (`orderByPhase`) before
grouping, so what selection models is exactly what renders (no cost/grouping divergence).

**`settings.weeklyClasses`** (0|1|2, default 1) — gymnastics classes expected this week; scales
the impact budget. A 3-stop slider in both the Settings → Session panel and the Gym → Adjust
panel (shared `renderWeeklyClassesField`, wired through the generic `setting` onChange),
included in `coachSettingsContext` and normalized/clamped in `normalizeState` + `freshState`.

New pure exports: `moveLoad`, `moveFatigue`, `moveFamilyId`, `moveFamilyRank`, `isArmSupport`,
`weeklyClasses`, `sessionBudgets`, `bustsBudget`, `coverageBoost`, `orderByPhase`,
`supersetPairOk`. **Note:** superset-bias 0 no longer reproduces v3.x selection byte-for-byte
— the generator redesign (caps/budgets/coverage/ordering) changes which moves are chosen.

## v4.1 — Readiness check-in & session intents (Phase 3 of REDESIGN.md)

A pre-session check-in on the Gym tab lets the athlete tell the generator how the body
feels *today* and pick a session *intent*. These enter the deterministic generator as
extra **hard filters** and **budget modifiers** — no RNG/Date, no schema change (routine
stays version 15). Both are **per-session state, cleared on finish**.

### State (per-session, NOT settings, NOT routine)

```jsonc
state.sessionIntent = "default"   // "default"|"gym-prep"|"recovery"|"low-impact"|"short"|"upper"
state.readiness = {
  shins: "good|caution|stop", knee: "good|caution|stop", foot: "good|caution|stop",
  back: "good|sensitive", arms: "good|caution", energy: "low|normal|high", classSoon: bool
}
```

Added in `freshState`; repaired in `normalizeState` (unknown region value → that region's
default, unknown intent → `default`, `classSoon` coerced to strict boolean); persisted in the
normal `tumbleTrainer.v2` blob so a mid-session reload keeps them; **reset to defaults in
`finishSession`** alongside checks/collapsed/swaps. Pure helper `defaultReadiness()` is the
single source of the all-good object.

### Region → load-key cap mapping (`readinessCaps(state)`)

A cap is the *max allowed load* on a key; a move whose load exceeds it leaves today's pool
(`passesReadiness(move, caps)`). Only capped keys appear. When two sources cap the same key,
the more restrictive (min) wins.

| Input | Cap |
|---|---|
| region `caution` (shins/knee/foot) | that load key (`shin`/`knee`/`foot`) ≤ 1 |
| region `stop` (shins/knee/foot) | that load key ≤ 0 |
| back `sensitive` | `lumbar` ≤ 1 |
| arms `caution` | `wrist` ≤ 1 **and** `elbow` ≤ 1 |
| intent `upper` | `impact`,`shin`,`knee`,`foot` all ≤ 0 (a legs-off day) |

### Budget modifiers (`sessionBudgets(state)`) — compose over the weeklyClasses base by `min()`

| Budget | Base | Tightened to `min(base, …)` when |
|---|---|---|
| Σ impact | 4/3/2 by weeklyClasses 0/1/2 | `classSoon` or intent `gym-prep` → 1 · intent `low-impact`/`upper` → 0 |
| moves with fatigue ≥ 4 | 2 | intent `recovery` or energy `low` → 1 |
| arm-support moves (wrist∨elbow ≥ 2) | 2 | arms `caution` → 1 |
| moves with lumbar ≥ 2 | 2 | back `sensitive` → 1 |

Budgets only ever *tighten* — energy `high` adds no bonus. `sessionBudgets` accepts either a
full state (applies modifiers) or a bare settings object (Phase-2 callers get base budgets),
so existing call sites keep working.

### Session intents (`sessionIntent(state)`, `effectiveMoveBudget(state)`)

| Intent | Effect |
|---|---|
| `default` | nothing |
| `gym-prep` | impact budget → min 1 |
| `recovery` | fatigue≥4 budget → min 1 (move count unchanged) |
| `low-impact` | impact budget → 0 |
| `short` | move budget = `max(3, settings.moves − 2)` (the only intent that changes move count) |
| `upper` | impact budget → 0 **and** leg loads (impact/shin/knee/foot) capped at 0 |

### Log stamping & heuristic exclusion

`finishSession` stamps the log entry with `intent` (when non-default) and `readiness` (a
normalized copy, when non-default; `readinessIsDefault` decides). The volume nudge treats
stamped entries as non-evidence in **both** directions (`unmodifiedEntry` guard): three
cleared "short" sessions must not suggest raising the base moves slider, and a half-finished
"recovery" session must not suggest lowering it. The stamps also give the Phase 4 feedback
loop its "comparable session" signal.

### Future-preview neutralization

`buildFutureSession(state, offset>0)` deep-clones the state and resets `readiness` to
`defaultReadiness()` and `sessionIntent` to `default` before simulating — a future day must
not inherit "how I feel right now". Offset 0 is today and honours live readiness/intent.

### Panel UX

Collapsed-by-default "Readiness check-in" panel (transient `ui.readinessOpen`, reuses the
`adjust-panel`/`adjust-toggle`/`adjust-body` collapse pattern), placed just below the Adjust
panel above the session; hidden in preview. One segmented one-tap row per region + a
class-within-24h toggle + a session-intent selector; each tap writes state, saves, and
re-renders — the same live-regenerate pattern as the Adjust panel. A summary chip on the
collapsed header (`readiness-chip`, e.g. "shins caution · short") keeps any active filter
visible; a one-tap **Reset** restores defaults. Non-diagnostic helper copy: *"Filters today's
session only — it doesn't assess injuries. Persistent, worsening, or neurological symptoms →
clinician."* Readiness + intent are also fed into `coachSettingsContext` (compact, non-default
values only) and the Coach system prompt notes they are athlete-only inputs it cannot set.

New pure exports: `defaultReadiness`, `normalizeReadiness`, `readinessIsDefault`,
`unmodifiedEntry`, `sessionIntent`, `readinessCaps`, `passesReadiness`, `effectiveMoveBudget`
(plus the extended `sessionBudgets`).

## v4.2 — 24-hour feedback loop (Phase 4 of REDESIGN.md)

On the first Gym-tab open ≥12 h after a finished session, a one-tap prompt asks how the
session settled. A yellow/red answer parks a body **region** in a persistent
`state.regionStatus` map that the deterministic generator reads as *state* (never RNG/Date —
`Date.now()` appears only in the UI gate and `finishSession`'s ISO stamp). No schema change
(routine stays version 15).

### State (persistent, NOT settings, NOT routine)

```jsonc
state.regionStatus = {
  // key ∈ shins|knee|foot|back|arms ; absence of a key = green
  shins: { light: "yellow", sessionsLeft: 1|2 },   // yellow carries sessionsLeft
  back:  { light: "red" }                            // red carries no sessionsLeft
}
```

Added in `freshState` (`{}`); repaired in `normalizeState` via pure `normalizeRegionStatus`
(non-object → `{}`; unknown region/light dropped; yellow `sessionsLeft` rounded + clamped
1..2, default 2; red stripped of `sessionsLeft`). Persisted in the normal `tumbleTrainer.v2`
blob; **not** reset on finish (only a green check-in clears yellow, only Settings clears red).

Module consts: `REGION_KEYS = { shins:['shin'], knee:['knee'], foot:['foot'], back:['lumbar'],
arms:['wrist','elbow'] }`, `FEEDBACK_DELAY_MS = 12·3600·1000`, `YELLOW_SESSIONS = 2`,
`DOSE_CUT = 0.8`.

### Prompt trigger (`feedbackPromptEntry()`)

Returns the **last** log entry iff the log is non-empty, that entry has neither `feedback`
nor `feedbackSkipped`, and `Date.now() − Date.parse(entry.date) ≥ FEEDBACK_DELAY_MS`. Only
ever the last entry — older unanswered entries are never prompted. The card renders above the
suggestions (live view only, not while the finish sheet is up).

The transient yellow/red region step (`ui.feedbackPick`) is pinned to the entry it was opened
for (`ui.feedbackFor` = that entry's `session`); if the athlete leaves the step open, finishes
another session, and a later prompt targets the newer entry, the stale pick is ignored and the
card starts back at the light choice — a pick can never stamp an entry it wasn't made for.

### Effects (green / yellow / red)

| Answer | Log stamp | regionStatus | Generator effect |
|---|---|---|---|
| Green | `feedback:{light:'green'}` | delete every **yellow** region (red persists) | none |
| Yellow(region) | `feedback:{light,region}` | `region → {yellow, sessionsLeft:2}` unless already red | region budget −1 step; implicated-move dose ~−20%; ready-pip suppressed |
| Red(region) | `feedback:{light,region}` | `region → {red}` | region load keys capped at 0 (moves filtered out); dose/pip as yellow |
| ✕ dismiss | `feedbackSkipped:true` | unchanged | none (benign / "unanswered" for gating) |

### Region → keys and region → budget mappings

`REGION_KEYS` above gives region → load keys. Budget mapping (yellow only, cumulative,
floored at 0): **shins/knee/foot → impact −1**, **back → lumbar −1**, **arms → armSupport −1**
(`sessionBudgets`). Red caps every one of a region's keys at 0 (`readinessCaps`, composed with
readiness caution/stop via `min()`); yellow adds **no** cap.

### Dose cut (`moveImplicated`, `doseCutLevel`, `effectiveDose`)

`moveImplicated(move, regionStatus)` = some yellow **or** red region has `moveLoad(move,key) ≥ 1`
on any of its keys. For an implicated move, `doseCutLevel(ladder, level)` picks the display
level: level 0 (base) is the floor; else target = `DOSE_CUT × sets×amount` at `level`, walk
down from `level−1` and return the first (highest) step ≤ target, else `level−1` (always ≥1
step down; weight ignored). `effectiveDose` applies it and sets `reduced:true` (card shows a
muted "· eased"). Because `finishSession` logs `effectiveDose`, reduced doses log
automatically.

### Decay (`finishSession`)

"Comparable" = the finished session **loaded** the region: some done, non-warmup move carries
that region's key ≥ 1. On finish, snapshot `entry.regionStatus = {region:light,…}`, then for
each yellow region the session loaded, `sessionsLeft−−` (delete at 0). Red never decays. An
'upper' day with shins yellow does **not** consume a shins session.

### Contacts (`finishSession`)

For done, non-warmup moves whose family is `landing-impact` or `jump-power` and whose effective
dose unit is `reps`/`reps/side`, stamp `contacts = sets×amount` (`reps`) or `sets×amount×2`
(`reps/side`) on the logged exercise, so weekly impact can be tallied against classes.

### Progression gating (`progressionReady`, `renderProgression`)

Keeps the 4+-completions rule and adds: the **most recent** session that completed this move,
if flagged yellow/red, blocks progression (green / dismissed / unanswered → unaffected).
`renderProgression` additionally suppresses the ready-pip (not the manual ▲) while the move is
currently implicated.

### Preview behavior

`regionStatus` is persistent, so `buildFutureSession(offset>0)` KEEPS it (only readiness /
sessionIntent are neutralized) — a red-shins region still filters the day-after preview, and
yellow budget cuts still apply. `sessionsLeft` decay is **not** simulated in previews.

### Volume-nudge exclusion

`unmodifiedEntry(e)` extends to `!e.intent && !e.readiness && !e.regionStatus`: a
region-constrained session is deliberately lighter, so the nudge ignores it in both directions.

### Status visibility + clearing

Gym tab: a compact "Settling: shins yellow · 2 sessions left" strip above the readiness panel
(red phrased "back red — cleared in Settings"); a clinician `notice` banner when any region is
red. Settings: a "Region status" block (one row per region + per-row Clear, `region-clear`).
Coach: `coachSettingsContext` adds a compact line; the system prompt notes the feedback lights
and region status are athlete-only inputs the Coach can see but never set or clear (no tools).

### Interpretation notes (deliberate readings of REDESIGN §4)

- **Region → budget** mapping is shins/knee/foot → impact, back → lumbar, arms → armSupport.
- The **~20% dose cut** applies to all yellow-implicated moves (load ≥ 1 on a region key), not
  only `landing-impact`/`jump-power` — the spec's "impact-move" is the typical case, not a
  family filter. (The family filter *does* gate the separate contacts logging.)
- **Green clears yellow only**; red is cleared only in Settings.

New pure exports: `normalizeRegionStatus`, `moveImplicated`, `doseCutLevel`,
`feedbackPromptEntry`, `REGION_KEYS` (`readinessCaps`, `sessionBudgets`, `progressionReady`,
`unmodifiedEntry` already exported).

## v4.3 — Warm-up engine (Phase 5 of REDESIGN.md §6)

The flat 17-item warm-up becomes a session-aware engine. Tissue care that needs frequency
(plantar work, nerve glides, calf eccentrics) is *pinned* — always present, never rotated —
while preparation (raise → mobilize → activate → potentiate) rotates for weekly coverage and
gates on readiness. Routine schema **version 16**; `sw.js` CACHE `tumble-trainer-v4.3.0`.
**Supersedes** the "Warm-up and cool-down are static" note in `structure.notes[0]` and the v3.x
`blocks.warmup` schema described in earlier sections — the warm-up is now assembled by
`buildWarmup` from `blocks.warmupModules`; the cool-down stays static.

### Schema (`blocks.warmupModules`, replaces `blocks.warmup`)

Each module: `{ id, name, role, contexts?, pinnedIn?, pick?, moves[] }`.
- `role` ∈ `care | raise | mobilize | activate | potentiate` (also the output order).
- `contexts` — subset of `["gym-impact","gym-lift","daily"]` the module is eligible in (omit =
  all three). `pinnedIn` — subset (⊆ contexts) where the module is *always* included (omit = none).
- `pick: n` — show `n` of the module's moves per session, rotating (omit = all).
- `moves[]` — the static shape (`name/dose/goals/why`, optional `progression`); potentiate and
  ankle moves may additionally carry `loads` (same 0..3 `LOAD_KEYS` as pool moves — real tissue
  work). Seeded modules: `plantar`/`nerves` (care, pinned everywhere), `posture` (care, pinned on
  daily, joins the gym mobilize rotation), `raise` (gym, pick 1), `shoulders`/`wrists` (mobilize;
  wrists pinned on gym-impact)/`hips`/`ankles` (pick 2)/`thoracic` (pick 1), `core-activate`
  (activate, pinned in gym+daily, pick 2), `glutes` (activate, gym-impact), `potentiate`
  (potentiate, gym-impact, readiness-gated).

### Selection (`buildWarmup(state, context)`) — pure, deterministic

Same contract as the generator (no RNG, no `Date`; all state via args).
- **Context** — `buildSession` runs `selectMoves` FIRST, then `warmupContext(selected)` returns
  `gym-impact` if any selected move lands `impact ≥ 1`, else `gym-lift`; the Daily tab passes
  `daily`. The warm-up block is still pushed first so it renders at the top.
- **Mode** (`settings.warmupMode` = `short|standard|long`, default standard, toggled on the
  warm-up block header). Gym: *short* = pinned + `raise`; *standard* = + 2 rotating mobilize slots
  (the pool adds `posture`) + `glutes`/`potentiate` where eligible; *long* = every eligible module.
  Daily: pinned-in-daily always; standard/long add 1 rotating mobilize slot; short adds none.
- **Rotation** — `warmupRotationIndex(state)` = finished-session count (`state.session − 1`, the
  same counter A/B day alternation reads); a preview advances `state.session`, so the rotation
  advances with the offset. `warmupRotatePick(pool, R, n)` fills `n` slots starting at `R mod
  len`, wrapping, no repeats — used both for which mobilize modules fill the slots and which moves
  a `pick: n` module shows.
- **Readiness gating** — reuses `readinessCaps`/`passesReadiness` **exactly** as the generator: a
  warm-up move whose `loads` exceed a cap is dropped (shins `stop` or a red shins region caps
  `shin ≤ 0` → ankle pogos out, loadless calf work stays); a module emptied by gating falls out;
  `back` `sensitive` drops the whole `potentiate` module. (Note: REDESIGN §6.2's "shins yellow →
  pogos out" does not hold under the reused v4.2 semantics — yellow adds no cap; only
  `stop`/red/`upper`-intent cap a leg key to 0. See "Interpretation notes".)
- **Output** — a flat exercise list, each entry stamped `group` = module name and ordered
  `raise → care → mobilize → activate → potentiate` (seed order within a role), so `warmupGroups`
  / `renderWarmupGroupCard`, `'warmup:'+group` checks and per-group logging keep working unchanged.

### Feedback & progression

`finishSession`'s blanket warm-up skip in the **region-status decay** becomes per-move: a done
warm-up move (its module card checked) that carries `loads` now counts toward whether the session
loaded a region (done pogos load the shins); loadless prep still contributes nothing. The
**recency simulation** (`simulatedLogEntry`) likewise includes load-bearing warm-up moves. Contact
logging is unchanged (it keys off `family`, which warm-up moves don't carry). The warm-up group
card surfaces ladder state the way the cool-down does — the per-move dose reflects `effectiveDose`
(persisted `state.intensity` level) and shows a "modified" marker — and a module carrying a real
ladder (calf raise, pogos) becomes tap-to-expand, revealing the standard `renderProgression`
controls per laddered move (reusing the superset card's member-index mechanism).

### Migration V16 (`migrateRoutineV16`, gated `version < 16`, idempotent)

Takes the new module set from the v16 seed (deep-cloned; gated on `seed` in `normalizeState` like
every seed migration since V3), then walks the old `blocks.warmup`: a move whose **name** matches
one in the new modules carries the user's persisted `dose` (+ `progression`) onto it — the ladder
*level* lives in `state.intensity` keyed by name, so it migrates for free. An unrecognized
(user-added) move is preserved verbatim, appended to the module its old `group` maps to
(`Wall→posture`, `Plantar fasciitis`/`Feet→plantar`, `Nerves→nerves`, `Circles`/`Shoulders→
shoulders`, `Standing→hips`, `Wrists→wrists`, `Core warmup→core-activate`); an unknown group
becomes its own care module (slugified id, pinned everywhere) so a customization is never dropped.
`blocks.warmup` is deleted, `version` set to 16. `settings.warmupMode` defaults to `standard`
(`freshState` + `normalizeState` backfill). `collectPools` now also surfaces
`warmupModules[].moves` so name lookups (ladders, intensity clamping) resolve them.

### Validator

`validateRoutine` requires a non-empty `blocks.warmupModules` (unique string `id`, `name`, valid
`role`; `contexts`/`pinnedIn` ⊆ the three contexts and `pinnedIn` ⊆ effective contexts; positive-
int `pick ≤ moves.length`; non-empty `moves` each validated like a static entry plus optional
`loads`). `blocks.warmup` is no longer required or validated. New consts `WARMUP_CONTEXTS`,
`WARMUP_ROLES`, `WARMUP_MODES`, `WARMUP_ROLE_ORDER`.

### Coach

The warm-up stays off-limits to the Coach (selector-managed, not chat-managed); the system-prompt
guardrail wording updated so it no longer implies the warm-up is a hand-edited static list.

New pure exports: `buildWarmup`, `warmupContext`, `warmupMode`, `warmupModules`,
`warmupRotationIndex`, `warmupModuleEligible`, `warmupModulePinned`, `warmupRotatePick`,
`migrateRoutineV16`.

## v4.4 — Cool-down engine (Phase 6 of REDESIGN.md §7)

The static 3-item cool-down becomes a session-aware engine, the same module treatment as the
warm-up but smaller. The athlete's own front-split routine is the anchor — never rewritten,
rotated, or gated: **pinned in every context including `daily`** (split progress is driven by
frequency of exposure). Around it, three jobs in output order: **flex** (a rotating adductor/
straddle vs knee-friendly figure-4 slot — no duplicate front-split-line work), **care** (impact
day pins the calf + plantar stretch, lift day the doorway pec + thoracic stretch, daily gets
both), and **downshift** (legs-up-the-wall / child's-pose breathing on gym days). Net new moves:
4. Routine schema **version 17**; `sw.js` CACHE `tumble-trainer-v4.4.0`. **Supersedes** every
"the cool-down stays static / v4.3 keeps the cool-down static" statement — the cool-down is now
assembled by `buildCooldown` from `blocks.cooldownModules`.

### Schema (`blocks.cooldownModules`, replaces `blocks.cooldown`)

The **same module shape as `warmupModules`**: `{ id, name, role, contexts?, pinnedIn?, pick?,
moves[] }`, validated by the shared `validateModuleList` helper (now parameterized by role set;
`validateWarmupModules`/`validateCooldownModules` are one-line wrappers). `role` ∈
`COOLDOWN_ROLES = ['flex','care','downshift']`, which is also the output order
(`COOLDOWN_ROLE_ORDER`). Moves keep the static shape and may carry `loads` (validated by the same
`validateWarmupMove` — real, gating-relevant tissue facts). Seeded modules:

| Module | Role | Contexts / pinned | Moves |
|---|---|---|---|
| `splits` | flex | pinned everywhere (all 3 contexts, incl. short) | Splits routine (incl. sciatic floss) — verbatim, keeps its 5→8 min ladder |
| `hips-extra` | flex | `gym-impact` + `daily`, pick 1 | ★Seated straddle / pancake reach; ★Figure-4 glute stretch |
| `calves-feet` | care | pinned on `gym-impact` + `daily` | Calf + plantar fascia stretch |
| `posture` | care | pinned on `gym-lift` + `daily` | Doorway pec stretch + thoracic extension |
| `downshift` | downshift | `gym-impact` + `gym-lift`, pick 1 | ★Legs up the wall + slow breathing; ★Child's pose breathing (`loads.knee` 1) |

### Selection (`buildCooldown(state, context)`) — pure, deterministic

Mirrors `buildWarmup`, reusing the v4.3 helpers unchanged (`warmupModuleEligible`,
`warmupModulePinned`, `warmupRotatePick`, rotation index `warmupRotationIndex` = finished-session
count, `readinessCaps`/`passesReadiness`).
- **Context** — the SAME `warmupContext(selected)` value the warm-up uses (`buildSession` computes
  it once and passes it to both, so warm-up and cool-down always agree on the kind of day). The
  Daily tab passes `daily` (and now calls the selector instead of reading `blocks.cooldown` raw).
- **Mode** (`settings.cooldownMode` = `short|standard|long`, default standard, reuses
  `WARMUP_MODES`; toggled on the cool-down block header exactly like the warm-up). *short* = pinned
  only (preserves the old `alwaysInShort` semantics); *standard* = pinned + ONE rotating non-pinned
  flex/care module (from the seed-ordered pool, via `warmupRotatePick(pool, R, 1)`) + all eligible
  downshift modules (gym days only); *long* = every eligible module.
- **Per-module** — pick-n rotation (`warmupRotatePick` over the moves with `R`), then
  `passesReadiness` gating; a module emptied by gating falls out. **No** back-sensitive special
  case (unlike the warm-up's potentiate).
- **Readiness gating (loads are gating-only)** — the only loaded cool-down move is Child's pose
  (`knee: 1`); a knee `stop` / red-knee cap removes it (safety: nothing kneels on a bad knee),
  leaving the loadless Legs-up-the-wall alternative. The splits routine is loadless + pinned, so
  it is never gated. Cool-down loads are used **only** for this gating — they are excluded from
  `simulatedLogEntry` recency and from the `finishSession` region-status decay (an explicit
  `if (bl.key === 'cooldown')` skip), so previews stay deterministic and Child's pose can't burn a
  yellow-knee session.
- **Output** — a flat list ordered flex → care → downshift (seed order within a role), each entry
  stamped `group` = module name; rendering stays per-move `renderCard`s keyed by move name (checks
  survive the migration untouched).

### Rendering & progression

Cards remain individual `renderCard`s. The `showProg` exclusion for `'cooldown'` is **removed**:
a cool-down card is now tap-to-expand and surfaces the standard `renderProgression` ladder —
finally exposing the splits routine's existing 5→8 min progression (post-session, warm, is when
the extra minutes pay off). Warm-up cards still surface their ladder on the group card, not here.

### The `cool` slider retires

`settings.cool` (1/2) is gone. Settings and the Adjust panel drop both
`renderSettingSlider('cool', …)` calls; `structure.sliders` becomes `{ moves: [3,15] }`;
`buildKnobMap` no longer maps cool-down moves to a `cool` knob; `ALL_KNOBS`/`KNOB_LABEL`/
`DEFAULT_RANGES` lose their `cool` entries (so the volume nudge's `sameKnobs` check keeps working
for stored logs that still carry `settings.cool`). The `normalizeState` backfill derives
`cooldownMode` from the retired slider when the stored settings lack a valid one: `cool ≤ 1 →
short`, else `standard` (missing → standard), then deletes `settings.cool`.

### Migration V17 (`migrateRoutineV17`, gated `version < 17`, idempotent)

Same by-name pattern as V16, registered in `normalizeState` right after the V16 line. Takes the
v17 seed's `cooldownModules` (deep-cloned), then walks the old `blocks.cooldown`: a move whose
**name** matches carries the user's persisted `dose` (+ `progression`) onto the seed move (the
ladder *level* lives in `state.intensity` keyed by name → migrates free). A user-added move gets
its own module keyed by the slug of its name — pinned everywhere if it had `alwaysInShort` (old
always-present semantics), else eligible everywhere so it joins the standard-mode rotation pool;
`alwaysInShort` is stripped (superseded by `pinnedIn`). `blocks.cooldown` is deleted, `version` set
to 17. `collectPools` now surfaces `cooldownModules[].moves` (so the splits routine resolves for
intensity/ladder lookups); the legacy `cooldown` block-key is dropped from its list.

### Coach

The cool-down is **fully locked out** of the Coach (athlete decision, 2026-07) — selector-managed,
not chat-managed. The system-prompt guardrail now states both warm-up and cool-down are assembled
by the session planner from modules and are completely off-limits; the "routine JSON is for
context only" note reflects `cooldownModules`. `COACH_TOOLS` unchanged.

New consts: `COOLDOWN_ROLES`, `COOLDOWN_ROLE_ORDER`. New pure exports: `buildCooldown`,
`cooldownMode`, `cooldownModules`, `migrateRoutineV17`.

## v4.5 — Daily practice engine (Phase 7 of REDESIGN.md §8)

The Daily tab's middle block — until now a single hardcoded app constant `DAILY_TUCK_JUMPS`
(not in the seed, unvalidated, no `loads`/progression, invisible to readiness) — becomes a real
module engine, the same treatment as the warm-up/cool-down. Routine schema **version 18**;
`sw.js` CACHE `tumble-trainer-v4.5.0`. **Supersedes** the v3.2 "the Daily tab shows … plus a fixed
daily Tuck jumps stim (`DAILY_TUCK_JUMPS`)" description — the daily practice block is now assembled
by `buildDaily` from `blocks.dailyModules`. The Daily tab stays **unlogged**: no finish path, no
`state.log`, no recency/decay contribution — `loads` on daily moves gate on readiness **only**
(the cool-down rule).

### Schema (`blocks.dailyModules`, replaces the `DAILY_TUCK_JUMPS` constant)

The **same module shape** as `warmupModules`/`cooldownModules` (`{ id, name, role, contexts?,
pinnedIn?, pick?, moves[] }`), validated by the shared `validateModuleList` helper with
`DAILY_ROLES = ['stim','skill','armor']` (also `DAILY_ROLE_ORDER`, the output order).

| Module | Role | Contexts / pinned | Moves |
|---|---|---|---|
| `jumps` | stim | `daily`, pinned | Tuck jumps — **name preserved verbatim** (existing `state.checks` survives); new `loads` impact 1 / shin 1 |
| `handstand` | skill | `daily`, not pinned | ★Wall handstand hold (`loads` wrist 1; 30→60 s ladder; goal `aerial`) |
| `shin-armor` | armor | `daily`, pinned | ★Wall tibialis raises (loadless; 15→25 rep ladder; goal `shins`) |

### Selection (`buildDaily(state)`) — pure, deterministic

A simpler cousin of `buildCooldown`, always context `daily`, reusing the same helpers
(`warmupModuleEligible`, `warmupModulePinned`, `warmupRotatePick`, `readinessCaps`/
`passesReadiness`).
- **Mode** (`settings.dailyMode` = `short|standard|long`, default standard, toggled on the
  practice-block header). `short` = pinned only (jump stim + shin armor); `standard`/`long` =
  every eligible module (adds the handstand). **standard ≡ long** for the daily block — only three
  modules, no rotating slot; both modes are kept only so the shared header toggle cycles uniformly.
  Pick-n rotation is supported for generality (the seed has no picks), applied before gating.
- **Readiness gating (loads are gating-only)** — `passesReadiness` over `readinessCaps(state)`,
  exactly as the other engines: shins `stop`/red caps `shin ≤ 0` → the tuck-jump stim drops (its
  module empties); arms `stop`/red caps `wrist ≤ 0` → the handstand drops. Yellow adds no cap; a
  module emptied by gating falls out. Daily `loads` **never** feed `simulatedLogEntry` recency or
  the `finishSession` region-status decay (no finish path exists for the Daily tab).
- **Output** — flat, ordered stim → skill → armor (seed order within a role), each move stamped
  `group` = module name; per-move `renderCard`s keyed by move name.

### Rendering, migration & Coach

`renderDaily` builds the middle block from `buildDaily(state)` (block key stays `daily`, title
`Jumps` → **`Practice`**, flat cards). The Daily tab now surfaces a length toggle on **all three**
block headers — new `renderDailyModeToggle` (`.wu-mode`, `data-action="daily-mode"` →
`cycleDailyMode`) on the practice block, plus the existing `renderWarmupModeToggle`/
`renderCooldownModeToggle` on the daily warm-up/cool-down headers (which previously inherited the
gym settings with no on-tab control; the Daily tab is never a preview, so they always show).
`showProg` now includes `'daily'` so the tibialis/handstand ladders surface behind expand.
`collectPools` surfaces `dailyModules[].moves`.

Migration `migrateRoutineV18(routine, seed)` is gated (`version < 18`) and idempotent; with no
legacy block to carry (the stim was a hardcoded constant) it simply installs `blocks.dailyModules`
from the v18 seed, `version` → 18, registered in `normalizeState` right after V17.
`settings.dailyMode` defaults to `standard` (`freshState` + backfill). `finishSession`,
`simulatedLogEntry`, the volume-nudge knobs and `buildKnobMap` are **untouched** — daily stays out
of all of them.

The daily practice block is **fully locked out** of the Coach (athlete decision, consistent with
warm-up/cool-down): selector-managed, not chat-managed. The guardrail now names all three blocks
(warm-up, daily practice, cool-down) as off-limits; the routine-JSON note reflects all three
module sets.

New consts: `DAILY_ROLES`, `DAILY_ROLE_ORDER`. New pure exports: `buildDaily`, `dailyMode`,
`dailyModules`, `DAILY_ROLES`, `migrateRoutineV18`.

**Deviations from the phase brief** (both forced by existing `readinessCaps`/`REGION_KEYS`
semantics, per the deterministic-selection contract): the handstand carries `loads.wrist: 1`, not
the briefed `loads.armSupport: 1` — `armSupport` is a derived *budget* concept, not a `LOAD_KEY`;
`REGION_KEYS.arms = ['wrist','elbow']`, so `wrist: 1` is what an arms `stop`/red actually gates
(and what passes validation). Tuck jumps carry `loads.impact: 1, shin: 1`, not the briefed
`impact: 1` alone — `REGION_KEYS.shins = ['shin']` (no region maps to `impact`), so a `shin` load
is required for shins `stop`/red to gate the stim (matching the Ankle-pogos precedent). The
handstand goal is `aerial` (no `handstand` goal exists in the seed).

## v4.6 — Readiness overhaul

The per-session readiness check-in is reworked into a single, uniform per-region **session dial**,
the two joint-stress tags are retired in favour of `loads` + readiness, and the whole v4.2
24-hour region-status / feedback loop is removed. Routine schema **version 19**; `sw.js` CACHE
`tumble-trainer-v4.6.0`.

### Readiness levels renamed & unified — good / light / skip

Every body region — **shins, knee, foot, back, wrist** — is now a three-level dial with the same
values and labels: **`good` / `light` / `skip`** ("go normal" / "go light on this region today" /
"skip loading this region today"). This replaces the old asymmetric scheme (legs `good/caution/stop`,
back `good/sensitive`, arms `good/caution`). These are **today's-session dials, NOT injuries or
chronic conditions** — the framing runs through the UI copy and the Coach prose, and the Coach is
told explicitly not to treat a `light`/`skip` region as a medical flag or over-restrict future
planning because of it.

- The readiness key `arms` is **renamed to `wrist`** everywhere (the athlete's actual issue is the
  wrist). `defaultReadiness()` → `wrist: 'good'`; `READINESS_LEVELS.wrist = ['good','light','skip']`.
- `normalizeReadiness` migrates legacy persisted state in place: an incoming `arms` maps to `wrist`
  (when `wrist` is absent), and the legacy values `caution`→`light`, `stop`→`skip`,
  `sensitive`→`light` snap onto the new scale before the allowed-value check.
- **`readinessCaps`** — unified region handling: `light` → cap 1, `skip` → cap 0, mapping shins→shin,
  knee→knee, foot→foot, back→lumbar. Wrist is the one asymmetric case: `light` → wrist 1 **and**
  elbow 1; `skip` → wrist 0 **and elbow 1** (elbow stays at 1 on a wrist skip — most elbow load rides
  on hand support, so zeroing it would over-restrict).
- **`sessionBudgets`** — `r.wrist !== 'good'` tightens the arm-support budget (was `r.arms ==='caution'`);
  `r.back !== 'good'` tightens lumbar (was `r.back === 'sensitive'`). Both still no-op for a bare
  settings object (no readiness present). The warm-up's potentiate-drop now triggers on back
  `light`/`skip` (`backEasy`, was `backSensitive`).
- UI: `renderReadinessPanel` renders all five body regions with the same Good/Light/Skip row; the
  Arms row becomes **Wrist**. `readinessSummary()` reports `wrist`.

### Joint-stress tags removed (replaced by loads + readiness)

The `joint-stress-legs` and `joint-stress-arms` tags are deleted from the seed's `tags` catalog and
from every move that carried them (Handstand wall hold, Jump tucks, Bridge push-ups, Wall handstand
shoulder taps, Broad jump stick landing, L-sit or tuck sit hold, Straight jump to fast tuck, Lateral
bound, Overhead press). Per-region sparing is now driven entirely by each move's `loads` plus the
readiness dial — a strictly better mechanism (graded, per-region, no manual slider). `settings.tagPriority`
entries for the two ids are dropped by `normalizeState`'s existing orphan sweep. The historical
V10/V11/V13 migrations (which reference these tags) are left untouched — version-gated history.

### Region-status / 24-hour feedback loop removed (supersedes REDESIGN §4 / Phase 4)

The readiness check-in replaces the v4.2 "how did that settle?" traffic-light feedback loop
entirely — it **supersedes** the v4.2 section and REDESIGN.md §4 (Phase 4). Removed: `REGION_KEYS`,
`FEEDBACK_DELAY_MS`, `YELLOW_SESSIONS`, `DOSE_CUT`, `normalizeRegionStatus`, `moveImplicated`,
`doseCutLevel`, `feedbackPromptEntry`, `renderFeedbackCard`, `renderRegionStatusStrip`,
`renderRegionStatusSettings`, `feedbackLight`/`applyFeedback`/`feedbackSkip`/`clearRegionStatus`,
their dispatch cases, the `state.regionStatus` field, the `readinessCaps`/`sessionBudgets` region
branches, the `effectiveDose` dose-cut (+ `easedTag`/`.dose-eased`) and the `renderProgression`
pip-suppression, the `finishSession` region-status decay/snapshot, the `progressionReady` feedback
gate, and the `ui.feedbackPick`/`feedbackFor` flags. `normalizeState` now `delete`s any stale
persisted `state.regionStatus`. Old log entries keep their `feedback`/`regionStatus` fields (not
migrated); nothing reads them anymore, and `unmodifiedEntry` no longer checks `regionStatus`. Dead
feedback/region CSS (and the orphaned `.notice`) removed from `styles.css`.

### Daily Tuck jumps load fix

The daily-practice "Tuck jumps" carried `loads {impact:1, shin:1}`, which meant it survived a
shins-`caution` + knee-`stop` (now `light`/`skip`) check-in — the stim kept firing on a day the
athlete had flagged their legs. Its loads are now `{impact:2, shin:2, knee:2, foot:2}` (mirroring the
pool "Jump tucks"), so any leg region at `light` or `skip` drops the daily jump stim.

### Content fixes

- Warm-up `plantar`: **"Standing calf stretch" deleted** (calf stretching already lives in cool-down
  as "Calf + plantar fascia stretch" — the athlete was getting both).
- Warm-up `wrists`: **"Tiger claws" deleted** (it's the athlete's wrist braces, not an exercise; the
  remaining three moves cover the prep).
- Cool-down `hips-extra`: **"Figure-4 glute stretch" → "Pigeon stretch"** — unit `sec` → `sec/side`,
  new `loads {knee:1}` (so a knee `skip` drops it), reworded `why` ("Deep hip and glute opener after
  impact — ease the front knee in, back off if it complains"). Per the athlete's explicit request
  (the old copy avoided pigeon for the right knee; loads + readiness now handle that).

### Migration & versioning

`migrateRoutineV19(routine, seed)` — gated (`version < 19`), idempotent, registered in
`normalizeState` right after V18. Strips the two tag ids from `routine.tags` and every move's tags
(dropping emptied tags arrays) across `blocks.moves` and the module blocks; stamps the daily Tuck
jumps loads; drops Standing calf stretch and Tiger claws; renames Figure-4 → Pigeon (unit/loads/why).
Routine schema **version 19**; `sw.js` CACHE `tumble-trainer-v4.6.0`. New pure export:
`migrateRoutineV19`. Removed exports: `normalizeRegionStatus`, `moveImplicated`, `doseCutLevel`,
`feedbackPromptEntry`, `REGION_KEYS`.

## Non-goals
- No accounts, no server, no analytics
- No LLM calls without explicit user action (cost + privacy)
- Heuristics must work fully with no API key set

## Testing checklist per phase
- Fresh install (no v1 data) and v1→v2 migration both load clean
- Airplane mode: everything except LLM features works
- Export → clear data → import restores identical state
- Routine edit: malformed LLM output changes nothing; rollback restores exactly
- sw.js CACHE bumped; old cache evicted on activate

## v4.7 — At gym / At home toggle; readiness + adjust on Daily

Two changes: the `gym-only` equipment tag graduates from a generic 1–5 priority slider to a
dedicated **At gym / At home** boolean, and the Daily tab gains the shared **Readiness check-in**
and **Adjust session** panels (the latter with a deliberately minor, goal-weight-only effect on the
daily practice block). Routine schema **version 20**; `sw.js` CACHE `tumble-trainer-v4.7.0`.

### At gym / At home location toggle

`gym-only` was one of the generic per-tag priority sliders (1 hard-excludes the equipment moves … 5
favours them). It is now a hardcoded boolean, `settings.atGym` (default `true`):

- **`tagEffectivePriority`** special-cases `tag.id === 'gym-only'`: **At gym** (`atGym !== false`) →
  effective priority **3** (neutral, equipment moves stay in the pool); **At home** (`atGym === false`)
  → effective priority **1** (hard-exclude), ignoring `settings.tagPriority['gym-only']` entirely. The
  stored `tagPriority` entry is left in place (dead) — `atGym` is the source of truth.
- **`renderTagPriorityFields`** now skips `gym-only` (no slider). A new shared control
  **`renderAtGymField`** renders a "Training location" row with a single button that cycles At gym ↔
  At home (`data-action="toggle-at-gym"`, matching the `.wu-mode` length cyclers). It is rendered in
  BOTH the Settings "Session" panel and the Gym/Daily "Adjust session" panel, beside the tag sliders.
- **`normalizeState` settings repair** (settings are repaired every load, not schema-versioned):
  if `settings.atGym` isn't a boolean, it's derived one-time from the stored gym-only priority —
  `tagPriority['gym-only'] === 1` → `false` (at home), anything else / missing → `true` (at gym).
  `freshState` seeds `atGym: true`.
- **Coach**: the settings context now reports a "Training location: at gym / at home" line instead of
  a gym-only priority; the `set_tag_priority` tool **rejects** `gym-only` with a message pointing at
  the location toggle (chosen over silently mapping it — less code, and the trial's settings slice
  only carries `tagPriority`); the system prompt notes the location toggle is athlete-set. The
  Settings help prose describes the toggle instead of "drop gym-only to 1".

### Readiness + Adjust panels on the Daily tab

`renderDaily` now prepends `renderReadinessPanel()` and `renderAdjustPanel()` — the same collapsible
panels the Gym tab shows (no gym-view-only coupling; their handlers already call `render()`, which
re-runs the daily builders live). Readiness already fully gated `buildWarmup`/`buildDaily`/
`buildCooldown` via `readinessCaps` — no engine change there.

The Adjust panel's effect on the daily practice block is deliberately **minor**: only the goal-weight
sliders reach it, through a single new rule in `buildDaily`. After readiness gating, a new pure helper
**`dailyMovePassesGoals(move, routine)`** drops a daily move only when the athlete has switched off
**every training goal it serves** — the move names ≥1 training goal, ALL of those training goals are
at weight 0, and it carries no care goal (a care goal always keeps a move in; a move with no training
goals is kept). With the current seed: `aerial = 0` drops the handstand touch (Wall handstand hold),
`shins = 0` drops the tibialis raises (Wall tibialis raises), and the Tuck jumps stim always stays
(it carries the care goal `recovery`), even at `flip = 0`. No moves-count, superset, weekly-classes,
family/budget, or tag-priority machinery is applied to the daily / warm-up / cool-down builders.

### Migration & versioning

`migrateRoutineV20(routine, seed)` — gated (`version < 20`), idempotent, registered in
`normalizeState` right after V19. Prose-only: re-stamps `routine.structure` (generator documentation,
never user-edited) from the seed so existing installs pick up the v20 note wording describing the
location toggle. No move/tag/goal data changes. Routine schema **version 20**; `sw.js` CACHE
`tumble-trainer-v4.7.0`. New pure exports: `migrateRoutineV20`, `dailyMovePassesGoals`.

## v4.8 — Readiness care promotion

Readiness stops being purely subtractive. A region dialed to **light** in the pre-session check-in
now *promotes* the low-load moves that rebuild that region — a light-shins day trades jump volume
for shin-capacity work instead of just shrinking. **Skip is unchanged**: skip means rest it, and the
cap-0 filter already drops the helpers (they all carry load 1 on their own region). Routine schema
**version 21**; `sw.js` CACHE `tumble-trainer-v4.8.0`.

### `helps` move metadata

Moves may carry a `helps` array of LOAD_KEYs (`shin`/`knee`/`foot`/`lumbar`/`wrist`) — the regions
the move rebuilds at low load. Only moves that pass the light cap (load ≤ 1 on their own region)
are tagged; Reverse Nordic curl and Leg extension stay untagged (knee load 2 — gone at knee-light
anyway). The mapping:

- **shin**: Heel walks, Toe walks, Bent-knee (soleus) calf raises, Tibialis raises
- **foot**: Toe walks, Bent-knee (soleus) calf raises, Tibialis raises
- **knee**: Nordic hamstring curl, Leg curl, Hip abduction (band walks or side-lying)
- **lumbar**: Dead bug, Side plank hip dips, Pallof press, Single-leg glute bridge
- **wrist**: the two NEW moves below

### New wrist capacity moves + family

Wrist was the one region with no low-load builder in the main pool. New accessory family
**`wrist-forearm`** ("Wrist / forearm") and two new moves, both `wrist: 1`, fatigue 1:

- **Kneeling wrist rocks (loaded)** — floor, 2×10 reps, `gym: 4`, progression to 3×15. Graded
  weight-bearing over the hands; the capacity handstands demand.
- **Wrist curls + reverse curls** — weights (`gym-only`), 2×15 @ 10 lb, `gym: 3`, progression to
  20 reps / +5 lb. Forearm flexors and extensors.

### Engine: promotion in `selectMoves`

New pure helpers **`readinessLightKeys(st)`** (the LOAD_KEYs whose dial is exactly `'light'`,
via `READINESS_REGION_LOADKEY`: shins→shin, back→lumbar, …) and **`moveHelps(move, key)`**.
In `selectMoves`, each scored candidate precomputes `helpKeys` (light regions it helps). Promotion
is a **guarantee plus a soft boost**:

1. **Guarantee** — before the greedy loop, each light region pre-picks its best-scoring eligible
   helper (same hard gates as the loop: family caps, load budgets, move-count budget; readiness
   caps already filtered the pool). A boost alone can't do this — honest low-score accessories
   (the wrist moves, base ≈ 32) never outbid 200-point staples at any sane multiplier. `chosen`
   is re-sorted to pool order at the end, so pre-picking never reorders the rendered session.
2. **Boost** — a candidate helping a region with fewer than **`READINESS_CARE_MAX` (2)** promoted
   picks gets **×`READINESS_CARE_BOOST` (2)**, composing with the existing tag / recency /
   section-decay / coverage / superset multipliers, so a strong second helper can still earn a slot.

Per-region `careCount` (incremented by every chosen helper, shared by both steps) enforces the cap:
one guaranteed care move, at most two — a light day swaps in care work without becoming a rehab
session. The pick bookkeeping is factored into a local `take(idx)` used by both paths.

### Warm-up: light pins the region's prep module

`buildWarmup` pins a module when a region it preps is light (`READINESS_CARE_MODULES`:
`wrists` module ← wrist light; `ankles` ← shin or foot light), in every mode/context where the
module is eligible — a light day preps the tender region, not just avoids it. Dedup with the
rotation slots is free (`add` is id-deduped); skip pins nothing.

### Migration & versioning

`migrateRoutineV21(routine, seed)` — gated (`version < 21`), idempotent, registered after V20.
Adds the `wrist-forearm` family if absent, stamps `helps` onto the eleven pool moves by name,
inserts the two wrist moves via `insertSeedMove` (no-op if present; deleted-move tombstones still
filter after migrations), re-stamps `structure` prose (selection + module notes now describe the
promotion). Routine schema **version 21**; `sw.js` CACHE `tumble-trainer-v4.8.0`. New pure exports:
`readinessLightKeys`, `moveHelps`, `migrateRoutineV21`.

## v4.8.1 — No-superset flag, move-count cap, day rollover, skip-swap removal

A feature-patch on v4.8: no data-schema change (routine stays **version 21**), no new
`migrateRoutineVN`. The new move flag defaults to absent and the new `state` field is repaired on
load by `normalizeState`, not migrations. `sw.js` CACHE `tumble-trainer-v4.8.1`.

### "No superset" move flag

Moves gain an optional boolean **`noSuperset`** (absent = false). A move with `noSuperset: true` is
never grouped into a superset, on either side of a pair. The single enforcement point is the shared
pairing predicate **`supersetPairOk(a, b)`** — an early `if (a.noSuperset || b.noSuperset) return false;`
— so render grouping (`groupSupersets`), the selection cost (`sessionMoveCost`) and the bias scorer
(`wouldSuperset`) all honour it and cannot drift.

- **Add-move form** — a "No superset" checkbox near the Muscle field; `addMove()` stamps
  `move.noSuperset = true` only when checked (absent otherwise).
- **Moves tab** — floor moves that carry a muscle (the only ones the pairing rules ever group) get a
  "No SS" toggle on the card, wired via `data-action="mv-toggle-superset"` to `toggleMoveNoSuperset(i)`,
  mirroring the enable/disable control. The flag is deleted when off.
- **Coach** — `COACH_MOVE_SCHEMA` gains a `noSuperset` boolean; `update_move`'s description mentions it
  and the apply side deletes the flag when a patch sets `noSuperset: false` (absent-means-false).
- **Validation** — `validateRoutine` accepts an optional boolean `noSuperset` and rejects non-booleans.

### Session cost capped at the moves count

With Auto Superset on, superset members cost 0.5 each (`sessionMoveCost`). The old `selectMoves` loop
only checked `cost < count` *before* picking, so a 1-cost pick at cost 5.5 landed on 6.5 when the
slider said 6. Now a candidate is eligible only if adding it keeps total cost **≤ count**: a local
`costWith(cand)` re-measures `sessionMoveCost(chosen + cand)` and both the v4.8 care pre-pick loop and
the main greedy loop skip candidates that would overshoot — treated like the family-cap / load-budget
hard gates. It is a per-candidate check, not a blanket stop: a floor move can be net +0 (it pairs an
existing solo 1 into two 0.5s). The main loop still terminates cleanly via `best === -1`.

### Calendar-day rollover

New persisted field **`state.dayStamp`** — the local calendar day (`"YYYY-MM-DD"`, local time via
`localDayKey()`, not UTC) the per-day state belongs to; carried through `normalizeState` (string or
null, default null). New **`rolloverNewDay()`**, called at the top of `render()`:

- Same day → no-op (cheap string compare on the common path).
- First run after upgrade (`dayStamp` null) → adopt today, save, change nothing (never nukes an
  in-flight session on upgrade day).
- A genuine new day → if any **main gym move** (a block other than `warmup`/`cooldown`, which are
  shared with the Daily tab) was checked off, `finishSession('Auto-completed (new day)')` logs the
  session as-is and advances the A/B day; otherwise the transient per-day state is reset
  (`checks`, `setsDone`, `rest`, `readiness` → `defaultReadiness()`, `sessionIntent` → `'default'`).
  Then it re-stamps `dayStamp` and saves.

`finishSession` also stamps `dayStamp = localDayKey()`, so finishing late at night and reopening the
next morning can't double-trigger. `rolloverNewDay` never calls `render()`, so it cannot recurse.
`localDayKey`/`pad2` live in the mutation section — the pure engine stays Date-free.

### Skip-swap suggestion removed

Heuristic #2 ("You keep skipping X. Swap in Y instead?") is gone entirely — the volume nudge
(heuristic #1), the progression hint and the dismissal machinery are unchanged. Removed:
`skippedRecently`, `pickReplacement`, `skipSuggestions`, `recentAppearances`, `moveGoalIds`
(all orphaned once heuristic #2 went), `applySwaps` and its `buildSession` call site, the `'swap'`
branch in `applySuggestion`, and `state.swaps` everywhere (freshState, finishSession, the
routine-change clears, the preview copy). Old saved states with a `swaps` key are silently dropped by
`normalizeState`. Deleted functions are removed from `module.exports`.

## v4.8.5 — Unified Daily tab, superset cap & equal-sets, hidden superset bias

A feature-patch on v4.8: no data-schema change (routine stays **version 21**), no new
`migrateRoutineVN`, no `routine-seed.json` edit. Settings are repaired on load by `normalizeState`,
not migrations. `sw.js` CACHE `tumble-trainer-v4.8.5`. (v4.9 is reserved for the goal-split feature.)

### Daily tab is one block

`renderDaily` previously rendered three separate blocks — Warm-up, Practice, Cool-down — each with its
own length toggle. It now renders **one** `renderBlock('daily', 'Daily', …)` whose body is, in order,
the grouped warm-up cards (`warmupGroups` / `renderWarmupGroupCard`), then the practice moves, then the
cool-down moves. Each card keeps its **original** per-card blockKey when it calls
`renderCard(ex, idx, 'warmup'|'daily'|'cooldown')` — set-circle behaviour, `restTarget` and the
`'block:'+group` check semantics all depend on the block key, so only the visual wrapper is unified. The
single header toggle is the existing daily-mode toggle (`renderDailyModeToggle`, `settings.dailyMode`).

- **One length drives all three.** `buildWarmup` and `buildCooldown` now read `dailyMode(st.settings)`
  instead of `warmupMode` / `cooldownMode` **when `context === 'daily'`**; the gym contexts
  (`gym-impact` / `gym-lift`) are unchanged. So Short/Standard/Long on the Daily tab lengthens or
  shortens the warm-up, practice and cool-down together.
- **The warm-up and cool-down toggles no longer appear on the Daily tab.** They remain on the gym Today
  tab's warm-up / cool-down block headers (via `renderToday`'s `headerExtra` wiring) and are otherwise
  untouched.

### No progression controls on the Daily tab

On the unified Daily tab no card shows the Easier/Progress ladder. `renderCard`'s `showProg` gains a
`state.view !== 'daily'` guard (on top of the existing `blockKey !== 'warmup'` rule), and
`renderWarmupGroupCard` treats the daily view like preview — its `ladderMoves` list is emptied, so the
group card is non-expandable there. The gym Today tab keeps all progression controls unchanged.

### Supersets capped at 4 moves

`groupSupersets`' target search now skips any group already holding 4 members
(`if (g.members.length >= 4) …`), so a superset / giant set never exceeds four moves. Because
`wouldSuperset` and `sessionMoveCost` both delegate to `groupSupersets`, they inherit the cap
automatically — no separate enforcement.

### Equal set counts preferred within a superset

`groupSupersets` gains a **soft** preference for grouping moves with matching set counts so superset
rounds line up. Target selection is now two-pass: pass 1 only joins a compatible group whose every
existing member's base set count equals the candidate's; pass 2 falls back to any compatible group
(the pre-v4.8.5 first-fit behaviour). The 4-member cap applies in both passes. Base set count reads the
move's **authored** `dose.sets` (default 1), *not* `effectiveDose` — `groupSupersets` stays pure /
state-free, so progression-modified set counts are intentionally not considered. The function's exported
signature is unchanged.

### Superset-bias setting hidden, pinned to 0

The Superset-bias slider is removed from both the Adjust-session panel (`renderAdjustPanel`) and the
Settings Session panel, and the Settings help prose drops its bias sentence. The value is pinned to **0**:
`freshState`'s default is now `supersetBias: 0`, and `normalizeState` **forces**
`merged.settings.supersetBias = 0` on every load (replacing the old clamp-from-stored logic). With bias
0, `selectMoves`' `biasOn` is false, so the entire bias code path (`selectMoves` bias scoring,
`wouldSuperset`) stays present but inert. `renderSupersetBiasField` and that whole path are **kept**
intact and marked intentionally unreferenced so the setting can return later. The Coach settings-context
line no longer reports "Superset bias"; the coach has no tool to patch `supersetBias`, so no coach-tool
surface changed.

### Coach can delete goals

New coach tool **`delete_goal`** (`COACH_TOOLS`, `applyCoachTool`), backed by a pure-ish exported
helper **`deleteGoal(routine, ident)`**. There was no prior manual goal-delete path (goals could only
be added and weight-adjusted), so this is a fresh, safe deletion:

- **Addressing.** `ident` matches a goal by exact **id or name** (mirrors `set_goal_weight`'s `goalId`
  and `add_goal`'s `name`).
- **Reference cleanup.** The goal is removed from `routine.goals` and its id is **stripped from every
  move** — the `goalScores` key, and any `care[]` / `goals[]` array entry — across `blocks.moves` and
  the warm-up / cool-down / daily module moves. This is deliberate, not cosmetic: `topGoalId` and
  `moveChipIds` iterate a move's raw `goalScores` keys, so an orphaned key would otherwise surface as a
  gray, raw-id chip (and `goalName`/`goalColor` fall back to the literal id / gray); `dailyMovePassesGoals`
  reads `move.goals`; care chips read `move.care`. Stripping keeps all three read paths clean.
- **Guards.** An unknown id/name returns an error result to the coach. Deleting the **last training
  goal** is refused with a clear message — `selectMoves` scores moves only against training goals, so
  an empty training-goal list scores every move 0 and empties every gym session. Care goals never gate
  the main pool, so care-goal deletion is unrestricted.
- **Staging.** Like every coach edit, the delete lands on `trial.routine` (deep-cloned), is staged in
  `ui.coach.pending`, and only takes effect when the athlete taps Apply (`coachApplyPending` replaces
  `state.routine` wholesale — no separate per-goal settings state exists; goal weights live on
  `routine.goals[].weight`). The system prompt's guardrails note the capability, the last-training-goal
  limit, and that weight 0 is the way to merely switch a training goal off.

## v4.8.6 — Coach explain button + session visibility

A feature-patch on v4.8.5: no data-schema change (routine stays **version 21**), no new
`migrateRoutineVN`, no `routine-seed.json` edit. `sw.js` CACHE `tumble-trainer-v4.8.6`.

### "Explain" button on move cards

Each move card gains a small ghost **Explain** button in its **expanded** detail area (never on
the collapsed face, never in preview mode). Tapping it switches to the Coach tab and asks the
existing OpenAI coach to explain that specific move.

- **Helper.** `explainMoveBtn(name)` renders `<div class="card-explain"><button class="btn small
  ghost explain-btn" data-action="coach-explain" data-name="…">Explain</button></div>` (name
  `escapeHtml`-ed into the attribute).
- **Placement.** Single-move cards (`renderCard`) append it after the progression controls when
  `expanded` — so it shows on the Gym Today tab (alongside the Easier/Progress ladder) **and** on
  the Daily tab (where the ladder is hidden, so the button is the sole expanded detail). Superset
  cards (`renderSupersetProgression`) and warm-up group cards (`renderWarmupGroupCard`) add one
  button **per member**, inside each `ss-prog-move` row, so every move is explainable individually.
- **Handler.** New `coachExplainMove(name)` (next to `coachSend`) mirrors `coachSend`'s semantics:
  no-op while `ui.coach.busy`; `setView('coach')` first (so a keyless athlete just lands on the
  setup panel and it returns); otherwise it discards any stale `ui.coach.pending`, clears the
  error, pushes a user turn (`Explain "<name>": …`), sets `busy`, renders, and runs `coachRun()`.
  Dispatched via `data-action="coach-explain"` reading `el.dataset.name`.
- **CSS.** `.card-explain` keeps the button tight; a `border-top` separates it when it is the only
  detail, dropped when it follows `.progression` or sits inside an `.ss-prog-move`.

### Coach can see the generated session

The coach system prompt previously included the routine **pool** and generation settings but not
what the session planner actually **generated**. New `coachSessionContext()` (next to
`coachSettingsContext`) produces compact prose — `Session #N · Day A`, then one line per block
(`Warm-up: move (dose); …`, floor/weights/machines, `Cool-down: …`) from `buildSession(state)`,
plus a `Daily practice: …` line from `buildDaily(state)` — each move as `name (dose)` via
`effectiveDose`/`formatDose`. Both builds are wrapped in `try/catch`; a generator failure degrades
to `(session preview unavailable)` / a one-line note rather than breaking the prompt. It is spliced
into `coachSystemPrompt()` under a **TODAY'S GENERATED SESSION** section after CURRENT GENERATION
SETTINGS, with a note that the list is planner output the coach cannot hand-edit (its edits change
the pool/goals, hence future output). The Settings coach-profile helper text now mentions the coach
also reads today's generated session. Exposed via `module.exports` for smoke tests
(`coachSystemPrompt`, `coachSessionContext`, `coachSettingsContext`).

## v4.8.7 — Coach edits daily practice

A feature-patch on v4.8.6: no data-schema change (routine stays **version 21**), no new
`migrateRoutineVN`, no `routine-seed.json` edit. `sw.js` CACHE `tumble-trainer-v4.8.7`. This opens
the **DAILY practice modules** (`blocks.dailyModules`) to the Coach. The warm-up and cool-down
modules stay strictly off-limits (the athlete's explicit choice) — only the daily block is editable.

### New coach tools

`COACH_DAILY_MOVE_SCHEMA` (next to `COACH_MOVE_SCHEMA`) describes a daily-module move — the shape
`validateWarmupMove`/`validateStatic` enforce: required **name / dose / goals / why** (`goals` a
NON-EMPTY array of existing goal ids, training or care), optional **loads** (per-region 0–3) and
**progression**. No `section`/`goalScores` (that is the pool's shape; daily moves carry `goals`).

Three tools appended to `COACH_TOOLS` after `delete_goal`, with matching cases in `applyCoachTool`
(mutating the coach trial clone — no staging/apply plumbing change, since `coachTrialBase`,
`validateRoutine` and `coachApplyPending` already carry `dailyModules` end-to-end):

- **`add_daily_move`** `{ moduleId, move }` — `moduleId` must be an existing daily module id (error
  lists the valid ids: `jumps` / `handstand` / `shin-armor`). The move name must be unique across the
  **entire** routine (pool `blocks.moves` plus every warm-up / daily / cool-down module move) because
  per-move state (checks, progression) is keyed by bare name. Pushes `deepClone(move)`.
- **`update_daily_move`** `{ name, patch }` — shallow-merges onto the daily move matched by EXACT name
  across all daily modules (`dose`/`goals`/`loads`/`progression` replace wholesale, same semantics as
  `update_move`). A rename (`patch.name`) re-enforces whole-routine name uniqueness; renaming resets
  the move's name-keyed check/progression state.
- **`delete_daily_move`** `{ name }` — EXACT-name match across daily modules; **refuses to delete the
  last move of a module** (`validateModuleList` requires a non-empty `moves`) — asks to add the
  replacement first. On success splices the move out, pushes its name into `trial.deletedMoves` (so
  Apply tombstones it and clears its checks/progression, same as pool deletes), and defensively clamps
  a module-level integer `pick` to `moves.length` if a delete drops below it (seed has no picks).

Shared local helpers in the switch: `findDailyModule(id)`, `findDailyMove(name)` (returns
`{ mod, mv, idx }` across all daily modules), and `nameTakenInRoutine(name, ignore)` (whole-routine
uniqueness, `ignore` skips the move being renamed).

### System prompt

`coachSystemPrompt()` SCOPE-OF-TOOLS lockout rewritten: tools now edit the pool, tags, goals,
priorities/weights AND the daily practice modules — the warm-up and cool-down stay completely
off-limits. A new **DAILY PRACTICE** paragraph lists the three module ids + roles + pinning (pinned
every day, handstand only in standard/long), stresses the block is done every day and never logged
so doses stay light/sub-maximal, gives the daily-move shape (whole-routine-unique name, dose, why,
non-empty existing-goal-id `goals`, optional readiness-gated `loads`, optional `progression`), notes
the weight-0/no-care hidden rule, and that renaming resets name-keyed state. The CURRENT ROUTINE line
now says warm-up / cool-down modules are context-only while the daily modules are editable.

### Deviation from the brief

The task listed `goals[]` as *optional* on a daily move, but `validateStatic` (which
`validateWarmupMove` calls) makes **goals REQUIRED and non-empty**, and every seed daily move carries
it — so the schema, tools and prompt treat `goals` as required, per the brief's own instruction to
mirror `validateStatic` and prefer the code where it conflicts.

## v4.8.8 — Coach session review + today-only tweaks

A feature-patch on v4.8.7: no data-schema change (routine stays **version 21**), no new
`migrateRoutineVN`, no `routine-seed.json` edit, no migration. `sw.js` CACHE `tumble-trainer-v4.8.8`.
This lets the Coach critique **today's generated session** and stage two kinds of change: **today-only
tweaks** — one-off drops / adds / dose overrides that touch just today's session instance and never
the routine/pool — and its existing **permanent** pool/goal edits. Everything still flows through the
trial → validate → stage → athlete-taps-Apply pipeline.

### New state: `state.sessionTweaks`

`null` or `{ session, drops: [names], adds: [names], doses: { name: { sets, amount, unit, weight? } } }`.
Added to `freshState` (near `dayStamp`; default `null`). Repaired on every load by
`normalizeSessionTweaks(tw, session)` in `normalizeState` — NOT schema-versioned (same treatment as
readiness): anything not matching the shape → `null`, a stamp for a different `session` → `null`,
drops/adds coerced to string arrays, doses to an object of valid-looking `{ sets, amount, unit, weight? }`.
Keyed to the current session index so it is naturally per-session. Cleared in `finishSession` (the
logged session is the tweaked one — the entry is built before the reset), in the not-started branch of
`rolloverNewDay` (day boundary), and in `rollback` (tweaks were staged against the replaced routine).

### Engine: `applySessionTweaks(st, selected)` (pure)

Sits next to `buildSession`; returns the possibly-modified main-block list, never mutating `st`/`selected`.
No-op unless `st.sessionTweaks.session === st.session`. **drops** filter by name; **adds** append an
existing pool move by name (defensively skipping a missing / `disabled` / now-readiness-failing move —
readiness can change after staging), stamped `{ tweaked: true }`; **doses** stamp `{ tweakDose, tweaked: true }`.
`buildSession` calls `applySessionTweaks(st, selectMoves(st))` before ordering / warm-up-context derivation,
so `orderByPhase` and `warmupContext` see the tweaked list; warm-up / cool-down / daily builders are
untouched (tweaks are main-blocks only). `effectiveDose` checks `ex.tweakDose` FIRST and returns it
verbatim (`{ sets, amount, unit, weight, tweaked: true }`), bypassing the intensity ladder entirely — a
tweak dose is literal for today; the athlete's ladder level is untouched and returns tomorrow. Because
`buildFutureSession` simulates on a bumped `sim.session`, previews (offset > 0) skip the tweaks; offset 0
(today's preview) shows them. `finishSession` logs `effectiveDose`, so a tweak dose flows into the log
automatically.

### New coach tools (today-only)

Four tools appended to `COACH_TOOLS` after `delete_daily_move`, with matching cases in `applyCoachTool`
(summaries prefixed `Today only: `). They edit ONLY today's session instance (main gym blocks
floor/weights/machines), never the routine/pool/goals, and are auto-cleared at finish / new day:

- **`tweak_today_remove`** `{ name }` — drop a move from today's session; valid iff the name is in
  today's tweaked main blocks. Also strips the name from `adds` / `doses`.
- **`tweak_today_add`** `{ name }` — add an EXISTING pool move (exact `blocks.moves` name) to today's
  session. Errors if unknown, `disabled`, already present, excluded by today's readiness caps (names the
  blocking region), or (At home) tagged `gym-only`. Cancels a prior `drop` of the name.
- **`tweak_today_dose`** `{ name, dose }` — literal today-only dose (integer sets 1–6, finite amount > 0,
  unit ∈ `UNITS`, optional finite weight > 0). Errors if the move is not in today's tweaked main blocks.
- **`tweak_today_clear`** `{}` — reset the trial's tweaks to `null`.

Plumbing: `coachTrialBase()` carries `sessionTweaks` (a clone of the athlete's tweaks when they belong
to this session, else `null`; tool cases lazily create `{ session, drops:[], adds:[], doses:{} }`).
"Today's build" checks build a **composite state** per call — `Object.assign({}, state, { routine:
trial.routine, sessionTweaks: trial.sessionTweaks, settings: { ...tagPriority: trial.settings.tagPriority } })`
— passed to `buildSession` (fresh each call, since batches mutate `trial.sessionTweaks` between calls).
`coachStagePending` carries `sessionTweaks` onto the pending object (an unchanged clone when no tweak
tool ran); `coachApplyPending` adopts it into `state.sessionTweaks` (a no-op for non-tweak batches).

### Gym-tab UI

A slim **Coach review** bar (`renderCoachReviewBar`) renders between the suggestions and the Adjust
panel (Gym tab, hidden in preview): a ghost `Coach review` button, plus — only when tweaks are active
(`sessionTweaksActive(st)`: non-null, this session, drops/adds/doses non-empty in aggregate) — a "Coach
tweaks active today" note and a `Clear` button. `data-action="coach-review"` → `coachReviewSession()`
(modeled exactly on `coachExplainMove`: busy guard, `setView('coach')`, keyless bail-out, fresh user
turn with a canned session-review prompt, `coachRun`). `data-action="tweak-clear"` → `state.sessionTweaks
= null; saveState(); render()`. Cards for added/dose-overridden moves show a small accent **today** chip
(`.tweak-chip`) via the existing `renderCard` chip markup (superset member cards skip the chip; their
dose overrides still surface through `effectiveDose`). New CSS: `.coach-review-bar`, `.coach-review-note`,
`.tweak-chip`.

### System prompt

The **TODAY'S GENERATED SESSION** header note is rewritten — the coach CAN adjust today's instance via
the `tweak_today_*` tools (one-off, auto-cleared at finish/new day) while pool/goal edits change future
generated output; both still stage for Apply. A new **TODAY-ONLY SESSION TWEAKS** section (after DAILY
PRACTICE) documents the four tools, main-blocks-only scope, literal doses, lifecycle, Apply-gating, and
when to prefer a tweak (one-off context) vs a permanent edit (recurring problem). `coachSessionContext()`
appends a compact `Coach tweaks active today: drops [..], adds [..], dose overrides [..]` line (empty
parts omitted) when tweaks are in effect.

### Exports

`applySessionTweaks`, `sessionTweaksActive`, `normalizeSessionTweaks`, `coachStagePending` and
`finishSession` (all Node-safe — no `document`) added to `module.exports` for the smoke test.
`coachReviewSession` and the `tweak-clear` handler touch `document` via `setView` and stay unexported
(mirroring `coachExplainMove`).

## v4.8.9 — Coach module access, workout history, automatic day finish

A feature patch on v4.8.8 with no routine data-schema change (routine remains **version 21**) and no
seed migration. The service-worker cache is `tumble-trainer-v4.8.9`.

### Coach editing scope

The Coach may now edit the structure and contents of all three module blocks:
`warmupModules`, `cooldownModules`, and `dailyModules`. Six generic staged tools were added:
`add_module`, `update_module`, `delete_module`, `add_module_move`, `update_module_move`, and
`delete_module_move`. They use the same trial → validate → stage → athlete Apply flow as every other
Coach edit. Module ids are unique within a block; move names remain unique across the whole routine;
the last module in a block and last move in a module cannot be deleted. The three older Daily-move
tools remain available as shortcuts. The system prompt now documents editable module roles,
contexts, pinning, pick counts, and moves instead of declaring warm-up/cool-down off-limits.

### Workout history, including Daily

`state.dailyLog` stores Daily-practice history separately from `state.log`. At a calendar-day
rollover, `logDailyPractice()` records the generated Daily-module moves and their effective doses
when at least one Daily move was completed. Keeping Daily history separate ensures Daily-only days
do not advance the Gym A/B session index or alter gym generator recency/progression heuristics.
Backups carry the new array automatically; `normalizeState` repairs older saves to `[]`.

`coachWorkoutHistoryContext()` merges the newest Gym and Daily entries by timestamp and gives the
Coach a compact 16-entry history with dates, completion counts, completed move names, Gym day/session,
Daily length mode, and any Gym note. Settings now reports Gym and Daily history counts separately.
New Gym entries also carry `calendarDay`, preserving the workout's local date even though rollover
writes the entry just after midnight; older entries fall back to their ISO timestamp date.

### Automatic completion at the day boundary

The Gym tab no longer renders a **Finish session** button or its note/confirmation flow. A Gym
session finishes only in `rolloverNewDay()` when the local calendar date changes. Any checked or
partially completed main Gym move counts as a started session; rollover logs it, advances A/B, and
clears per-day state. Daily practice is logged first because Gym completion clears the shared checks.
Days with Daily work but no Gym work record Daily history without advancing the Gym session.

## v4.9 — Gym-only preference + move enjoyment

Two generator-tuning features. The routine data-schema version goes to **22** for a prose-only
re-stamp (`migrateRoutineV22`); no move/tag/goal data changes. The service-worker cache is
`tumble-trainer-v4.9.0`.

### Slight at-gym preference for equipment moves

`settings.atGym` still drives the `gym-only` tag: **At home** hard-excludes those moves (effective
priority 1), **At gym** leaves them at the neutral priority 3. New in v4.9, At gym also applies a
small extra multiplier — `GYM_ONLY_AT_GYM_MULT = 1.15` — inside `tagScoreFactor`, on top of the
neutral ×1. The gym is the only place those moves can be done, so they get a nudge when the athlete
is actually there, deliberately far smaller than one slider step (a step is ×1.5).

It lives in `tagScoreFactor`, not in `tagEffectivePriority`, because `TAG_PRIORITY_MULT` is a lookup
table keyed by the integers 1–5 — a fractional priority would fall through to the neutral ×1. The
1–5 scale therefore stays integral and the bias is an explicit, separately tunable constant. The
branch is only reachable at the gym (At home returns priority 1 and exits as an exclusion first).

The Settings help text, the Coach system prompt, `coachSettingsContext()` and the seed `structure`
prose all now say "At gym → slight preference" rather than "neutral".

### Per-move enjoyment (1–5)

How much the athlete likes doing a move, as an optional integer `enjoyment` **on the move object**
in `routine.blocks.moves` — the same storage pattern as `disabled` and `noSuperset`. The field is
**omitted at the neutral default of 3**, so untouched moves, the seed and old backups stay clean and
no data migration is needed: `moveEnjoyment(move)` reads a missing, non-numeric or out-of-range
value back as 3 (out-of-range values clamp into 1–5).

- `enjoymentFactor(e) = 1 + (e - 3) × 0.15` → ×0.7 / ×0.85 / ×1 / ×1.15 / ×1.3.
- `selectMoves` folds `moveEnjoymentFactor(move)` into each candidate's `effective` score alongside
  the recency boost and tag multipliers. Everything else is untouched: family caps, load budgets,
  readiness gating, care promotion and the cost/coverage logic all still win over a preference.
- **Main pool only.** Warm-up, cool-down and Daily are rotation-picked (`warmupRotatePick`), not
  scored, so there is no per-move factor to multiply there; enjoyment is deliberately not applied.

`validateRoutine` rejects an `enjoyment` that is not an integer 1–5, so a hand-edited routine or an
imported backup cannot smuggle a bad value in. Backup export/import needs no work — `exportState`
serializes the whole state and `normalizeState` carries the routine through unchanged.

### UI

The Moves tab shows a `♥ N` cycler button per move (`data-action="mv-enjoy"`, handled by
`cycleMoveEnjoyment`) beside the existing On/Off and No SS controls: tapping steps 1 → 2 → … → 5 → 1,
and landing on 3 deletes the field. Non-neutral ratings render in the accent colour
(`.mv-enjoy-set`). The Moves-tab intro paragraph explains it. Gym session block cards were left
alone — a heart on every card is clutter for a setting that is edited rarely.

### Coach

New staged tool `set_enjoyment { name, enjoyment }` (exact-name match, integer 1–5, 3 clears the
field), following `set_move_disabled`. The system prompt documents the rating and the at-gym bias,
and `coachSettingsContext()` lists only the **non-neutral** ratings as `name=N` so the prose stays
short. The routine JSON already carries the field for anything the coach needs beyond that.

### Migration + exports

`migrateRoutineV22(routine, seed)` is gated (`version < 22`), idempotent and prose-only: it re-stamps
`routine.structure` from the seed so existing installs pick up the v22 wording (the at-gym preference
and the enjoyment rating), then stamps `version = 22`. Same pattern as `migrateRoutineV20`.

`GYM_ONLY_AT_GYM_MULT`, `ENJOYMENT_DEFAULT`, `moveEnjoyment`, `enjoymentFactor`, `moveEnjoymentFactor`
and `migrateRoutineV22` were added to `module.exports`.

## v4.9.1 — Coach sees rest days; plyo + shape supersets

### Coach rest days

`coachWorkoutHistoryContext(todayKey?)` used to list only completed Gym/Daily entries, so the coach
read them as back-to-back training days. It now opens with `Today is YYYY-MM-DD.` and inserts a
`REST: no workout logged (N days)` line for every calendar gap between entries (and between the
newest entry and today — today alone is not counted as rest, it may just be un-logged so far). The
system-prompt heading tells the coach to count those lines when judging recovery. Day-key helpers
`shiftDayKey` / `dayKeyDiff` do the arithmetic in UTC.

### Supersets

Report: Jump tucks, Hollow body hold and Tibialis raises sat on the Floor un-supersetted. Two causes:

- `supersetPairOk` refused any two `qualitySensitive` moves. New exception: a jump/plyo
  (`impact ≥ 1`) may pair with a **no-impact** quality move — the legs rest while the trunk or arms
  work. Two no-impact quality moves (e.g. Hollow body hold + Wall handstand shoulder taps) and two
  impact moves still never pair.
- Tibialis raises had no `muscle`, and muscle-less moves never group. Seed gives it
  `muscle: "shins"`; `migrateRoutineV23` (gated `version < 23`, idempotent) stamps the same on
  existing installs without overwriting a user-set muscle. It only supersets when it sits in the
  Floor block (its seed section is still `machines`).

`migrateRoutineV23` added to `module.exports`. Data-schema 23 (the planned goal-split moves to v24).

## v4.10 — ♥ Always

A sixth heart level above 5. `♥ 1`–`♥ 5` stay the gentle ×0.7…×1.3 nudge; **Always**
(`enjoyment: 6`, `ENJOYMENT_ALWAYS`) puts the move into every generated session. The cache is
`tumble-trainer-v4.10.0`; data-schema 24 (the planned goal-split moves to v25).

### Generator

`selectMoves` takes Always moves before the care picks and the greedy fill, best effective score
first (Always scores like 5; pool order breaks ties). They use up slots and count towards family,
section, care and budget totals, so the rest of the session is built around them.

- **Always ignores**: the score-0 drop (goal weights), family caps, the standing load budgets
  (including the weekly-classes impact budget) and the `moves` limit. More Always moves than
  slots means a longer session, 'short' intent included.
- **Still keeps it out**: Off (`disabled`), a priority-1 tag (gym-only At home, hard avoid), the
  readiness caps, and a load budget that TODAY's readiness/intent dials tightened below its
  standing value (`alwaysBudgets`: class soon, gym prep, low-impact, upper, recovery, low energy,
  wrist/back not good). A coach `tweak_today_remove` also still drops it for the day.
- `bustsBudget` now ignores the impact budget for zero-impact moves: totals could never exceed the
  budget before, but an Always jump can, and every remaining move would have been rejected.

Main pool only, like the rest of the rating: warm-up, cool-down and Daily have no hearts.

### UI + coach

The Moves-tab ♥ cycles 1 → … → 5 → Always → 1; Always is a filled accent button, and its row lets
the controls wrap below the name on narrow phones. `set_enjoyment` and `validateRoutine` accept
1–6 (6 = Always; the coach is told to use it only on request), and the coach context prints
`name=Always`.

### Migration + exports

`migrateRoutineV24` is gated, idempotent and prose-only (re-stamps `structure`). New exports:
`ENJOYMENT_ALWAYS`, `isAlwaysMove`, `enjoymentLabel`, `alwaysBudgets`, `migrateRoutineV24`.

## v4.10.1 — To-dos

Settings gets a **To-dos** panel: one button, **Report a to-do**, that opens Matthew's to-do inbox
(`TODO_URL`: a page served by his PC over Tailscale, one for all his apps, opened on this app's
queue) in the browser. There he adds what should be fixed or changed, answers what a session
asked, and sees what was done. The inbox is not part of this repo and the app sends it nothing:
it is a link (`a.btn`). It takes `todo.txt`'s place, which is deleted: a `/go` session reads the
queue with `python I:/todo-inbox/todo.py` (AGENT.md, the `go` skill). The cache is
`tumble-trainer-v4.10.1`; no data-schema change.

## v4.11 — Completed work stays put

The session is rebuilt on every render, so a readiness dial, a slider, a length toggle or a coach
edit made mid-session could drop a move already ticked, or regroup its superset under a new card
that showed as not done. Now whatever is completed stays, as it was when completed, until the day
ends. The cache is `tumble-trainer-v4.11.0`; no data-schema change.

- `state.doneToday` (`{ gym: [], daily: [] }`) holds a copy of each completed card per tab: its
  block, its check key, its moves, and for a Floor move the superset it was completed in.
  `syncDone()` brings it in line with `state.checks` at the start of every `render()`, so a tick is
  recorded before anything can change the plan. `normalizeDone` repairs it on load; finishing the
  session or a new day clears it.
- **Main blocks** (`selectToday`): the plan is generated as before. A completed move it no longer
  contains is forced back in (`selectMoves(st, forced)`) past every filter, using up slots and load
  budgets, so the rest is planned around it. Only missing moves are forced, in the order they were
  completed: ticking a move that is in the plan never reshuffles what is left.
- **Warm-up, cool-down, Daily** (`keepDone`): a completed warm-up card keeps its moves; a completed
  cool-down or Daily move goes back into its module.
- **Supersets** (`supersetPlan`): a completed superset keeps its members, and a move completed alone
  stays alone. A superset's own check is dropped once one of its members is un-ticked.
- A move deleted after it was completed still shows and is logged that day (`forgetMove`).
- **Coach**: completed work is marked `[done]` in its context, and `tweak_today_remove` /
  `tweak_today_dose` refuse a completed move.
- Only completed cards are kept. One with some sets or rounds filled is still replanned, so "skip"
  on a sore knee takes a half-done squat away. Un-ticking a move today's dials exclude removes it.
- ▲ Progress / ▼ Easier on a completed move still changes its dose, as before.

The **Explain** button no longer asks the Coach why the move is in the plan.

## v4.11.1 — The log keeps the dose that was done

▲ Progress / ▼ Easier (or Reset) tapped on a completed move rewrote the dose that day's log recorded,
because the log is written at the day rollover from the ladder step the move is on by then. Each
`state.doneToday` entry (all but the warm-up, which logs no dose) now carries the `dose` it was
completed at, and `loggedDose(ex)` returns it for the gym log, the Daily log, the impact contacts and
the Coach's `[done]` lines. A move that is not completed still logs its effective dose. To log a
different dose for a completed move: un-tick it, step it, tick it again. The cards look as before: a
completed one still shows the dose of the step it is on now. The cache is `tumble-trainer-v4.11.1`;
no data-schema change.

## v4.12 — A completed card shows the dose you did

A completed card used to show the dose of the ladder step the move is on now, so ▲ Progress after the
tick made it read as if the raised dose had been done. It now keeps the dose it was completed at and adds
the step as what comes next: "3 × 8 reps · next time 3 × 9". The same on superset rows (on a line of its
own) and on warm-up lines. The cache is `tumble-trainer-v4.12.0`; no data-schema change.

- `doneDose(ex)` is the dose a move was completed at today, or null; `loggedDose` (the log) and the new
  `cardDose` (the cards) both read it. `renderDose` writes the line; "next time" is there only while the
  effective dose differs from the one done.
- **Set and round dots** follow `cardDose` too: ▲ into a step with one more set no longer draws an empty
  dot on a completed card, and after ▼ to fewer sets its last dot can still be un-tapped. Un-ticked, a
  card is back on its current step.
- **Warm-up**: a completed card's kept moves each carry the dose they were done at (`doneDose` on the
  copies in `state.doneToday`). The log still records no dose for the warm-up.
- A dose the Coach set for today only shows no "next time": ▲ / ▼ do not move it.
- `smoke.js` checks every completed card on screen against its recorded dose, after every click.

## v4.12.1 — Rounds done stay when the plan changes

A plan change in mid-session (At gym / At home, a readiness dial, a slider, a heart) could put the moves of
a superset under way into other supersets. The round dots were kept under the card's own list of moves,
so the new card showed 0 rounds done and the rest clock was gone, though the moves had their sets. The
cache is `tumble-trainer-v4.12.1`; no data-schema change.

- **Work under way stays together** (`supersetPlan(build, setsDone)`): a superset with a round done keeps
  those of its members the plan still has, and takes no new one; a move started alone stays alone. A plan
  change can therefore leave a card more than the slider asks for. With nothing started, or no plan change,
  the cards are as before.
- As in v4.11, a move under way can still leave the plan ("skip" on a sore knee). It comes back with its sets.
- "No superset" takes a move out at once, with its sets. With Auto superset off, a set tapped on one move
  takes that move out; the others are together again when it is back on.
- `roundsDone(card)`, read from the members' sets, replaces the card's own counter. The superset's key in
  `state.setsDone` now says only which moves are under way together; a move is in one such key at most.
- `smoke.js` starts every day with half the cards under way and checks, after every click, that no card
  shows fewer or more sets done unless its own controls were tapped.

## v4.12.2 — The day turns when the app comes back into view

The day rolled over only inside `render()`, so an app the phone had kept in memory overnight still showed
yesterday, and the first tap of the morning was made on that screen: it counted for yesterday, then the new
day cleared it. After a rest day a first set logged a gym session that never happened and moved Day A on to
Day B; a first tick or readiness dial was just lost. The cache is `tumble-trainer-v4.12.2`; no data-schema change.

- `onResume` (on `visibilitychange`) runs `rolloverNewDay()` as soon as the app is back in view. Gym and Daily
  are redrawn; Moves, Coach and Settings are not, as they may hold half-typed text.
- With the app on screen right across midnight nothing changed: the next tap still counts for the day before.
- `smoke.js` puts the app behind another tab at the end of every other day, turns the date, brings it back, and
  checks that the day was logged and that the first set tapped stays.

## v4.12.3 — What you bring back stays back

Undo and old backups did not hold. All four were reproduced with real taps. The cache is
`tumble-trainer-v4.12.3`; no data-schema change.

- **A deleted move brought back by a roll back was gone again at the next start.** So was one the Coach or the
  raw editor added again after a delete: only the Moves tab's form took the name off `state.deletedMoves`. Now
  `normalizeState` itself drops a name from that list when the stored routine holds the move. A move that only a
  migration would put in still stays deleted.
- **A roll back to a routine of an older data version was not migrated until the next start**: from before v4.3 the
  Gym tab had no warm-up and no cool-down, and the Daily tab was empty. Roll back and the raw editor now take a
  routine in through `adoptRoutine`, which runs `normalizeState`.
- **A backup exported before v4.5 was refused** ("failed validation"), because it was checked before it was
  migrated. It is now checked as it will be used. A damaged backup is still refused, and changes nothing.
- A roll back brings back the routine only, as before: not a deleted move's place on its ladder (▲ / ▼), nor the
  tag priorities.
- `smoke.js` ends with a delete and a roll back, the import of an old backup and a roll back to an old routine,
  with a reload after each.

## v4.13 — Tags show how much each goal counted

Matthew's ask: no tags for goals at weight 0, and on the others, compactly, how much each counted in choosing
the move. The cache is `tumble-trainer-v4.13.0`; no data-schema change, and the generator picks as before.

- **A goal at weight 0 has no tag**, on any card (Gym, Daily, previews) or in the Moves tab. A move left without
  goals gets no tag row and a gray card; it used to get a made-up "General gymnastics".
- **The number on a tag is the goal's weight × the move's score for it** (0 to 100): the goal's part of the score
  the generator starts from (`scoreMove`). The tag is filled to the same level. `cardTags` works it out,
  `renderTags` draws it.
- **Strongest first**: tags are ordered by that number, and the first gives the card its color. Before, both followed
  the move's own scores, whatever the weights. The rest clock still does (`topGoalId`).
- **A superset** shows the average of its moves, so its numbers compare with a single card's. Opened, it shows each
  move's own tags.
- **No number** on care goals and on warm-up, cool-down and daily moves: no weight picks those.
- The numbers follow the weights as they are now, on a completed card too.
- The Moves tab still shows each move's own 0 to 10 scores. Settings › Goals says what the number means.
- Tags are a little tighter, so the numbers do not cost a line.
- `smoke.js` checks the tags of every card against the weights and scores, after every click.

## v4.13.1 — The Coach's Apply makes its own changes only

Both faults were reproduced in the real app, with canned answers in place of OpenAI's. The cache is
`tumble-trainer-v4.13.1`; no data-schema change.

- **Apply undid whatever was changed since the question.** It put in the whole routine as it was when the Coach
  started to think, with its own edits in it: a heart, a switch, a goal weight, a new tag or a deleted move from
  the meantime was lost. `ui.coach.pending` now holds the edits (the accepted tool calls), and `coachReplay` makes
  them on the routine as it is at Apply.
- **The card could leave changes out.** When the Coach made its edits in more than one round, "Proposed routine
  changes" listed the last round only, and Apply made them all. It now lists them all.
- An edit that no longer fits (its move was deleted meanwhile) is left out, and the Coach's reply says which and why.
  If none fits, or the result would not be valid, nothing changes and the reply says so.
- A today-only change proposed yesterday is not made today.
- The card shows once the Coach is done, not while more edits may still come.
- `smoke.js` asks the Coach once per run, changes a heart, a move, a tag and two sliders before Apply, and checks
  that everything else is as it was left.

## v4.13.2 — To-dos leaves Settings

Matthew's ask: one to-do list for all his apps, on the PC's Go page (on his phone too). The **To-dos** panel of v4.10.1 and its
link (`TODO_URL`, `a.btn`) are gone, and so is the page they opened. A `/go` session still reads the queue with
`python I:/todo-inbox/todo.py`. The cache is `tumble-trainer-v4.13.2`; no data-schema change.

## v4.13.3 — A roll back undoes all of the Coach's changes

"Undo via Settings → Routine history" brought back the routine only. Reproduced in the real app, with canned
answers in place of OpenAI's. The cache is `tumble-trainer-v4.13.3`; no data-schema change.

- **The tag priorities the Coach changed stayed changed.** A history entry now holds `tagPriority` beside the
  routine, and a roll back sets both. So it also takes back a tag slider moved by hand since, as it always did a
  goal weight or a heart. An entry from before this version has no priorities, and leaves them alone.
- **A deleted move came back at step 1 of its ladder** (▲ / ▼). `forgetMove` now leaves the step in
  `state.intensity`, whoever deleted the move, so it comes back at the step it had. A new move that takes the name
  of a deleted one (the Moves tab's form, the Coach) still starts at step 1. The steps of the other moves are
  progress, not routine: a roll back leaves them.
- **The history held the same version again and again.** Every Apply of today-only changes added the unchanged
  routine, and only 10 entries are kept, so versions worth going back to fell out. The same version again now
  takes the place of its last entry (`pushHistory`). Rolling back to it still clears the today-only changes.
- `smoke.js` has the Coach change a tag priority and delete a move that is up its ladder, rolls that back and
  compares the routine, the priorities and the steps with those from just before Apply.

## v4.13.4 — What is saved stays saved

Five faults in how the app keeps its data, each of them silent. The cache is `tumble-trainer-v4.13.4`; no
data-schema change.

- **Two open copies.** Installed and open in a browser tab, the app has one store, and a save writes the
  whole state: a tap in the copy that was opened first undid everything the other had saved since. Now a
  copy takes over what another saved (`adoptStored`), at once by the `storage` event and again when it comes
  back into view, before the day can turn. Each stays on its own tab, and the add-a-move form and the Coach's
  box keep what is typed in them (`renderAroundForm`).
- **A stored state that cannot be read** (cut off, or an update that trips over it) started the app empty,
  and the first save wrote over it. Now nothing is written: a page says so, with "Save it to a file" and
  "Start empty" (`showUnreadable`). Left alone, a mended version can still read it.
- **A save that fails** was swallowed: ticks showed and were gone at the next start. The header now says
  "Not saved: storage full" until a save succeeds. The store is shared by all apps on mattdchilds.github.io.
- **A move the Coach renames** fell back to step 1 of its ladder, and one completed today was asked for
  again under its new name. Its step, today's ticks and today-only changes now go along (`renameMove`; the
  old name keeps the step too, for a roll back). A new name another move has, in any block, is refused.
  The log keeps the name a move had when it was done.
- **Import backup** did nothing when the same file was picked again after a "Cancel" or a refusal, and said
  nothing when the file could not be read. The name of an export carries the local date: in the evening it
  was tomorrow's.

## v4.13.5 — The Coach keeps what is typed, and says what went wrong

Faults in the talk with OpenAI, each made to happen with a local server in OpenAI's place. The cache is
`tumble-trainer-v4.13.5`; no data-schema change.

- **An answer emptied what he was typing elsewhere.** The end of an answer redrew whatever tab was open: a
  half-filled add-a-move form or a line in the routine editor was gone. Now it redraws the Coach's tab only.
- **A question got lost.** Half typed, by a look at another tab; sent, when it failed. The box now has a draft
  (`ui.coach.draft`, in memory like the chat). A question that got no answer goes back into it, so Send asks it again,
  and leaves the chat: before, asked again, it went to OpenAI twice. **New chat** empties the box.
- **"(no reply)" said nothing.** An answer without text is now a failure with its reason (too long, or
  OpenAI's own words), a refusal shows its text, and half an answer ends in "(cut off)". An answer cut off on its
  way is a network error. A key with a character no key has ("sk-…") was called a network error, and is a bad key now.
- **"Sending…" for ever**, with New chat off, when the connection died without a word. It ends after 5 minutes
  (`COACH_TIMEOUT_MS`).
- **Explain and Coach review did nothing** while the Coach was busy. They now open its tab, where that shows.
- After a good round of edits and a bad one, it said "Nothing was changed" over a card with changes to apply.
- The Coach could add a move under the name of a warm-up, cool-down or Daily one: a tick on one was a tick on both.
  It is refused, as a rename to such a name is.
- The prompt says that a proposal is gone once another message is sent, so that "yes, do it" is staged again and not
  answered with "tap Apply"; and no longer that a renamed Daily move loses its step. Not tried on the real model.
- `smoke.js` loses a connection, gets an empty answer, and fills in the add-a-move form while an answer comes.

## v4.13.6 — Opens without a signal, and gets its updates

Two faults in the service worker's part, both seen in headless Edge with this app and the food tracker on one
address, as on github.io. The cache is `tumble-trainer-v4.13.6`; no data-schema change.

- **No signal, no app.** All apps on mattdchilds.github.io share one set of caches, and each new release of the food
  tracker deletes every cache but its own. Until Tumble Trainer was next started with a network, it did not open
  without one. Now `sw.js` falls back on the browser's own HTTP cache, which still has the files of the install. That
  one may be cleared when space is short, so the cure is in the food tracker: delete only caches with its own name.
- **Its own releases did the same to the food tracker.** `activate` now deletes `tumble-trainer-` caches only.
- **An app left open never got a new release.** The browser looks for one when the app starts, and a phone may
  keep it in memory for days. Now `onResume` asks each time the app comes back into view, and once a newer release has
  taken over, the app starts anew on the first look of a new day (`startNewRelease`): not with a talk or a
  half-typed question in the Coach, a failed save, or its files gone from the cache.
- `smoke.js` puts out a new release with the app left open, beside a cache of another app, and then opens the app
  with no cache and no network.

## v4.13.7 — The look ahead knows today's dials

The cache is `tumble-trainer-v4.13.7`; no data-schema change.

- **▶ on the Gym tab showed a next session that did not come** when today had a readiness dial or an intent set.
  `buildFutureSession` put the dials back to neutral before it played today's session through, so it took moves for
  done today that the dials had left out, and the other way round. Now today is played through with its own dials, and
  the sessions after it with none, as before.
- `smoke.js` sets an intent, looks ahead, does all of today's session and compares what comes the next day.

## v4.13.8 — Adding and renaming moves

Four small faults around the names of moves. The cache is `tumble-trainer-v4.13.8`; no data-schema change.

- **A tap on the Moves tab emptied a half-filled add-a-move form:** a heart, On / Off, No SS, Delete and Add tag. All
  of them now redraw around the form (`renderAroundForm`). Its tags are drawn anew, so a new tag is there at once and
  the ticked ones stay ticked.
- **The form took a name that a warm-up, cool-down or Daily move has.** Ticks and ladder steps go by name, so a tick on
  one was a tick on both. It says "That name is taken." now, for a move of the pool too.
- **A move the Coach renamed counted as never done:** it came a session too early, and lost its "completed 4+ times"
  mark. The log still keeps the name a move had when it was done; the move itself now carries its earlier names (`was`),
  and the log is read with those (`loggedNames`). One renamed before this version has none.
- **A `|` in a name split its superset when ticked,** as the names in a superset's key are joined by one. In the key it
  is now another character (`supersetKey`).
- `leastRecentlyCompleted`, which nothing called, is gone.
- `smoke.js` renames a move of a completed superset, taps everything on the Moves tab with the form half filled in, and
  tries names that are taken.

## v4.13.9 — A half-filled form and an undone rename lose nothing

The cache is `tumble-trainer-v4.13.9`; no data-schema change.

- **A look at another tab emptied a half-filled add-a-move form.** What is typed and ticked in it is now kept in memory
  (`ui.newMove`), as the Coach's half-typed question is, and put back at every redraw (`fillAddMoveForm`), with the
  reason it was refused. That takes the place of `renderAroundForm`. The form is empty after its move is added. An app
  left open does not start a new release while it is half filled.
- **A roll back of a Coach's rename lost what was done under the new name:** the move counted as never done, fell back
  to the ladder step it had before the rename, and its card of today kept the dropped name. Now a move that gets an
  earlier name back takes all that along (`undoRenames`), also when the raw editor gives it back, or the roll back is
  itself rolled back.
- `smoke.js` rolls a rename back, and leaves the Moves tab with the form half filled in.

## v4.13.10 — Settings keeps what is typed

The cache is `tumble-trainer-v4.13.10`; no data-schema change.

- **Any other tap emptied the key box and the routine editor,** and so did a look at another tab. An edit that was
  refused went the same way, with the reason. Both are now kept in memory (`ui.keyDraft`, `ui.routineDraft`) and drawn
  again, the editor at the place he was typing at.
- **What is changed elsewhere while an edit is under way stays.** A goal's slider, a heart, a delete or the Coach's Apply
  changes the same routine the edit was begun on. Save makes the edit on the routine as it is by then (`mergeEdits`),
  instead of writing the older one over it. What both changed is as typed.
- **Discard,** beside Validate & save, is there only while something is typed. It asks once. An import and Clear all
  data drop the edit too. An app left open does not start a new release while a key or an edit is half typed.
- **The athlete profile was saved only once the box was left,** so not when the phone ended the app before that. It is
  saved when the app goes out of view too.
- `smoke.js` types a key and an edit, moves a slider, deletes a move and saves; and hides the app on a typed profile.

## v4.13.11 — Fewer moves are offered only for moves left undone

Three faults in the banner on the Gym tab that offers one move more or fewer (`volumeNudge`). The cache is
`tumble-trainer-v4.13.11`; no data-schema change.

- **"Only partly finishing lately" came though every main move was done.** Two sessions without the warm-up and
  cool-down are under 60 % of all cards, and the number of main moves took the blame. It is offered now only when less
  than 60 % of the main moves were done too. A move the Coach renamed counts under its earlier names (`loggedNames`).
- **The banner was back the moment it was taken,** one lower each time, from 10 down to 3, on the same two sessions.
  Now both must have been trained at the number set now, as the offer of one more always asked.
- **A session the Coach changed for the day counted as a usual one:** three that it had cut to 2 moves brought "raise
  to 11". Such a session is stamped (`tweaked`) and left out both ways, as one with a dial or an intent is.
- `.suggest-swap`, the style of a banner that is long gone, is out.
- `smoke.js` plays those sessions through and taps the banner.

## v4.13.12 — The Coach's changes do what they say

Faults in the tools the Coach edits the routine with (`applyCoachTool`, `coachApplyPending`). The cache is
`tumble-trainer-v4.13.12`; no data-schema change.

- **A dose the Coach set was not the dose the card showed,** on every move he had taken up its ladder (▲): the step was
  counted on from the new dose, and "back to 3 × 30" changed nothing at all. Now such a move starts at step 1 of the
  ladder that begins at that dose, so the card shows what the Coach said. A roll back brings the step back: the history
  entry keeps the steps that were left (`setSteps`). A dose typed in the raw editor leaves the step alone, as before.
- **The Coach did not know of the ladder.** Its context lists the moves that are above step 1 and what they are at
  (`coachLadderContext`), and the tools say what a dose does.
- **"Next time" on a completed card went by the move as it was when completed.** It goes by the move as it is now.
- **A module the Coach renamed was asked for again,** or stood there twice, when it was done that day. Its tick and what is
  done of it now go along (`renameModules`), also in a roll back and in the raw editor, as long as its id stays.
- **Two modules of one block can no longer get the same name:** in the warm-up they shared one tick.
- **Deleting a goal was refused with a riddle** when a warm-up, cool-down or Daily move served no other (9 of the
  seed's goals). The refusal now names those moves and says what to do, so the Coach can do it in its second try.
- **The Coach could not take an optional field off a move** (rest, muscle...). `null` in a patch does.
- `smoke.js` has the Coach set a dose on a move up its ladder and rename a warm-up module that is done, and rolls it back.

## v4.13.13 — A move has a name of its own

Ticks, ladder steps and the log go by a move's name. The add-a-move form asked for one no other move has; the other two
ways in did not. The cache is `tumble-trainer-v4.13.13`; no data-schema change.

- **The Coach's tools took an empty name, blanks or a number,** for a move or a module. A move renamed to nothing also lost
  its step and today's ticks. `applyCoachTool` now refuses it and tells the Coach why.
- **The raw routine editor took a move without a name, and one with the name of a move in another block,** so that a tick on
  the one ticked the other. It now refuses both and says which move it is (`nameErrors`).
- **Only what the edit brings is refused.** A routine that had such a fault before still loads, from the store or a backup,
  and still takes other edits. So the check is not in `validateRoutine`.
- `smoke.js` tries both in the editor.

## v4.13.14 — What the Coach is told is so

Each question to the Coach goes with a text on the settings, today's session and the last days (`coachSystemPrompt`). Read
against what the app does, over random days, it was wrong or silent in these. The cache is `tumble-trainer-v4.13.14`; no
data-schema change.

- **Today was called a rest day though work was done,** whenever the day before had been free: "REST: 4 days, incl. today
  so far", with today's moves marked done a few lines up. Now the rest ends yesterday, and it says today is under way.
- **"moves/session: 10" stood over a session of 13,** without a word that a Floor move in a superset counts as half.
- **A move with some sets done looked not begun.** It is marked "[1 of 3 sets done]".
- **A move the Coach had renamed stood in the history under its old name,** which the routine no longer has.
- **The Daily modules were a fixed list,** also after the Coach had added or deleted one. They come from the routine now.
- **A ladder step** is told as the card says it, "step 4 of 9". On a ladder made shorter it was one that does not exist.
- **An equipment move the Coach had added for today stayed in the session after a switch to At home.** Now it goes, and is
  back with At gym (`applySessionTweaks`).
- `smoke.js` checks each of these.

## v4.13.15 — Cut to the sets done, a move is done

Tapping the last open set dot of a card ticks it. But a dose can also come down to the sets that are done already: two of
three sets in, and the Coach makes it two for today. The cache is `tumble-trainer-v4.13.15`; no data-schema change.

- **Such a card had every dot filled, no tick, and no dot left to tap,** and the day's log had the move as not done. Now it
  is done, and logged at the dose it was cut to (`completeFull`). So is a superset, once each of its moves is.
- **Every way a dose comes down counts,** but one: the Coach's Apply, Clear of his today-only changes, a roll back, the raw
  editor and Reset. **Not ▼:** it may take several taps to get where he wants, and the first would end the move.
- The Coach is told that the sets of a dose include those done already.
- `smoke.js` cuts a superset and a single card to the sets done, and clears the cut again: both stay done.

## v4.13.16 — "Applied" means something changed

Each field of the routine was given each of 13 odd values, and whatever the app took was then drawn. The cache is
`tumble-trainer-v4.13.16`; no data-schema change.

- **The Coach could change a field the app does not read:** `sets` beside the dose, a ladder by other names, a warm-up or
  Daily move "disabled". The card said "Applied" and nothing was different. `applyCoachTool` refuses it and names the fields
  there are (`COACH_FIELDS`), so the Coach can do it right in its second try. An edit that changes nothing is refused too.
- **Part of a dose took the rest away.** Without its unit the card said "3 × 35 undefined"; without its weight 135 lb were
  gone, for today or for good. The Coach must now give all that the dose has; `null` takes a weight or a tempo note off.
- **Three faults were taken that no tab can be drawn with,** so that the app did not open again: `care` or `goals` that is no
  list, and a slider without a range. `validateRoutine` refuses them, from the Coach, the raw editor and a backup.
- **The raw editor** also refuses a dose without a unit (`moveErrors`, until now `nameErrors`).
- **Stored data the app can read but not draw** gets the screen of v4.13.4 (save it to a file, or start empty), not "Try reloading".
- Three styles nothing used are out.
- `smoke.js` has the Coach switch off a warm-up move, types those faults in the editor, and stores data that cannot be drawn.

## v4.13.17 — Nothing runs off the phone

Every tab, with its panels and cards open, was measured in a hidden browser at 412 and 360 px, with the seed's names and with
long ones. Only `styles.css` changes. The cache is `tumble-trainer-v4.13.17`; no data-schema change.

- **On the Moves tab a long word in a name pushed Delete out of its row** ("Hyperextensions", by 27 px at 412), and on a
  360 px phone most rows ran off the screen. Now the controls drop below a name whose longest word does not fit beside them,
  as they did already for ♥ Always. Rows that fitted look as before.
- **A phone that draws its own bar over the page squeezed the tab bar:** 59 px high became 35 with the bar for gestures and 11 with
  the one with three buttons. The room for it now comes on top (`--tabbar-h`), also under the last card. The same at the top,
  where an iPhone's clock stood over the title.
- `smoke.js` measures all tabs once at 360 px, with a long name and such a bar.

## v4.13.18 — An old backup comes back whole

Every data version in git was updated by today's app and compared with what a new install gets. The cache is
`tumble-trainer-v4.13.18`; no data-schema change.

- **A phone that went through the releases in turn has everything:** nothing to mend there. One difference stays: installs from
  the first two days (data version 5 and older) have Face pulls as a Day A move and Leg press as a Day B move, new ones do not.
- **Old data loaded in one step came short,** as a backup or a roll back does it: the first updates look moves up in the seed, which
  has changed since. From data version 1 no move had its `muscle`, so that no session had a superset, and three had another ladder;
  up to version 5 the goal Shins had weight 0, not 6; up to version 15 the warm-up's Standing calf stretch, retired in v4.6, was
  back (`migrateMove`, `migrateRoutineV4`, `V6`, `V19`).
- `smoke.js` updates every data version in git and compares it with the seed (`oldInstalls`), so a change to the seed without its
  migration fails.

## v4.13.19 — Each tab keeps its own place

All tabs shared one place on the page. The cache is `tumble-trainer-v4.13.19`; no data-schema change.

- **A look at another tab lost the place in the session:** from a card 900 px down the Gym tab to the Coach (Explain too) and back, the
  Gym tab stood at its top. And a tab opened as far down as the last one stood: Daily with its first cards out of sight. Now
  each tab opens where he left it, one not seen yet at its top (`setView`, `ui.scroll`; kept in memory only).
- **A new day opens at its top,** not where the day before ended (`rolloverNewDay`).
- `smoke.js` goes from tab to tab and back, and scrolls down before each night the app is left open.

## v4.13.20 — The Coach's tools, each written once

Nothing changes for the athlete. The cache is `tumble-trainer-v4.13.20`; no data-schema change. `app.js` is 125 lines shorter.

- `add_daily_move`, `update_daily_move` and `delete_daily_move` were second copies of the `..._module_move` tools. The Coach still has
  them; `applyCoachTool` runs them as the module tool with the block `daily`.
- The dose, the loads and the block in the descriptions of the tools stand there once (`COACH_DOSE_SCHEMA`, `coachLoadsSchema`,
  `COACH_BLOCK_SCHEMA`). What is sent to OpenAI for them is the same, character for character.
- `err` in `applyCoachTool` puts the tool's name before each refusal, so a refusal is written without it. Of two wordings the fuller
  one stayed: an unknown module now always comes with the ids there are.

## v4.13.21 — The Coach's proposal shows the new dose

His yes to the question in `GO.md`. The cache is `tumble-trainer-v4.13.21`; no data-schema change.

- **"Wrist lifts: 3 × 10, now 3 × 14 reps"** stands in the proposal, where it was "Update move: Wrist lifts (dose)" and the number came
  only after Apply. For moves of the pool, the warm-up, the cool-down and the Daily tab (`patchMove`, `doseChange`).
- The first dose is the one on the move's card, so by the ladder step it is on: a dose from the Coach begins at step 1 (v4.13.12). The unit
  stands once unless it changes, the tempo only if it changes, other fields behind it: "(also why)". The same dose again is "still 3 × 10 reps".
- The Coach reads the same line, and so does what is said of an edit that no longer fits.
- `smoke.js` has the Coach change the dose of a move at step 2 and looks for both doses in the proposal.

## v4.14.0 — The first move higher up: gauges and dots

His pick of three pictures (C). Four boxes stood before the first move of the Gym tab. The cache is `tumble-trainer-v4.14.0`; no data-schema change.

- **The check-in is a row of six gauges** on the Gym and the Daily tab: full, half, empty for good, light, skip; a tap takes the next, and
  after empty it is full again. Energy has three bars, two on a normal day (`renderGauges`, `turnGauge`). What is not as usual has a colour.
- **The dots in the header open the rest** (`renderDots`, `renderAdjustPanel`): Coach review, Next session ▶ (both on the Gym tab only), class within
  24 h, session intent, and all of the old Adjust session. A number on the dots says how many of class and intent are set.
- **The header is one row:** "Day A", the count done and the dots. The session number stands in the look ahead only.
- Offers ("more moves?") and "Coach tweaks active today" with its Clear button come under the gauges, only when there are any.
- Gone: the check-in's box with its summary, its Reset (each gauge goes back by a tap; a finished session still clears them all) and its two
  lines of small print, the ◀ Today ▶ row on the day itself, and the styles of all these.
- `smoke.js` sets every dial by tapping its gauge, and holds the bars against the level.

## v4.14.1 — A clock set back ends no session

The cache is `tumble-trainer-v4.14.1`; no data-schema change.

- **A flight west over midnight ended the session under way:** any other date than the stored one was a new day, an earlier one too. The
  session was logged as it stood, its ticks and dials were cleared, and Day A and B moved on. Now an earlier date is taken
  over and the session goes on (`rolloverNewDay`); the next morning ends it as ever.
- `smoke.js` sets the clock back once, with a session all done.

## v4.14.2 — Each day starts unfolded

The cache is `tumble-trainer-v4.14.2`; no data-schema change.

- **A block folded on a day without gym work was still folded the next day,** the Daily tab's one block too, so that tab opened with no move
  to see. An app left open on a look ahead still showed it the next morning. Only a finished gym session cleared the two.
- What belongs to one day is now cleared in one place (`clearDay`), after a finished session and after a day without one.
- `smoke.js` folds a block, opens a look ahead and lets a rest day pass.

## v4.14.3 — The page runs only its own files

Nothing changes for the athlete. The cache is `tumble-trainer-v4.14.3`; no data-schema change. Found by the go of Meal Planner.

- **A Content-Security-Policy in `index.html`:** scripts from the app's own files only, none written into the page, no handler in an
  attribute; requests go to the app's own address and `api.openai.com` only. So a script that got in could not run, nor send the OpenAI key off.
- Styles in attributes stay allowed (the progress bar and the goal tags use them).
- What it does not do: a page can still be sent to another address, and the other apps on mattdchilds.github.io read the same localStorage.
- The version in the routine history was the one field out of the stored data that Settings drew without `escapeHtml`; a doctored backup
  could put markup there.
- `smoke.js` tries a handler and two addresses, and fails on anything the policy refuses the app itself.

## v4.14.4 — One wrong number no longer freezes the app

Nothing changes for the athlete. The cache is `tumble-trainer-v4.14.4`; no data-schema change.

- **A ladder has 1000 steps at most** (`LADDER_MAX`; the longest of the seed has 30). A slip in the add-a-move form (100000000 reps) gave one of 50 million:
  opening its card froze the app, and once the move was a step up, every start did. A tiny step or a huge `maxSets` from the Coach or
  the raw editor did the same; the validator takes both.
- **A stored dose for today or of a completed card needs a number of sets that can be drawn** (`isDose`, 1 to 1000), else it is dropped at the
  start. A doctored backup with text or a hundred million there froze the Gym tab.
- `smoke.js` tries such numbers (`wrongNumbers`), and that a done dose of 8 sets, over the 6 of a base dose, is kept.

## v4.14.5 — The rest clock runs when he rests

The cache is `tumble-trainer-v4.14.5`; no data-schema change.

- **A set or round taken back ends its rest clock.** A dot tapped by mistake and tapped again left "Rest 0:10 / 1:30" on a card with
  nothing done.
- **A superset ticked by its box no longer ends the rest of another card.** It started a clock of its own, never shown as all its
  rounds are done (v2.5 had it so).
- **A superset that loses a move while he rests keeps its clock** (a dial, a move turned off). The clock went by the full list of moves,
  so it was gone. Now it is on the card of any move of that superset, on more than one if they stand alone since (`restsOn`).
- One function draws the clock of both kinds of card (`renderRestClock`).
- `smoke.js` tries all three.

## v4.14.6 — The Coach reads past sessions right

The cache is `tumble-trainer-v4.14.6`; no data-schema change. Nothing changes on screen.

- **The Coach is told that a past session was made another one on purpose:** "Gym session #12 (Day B) [knee skip, intent Short, at home]".
  The log had it since v4.1, the Coach's history did not, so a day without leg work or with few moves looked like work left out.
- **A Daily day logs its dials and intent too** (`stampDay`, one function for both logs). Days logged before have none.
- **No "note: Auto-completed (new day)" any more.** Every session ends that way since v4.8.9, so each line had it, as if the athlete had
  not done the work. It is no longer logged, and not passed on from older entries; a note of his own is.
- `smoke.js` ends such a day and reads what the Coach is told.

## v4.15 — A way back to Home

The cache is `tumble-trainer-v4.15.0`; no data-schema change. His to-do 0097 ("Every app should have a home button").

- **A house first in the header of every tab** opens Home, his front page of all apps, in the same tab (`renderHome`).
- **On his PC always; elsewhere only once Home has opened an app there** (`findHome`: the page he came from is kept as `home-page`, one key
  for all his apps at this address). Nobody else who opens the app sees it.
- **Half-typed text, a Coach at work or a proposal not yet applied is asked about first** (`onHome`, `unsaved`).
- `smoke.js` looks for it on each tab and presses it with a half-typed question.

## v4.15.1 — A damaged backup is refused, and the last dot always answers

The cache is `tumble-trainer-v4.15.1`; no data-schema change.

- **Import first tries to draw every tab with the backup** (`canDraw`), before it asks to overwrite. A file whose log is no list passed the
  check of the routine, took the place of the good data and stopped the app at every start.
- **More sets done than the card has dots** (three of four done, then ▼ down to a dose of two): a tap on the last dot takes one back
  (`setDone`). It did nothing, so only the box could end the move.
- `smoke.js` tries both.

## v4.15.2 — The wind-down stays when a dial takes its move

The cache is `tumble-trainer-v4.15.2`; no data-schema change.

- **A module that shows its moves in turn (`pick`) passes the turn on when a dial or the intent keeps a move out** (`moduleMoves`, one
  function for warm-up, cool-down and Daily, in place of three copies). With the knee at Skip or the intent Upper, every second
  session, all of them Day B, ended without a wind-down: it was the turn of Child's pose, which loads the knee, and "Legs up the wall"
  did not take its place. The Daily cool-down lost its hip stretch the same way (Pigeon). Supersedes the order "pick, then gate" of v4.3 to v4.5.
- **What is completed counts toward the number of moves**, so a dial set later adds no second one.
- With no dial set nothing changes. `smoke.js` holds each plan against the rule (`broken`).

## v4.15.3 — Short is shorter at home too

The cache is `tumble-trainer-v4.15.3`; no data-schema change.

- **The intent Short takes two moves off the session the day would have, not off the slider** (`effectiveMoveBudget`; supersedes `slider − 2` of
  v4.1). At home, or with a dial set, the moves that fit can run out before the slider does. With the slider at 12, Short then gave the very
  same session, at 10 nearly so. Where the session reaches the slider, as at the gym with no dial, nothing changes.
- `smoke.js` holds each Short session against the same day without it (`broken`).

## v4.15.4 — Easier and Progress with a dose for today only

The cache is `tumble-trainer-v4.15.4`; no data-schema change.

- **With a dose of the Coach's for today only on the card, the line under ▲ / ▼ says the dose of the step:** "Step 2 of 7 · next time 3 × 35 sec".
  The card keeps today's dose whatever is tapped (v4.8.8), so the buttons seemed to do nothing. On a move with a weight the line even
  gave today's dose as that of the step.
- **The dot on ▲ (done 4 times at this dose) goes by the step he is on**, not by the dose for today.
- **On a completed card the steps are those of the move as it is now** (`ladderMove`), also when its dose was changed after the tick.
- `smoke.js` tries every move of the seed with a dose for today.

## v4.15.5 — More or fewer moves is offered only when it does something

The cache is `tumble-trainer-v4.15.5`; no data-schema change.

- **The banner that offers one move more or fewer stays away when a normal day would be as long either way** (`changesLength`, asked by
  `volumeNudge`). The moves that fit can run out before the slider does: with the seed at home a session is never longer than about 8.5
  moves. With the slider at 10 "raise number of moves to 11?" and "ease number of moves down to 9?" both gave the same session.
- A normal day is one with no dial and no intent, so a sore knee today neither hides the offer nor brings it.
- `smoke.js` tries every number of moves, at the gym and at home (`offersCount`).

## v4.15.6 — One engine for the three module blocks

The cache is `tumble-trainer-v4.15.6`; no data-schema change, nothing on screen changes.

- **Warm-up, cool-down and daily practice are put together by one function** (`assembleModules`): pinned modules, the turn of a `pick`, the
  dials, completed cards and the order by role stood there three times. `buildWarmup`, `buildCooldown` and `buildDaily` keep only what is
  their own: which modules a length takes in, and what keeps a move out.
- One each, where there were three: the length of a block (`lengthMode`), its modules (`moduleList`), its button (`renderLengthToggle`)
  and the tap on it (`cycleLength`). The order of a block is that of its roles list; the `..._ROLE_ORDER` lists are gone, so the refusal of
  an unknown warm-up role names the roles in that order too.
- `volumeNudge` speaks of the one slider there is since v4.4, not of "knobs"; its rules are the same.
- The superset bias, hidden since v4.8.5, stays as it is.

## v4.15.7 — A logged session keeps its settings, not the profile

The cache is `tumble-trainer-v4.15.7`; no data-schema change, nothing on screen changes.

- **A logged session no longer has a copy of the athlete profile** (`finishSession`). Each one had the whole text, so what was taken out of
  the profile lived on in the store and in every backup, and a long profile took more room than the training itself. Nothing reads it there.
  The copies in sessions logged before this stay as they are.
- **The settings logged are a copy of their own.** The tag priorities in it were the live ones, so a slider moved later changed them in
  the sessions logged since the app was started.
- `smoke.js` logs a session, changes both and looks (`logsSettings`).

## v4.15.8 — A move that takes another's name keeps its own step

The cache is `tumble-trainer-v4.15.8`; no data-schema change.

- **When the Coach gives a move the name another had until then, each keeps its own ladder step** (`stepOf` in `coachTrialBase`). Steps go
  by name: with "Hollow rocks" on step 4 renamed and "Dead bug", on step 1, given its name in the same go, Dead bug was on step 4 at once.
  A new move of that name starts at step 1.
- **A roll back of it gives each its own step again.** A deleted move whose name another took came back on the step of that other.
  `coachApplyPending` sets all steps at one time, through `setSteps`, so the history knows each one left; `renameMove` no longer copies any.
- `smoke.js` does both, a name of a renamed move and of a deleted one, and rolls back (`nameTaken`).

## v4.15.9 — A change for today goes along with a new name

The cache is `tumble-trainer-v4.15.9`; no data-schema change.

- **A move the Coach renames and changes for today in one go is changed under its new name** (`renameTweaks`, in the trial). The changes for
  today kept the old names until Apply was done. A move with 2 × 5 for today, renamed and then set to 3 × 9, was proposed at 3 × 9 and shown
  at 2 × 5; where another move took the old name, its dose for today went to the first one. And the Coach was refused a change to a renamed
  move it had added for today, or could not add back one it had taken out.
- **A deleted move takes its change for today with it:** a new move of that name was left out for the day when the old one was.
- `smoke.js` renames two moves, the second to the old name of the first, with a dose for today for both (`todayRenamed`).

## v4.16 — Short is short all through, and Harder for Progress

The cache is `tumble-trainer-v4.16.0`; no data-schema change. Approved by Matthew on 2026-12-27 (his to-do 88a8).

- **The intent Short makes the warm-up and cool-down of the Gym tab short too, for that day** (`blockLength`). It took off two moves only,
  so half of the cards of a short day were warm-up and cool-down. Their own buttons keep what they were set to and are not shown
  meanwhile. A region at Light still brings its preparation in, what is completed stays, and the Daily tab keeps its own length.
- **The button beside Easier says Harder**, not Progress. It does what it did.
- The Coach is told what Short does.
- `smoke.js` holds both blocks against their short length, also when set to Long (`steers`).

## v4.17 — A Moves tab to take in at a glance

The cache is `tumble-trainer-v4.17.0`; no data-schema change. Approved by Matthew on 2026-12-27 (his to-do 065f).

- **One line a move** (`renderMoveRow`): its name, its dose, and what is not as usual: a heart other than 3, or Off in place of the dose.
  A tap opens the rest, the next one closes it (`ui.openMoves`, by name, until the app is loaded again).
- **Five hearts and Always, each to tap** (`setMoveEnjoyment`), in place of one button that stepped through them. What is stored is the same.
- **Add move is a button at the top**, no longer a form below all the moves. The form keeps what is typed in it while closed.
- The nine lines of help are gone, and nothing to press there is under 44 px high.
- `smoke.js` opens and closes a row and the form, taps each heart (`addForm`), and holds every row, opened, to the width of the phone.

## v4.17.1 — An emptied form is nothing unsaved

The cache is `tumble-trainer-v4.17.1`; no data-schema change. Found by a check of the Moves tab.

- **A box of the add-a-move form that is put back as it was no longer counts as unsaved** (`keepAddMoveBox`). A letter typed and erased, or a tag
  ticked and unticked, was kept as an entry of the form. From then on Home asked "Leave? What you have not saved is lost." and a new release did
  not start by itself, until a move was added or the app loaded again. Since v4.17 the form may be closed, so nothing on screen said why.
- `smoke.js` puts a name, a number, a list and a tag back as they were (`addForm`).

## v4.17.2 — The dot on Harder starts anew after a step back

The cache is `tumble-trainer-v4.17.2`; no data-schema change. From the Menu of `GO.md`.

- **The dot on ▲ (done 4 times at this dose) counts since the move was last planned at another dose** (`progressionReady`). It counted every time
  the dose was ever done, so one step back from a dose that was too hard, the dot said at once to go up again.
- A session at the other dose counts as one there, ticked or not. A dose of the Coach's for one day only is no other step, and a step up and
  back again with no session in between leaves the count as it was.
- `smoke.js` has these cases (`steers`).

## v4.18 — Any tick on the Daily tab counts, and the Coach sees the doses

The cache is `tumble-trainer-v4.18.0`; no data-schema change. Both were questions to Matthew, answered yes on 2026-12-27 (his to-dos 7835, fcf8).

- **A day with only the Daily tab's warm-up or cool-down ticked is a Daily day** (`logDailyPractice`). Only a tick on the practice itself counted, so
  such a day was missing from the count in Settings and the Coach was told it was a rest day. The entry now lists the whole tab.
- **What stands in the gym session logged that day is left out of it:** both tabs share the tick of a card they both show, so a gym
  warm-up makes no Daily day. With no main move begun there is no gym session, and a shared card ticked there counts for the Daily tab.
- **The Coach is told the dose each move of a past day was done at** (`coachWorkoutHistoryContext`), warm-up modules left out, as they have none.
- Both logs name their cards through `loggedWarmup` and `loggedMove`. `smoke.js` has the check (`dailyDay`), and `dayEnded` holds the whole tab
  against the log.

## v4.18.1 — A deleted move takes its change for today along

The cache is `tumble-trainer-v4.18.1`; no data-schema change. Found by a check of the Moves tab.

- **What the Coach changed for today of a move goes when the move is deleted on the Moves tab (`forgetMove`) or taken out in the raw editor
  (`adoptRoutine`).** Only the Coach's own deletions did so (v4.15.9). "Coach tweaks active today" stayed on for a move that was gone, the
  session was logged as changed by the Coach, so that it counted for no offer of a move more or fewer, and a new move of that name got the old dose.
- `smoke.js` deletes such a move in both ways (`todayDeleted`).

## v4.18.2 — OpenAI keeps no copy of the talk with the Coach

The cache is `tumble-trainer-v4.18.2`; no data-schema change. Found by a security check.

- **Each question goes out with `store: false`** (`coachFetch`). Without it OpenAI keeps every request for 30 days, to be read in the logs of the
  account, and the athlete profile, the log and the routine are in each one, while Settings says that the chat is not saved. OpenAI's own
  logs against abuse stay, up to 30 days; no request can turn those off.
- With nothing kept there, the model's reasoning comes along encrypted (`include`) and `coachRun` sends all of the output back, as it did before.
- `smoke.js` looks at both (`coachTyping`, `coachAsk`).

## v4.18.3 — Dead lines out of the stylesheet

The cache is `tumble-trainer-v4.18.3`; no data-schema change.
Nothing looks or works otherwise. Out of `styles.css` went what no screen showed any more: the size and the padding of the length
buttons (`.wu-mode`), which `.btn.small` sets after them; the font of the hearts, a line the browser refuses (`inherit` within `font`); the
row layout of the tag boxes in the add-a-move form, which `.field label` overrules; and a few lines that said what already held.

## v4.18.4 — The start from data of version 1 is gone

The cache is `tumble-trainer-v4.18.4`; no data-schema change. Found by a check of what the test never runs.
Nothing looks or works otherwise. `migrateFromV1` read what the first app, one single file, kept under `tumbleTrainer.v1`. No version in this
repo ever wrote that, and this address is younger than version 2, so no phone has it here. Old routines and backups of version 2 load as before.
`smoke.js` now also makes a start fail, and presses both buttons of the page for data that cannot be read.

## v4.18.5 — Fewer steps from old data to new

The cache is `tumble-trainer-v4.18.5`; no data-schema change. Nothing looks or works otherwise.

- **Of the 22 steps that bring an old routine up to date, 15 are left** (3, 4, 6, 8, 11, 12, 14 to 19, 21, 23, 24). Gone are those whose work a later step
  undoes, or that took something from the seed it no longer has: the marks for strain on the joints (9, 10, 13) and the settings that went with them, `location`
  (5), the Shoulders group (7), the texts on the structure before the last one (20, 22), and the rename of the "Feet" group.
- They stand in one list, `MIGRATIONS`, and `updateRoutine` does for all of them what each did for itself: look at the version, copy, stamp the new one.

## v4.18.6 — The look ahead no longer copies the whole history

The cache is `tumble-trainer-v4.18.6`; no data-schema change. Nothing looks or works otherwise. Found by timing taps on a store with one and three
years of made-up sessions.

- **`buildFutureSession` copies the state without the log, the Daily log and the old routines.** It did so for all of them at each drawing of a coming
  session, and only the log is read.
- **`selectMoves` looks for a move in the last six sessions only.** Further back counts the same as never, but a move never done was looked for in the whole log.

## v4.18.7 — The Coach's edits are not forced into a strict form

The cache is `tumble-trainer-v4.18.7`; no data-schema change. Found by holding the request against OpenAI's docs.

- **Each tool goes out with `strict: false`** (`coachFetch`). With nothing said, the Responses API makes a tool strict where it can: every optional
  field is asked for, and an object whose fields are not listed may be closed, so that it can only come back empty. Such are the `patch` of
  `update_move`, `update_module`, `update_module_move` and `update_daily_move`, and the dose of `tweak_today_dose`. What comes back was, and is, checked in
  `applyCoachTool`.
- `smoke.js` looks at it (`coachTyping`).

## v4.18.8 — The Coach's headings and lists are drawn

The cache is `tumble-trainer-v4.18.8`; no data-schema change. Found while looking at every screen with larger text.

- **`coachMarkdown` draws headings, lists and italics.** Only bold, code and paragraphs were, so an answer showed its `###`, `-`, `*` and `---` as
  they were written, and a step under a step stood level with it. A list keeps the numbers the model gave it, and a long item lines up under its
  own first word. Tables and links still show as written. All text is escaped first, as before.
- `smoke.js` looks at it (`coachTyping`).

## v4.18.9 — No tool of the Coach's twice

The cache is `tumble-trainer-v4.18.9`; no data-schema change. The Coach can change all it could before.

- **`add_daily_move`, `update_daily_move` and `delete_daily_move` are gone.** They were the `..._module_move` tools with the block `daily`, and went
  along with each question all the same. What only they said, that doses on the Daily tab stay light, now stands in the shape of a module move
  (`COACH_MODULE_MOVE_SCHEMA`, one for the three blocks).
- `smoke.js` looks whether each tool the Coach is told of or offered is one the app knows (`coachTold`).

## v4.18.10 — Small text that can be read

The cache is `tumble-trainer-v4.18.10`; no data-schema change. Only colours in `styles.css`: nothing moves or changes size. Found by measuring the
contrast of all text on ten screens; 4.5 : 1 is what small text needs.

- **The goal tags** stood in their own colour on a tint of it, 2.7 to 4.4 : 1. Their letters are now that colour with 40 % white, and the small tags
  are no longer faded. The same for the Superset label, the scores on the Moves tab and the rest clock.
- **A completed card** is faded to 80 %, not 60: the doses in a superset and "next time" on it went from 3.0 to 4.2 : 1. It is still dimmer than one to do.
- The hints in empty boxes have the app's grey (`--muted`), not the browser's. Hearts not given can be seen (1.7, now 3.3 : 1).

## v4.18.11 — One save a tick

The cache is `tumble-trainer-v4.18.11`; no data-schema change. Nothing looks or works differently.

- **A tick saves once.** It was saved as tapped, and again with the card as `syncDone` keeps it, and each save writes everything: all sessions, and up to
  ten old routines. `render(true)` now saves both at once. In a browser at a quarter of the PC's speed the two saves took 26 of the 70 ms of a tick with a full
  routine history and no session yet, 47 of 87 with 70 sessions, 100 of 152 with 300; the one takes about half of that.
- `smoke.js` looks after every random click whether the state is stored as it is, and that a tick, a set or a round saves once.

## v4.19 — Six things Matthew said yes to

The cache is `tumble-trainer-v4.19.0`; data schema 25. Each was asked with its mend ready; he answered all six on 2026-12-28.

- **Skip keeps five more warm-up moves out** (1e8f). Jumping jacks, skipping, the weight-bearing wrist rocks, leg lifts and the curl + leg lift combo had
  no `loads`, so no dial saw them. They have now, and `migrateRoutineV25` gives them to his routine, never over loads that are there. With shins, knee
  or foot at Skip no pulse raiser takes the place of the two jumps, and Upper loses them too. Light and Good change nothing.
- **Harder goes on where a move ended** (2e51). A weight rises 40 times (`WEIGHT_TIERS`), not 4, so its line says "Step 16", without "of". Any other move on its last
  step gets the button **Find a harder move**, which asks the Coach (`coachHarderMove`). A button that does nothing is dim. The Moves tab shows the dose of the step he is on.
  Every step there was is the same step still.
- **The Daily tab changes from one rest day to the next** (f0d7). What takes turns there moved on only after a gym session. `dailyRotationIndex` also counts the
  Daily days since the last one. The Gym tab goes on as it did, so a warm-up card can have other moves on each tab: ticked on one, it has the moves done there on both (`syncDone`).
- **The Coach runs on `gpt-6.2-sol`** (8a85), some 6 to 10 cents a question for 14 to 30. That model charges the field `instructions` in full in every round, so what the
  Coach is told goes in a first `developer` message, which is read again at a twentieth of the price.
- **Settings has 56 words for 355** (de6b). The help texts and the list of what is always covered are gone. Coach, Backup, Routine history and Routine editor are rows that open
  (`renderFold`), each with how it stands. The number beside a slider goes along with the finger, behind the dots too (`showSliderValue`); what it sets waits until the finger lifts.
- **`REDESIGN.md` is gone** (5ea4). Where a section above names it: `git show 9ec760c:REDESIGN.md`.
- `smoke.js` looks at the first five (`steers`, `coachButtons`, `wrongNumbers`, `settingsBoxes`, and its stand-in for OpenAI).

## v4.19.1 — The Daily tab does not repeat after a gym day

The cache is `tumble-trainer-v4.19.1`; no data-schema change. Two faults found by going over v4.19 once more.

- **Each Daily day has another turn than the one before.** `dailyRotationIndex` added the sessions so far to the Daily days since the last one, so the last
  rest day before a gym day and the first after it were alike: with two rest days and a gym day in turns, 18 of 38 Daily days were the same as the one
  before. Now it counts the days done on the Daily tab and nothing else. A day on which nothing was done there takes no turn, as before.
- **A weight or an amount that rises in fractions shows no long tail.** With a rise of 2.2 lb a card said "60.400000000000006 lb"; since v4.19 a weight rises often enough to get
  there. `tidy` rounds each step of a ladder. The seed has no fractions, its ladders are the same.
- `smoke.js` looks at both (`steers`, `wrongNumbers`).

## v4.19.2 — What is done on one tab is done so on the other

The cache is `tumble-trainer-v4.19.2`; no data-schema change. Two faults of v4.19, where the two tabs got turns of their own.

- **A completed warm-up card has one dose on both tabs.** When it came to the second tab only later (the Daily tab set from Short to Long), after a tap on
  Harder, it stood there at the new dose: 11 reps, where 10 were done. `syncDone` now takes the dose along with the moves.
- **A stretch that takes turns, done on one tab, is the one the other shows.** With the straddle done at the gym the Daily tab could ask for the pigeon stretch as
  well, or the other way round; before v4.19 both had the same one. `moduleMoves` counts what is done on either tab.
- `smoke.js` looks at both (`steers`).

## v4.19.3 — One full stop after OpenAI's own words

The cache is `tumble-trainer-v4.19.3`; no data-schema change.

- **When OpenAI refuses a question, its reason ends in one full stop.** Its sentences bring their own, and `coachErrorText` put another behind it: "No credit left..".
- `smoke.js` now makes each way a question can fail happen (`coachFails`), and takes moves out of today and puts them in again (`todayTweaks`). Nothing else was found.

## v4.20 — A move with a bar says what goes on each side

The cache is `tumble-trainer-v4.20.0`; the data version is 26. His to-do e31a.

- **The dose on the card ends in the plates per side**: "3 × 10 reps @ 135 lb (45/side)", or "(empty bar)". It is (weight - 45) / 2: the weight in the app is the
  whole of it, the bar included. It goes by the dose the card shows, so with Harder, and with a dose of the Coach's for today, it goes along (`perSide`).
- **A move has a bar when it says so**, in a new field `bar`, its weight in lb. The seed's Hex bar deadlift and Overhead press have one. `migrateRoutineV26` gives it to those two, and to
  moves of his own at 45 lb or more with barbell, hex bar, trap bar or EZ bar in the name.
- **The Moves tab has a tick "45 lb bar"** in the opened row of each move with a weight. The Coach can set the field too, also to another weight.
- `smoke.js` looks at it (`perSide`, `barTick`).

## v4.21 — The Coach is Claude on his PC, else OpenAI

The cache is `tumble-trainer-v4.21.0`; no data-schema change. His to-do b39a, as his Meal Planner does it.

- **Each question goes to Claude on the PC first**, on his plan, over Tailscale. It is the server his Meal Planner already runs (`/ask` on port 8445), which answers any page of
  this address: no new program, nothing to switch on. It keeps nothing, so the whole chat goes along each time (`coachPcFetch`).
- **OpenAI answers when the PC does not**: off, no Tailscale, busy, no time left on the plan, or silent for two and a half minutes. It gets the question from the start, and one grey
  line under the question says so ("PC not reached: OpenAI answers"), once a chat.
- **Its edits are staged like OpenAI's**, through the same checks, with one more try after a wrong one. It gives them in the same answer as its words, so there is no second round.
- **The Coach opens without a key.** The page "Set up the Coach" is gone; with neither a PC nor a key the question goes back into its box, with "Add key" beside the reason.
- `smoke.js` looks at it (`coachPc`), with a stand-in for the PC: no test reaches the real one.

## v4.21.1 — The Coach knows where things are on the screen

The cache is `tumble-trainer-v4.21.1`; the data version is 27.

- **Asked where something is, the Coach went by the screen as it was before v4.14 and v4.17**: an "Adjust-session panel", a heart that cycles, and no way to get an old routine back or
  to see the next session. Asked for twelve things by the real Claude, it had about four right. Its instructions now have a short list of what stands where (`COACH_SCREEN`), and it has all twelve.
- **The text on how sessions are made (`structure`) no longer speaks of that panel, that heart or the superset bias**, which has no control. It is in the routine of each install, so
  `migrateRoutineV27` brings it; it is the old V24 step, which did the same and is out.
- **A change for today only no longer says "your routine is updated"** when applied, but "Applied, for today only. (Undo with Clear on the Gym tab.)".
- `smoke.js` looks at it (`coachTold`): each label the Coach is told of in double quotes is read on some tab.

## v4.21.2 — The right reason when the PC has no Claude

The cache is `tumble-trainer-v4.21.2`; no data-schema change.

- **"PC not reached" stood there also when the PC had answered**, but has no Claude or refuses the caller. Now the line gives that reason ("No Claude on the PC: OpenAI answers").
- `smoke.js` looks at it (`coachPc`), and that markup in what the Coach says or proposes stays text on every tab (`coachMarkup`).

## v4.21.3 — The number of moves keeps to the range of its slider

The cache is `tumble-trainer-v4.21.3`; no data-schema change.

- **A range of the moves slider set in the routine editor (`structure.sliders.moves`) held for the slider only.** The number itself was kept within 3 to 15: with a range up to 20, 18 fell
  back to 15 at the next start; with one of 4 to 9 the slider said 9 and the session had 10. `normalizeState` now goes by the range of the routine, also after a save in the editor and a roll back.
- `smoke.js` looks at it (`oldInstalls`).

## v4.21.4 — A new move needs a goal score, and a roll back brings every step back

The cache is `tumble-trainer-v4.21.4`; no data-schema change.

- **A move could be added with all its goal scores at 0, and then no session ever picked it**, with nothing to say so. Add move now asks: "Score at least one goal.", and keeps what
  was typed. The Coach is refused such a move too, but for one on Always, which needs no score.
- **A roll back lost the ladder step** of a move that was renamed and later given a dose (6 steps up came back as step 1), and of one whose ladder an edit in the routine editor had
  cut short. The steps in the history went by a name the move no longer had, and those the editor lowered were not kept at all. Both are in `adoptRoutine` now.
- **Two saves that failed on a full store said nothing**: the athlete profile, as nothing was drawn after it (`showSaveError`), and the OpenAI key, which was gone from its box
  too. Now the key stays there, with the reason under it.
- `smoke.js` looks at all of it (`addForm`, `stepsBack`, `storageFull`).

## v4.22 — The app as he uses it

The cache is `tumble-trainer-v4.22.0`; the data version is 28. His to-do e92b: how he uses the app, "consider design implications".

- **A warm-up card can be switched off**: the Moves tab lists them under "Warm-up", each with "On" in its opened row (`disabled` on the module, as on a move). Off is off in every
  length, pinned or not, on the Gym and the Daily tab. "Hips & knees" and "Thoracic", which he skips, are off from the start (`migrateRoutineV28`).
- **No core activation before core work**: with a core move among the main moves of the day, the gym warm-up leaves that card out (`isCoreWork`). With the seed's moves that is every session;
  one already ticked stays.
- **The Daily tab is out of the tab bar.** It is a button behind the dots of the Gym tab; Gym leads back. Nothing of it changed, nor of its log.
- **Out, as he never touched them: Energy, "Class within 24 h" and the session intent**, controls and planner both. A shorter day is the number of moves and the length buttons; a day off
  the legs is the gauges. The dots carry no number any more, as nothing behind them is for today only.
- **"Gymnastics this week" is a tick** in place of a slider from 0 to 2. Two classes count as one.
- The Coach is told all of it: what stands where, that a module can be switched off (`update_module`), and why core activation is not there.
- `smoke.js` looks at the switch (`controls`) and, after every click, that no card that is off and no core activation before core work is in the warm-up (`broken`).

## v4.22.1 — The dots stand above what they open

The cache is `tumble-trainer-v4.22.1`; no data-schema change. His to-do c25a.

- **The three dots left the header for the end of the row of gauges**, after "Wrist", on the Gym and the Daily tab: what they open comes right under them. In the header the gauges
  stood between the two. A press no longer takes the page to its top, as the dots are there already.
- The Coach is told the new place (`COACH_SCREEN`).

## v4.22.2 — The rest clock goes on when the phone's clock is set back

The cache is `tumble-trainer-v4.22.2`; no data-schema change.

- **With the phone's clock set back during a rest, the rest clock stood at 0:00** for as long as the clock had gone back. It went by the time of day alone; now also by the page's own
  clock, which nobody can set (`restElapsed`). Starting the app anew after such a change begins the rest anew.
- Left: a clock set forward ends the rest early. To the page that looks the same as a phone that slept, and then the time did pass.
- A change of the time zone, or to summer time, never touched it.
- `smoke.js` looks at it (`controls`).

## v4.22.3 — What changes under a half-done edit

The cache is `tumble-trainer-v4.22.3`; no data-schema change. Three of four finds of Codex's look through the app for two open copies; the first two need no second copy.

- **A move renamed by the Coach while an edit stood in the routine editor was there twice after Save**: the merge goes by names. The text he began from and the one he typed now get
  the names the routine has by then (`namedAsNow`), also after a roll back of a rename.
- **A tag the Coach proposed, and he made himself before Apply, was there twice**, the second with a slider that did nothing: it got another id, and the edits after it went to his. A new
  tag, family or goal now keeps the id it was staged with. Is that taken, it is left out, which Apply says, and the edits after it go by his.
- **A half-typed athlete profile went out of its box** when another open copy saved something. It stays there now (`ui.profileDraft`), as in the other boxes.
- **A tap on a set dot that does nothing** (the first of two done) took a move out of the superset it was begun in, unsaved and unseen until the next tap. Now it changes nothing. Found by
  `smoke.js` with another seed (1 day, seed 2).
- Left: two copies that save within some 20 ms of each other, where the later one undoes the earlier. No hand is that fast.
- `smoke.js` looks at all three (`editorRenamed`, `madeMeanwhile`, `twoCopies`).

## v4.22.4 — Numbers that said two things

The cache is `tumble-trainer-v4.22.4`; no data-schema change. Three finds of Codex's look through the app for faults of numbers, all three true.

- **In a superset left unfinished, a move with all its sets done was logged as not done.** With moves of 3, 3 and 4 sets and three rounds done, the first two were finished and the log had none:
  the ticks come only with the last round. So the planner took them for not done lately, and the Coach was told so. `loggedMove` now goes by the sets too. Days logged before stay as they are.
- **A goal weight above 10, typed in the routine editor, counted in full while its slider said 10.** It is brought to the slider's range, 0 to 10, on saving and at each start.
- **"Next time" left out the unit when that had changed**: "1 × 5 min, next time 1 × 300" now ends in "sec".
- `smoke.js` looks at all three (`setsLogged`, `wrongNumbers`).

## v4.22.5 — Another ladder does not move the weight

The cache is `tumble-trainer-v4.22.5`; no data-schema change.

- **When the Coach changed only how a move gets harder (its `progression`), the dose he was at jumped**, and the proposal did not say so: he stayed on the step of the same number, which is another
  dose on another ladder. The Hex bar deadlift at 165 lb went to 195 with rises of 20 lb instead of 10, and to 150 with rises of 5. Now he stays at what he does; has the new ladder no such step, he
  goes to the one just under it (`stepUnder`), and the proposal says "3 × 11 @ 165 lb, now 3 × 12 reps @ 155 lb". A roll back brings the old step back.
- The Coach is told so (`COACH_PATCH_NOTE`). A dose it gives still starts the ladder again at step 1.
- Left: the same change typed in the routine editor still leaves the number of the step alone, as a dose typed there does.
- `smoke.js` looks at it (`ladderChanged`).

## v4.22.6 — One frame for every card

The cache is `tumble-trainer-v4.22.6`; no data-schema change. Nothing looks or works differently: some 210 lines less in `app.js`.

- **The three kinds of card (a move, a warm-up group, a superset) had each their own copy of the same frame**, tick and set dots. Now `renderFrame` draws the frame, `renderSetDots` the dots
  and `renderMemberLadders` what opens below a card of several moves. Likewise `renderSlider`, `renderSwitch` and `renderRowTick` for the controls, `changeMove` for a tap in a row of the Moves tab.
- `renderHeader` goes by the tab and the look ahead itself, and no longer wants to be told.

## v4.22.7 — Two controls in line with the others

The cache is `tumble-trainer-v4.22.7`; no data-schema change. Styles only.

- **"Explain" in an opened superset or warm-up card stood 6 px further in** than the Easier and Harder above it. Now they share an edge, as on a card of one move.
- **The ticks "Gymnastics this week" and "Auto superset" stood 9 px short of the right edge** the buttons and numbers around them keep: the box is drawn in the middle of its 44 px. The 44 px stay, for the finger.

## v4.22.8 — A second key press does something

The cache is `tumble-trainer-v4.22.8`; no data-schema change.

- **With the keyboard, on the PC, a control worked once.** An arrow key moved a slider one step, Enter turned a gauge once, Space ticked a card, and the next press did nothing: each of them
  draws the page anew, and the control that had the keyboard was gone with the old one. `render` now gives it back to the same control (`controlKey`).
  On a card that is the control of the same move: with its card gone, no other gets it.
- A box he types in does not get it back: its cursor would jump.
- On the phone nothing looks different: the browser draws a ring round a control only after a key press.
- `smoke.js` looks at it (`keyboard`).

## v4.22.9 — The Coach knows what stays and what is for today

The cache is `tumble-trainer-v4.22.9`; no data-schema change. Only what the Coach is told.

- **Asked whether the number of moves set behind the dots stays, the Coach said "only for today"**: its notes had "Settings has the same controls for good", from the time when some behind the dots
  were for one day. Now they say that both places set the same thing, which stays, and that only the gauges are for one day.
- **It could not see how long the warm-up, the cool-down and the Daily tab are set to be**, though that decides which cards are in them. It is told all three now, and when Auto superset is off.
- The description of `update_module` names `disabled` too.
- `smoke.js` looks at the lengths (`coachTold`).

## v4.22.10 — The last dot taken back

The cache is `tumble-trainer-v4.22.10`; no data-schema change.

- **A card could show all its sets done and no tick.** Done at three sets, then ▼ or Reset to a step of two for next time, then its last dot tapped to take a set back: the card goes back to the
  dose of now, so it showed two of two filled, unticked, and not one dot left to tap. Now it is done, at two sets, and the next tap on the last dot opens it again. A superset likewise.
- `completeFull(only)` does it for that one card, after `syncDone` has dropped the record of the three sets.
- Left as it is: a superset with moves of unequal sets, taken apart half way (Auto superset off, a dial), may leave a move with all its dots and no tick. It is logged as done, and the superset
  is whole again once that is turned back; a tick would part it for the day.
- `smoke.js` looks at it (`takenBack`).

## v4.23 — The wrists are warmed up before a handstand or a bridge

The cache is `tumble-trainer-v4.23.0`; no data-schema change. Matthew's yes of 2027-01-02.

- **The Wrists card came in its turn, whatever followed.** It was pinned on days with a jump only. With the shins or the foot at Skip every other session had handstands, bridge push-ups, shoulder
  taps or an L-sit with no Wrists card before them, and on Short all had.
- Now a main move that bears weight on the hands (wrist load 2 or more, `onHands`) brings the card in. On Standard it takes the place of one of the cards in turn (Shoulders, Ankles, Posture ...), so
  the warm-up is as long as before; on Short it is one card longer. Long had it already.
- Switched off, the Wrists card stays off. The overhead press and the wrist curls (load 1) do not bring it in. The Daily tab is as it was.
- The Coach is told (`coachSystemPrompt`). `smoke.js` has the rule in `broken`.

## v4.23.1 — An empty tick is an outline

The cache is `tumble-trainer-v4.23.1`; no data-schema change, styles only. Matthew's yes of 2027-01-02.

- **The empty ticks were white squares**, the brightest thing on every screen, brighter than the move. Now they are an outline in the grey of the small text, as the empty dots are outlines.
- It holds for every tick: the cards, the dots, the Moves tab and its Add form, Settings. A ticked one is as it was, and nothing moves or changes size when one is ticked.

## v4.24 — Type a move's sets and reps

The cache is `tumble-trainer-v4.24.0`; no data-schema change. Matthew's yes of 2027-01-02.

- **A wrong dose took the Coach, or Delete and the whole form again.** An opened row of the Moves tab now has boxes for sets, amount, unit and weight, in place of the dose at the end of its line
  (`renderDoseBoxes`, `setMoveDose`). Each counts as soon as he leaves it.
- A typed dose is step 1 of Harder, as one from the Coach is. Another unit takes the move's own `progression` out, whose numbers were of the old one. Sets go from 1 to 6, an amount is above 0, an
  empty weight is none; what cannot be a dose goes back to what it was.
- **A new move starts on reps**, not seconds, and the form says beforehand that it needs one goal score.
- **Once added it stands open and in view.** Before, the list stayed where it was, and the move was at the end of its section.
- The Coach knows of the boxes (`COACH_SCREEN`). `smoke.js` looks at them (`doseBoxes`).

## v4.25 — A sore back keeps bridges and the overhead press out

The cache is `tumble-trainer-v4.25.0`; data schema 29. Matthew's yes of 2027-01-02.

- **Bridge push-ups came in with a sore back.** They said they load the lower back 1, the arch hold and arch rocks 2, so the back at Light kept those away and not the bridges: at home they stood in 60
  of 60 sessions. They load it 2 now: out at Light and at Skip.
- **The overhead press said nothing of the back** and came in at Skip. It loads it 1 now: out at Skip, still there at Light.
- At most three moves that load the back by 2 may be in a session, where it was two: else the bridges would have pushed others out on good days. With the back at Light or Skip it stays one.
- With the back at Good the seed's sessions are the same as before. At home with the back at Light and 10 moves a session has one move less.
- `migrateRoutineV29` changes the two moves in a routine that is there already, also when the Coach renamed them, but not where other loads were set.
  `smoke.js` looks at it (`oldInstalls`).

## v4.25.1 — A roll back gives the step back too

The cache is `tumble-trainer-v4.25.1`; no data-schema change.

- **A dose typed on the Moves tab (v4.24), then a roll back of something else, put the move on step 1** of the dose that came back: the deadlift at 3 × 12 @ 145 lb fell to 3 × 10 @ 135. The step
  he left was kept nowhere. Now the newest history entry keeps it (`keepStep`), as it does for a dose of the Coach's. So it does for a move he deleted and added anew under its name.
- **A step climbed on the new dose stayed on the old one.** With a move on step 1, a dose of the Coach's, two taps on ▲ and a roll back: step 3 of the old dose, which he never did. Step 1 is kept as well now.
- It holds also for a move renamed in between, and for one the Coach deleted and added anew in one go. `smoke.js` looks at all six ways (`doseUndone`).

## v4.25.2 — A step stays with its dose, whoever changed the dose

The cache is `tumble-trainer-v4.25.2`; no data-schema change.

- **A dose changed in the routine editor, two taps on ▲, a roll back:** the deadlift stood at 145 lb, step 3 of the old dose, where it had been on step 1 at 135. The history kept a step only when its
  number changed, and the editor leaves the number alone. The same after a roll back that was itself rolled back, with ▲ tapped in between.
- Now `adoptRoutine` keeps the step of each move whose ladder is another, also when the number is the same. A move whose dose did not change keeps the step he is on, as before.
- **With every move off the Gym tab said "raise a goal weight in Settings"**, which does not help then. It says "all are switched off or kept out" now, and speaks of the goals only when all are at 0.
- `smoke.js` looks at both (`doseUndone`, `noMoves`).
