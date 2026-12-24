/* ============================================================================
 * Tumble Trainer v2 — app.js
 * Dependency-free, offline-first PWA logic.
 *
 * Section map:
 *   1. Constants & tiny helpers
 *   2. State: load / migrate / save / normalize
 *   3. Routine schema validator  (validateRoutine — Phase 3, reused by Phase 5)
 *   4. Session selection  (buildSession + helpers — the Phase 4 hook)
 *   5. Doses & intensity overrides  (Phase 1)
 *   6. Rendering  (Today view, Settings view, header, tabs)
 *   7. Event handling & mutations  (checks, steppers, finish, settings, editor)
 *   8. Import / export / clear / history  (Phase 2 & 3)
 *  10. Heuristics  (Phase 4 — volume nudge, progression hint; skip-swap removed v4.8.1;
 *                   variety guarantee is in section 4's selectVariety)
 *   9. Service worker + init
 *
 * Phase 4 implementers: the two clean seams are
 *   - selectVariety()  — swap in "least-recently-completed" logic from state.log
 *   - validateRoutine() — the routine schema validator
 * Both are exposed on window.TumbleTrainer at the bottom of this file.
 * ==========================================================================*/

'use strict';

/* --- 1. Constants & tiny helpers ----------------------------------------- */

const V1_KEY = 'tumbleTrainer.v1';
const V2_KEY = 'tumbleTrainer.v2';
// v3.9 Coach: the OpenAI API key lives in its OWN localStorage slot — NEVER inside
// `state` — so export/import backups never carry the secret off-device.
const OPENAI_KEY = 'tumbleTrainer.openaiKey';
const OPENAI_MODEL = 'gpt-5.6-sol';             // gpt-5.x: no `temperature`; tools+reasoning need /v1/responses
const OPENAI_REASONING_EFFORT = 'medium';
const COACH_TIMEOUT_MS = 300000;                // no answer by then: the connection is dead
const COACH_MAX_ITERS = 6;                      // agentic loop cap (tool round-trips per send)

// Seeded athlete profile — editable in Settings (state.settings.coachProfile).
const DEFAULT_COACH_PROFILE =
  '34M, child gymnast, getting back into it as an adult.\n\n' +
  'Current moves: Backtuck, Backhandspring, Roundoff, Front handspring, ' +
  'Handstand w/ walk, Bridge, Rolls, Frontflip (off springboard)';

// colorId palette (mirrors styles.css c-* classes) — add_goal picks the first unused one.
const GOAL_COLORS = ['purple', 'teal', 'coral', 'pink', 'gray', 'green', 'amber', 'blue', 'slate', 'orange', 'lime'];

// Amount units the app understands. "sec/side" behaves like "sec".
const UNITS = ['sec', 'sec/side', 'reps', 'reps/side', 'min', 'steps'];

// Fallback slider ranges if the routine omits structure.sliders (v3.0: one
// unified "moves" slider replaces the four per-block sliders).
const DEFAULT_RANGES = { moves: [3, 15] };   // v4.4: the `cool` slider retired for cooldownMode

// v1 category id -> new goal id(s), for migrating LLM-added / hand-edited moves
// that don't match a seed move by name (Feature A migration, step 2).
const CATEGORY_TO_GOALS = {
  gen: ['core'], flip: ['flip'], aerial: ['aerial'], str: ['str'], health: ['recovery']
};

// Generic tab registry. Later phases just push more entries.
const TABS = [
  { id: 'today', label: 'Gym' },
  { id: 'daily', label: 'Daily' },    // warm-up + cool-down + the daily jumping stim
  { id: 'moves', label: 'Moves' },    // browse / add / delete the moves the generator picks from
  { id: 'coach', label: 'Coach' },    // v3.9: LLM chat that answers questions + stages routine edits
  { id: 'settings', label: 'Settings' }
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const deepClone = (o) => JSON.parse(JSON.stringify(o));

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* --- 2. State ------------------------------------------------------------- */

// Runtime globals (module-scoped). ui.* is in-memory only (not persisted).
let state = null;
let SEED_ROUTINE = null;
let renderedExercises = [];       // flat list built each render; handlers index into it
let renderedSuggestions = [];     // Phase 4 suggestion banners built each render; handlers index into it
let renderedMoves = [];           // Move-viewer rows built each render; mv handlers index into it
// v3.1 day preview: how many sessions ahead the Today view is peeking. TRANSIENT —
// never persisted, never migrated; reset to 0 on day rollover. 0 = today (live, editable).
let previewOffset = 0;
const PREVIEW_MAX = 13;            // cap: peek up to ~2 weeks ahead
function inPreview() { return previewOffset > 0; }
const ui = {
  expanded: new Set(),
  adjustOpen: false,              // v3.4: Gym-tab "Adjust session" panel open/collapsed (transient)
  readinessOpen: false,           // v4.1: Gym-tab "Readiness check-in" panel open/collapsed (transient)
  scroll: {},                     // v4.13.19: how far down each tab was when he left it (setView)
  // v3.9 Coach: ALL transient / in-memory. messages = [{ role:'user'|'assistant', text }]
  // (ephemeral chat — never persisted, resets on reload). pending = a staged changeset
  // awaiting the user's Apply/Discard. busy = a request is in flight. error = last error.
  coach: { messages: [], busy: false, pending: null, error: null, draft: '' },   // draft: what is typed in its box
  // The add-a-move form: what is typed and ticked in it, by box (boxKey), and why it was refused.
  newMove: { boxes: {}, errors: [] },
  // Typed in Settings and not saved yet: the key, and the routine as { base: the one it was typed on, text, scroll, errors }.
  keyDraft: '',
  routineDraft: null
};

// v3.7: default tag-priority map for a routine — every non-auto tag starts at 3
// ("No effect"). Auto (day) tags are never included. Pure.
function defaultTagPriority(routine) {
  const tp = {};
  ((routine && routine.tags) || []).forEach((t) => { if (t && t.id && !t.auto) tp[t.id] = 3; });
  return tp;
}

// v4.1 (Phase 3): per-session readiness check-in. NOT part of settings or the routine
// (no schema bump) — a transient body-state the generator reads as *state* (deterministic,
// no RNG/Date). Allowed values per region; unknown → the region's default. Pure.
// v4.6: every body region is a 3-level session DIAL — good / light / skip ("go normal",
// "go light on this region today", "skip loading this region today"). These are today's
// dials, NOT injuries or chronic conditions.
const READINESS_LEVELS = {
  shins: ['good', 'light', 'skip'],
  knee: ['good', 'light', 'skip'],
  foot: ['good', 'light', 'skip'],
  back: ['good', 'light', 'skip'],
  wrist: ['good', 'light', 'skip'],
  energy: ['low', 'normal', 'high']
};
// The all-good default readiness object. Used by freshState, normalizeState, the
// clear-on-finish reset, the Reset button, and future-preview neutralization. Pure.
function defaultReadiness() {
  return { shins: 'good', knee: 'good', foot: 'good', back: 'good', wrist: 'good', energy: 'normal', classSoon: false };
}
// Repair a stored/loaded readiness object: each region snaps to a known value (else its
// default), classSoon coerces to a strict boolean. Pure — returns a fresh object.
// v4.6: migrate legacy shapes first — the old `arms` key maps to `wrist`, and the old
// values caution→light, stop→skip, sensitive→light snap into the unified 3-level scale.
function normalizeReadiness(r) {
  const out = defaultReadiness();
  if (!r || typeof r !== 'object') return out;
  const LEGACY_VAL = { caution: 'light', stop: 'skip', sensitive: 'light' };
  const src = Object.assign({}, r);
  if (src.wrist == null && src.arms != null) src.wrist = src.arms;   // arms → wrist
  Object.keys(READINESS_LEVELS).forEach((k) => {
    let v = src[k];
    if (k !== 'energy' && LEGACY_VAL[v]) v = LEGACY_VAL[v];
    if (READINESS_LEVELS[k].indexOf(v) >= 0) out[k] = v;
  });
  out.classSoon = r.classSoon === true;
  return out;
}
// True when a readiness object is indistinguishable from the all-good default. Pure.
function readinessIsDefault(r) {
  const d = defaultReadiness();
  const n = normalizeReadiness(r);
  return Object.keys(d).every((k) => n[k] === d[k]);
}
// v4.8.8: repair a stored sessionTweaks object (today-only coach session edits). Anything not
// matching the shape → null; a stamp for a different session → null (the tweaks are keyed to the
// session they were staged against). drops/adds coerce to string arrays; doses to an object of
// valid-looking { sets, amount, unit, weight? } entries. NOT schema-versioned — repaired on every
// load like readiness. Pure — returns a fresh object or null.
function normalizeSessionTweaks(tw, session) {
  if (!tw || typeof tw !== 'object' || Array.isArray(tw)) return null;
  if (tw.session !== session) return null;
  const strs = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : []);
  const doses = {};
  const src = (tw.doses && typeof tw.doses === 'object' && !Array.isArray(tw.doses)) ? tw.doses : {};
  Object.keys(src).forEach((name) => {
    const d = src[name];
    if (!d || typeof d !== 'object') return;
    if (typeof d.sets !== 'number' || typeof d.amount !== 'number' || typeof d.unit !== 'string') return;
    const out = { sets: d.sets, amount: d.amount, unit: d.unit };
    if (typeof d.weight === 'number' && isFinite(d.weight)) out.weight = d.weight;
    doses[name] = out;
  });
  return { session: session, drops: strs(tw.drops), adds: strs(tw.adds), doses: doses };
}

function emptyDone() { return { gym: [], daily: [] }; }
// v4.11: repair a stored doneToday. Keeps only entries with a block, a key and moves that carry a
// dose. Repaired on every load, not schema-versioned. Pure.
function normalizeDone(d) {
  const out = emptyDone();
  Object.keys(out).forEach((tab) => {
    if (!d || !Array.isArray(d[tab])) return;
    out[tab] = d[tab].filter((e) => e && typeof e.block === 'string' && typeof e.key === 'string' &&
      Array.isArray(e.moves) && e.moves.length && e.moves.every((m) => m && m.name && m.dose) &&
      (e.block !== 'main' || e.key === e.moves[0].name));
  });
  return out;
}

function freshState(routine) {
  return {
    version: 2,
    session: 1,                   // Session 1 = Day A (A on odd sessions)
    view: 'today',
    // v3.0: ONE "moves" slider = total goal-weighted moves per session; the four
    // per-block sliders (skill/core/wts/mach) collapsed into it. Default 10.
    // v3.7: tagPriority maps each non-auto routine tag id → integer 1–5 (default 3);
    // 1 hard-avoids, 3 is neutral. Auto (day) tags never appear here. See selectMoves.
    // v3.5/v3.7: supersetBias 0–30 nudges the generator toward moves that pair into
    // supersets (default 5; 0 = old behavior). See selectMoves.
    // v4.0: weeklyClasses (0|1|2, default 1) = gymnastics classes expected this week; scales the impact budget.
    // v4.3: warmupMode (short|standard|long, default standard) drives buildWarmup's length. Toggled on the warm-up block header.
    // v4.4: cooldownMode (short|standard|long, default standard; reuses WARMUP_MODES) drives buildCooldown's length; the old `cool` slider retired.
    // v4.5: dailyMode (short|standard|long, default standard; reuses WARMUP_MODES) drives buildDaily's length. Toggled on the Daily-tab practice block header.
    // v4.7: atGym (default true) is the "At gym / At home" location toggle. true = gym-only
    // (equipment) moves stay in the pool; false = they are hard-excluded. Replaces the gym-only
    // priority slider — see tagEffectivePriority.
    settings: { moves: 10, cooldownMode: 'standard', dailyMode: 'standard', supersetBias: 0, weeklyClasses: 1, warmupMode: 'standard', atGym: true, tagPriority: defaultTagPriority(routine), coachProfile: DEFAULT_COACH_PROFILE },
    checks: {},                   // { [exerciseName]: true } — cleared on finish
    collapsed: {},                // v3.6: { [blockKey]: true } — collapsed session blocks; cleared on finish
    intensity: {},                // { [exerciseName]: { level } } — ladder index; survives sessions
    setsDone: {},                 // Feature E: { [exerciseName]: int } — per-session, cleared on finish
    rest: { name: null, startedAt: null }, // Feature E: single global rest clock
    routine: routine,
    routineHistory: [],           // [{ timestamp, routine, tagPriority }] most-recent first, max 10
    log: [],                      // Phase 2 session log
    dailyLog: [],                 // v4.8.9 daily-practice history, recorded at the calendar-day rollover
    lastFinished: null,
    dismissed: {},                // Phase 4: { [suggestionKey]: sessionIndexWhenDismissed }
    autoSuperset: true,           // v2.5: group same-location skill/core moves into supersets (default ON)
    // v4.8.1: local calendar day "YYYY-MM-DD" the persisted per-day state belongs to. null =
    // never stamped (first run / fresh state); rolloverNewDay() stamps it and resets on a new day.
    dayStamp: null,
    // v4.8.8: today-only coach edits to the generated session (drops/adds/dose overrides keyed to
    // the current session index); never touch the routine/pool; cleared on finish / new day. null = none.
    sessionTweaks: null,
    // v4.11: the cards completed today, per tab, as they were when completed (see syncDone). The
    // planner keeps them whatever changes later in the day; cleared on finish / new day.
    doneToday: emptyDone(),
    // v4.1 (Phase 3): per-session readiness + intent (cleared on finish). Not in settings /
    // routine — a transient body-state the generator filters/budgets against. See selectMoves.
    sessionIntent: 'default',     // 'default'|'gym-prep'|'recovery'|'low-impact'|'short'|'upper'
    readiness: defaultReadiness(),
    deletedMoves: []              // Move viewer tombstones — deleted moves never return via a seed migration
  };
}

// One-time v1 -> v2 migration: carry session index, slider settings, aerial goal.
function migrateFromV1(v1, routine) {
  const s = freshState(routine);
  if (v1 && typeof v1.session === 'number') s.session = v1.session;
  if (v1 && typeof v1.cool === 'number') s.settings.cool = v1.cool;
  // v3.0: collapse the old per-block counts into ONE "moves" total. v1 skill/core
  // were VARIETY counts, so add 2 apiece (matching the historic +2 TOTAL rule).
  const skill = (v1 && typeof v1.skill === 'number') ? v1.skill + 2 : 4;
  const core = (v1 && typeof v1.core === 'number') ? v1.core + 2 : 4;
  const wts = (v1 && typeof v1.wts === 'number') ? v1.wts : 2;
  const mach = (v1 && typeof v1.mach === 'number') ? v1.mach : 1;
  s.settings.moves = clamp(skill + core + wts + mach, 3, 15);
  if (v1 && v1.aerial === true) {
    const a = (s.routine.goals || []).find((g) => g && g.id === 'aerial');
    if (a) a.weight = 10;                 // v3.0: aerial is a weighted training goal
  }
  return s;
}

// Detect a pre-v2.3 routine (v1 goals/categories/category tags).
function isLegacyRoutine(routine) {
  if (!routine || typeof routine !== 'object') return false;
  if (routine.version == null || routine.version < 2) return true;
  if ('categories' in routine) return true;
  const goals = routine.goals;
  if (Array.isArray(goals) && goals.length && goals[0] && goals[0].id == null) return true; // old goals had no id
  return collectPools(routine).some((pool) => pool.some((ex) => ex && 'category' in ex));
}

// Feature A migration, step 1/2: retag one move by name-match against the new
// seed, else map its old category (+ aerialAlt/aerialOnly) to goal ids.
function migrateMove(ex, seedMap) {
  if (!ex || typeof ex !== 'object') return;
  const seedEx = ex.name && seedMap[ex.name];
  if (seedEx) {
    if (seedEx.progression) ex.progression = deepClone(seedEx.progression);
    if (typeof seedEx.rest === 'number') ex.rest = seedEx.rest;
    if (seedEx.group) ex.group = seedEx.group;
  }
  if (seedEx && Array.isArray(seedEx.goals)) {
    ex.goals = seedEx.goals.slice();
  } else if (!Array.isArray(ex.goals)) {
    let goals;
    if (ex.aerialOnly) {
      goals = ['aerial'];
    } else {
      goals = (CATEGORY_TO_GOALS[ex.category] || ['core']).slice();
      if (ex.aerialAlt && ex.aerialAlt.category) {
        (CATEGORY_TO_GOALS[ex.aerialAlt.category] || []).forEach((id) => {
          if (!goals.includes(id)) goals.push(id);
        });
      }
    }
    ex.goals = goals;
  }
  delete ex.category;
  delete ex.aerialOnly;
  delete ex.aerialAlt;
}

// Feature A migration, step 3: rebuild routine.goals from the seed, carrying
// over active flags matched by name plus the old settings.aerial flag.
function buildMigratedGoals(seed, oldGoals, oldSettings) {
  const base = deepClone((seed && seed.goals) || []);
  const oldByName = {};
  (oldGoals || []).forEach((g) => { if (g && g.name) oldByName[g.name] = g; });
  base.forEach((g) => {
    const og = oldByName[g.name];
    if (og && typeof og.active === 'boolean') g.active = og.active;
  });
  if (oldSettings && oldSettings.aerial === true) {
    const a = base.find((g) => g.id === 'aerial');
    if (a) a.active = true;
  }
  return base;
}

/*
 * Feature A migration (pure, exported for the smoke test). Converts a pre-v2.3
 * routine (categories + category/aerialOnly/aerialAlt tags) into the unified
 * goal-tag schema, using `seed` as the source of truth for goals and for
 * retagging known moves by name. Returns a new routine object.
 */
function migrateRoutine(routine, seed, oldSettings) {
  if (!routine || typeof routine !== 'object') return routine;
  if (!isLegacyRoutine(routine)) return routine;
  const r = deepClone(routine);
  const seedMap = {};
  collectPools(seed).forEach((pool) => pool.forEach((ex) => {
    if (ex && ex.name) seedMap[ex.name] = ex;
  }));
  collectPools(r).forEach((pool) => pool.forEach((ex) => migrateMove(ex, seedMap)));
  r.goals = buildMigratedGoals(seed, routine.goals, oldSettings);
  delete r.categories;
  r.version = 2;
  return r;
}

// Insert a named seed move into a pool if it isn't already present by name.
// blockPath is ['machinesA'] for a flat block or ['skill','varietyPool'] for a
// staple/variety sub-pool.
function insertSeedMove(routine, seed, name, blockPath) {
  if (findExerciseByName(routine, name)) return;
  const seedEx = findExerciseByName(seed, name);
  if (!seedEx) return;
  const b = routine.blocks || (routine.blocks = {});
  let target;
  if (blockPath.length === 2) {
    b[blockPath[0]] = b[blockPath[0]] || {};
    target = b[blockPath[0]][blockPath[1]] = b[blockPath[0]][blockPath[1]] || [];
  } else {
    target = b[blockPath[0]] = b[blockPath[0]] || [];
  }
  target.push(deepClone(seedEx));
}

/*
 * v2.3 -> v2.4 migration (Feature: weights + splits goal). Runs on any stored
 * routine whose version is < 3 — including a v2.3 routine already stamped
 * version 2 — because seed edits alone never reach devices that persist their
 * own routine. Pure; returns a new routine object with version 3.
 *
 * Steps: adopt dose.weight + weightStep progression from the seed by name
 * (keeping any user sets/amount override), add the splits goal + its tags,
 * insert the three new seed moves, adopt the real warm-up block if the device
 * still has the old placeholder, and drop the slow-eccentric calf raise from
 * the machine pools (it lives in the warm-up now).
 */
function migrateRoutineV3(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 3) return routine;
  const r = deepClone(routine);
  const seedMap = {};
  collectPools(seed).forEach((pool) => pool.forEach((ex) => {
    if (ex && ex.name) seedMap[ex.name] = ex;
  }));

  // Moves the seed now loads get the seed's full dose — the v3 seed encodes the
  // user's actual gym numbers, and stored doses on these moves are just stale
  // pre-v3 defaults (in-app progression lives in intensity levels, not here).
  // A dose that already carries a weight was set post-v3; leave it alone.
  collectPools(r).forEach((pool) => pool.forEach((ex) => {
    const seedEx = ex && ex.name && seedMap[ex.name];
    if (!seedEx || !seedEx.dose) return;
    if (typeof seedEx.dose.weight === 'number' && ex.dose && typeof ex.dose.weight !== 'number') {
      ex.dose = deepClone(seedEx.dose);
      if (seedEx.progression) ex.progression = deepClone(seedEx.progression);
    }
  }));

  // Add the splits goal if the device predates it.
  const goals = r.goals || (r.goals = []);
  if (!goals.some((g) => g && g.id === 'splits')) {
    const seedSplits = (seed.goals || []).find((g) => g && g.id === 'splits');
    if (seedSplits) goals.push(deepClone(seedSplits));
  }

  // Retag the two moves the seed now associates with splits (first id drives the
  // card color, so splits leads on the splits routine).
  const tagSplits = (name, first) => {
    const ex = findExerciseByName(r, name);
    if (!ex) return;
    ex.goals = ex.goals || [];
    if (!ex.goals.includes('splits')) { first ? ex.goals.unshift('splits') : ex.goals.push('splits'); }
  };
  tagSplits('Splits routine (incl. sciatic floss)', true);
  tagSplits('Bulgarian split squat', false);

  // Insert the three new seed moves into their pools if absent by name.
  insertSeedMove(r, seed, 'Cossack squat', ['skill', 'varietyPool']);
  insertSeedMove(r, seed, 'Leg extension', ['machinesA']);

  // Adopt the real warm-up block if the device still shows the old placeholder
  // (the pre-v2.3 single-card warmup). A customized new-style warmup (which has
  // the Chin tucks staple) is left untouched.
  const b = r.blocks || (r.blocks = {});
  const warmup = b.warmup;
  const hasNewWarmup = Array.isArray(warmup) && warmup.some((ex) => ex && ex.name === 'Chin tucks');
  if (!hasNewWarmup && (!Array.isArray(warmup) || warmup.length <= 2)) {
    b.warmup = deepClone((seed.blocks && seed.blocks.warmup) || []);
  }

  // The slow-eccentric calf raise moved to the warm-up; drop any stale copy from
  // the machine pools (tolerant of minor naming variants).
  const isSlowCalf = (ex) => {
    const n = (ex && ex.name || '').toLowerCase();
    return n.indexOf('calf raise') !== -1 && n.indexOf('eccentric') !== -1;
  };
  ['machinesA', 'machinesB'].forEach((k) => {
    if (Array.isArray(b[k])) b[k] = b[k].filter((ex) => !isSlowCalf(ex));
  });

  r.version = 3;
  return r;
}

/*
 * v2.4 -> v2.5 migration (dose ranges removed, "Couch stretch" retired). Runs on
 * any stored routine whose version is < 4 — seed edits alone never reach devices
 * that persist their own routine. Pure; returns a new routine object with
 * version 4. Idempotent.
 *
 * Steps: drop the now-gone dose.range band from every move (moves rely on
 * explicit progression.max or the computed default instead); give the L-sit hold
 * an explicit progression preserving its old range ceiling if it lacks one;
 * remove the retired "Couch stretch" from the cooldown block; and adopt the new
 * Auto Superset fields (muscle / location / optional largeEquipment) onto stored
 * skill & core moves from the seed by name.
 */
function migrateRoutineV4(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 4) return routine;
  const r = deepClone(routine);

  // Strip the retired range band from every move in every block.
  collectPools(r).forEach((pool) => pool.forEach((ex) => {
    if (ex && ex.dose && 'range' in ex.dose) delete ex.dose.range;
  }));

  // The L-sit hold used its range as a progression ceiling; adopt the seed's
  // explicit progression so that ceiling survives (only if it lacks one).
  const lsit = findExerciseByName(r, 'L-sit or tuck sit hold');
  if (lsit && (!lsit.progression || typeof lsit.progression.max !== 'number')) {
    const seedLsit = seed && findExerciseByName(seed, 'L-sit or tuck sit hold');
    if (seedLsit && seedLsit.progression) lsit.progression = deepClone(seedLsit.progression);
  }

  // Remove the retired "Couch stretch" from the cooldown block.
  const b = r.blocks || (r.blocks = {});
  if (Array.isArray(b.cooldown)) {
    b.cooldown = b.cooldown.filter((ex) => !(ex && ex.name === 'Couch stretch'));
  }

  // v2.5 Auto Superset: adopt muscle / location (+ optional largeEquipment) onto
  // stored skill & core moves from the seed by name. Only fills fields the stored
  // move is missing, so a user's own value survives; idempotent.
  if (seed && seed.blocks) {
    const sMap = {};
    collectPools(seed).forEach((pool) => pool.forEach((ex) => { if (ex && ex.name) sMap[ex.name] = ex; }));
    ['skill', 'core'].forEach((bk) => {
      const rb = b[bk];
      if (!rb) return;
      [].concat(rb.staples || [], rb.varietyPool || []).forEach((ex) => {
        const s = ex && ex.name && sMap[ex.name];
        if (!s) return;
        if (s.muscle && ex.muscle == null) ex.muscle = s.muscle;
        if (s.location && ex.location == null) ex.location = s.location;
        if (s.largeEquipment && ex.largeEquipment == null) ex.largeEquipment = s.largeEquipment;
      });
    });
  }

  r.version = 4;
  return r;
}

/*
 * v2.5.1 Auto Superset: the "wall" location is merged into "floor" so the three
 * wall-tagged skill/core moves (Handstand wall hold, Wall handstand shoulder
 * taps, Wall-sit hollow press) can superset with floor moves. Over every move in
 * every pool, rewrites location "wall" -> "floor". Idempotent; runs for any
 * routine.version < 5, including a routine already stamped version 4 (which is
 * where the loaded app currently sits, with location "wall" in localStorage).
 */
function migrateRoutineV5(routine) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 5) return routine;
  const r = deepClone(routine);

  collectPools(r).forEach((pool) => pool.forEach((ex) => {
    if (ex && ex.location === 'wall') ex.location = 'floor';
  }));

  r.version = 5;
  return r;
}

/*
 * v2.5 -> v3.0 migration (goal-weighted generator). Runs for any stored routine
 * whose version is < 6. Pure; returns a NEW routine object stamped version 6.
 * Migrates GENERICALLY so user edits survive (the caller falls back to the seed
 * wholesale if this throws — see normalizeState).
 *
 *  - goals: rebuild as four training goals (flip/aerial/core/gym with 0–10
 *    weights) + the six care goals. Old "str" is dropped; "gym" is added.
 *    Training weight = its default (flip 8 / core 6 / gym 5) when the old goal was
 *    active, else 0; aerial stays 0. Care goals keep names/colours.
 *  - blocks: flatten skill/core -> section "floor", weightsA/B -> "weights",
 *    machinesA/B -> "machines" (dedupe by name, prefer the A copy; drop dayLock
 *    when a name appeared in BOTH A and B). Each move's old goal tags become
 *    goalScores (flip->{flip:3}, aerial->{aerial:3}, core->{core:2},
 *    str->{flip:2,gym:1}); care tags (splits/plantar/cubital/posture/sciatic/
 *    recovery) become `care`. A move known to the seed by name adopts the seed's
 *    hand-authored goalScores/care instead (so an untouched routine gets the real
 *    scoring matrix). Empty goalScores -> {gym:1}. `location` is removed.
 *  - structure: one { moves:[3,15], cool:[1,2] } slider set.
 */
const TRAINING_WEIGHT_DEFAULTS = { flip: 8, core: 6, gym: 5, aerial: 0 };
const CARE_GOAL_IDS = ['splits', 'plantar', 'cubital', 'posture', 'sciatic', 'recovery'];
const OLD_TAG_TO_SCORES = {
  flip: { flip: 3 }, aerial: { aerial: 3 }, core: { core: 2 }, str: { flip: 2, gym: 1 }
};

function migrateRoutineV6(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 6) return routine;
  const src = deepClone(routine);

  // Seed lookup by name for adopting hand-authored scores + the canonical goals.
  const seedByName = {};
  collectPools(seed).forEach((pool) => pool.forEach((ex) => {
    if (ex && ex.name) seedByName[ex.name] = ex;
  }));

  // --- goals -------------------------------------------------------------
  const oldById = {};
  (src.goals || []).forEach((g) => { if (g && g.id) oldById[g.id] = g; });
  const goals = deepClone(seed.goals || []).map((g) => {
    const ng = Object.assign({}, g);
    if (ng.kind === 'training') {
      // A goal added since (shins) starts at the seed's weight, as it does in migrateRoutineV12.
      const def = TRAINING_WEIGHT_DEFAULTS[ng.id] != null ? TRAINING_WEIGHT_DEFAULTS[ng.id] : ng.weight;
      const old = oldById[ng.id];
      // Use the goal's default weight (gym 5, flip 8, core 6, aerial 0) unless the
      // old goal was EXPLICITLY inactive. Missing `active` (e.g. goals injected by
      // the v1-legacy migrateRoutine step, which carry no active flag) counts as
      // on, so a legacy routine never migrates to an all-zero (empty) session.
      ng.weight = (old && old.active === false) ? 0 : def;
    }
    return ng;
  });

  // --- moves -------------------------------------------------------------
  const b = src.blocks || {};
  const flatten = (arr) => Array.isArray(arr) ? arr : [];
  const skillMoves = flatten(b.skill && b.skill.staples).concat(flatten(b.skill && b.skill.varietyPool));
  const coreMoves = flatten(b.core && b.core.staples).concat(flatten(b.core && b.core.varietyPool));
  const floorSrc = skillMoves.concat(coreMoves);

  const convert = (ex, section) => {
    const m = deepClone(ex);
    delete m.location;
    delete m.goals;
    const seedEx = seedByName[m.name];
    if (seedEx && seedEx.goalScores) {
      m.goalScores = deepClone(seedEx.goalScores);
      if (seedEx.care) m.care = deepClone(seedEx.care);
    } else {
      const scores = {};
      const care = [];
      (ex.goals || []).forEach((id) => {
        if (OLD_TAG_TO_SCORES[id]) {
          Object.keys(OLD_TAG_TO_SCORES[id]).forEach((gid) => {
            scores[gid] = Math.max(scores[gid] || 0, OLD_TAG_TO_SCORES[id][gid]);
          });
        } else if (CARE_GOAL_IDS.indexOf(id) !== -1) {
          if (care.indexOf(id) === -1) care.push(id);
        }
      });
      if (!Object.keys(scores).length) scores.gym = 1;
      m.goalScores = scores;
      if (care.length) m.care = care;
    }
    m.section = section;
    return m;
  };

  // Dedupe weights/machines by name across A and B and SYNTHESIZE the A/B parity
  // v5 encoded as whole-block alternation (there were no per-move dayLocks there):
  // a move only in the A block gets dayLock "A", only in B gets "B", and a name in
  // BOTH (e.g. Leg curl) gets none (shown every day). A dayLock already on the move
  // wins as-is. Prefers the A copy of a duplicate.
  const dedupe = (aArr, bArr, section) => {
    const out = [];
    const seen = {};
    const bNames = {};
    flatten(bArr).forEach((ex) => { if (ex && ex.name) bNames[ex.name] = true; });
    const aNames = {};
    flatten(aArr).forEach((ex) => { if (ex && ex.name) aNames[ex.name] = true; });
    const take = (arr, day) => flatten(arr).forEach((ex) => {
      if (!ex || !ex.name || seen[ex.name]) return;
      seen[ex.name] = true;
      const m = convert(ex, section);
      if (m.dayLock == null && !(aNames[ex.name] && bNames[ex.name])) m.dayLock = day;
      out.push(m);
    });
    take(aArr, 'A');
    take(bArr, 'B');
    return out;
  };

  const moves = floorSrc.map((ex) => convert(ex, 'floor'))
    .concat(dedupe(b.weightsA, b.weightsB, 'weights'))
    .concat(dedupe(b.machinesA, b.machinesB, 'machines'));

  const blocks = {
    warmup: flatten(b.warmup),
    moves: moves,
    cooldown: flatten(b.cooldown)
  };

  const structure = Object.assign({}, src.structure);
  structure.sliders = { moves: [3, 15], cool: [1, 2] };
  if (seed.structure) {
    if (seed.structure.selection) structure.selection = seed.structure.selection;
    if (seed.structure.notes) structure.notes = deepClone(seed.structure.notes);
  }
  delete structure.varietySlotIndex;

  return { version: 6, goals: goals, blocks: blocks, structure: structure };
}

/*
 * v3.1 -> v3.2 migration: add the "Shoulders" warm-up group (Shoulder lifts +
 * Misc). Runs for any stored routine whose version is < 7 — seed edits alone never
 * reach devices that persist their own routine. Pure; returns a new routine object
 * stamped version 7. Idempotent (adds only the shoulder moves it is missing by
 * name), and places them after the existing "Circles" group to match the seed.
 */
function migrateRoutineV7(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 7) return routine;
  const r = deepClone(routine);
  const b = r.blocks || (r.blocks = {});
  const wu = Array.isArray(b.warmup) ? b.warmup : (b.warmup = []);
  const seedWU = (seed && seed.blocks && seed.blocks.warmup) || [];
  const shoulders = seedWU.filter((ex) => ex && ex.group === 'Shoulders');
  const have = {};
  wu.forEach((ex) => { if (ex && ex.name) have[ex.name] = true; });
  const toAdd = shoulders.filter((ex) => !have[ex.name]).map((ex) => deepClone(ex));
  if (toAdd.length) {
    let at = -1;
    wu.forEach((ex, i) => { if (ex && ex.group === 'Circles') at = i; });
    if (at === -1) wu.push.apply(wu, toAdd);
    else wu.splice.apply(wu, [at + 1, 0].concat(toAdd));
  }
  r.version = 7;
  return r;
}

/*
 * v3.2 -> v3.3 migration: rescale goal scores from the old 0–3 band to the new
 * 0–10 band. Users have not hand-edited scores, so every seed-known move adopts the
 * seed's new goalScores wholesale by name; user-added moves (absent from the seed)
 * keep their own scores. Runs for any stored routine whose version is < 8. Pure;
 * returns a new routine stamped version 8. Idempotent.
 */
function migrateRoutineV8(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 8) return routine;
  const r = deepClone(routine);
  const seedByName = {};
  ((seed && seed.blocks && seed.blocks.moves) || []).forEach((ex) => {
    if (ex && ex.name) seedByName[ex.name] = ex;
  });
  const moves = (r.blocks && r.blocks.moves) || [];
  moves.forEach((m) => {
    const s = m && m.name && seedByName[m.name];
    if (s && s.goalScores) m.goalScores = deepClone(s.goalScores);
  });
  r.version = 8;
  return r;
}

/*
 * v3.3 -> v3.4 migration: stamp the per-move `jointFriendly` boolean (added to the
 * schema in v3.4) onto stored routines. Every seed-known move adopts the seed's
 * hand-authored flag by name (only when the stored move lacks its own boolean, so a
 * user edit survives). User-added moves (absent from the seed) get NO flag — and a
 * move with no flag is ALLOWED by joint-friendly mode, so the feature never silently
 * hides a move the user created themselves; only an explicit jointFriendly:false is
 * filtered out. Runs for any stored routine whose version is < 9. Pure; returns a new
 * routine stamped version 9. Idempotent.
 */
function migrateRoutineV9(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 9) return routine;
  const r = deepClone(routine);
  const seedByName = {};
  ((seed && seed.blocks && seed.blocks.moves) || []).forEach((ex) => {
    if (ex && ex.name) seedByName[ex.name] = ex;
  });
  const moves = (r.blocks && r.blocks.moves) || [];
  moves.forEach((m) => {
    const s = m && m.name && seedByName[m.name];
    if (s && typeof s.jointFriendly === 'boolean' && typeof m.jointFriendly !== 'boolean') {
      m.jointFriendly = s.jointFriendly;
    }
  });
  r.version = 9;
  return r;
}

/*
 * v3.4 -> v3.6 migration: split the per-move `jointFriendly` boolean into a
 * `jointStress` array (subset of ['legs','arms'] — legs = knees/ankles, arms =
 * shoulders/elbows/wrists; absent/empty = safe both ways). Seed-known moves adopt the
 * seed's hand-authored jointStress by name (unless the stored move already carries its
 * own — a user edit survives). A user-created move that was explicitly excluded before
 * (jointFriendly:false) but gets no seed jointStress migrates to ['legs','arms'] —
 * conservative: it was hidden under the old single toggle, so it stays hidden under
 * either new toggle. Moves with jointFriendly:true or no flag get no jointStress (safe).
 * The retired `jointFriendly` boolean is then removed from every move. Runs for any
 * stored routine whose version is < 10. Pure; returns a new routine stamped version 10.
 * Idempotent (once jointFriendly is gone there is nothing left to convert).
 */
function migrateRoutineV10(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 10) return routine;
  const r = deepClone(routine);
  const seedByName = {};
  ((seed && seed.blocks && seed.blocks.moves) || []).forEach((ex) => {
    if (ex && ex.name) seedByName[ex.name] = ex;
  });
  const moves = (r.blocks && r.blocks.moves) || [];
  moves.forEach((m) => {
    if (!m) return;
    const s = m.name && seedByName[m.name];
    if (s && Array.isArray(s.jointStress) && !Array.isArray(m.jointStress)) {
      m.jointStress = s.jointStress.slice();
    }
    if (!Array.isArray(m.jointStress) && m.jointFriendly === false) {
      m.jointStress = ['legs', 'arms'];   // was excluded before → stays excluded
    }
    delete m.jointFriendly;               // the per-move boolean is retired in v3.6
  });
  r.version = 10;
  return r;
}

/*
 * v3.6 -> v3.7 migration: convert the per-move `jointStress` array and `dayLock`
 * string into the generic `tags` system. The routine adopts the seed's tag catalog
 * (joint-stress-legs / joint-stress-arms / day-a / day-b, plus any the seed adds), and
 * every move in the stored routine — seed-known OR user-created — has its jointStress /
 * dayLock rewritten to the matching tag ids, after which the retired fields are removed:
 *   jointStress ['legs']  -> tag "joint-stress-legs"
 *   jointStress ['arms']  -> tag "joint-stress-arms"
 *   dayLock "A" / "B"     -> tag "day-a" / "day-b"
 * Runs for any stored routine whose version is < 11. Pure; returns a new routine stamped
 * version 11. Idempotent (once jointStress/dayLock are gone there is nothing to convert;
 * an existing tag id is never duplicated).
 *
 * NOTE the seed's routine version is 11 even though the previous migration already
 * stamped 10 — version 10 was taken by the jointStress split, so the tag conversion is
 * the next link (11). routineHistory snapshots are left untouched, matching every prior
 * migration (normalizeState never rewrites history snapshots).
 */
function migrateRoutineV11(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 11) return routine;
  const r = deepClone(routine);
  // Adopt the seed's tag catalog. Pre-v11 routines carry no tags; union defensively so a
  // routine that somehow already has tags keeps them (seed tags fill in what's missing).
  const seedTags = deepClone((seed && seed.tags) || []);
  const have = {};
  const tags = Array.isArray(r.tags) ? r.tags.slice() : [];
  tags.forEach((t) => { if (t && t.id) have[t.id] = true; });
  seedTags.forEach((t) => { if (t && t.id && !have[t.id]) { tags.push(t); have[t.id] = true; } });
  r.tags = tags;
  const moves = (r.blocks && r.blocks.moves) || [];
  moves.forEach((m) => {
    if (!m) return;
    const mtags = Array.isArray(m.tags) ? m.tags.slice() : [];
    const add = (id) => { if (mtags.indexOf(id) === -1) mtags.push(id); };
    if (Array.isArray(m.jointStress)) {
      if (m.jointStress.indexOf('legs') !== -1) add('joint-stress-legs');
      if (m.jointStress.indexOf('arms') !== -1) add('joint-stress-arms');
    }
    if (m.dayLock === 'A') add('day-a');
    else if (m.dayLock === 'B') add('day-b');
    if (mtags.length) m.tags = mtags;
    delete m.jointStress;
    delete m.dayLock;
  });
  r.version = 11;
  return r;
}

/*
 * v3.7 -> v3.8 migration (coach data update). Runs for any stored routine whose
 * version is < 12. Pure; returns a new routine stamped version 12. Idempotent.
 * Applies the coach-approved edits to existing installs by NAME (matching the v8
 * precedent), so seed-known moves adopt the change while user-added moves are left
 * alone, and user-raised scores/lowered doses are never clobbered:
 *   - adds the "shins" training goal (copied from the seed) if absent;
 *   - adds the "gym-only" tag to the catalog and to every seed weights/machines move
 *     by name (settings.tagPriority for it is auto-filled to 3 by normalizeState);
 *   - replaces "Wall-sit hollow press" wholesale with the seed "Arch rocks" (skipped
 *     if the move was deleted — then it's simply absent — or if "Arch rocks" exists);
 *   - Hollow rocks: dose.amount -> 12 only if currently > 12, add progression, new why;
 *   - Arch (superman) hold core -> 7 and Hex bar deadlift core -> 4 (upward only);
 *   - Tibialis raises: drop the day-b tag, add shins:8, add progression;
 *   - inserts the three home-friendly shin moves (tombstones filtered by normalizeState);
 *   - warm-up "Shin raises (back against wall)": add the shins goal if absent.
 */
function migrateRoutineV12(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 12) return routine;
  const r = deepClone(routine);

  // 1. Add the shins training goal (copy from seed) if the install predates it.
  const goals = r.goals || (r.goals = []);
  if (!goals.some((g) => g && g.id === 'shins')) {
    const seedShins = ((seed && seed.goals) || []).find((g) => g && g.id === 'shins');
    if (seedShins) goals.push(deepClone(seedShins));
  }

  // 2. Add the gym-only tag to the catalog if missing (normalizeState fills its
  //    tagPriority default of 3 — no settings work needed here).
  const tags = Array.isArray(r.tags) ? r.tags : (r.tags = []);
  if (!tags.some((t) => t && t.id === 'gym-only')) {
    const seedTag = ((seed && seed.tags) || []).find((t) => t && t.id === 'gym-only');
    tags.push(seedTag ? deepClone(seedTag) : { id: 'gym-only', name: 'Gym only' });
  }

  const moves = (r.blocks && r.blocks.moves) || [];
  const findMove = (name) => moves.find((m) => m && m.name === name) || null;

  // 3. Replace Wall-sit hollow press -> Arch rocks, wholesale, in place. If the move
  //    was deleted it isn't here (so Arch rocks isn't added); if Arch rocks already
  //    exists, skip to avoid a duplicate name.
  if (!findMove('Arch rocks')) {
    const idx = moves.findIndex((m) => m && m.name === 'Wall-sit hollow press');
    if (idx !== -1) {
      const seedArch = ((seed && seed.blocks && seed.blocks.moves) || [])
        .find((m) => m && m.name === 'Arch rocks');
      if (seedArch) moves[idx] = deepClone(seedArch);
    }
  }

  // 4. Hollow rocks: lower dose to 12 only if the user hasn't already gone lower,
  //    add the progression if absent, refresh the why.
  const hollow = findMove('Hollow rocks');
  if (hollow) {
    if (hollow.dose && typeof hollow.dose.amount === 'number' && hollow.dose.amount > 12) {
      hollow.dose.amount = 12;
    }
    if (!hollow.progression) hollow.progression = { step: 1, max: 15, maxSets: 3 };
    hollow.why = 'Staple A — hollow under momentum (1 rep = one full back-and-forth)';
  }

  // 5. Lower-back rescoring — bump upward only (never lower a user-raised score).
  const bumpCore = (name, to) => {
    const ex = findMove(name);
    if (!ex) return;
    ex.goalScores = ex.goalScores || {};
    if (typeof ex.goalScores.core !== 'number' || ex.goalScores.core < to) ex.goalScores.core = to;
  };
  bumpCore('Arch (superman) hold', 7);
  bumpCore('Hex bar deadlift', 4);

  // 6. Tibialis raises: drop the day-b tag, add the shins score, add the progression.
  const tib = findMove('Tibialis raises');
  if (tib) {
    if (Array.isArray(tib.tags)) {
      tib.tags = tib.tags.filter((t) => t !== 'day-b');
      if (!tib.tags.length) delete tib.tags;
    }
    tib.goalScores = tib.goalScores || {};
    if (typeof tib.goalScores.shins !== 'number') tib.goalScores.shins = 8;
    if (!tib.progression) tib.progression = { step: 1, max: 20, maxSets: 3 };
  }

  // 7. Tag every seed weights/machines move (by name) gym-only. User-created moves in
  //    those sections are the user's call and are left untouched.
  ['Hex bar deadlift', 'Overhead press', 'Face pulls or band pull-aparts',
    'Bulgarian split squat', 'Chest-supported or cable row', 'Leg press (light-moderate)',
    'Leg curl', 'Leg extension', 'Tibialis raises'].forEach((name) => {
    const ex = findMove(name);
    if (!ex) return;
    const t = Array.isArray(ex.tags) ? ex.tags : (ex.tags = []);
    if (t.indexOf('gym-only') === -1) t.push('gym-only');
  });

  // 8. Insert the three home-friendly shin moves. insertSeedMove skips a name that is
  //    already present; a name the user has tombstoned is re-filtered by normalizeState
  //    after all migrations, so a deleted move never resurrects.
  insertSeedMove(r, seed, 'Heel walks', ['moves']);
  insertSeedMove(r, seed, 'Bent-knee (soleus) calf raises', ['moves']);
  insertSeedMove(r, seed, 'Toe walks', ['moves']);

  // 9. Warm-up Shin raises: add the shins goal if absent (keep plantar/recovery).
  const wu = (r.blocks && r.blocks.warmup) || [];
  const shinRaises = wu.find((ex) => ex && ex.name === 'Shin raises (back against wall)');
  if (shinRaises) {
    shinRaises.goals = shinRaises.goals || [];
    if (shinRaises.goals.indexOf('shins') === -1) shinRaises.goals.unshift('shins');
  }

  r.version = 12;
  return r;
}

/*
 * v3.8 -> v3.8.1 migration (moveset audit). Runs for any stored routine whose
 * version is < 13. Pure; returns a new routine stamped version 13. Idempotent.
 * The audit found two moves that load the arms heavily but were missing the
 * joint-stress-arms tag (their bodyweight peers — handstands, bridge push-ups —
 * already carry it): Overhead press (shoulder/elbow pressing) and L-sit or tuck
 * sit hold (full bodyweight through the wrists on floor). Stamped by NAME on
 * seed-known moves only, matching the v12 precedent; user-added moves untouched.
 */
function migrateRoutineV13(routine) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 13) return routine;
  const r = deepClone(routine);
  const moves = (r.blocks && r.blocks.moves) || [];
  ['Overhead press', 'L-sit or tuck sit hold'].forEach((name) => {
    const ex = moves.find((m) => m && m.name === name);
    if (!ex) return;
    const t = Array.isArray(ex.tags) ? ex.tags : (ex.tags = []);
    if (t.indexOf('joint-stress-arms') === -1) t.unshift('joint-stress-arms');
  });
  r.version = 13;
  return r;
}

/*
 * v3.8.1 -> v3.9.1 migration (audit gap-fill). Runs for any stored routine whose
 * version is < 14. Pure; returns a new routine stamped version 14. Idempotent.
 * Inserts the seven researched moves that fill the audit's coverage gaps — home
 * pulling (posture), anti-rotation core, adductor strength, home hamstring/quad
 * eccentrics, lateral-plane plyo, one-leg hinge. insertSeedMove skips names
 * already present, and tombstoned (user-deleted) names are re-filtered by
 * normalizeState after all migrations, so nothing resurrects or duplicates.
 */
function migrateRoutineV14(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 14) return routine;
  const r = deepClone(routine);
  ['Prone Y-T-W raises', 'Copenhagen plank', 'Nordic hamstring curl',
    'Reverse Nordic curl', 'Lateral bound (stick landing)', 'Single-leg RDL',
    'Pallof press'].forEach((name) => insertSeedMove(r, seed, name, ['moves']));
  r.version = 14;
  return r;
}

/*
 * v3.9.5 -> v4.0 migration (Phase 1 — move metadata foundation). Runs for any stored
 * routine whose version is < 15. Pure; returns a new routine stamped version 15.
 * Idempotent. (a) copies the seed's `families` catalog onto the stored routine;
 * (b) for each stored move whose name matches a seed move, copies the functional
 * metadata (family/loads/fatigue/qualitySensitive) from the seed — but never
 * overwrites a field the stored move somehow already carries (a user/coach edit
 * survives); (c) stamps version 15. No generator behavior change — the fields are
 * data the Phase 2 pipeline will reason over. Uses the seed the same way V14 does.
 */
function migrateRoutineV15(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 15) return routine;
  const r = deepClone(routine);
  if (seed && Array.isArray(seed.families)) r.families = deepClone(seed.families);
  const moves = (r.blocks && r.blocks.moves) || [];
  moves.forEach((ex) => {
    const seedEx = ex && ex.name && findExerciseByName(seed, ex.name);
    if (!seedEx) return;
    ['family', 'loads', 'fatigue', 'qualitySensitive'].forEach((k) => {
      if (k in seedEx && !(k in ex)) ex[k] = deepClone(seedEx[k]);
    });
  });
  r.version = 15;
  return r;
}

/*
 * v4.2 -> v4.3 migration (Phase 5, warm-up engine). Replaces the flat blocks.warmup list
 * (moves + `group` strings) with blocks.warmupModules. Gated `version < 16`, idempotent.
 *
 * The new module set is taken from the v16 seed (deep-cloned; gated on `seed` in
 * normalizeState exactly like every seed migration since V3). We then walk the OLD warmup:
 *   - a move whose NAME matches one in the new modules carries the USER's dose (and
 *     progression, if the stored move set one) onto that new move — a user-progressed base
 *     dose must survive. (The ladder LEVEL lives in state.intensity keyed by name, so it
 *     migrates for free — the module keeps the same move names.)
 *   - an unrecognized (user-added) move is preserved verbatim, appended to the module its old
 *     `group` maps to (Wall→posture, Plantar fasciitis/Feet→plantar, Nerves→nerves,
 *     Circles/Shoulders→shoulders, Standing→hips, Wrists→wrists, Core warmup→core-activate);
 *     an unknown group becomes its own care module (id slugified, pinned everywhere) so a
 *     customization is never dropped.
 * New seed moves are present because the module set IS the seed; nothing is added by name.
 */
const WARMUP_GROUP_TO_MODULE = {
  'Wall': 'posture', 'Plantar fasciitis': 'plantar', 'Feet': 'plantar', 'Nerves': 'nerves',
  'Circles': 'shoulders', 'Shoulders': 'shoulders', 'Standing': 'hips', 'Wrists': 'wrists',
  'Core warmup': 'core-activate'
};
function migrateRoutineV16(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 16) return routine;
  const r = deepClone(routine);
  const b = r.blocks || (r.blocks = {});
  const oldWarmup = Array.isArray(b.warmup) ? b.warmup : [];
  const modules = deepClone((seed && seed.blocks && seed.blocks.warmupModules) || []);
  const moveByName = {};
  const moduleById = {};
  modules.forEach((m) => {
    if (!m || !m.id) return;
    moduleById[m.id] = m;
    (m.moves || []).forEach((mv) => { if (mv && mv.name) moveByName[mv.name] = mv; });
  });
  oldWarmup.forEach((ex) => {
    if (!ex || typeof ex !== 'object' || !ex.name) return;
    const known = moveByName[ex.name];
    if (known) {
      // Carry the user's persisted base dose + progression onto the same-name new move.
      if (ex.dose && typeof ex.dose === 'object') known.dose = deepClone(ex.dose);
      if (ex.progression && typeof ex.progression === 'object') known.progression = deepClone(ex.progression);
      return;
    }
    // User-added move the name map doesn't recognize — never drop it. Append to the module its
    // old group maps to, else spin up a dedicated care module so it still renders.
    let mid = WARMUP_GROUP_TO_MODULE[ex.group];
    let mod = mid && moduleById[mid];
    if (!mod) {
      mid = slugify(ex.group || 'warmup-custom') || 'warmup-custom';
      mod = moduleById[mid];
      if (!mod) {
        mod = { id: mid, name: ex.group || 'Warm-up', role: 'care', pinnedIn: WARMUP_CONTEXTS.slice(), moves: [] };
        moduleById[mid] = mod;
        modules.push(mod);
      }
    }
    mod.moves = mod.moves || [];
    if (!mod.moves.some((mv) => mv && mv.name === ex.name)) {
      const carried = deepClone(ex);
      delete carried.group;   // group lived on the flat entry; the module now owns membership
      mod.moves.push(carried);
    }
  });
  b.warmupModules = modules;
  delete b.warmup;
  r.version = 16;
  return r;
}

/*
 * v4.3 -> v4.4 (Phase 6): cool-down engine. Gated (version < 17), idempotent. Same by-name
 * pattern as V16: replace the flat blocks.cooldown list with blocks.cooldownModules from the v17
 * seed (deep-cloned), carrying the user's persisted dose (+ progression) onto same-name seed
 * moves. A user-added cool-down move the name map doesn't recognize is NEVER dropped: it becomes
 * its own care module keyed by the slug of its name — pinned everywhere if it had `alwaysInShort`
 * (preserving today's always-present semantics), else eligible everywhere so it joins the
 * standard-mode rotation pool. The old `alwaysInShort` flag is stripped (superseded by pinnedIn).
 */
function migrateRoutineV17(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 17) return routine;
  const r = deepClone(routine);
  const b = r.blocks || (r.blocks = {});
  const oldCooldown = Array.isArray(b.cooldown) ? b.cooldown : [];
  const modules = deepClone((seed && seed.blocks && seed.blocks.cooldownModules) || []);
  const moveByName = {};
  const moduleById = {};
  modules.forEach((m) => {
    if (!m || !m.id) return;
    moduleById[m.id] = m;
    (m.moves || []).forEach((mv) => { if (mv && mv.name) moveByName[mv.name] = mv; });
  });
  oldCooldown.forEach((ex) => {
    if (!ex || typeof ex !== 'object' || !ex.name) return;
    const known = moveByName[ex.name];
    if (known) {
      // Carry the user's persisted base dose + progression onto the same-name new move.
      if (ex.dose && typeof ex.dose === 'object') known.dose = deepClone(ex.dose);
      if (ex.progression && typeof ex.progression === 'object') known.progression = deepClone(ex.progression);
      return;
    }
    // User-added cool-down move — never drop it. Give it its own module keyed by a slug of the
    // move name; alwaysInShort → pinned everywhere, else eligible everywhere (rotation pool).
    const mid = slugify(ex.name) || 'cooldown-custom';
    let mod = moduleById[mid];
    if (!mod) {
      mod = { id: mid, name: ex.name, role: 'care', moves: [] };
      if (ex.alwaysInShort) mod.pinnedIn = WARMUP_CONTEXTS.slice();
      moduleById[mid] = mod;
      modules.push(mod);
    }
    mod.moves = mod.moves || [];
    if (!mod.moves.some((mv) => mv && mv.name === ex.name)) {
      const carried = deepClone(ex);
      delete carried.alwaysInShort;   // superseded by the module's pinnedIn
      mod.moves.push(carried);
    }
  });
  b.cooldownModules = modules;
  delete b.cooldown;
  r.version = 17;
  return r;
}

/*
 * v4.4 -> v4.5 (Phase 7): daily practice engine. Gated (version < 18), idempotent. There is no
 * legacy block to carry (the old daily stim was a hardcoded app constant, DAILY_TUCK_JUMPS, never
 * in the routine), so this simply installs blocks.dailyModules from the v18 seed (deep-cloned).
 * The move name "Tuck jumps" is preserved verbatim in the seed, so the user's state.checks and any
 * ladder level keyed by that name survive.
 */
function migrateRoutineV18(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 18) return routine;
  const r = deepClone(routine);
  const b = r.blocks || (r.blocks = {});
  b.dailyModules = deepClone((seed && seed.blocks && seed.blocks.dailyModules) || []);
  r.version = 18;
  return r;
}

/*
 * v4.5 -> v4.6 migration (readiness overhaul). Gated (version < 19), idempotent. Data-only
 * cleanups matching the v19 seed for existing installs (found by id/name, V13-style):
 *  - remove the retired joint-stress-legs / joint-stress-arms tag defs from routine.tags and
 *    strip those ids from every move's tags (empty tags arrays dropped). settings.tagPriority
 *    is pruned separately by normalizeState's orphan sweep (those ids are no longer valid tags).
 *  - daily "Tuck jumps" gains full leg loads {impact,shin,knee,foot:2} so any leg region at
 *    light/skip drops the stim (the old {impact:1,shin:1} survived shins/knee gating — the bug).
 *  - warm-up: drop "Standing calf stretch" (plantar; duplicated cool-down calf work) and
 *    "Tiger claws" (wrists; that's the user's braces, not an exercise).
 *  - cool-down: rename "Figure-4 glute stretch" → "Pigeon stretch" (unit sec/side, knee:1 load
 *    so a knee skip drops it, reworded why). Doesn't use the seed but is gated on it like the rest.
 */
function migrateRoutineV19(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 19) return routine;
  const r = deepClone(routine);
  const b = r.blocks || (r.blocks = {});
  const DEAD_TAGS = ['joint-stress-legs', 'joint-stress-arms'];
  // Remove the tag defs from the routine catalog.
  if (Array.isArray(r.tags)) r.tags = r.tags.filter((t) => !(t && DEAD_TAGS.indexOf(t.id) >= 0));
  // Strip the ids off every move that carries them (pool + any tagged module moves); drop a tags
  // array emptied by the strip.
  const stripTags = (ex) => {
    if (!ex || !Array.isArray(ex.tags)) return;
    ex.tags = ex.tags.filter((t) => DEAD_TAGS.indexOf(t) === -1);
    if (!ex.tags.length) delete ex.tags;
  };
  (b.moves || []).forEach(stripTags);
  ['warmupModules', 'cooldownModules', 'dailyModules'].forEach((mk) => {
    (b[mk] || []).forEach((m) => ((m && m.moves) || []).forEach(stripTags));
  });
  // Find a same-name move inside a module by module id (or null).
  const moduleMove = (mk, moduleId, name) => {
    const mod = (b[mk] || []).find((m) => m && m.id === moduleId);
    return (mod && Array.isArray(mod.moves)) ? (mod.moves.find((mv) => mv && mv.name === name) || null) : null;
  };
  // Drop a same-name move out of a module.
  const dropMove = (mk, moduleId, name) => {
    const mod = (b[mk] || []).find((m) => m && m.id === moduleId);
    if (mod && Array.isArray(mod.moves)) mod.moves = mod.moves.filter((mv) => !(mv && mv.name === name));
  };
  // D: daily Tuck jumps — full leg loads so any leg region at light/skip drops the stim.
  const tj = moduleMove('dailyModules', 'jumps', 'Tuck jumps');
  if (tj) tj.loads = { impact: 2, shin: 2, knee: 2, foot: 2 };
  // E1/E2: retire duplicated / non-exercise warm-up moves.
  dropMove('warmupModules', 'plantar', 'Standing calf stretch');
  dropMove('warmupModules', 'hips', 'Standing calf stretch');   // where V16 puts it, now that the seed has it no more
  dropMove('warmupModules', 'wrists', 'Tiger claws');
  // E3: cool-down Figure-4 → Pigeon stretch (per-side, front-knee load, reworded).
  const fig = moduleMove('cooldownModules', 'hips-extra', 'Figure-4 glute stretch');
  if (fig) {
    fig.name = 'Pigeon stretch';
    if (fig.dose && typeof fig.dose === 'object') fig.dose.unit = 'sec/side';
    fig.loads = { knee: 1 };
    fig.why = 'Deep hip and glute opener after impact — ease the front knee in, back off if it complains';
  }
  r.version = 19;
  return r;
}

/*
 * v4.6 -> v4.7 migration. Gated (version < 20), idempotent. Prose-only: re-stamp routine.structure
 * (the generator DOCUMENTATION — frequency/selection/notes) from the seed so existing installs pick
 * up the v20 wording describing the At gym / At home location toggle (the gym-only tag is no longer a
 * priority slider). structure is docs, never user-edited, so copying it wholesale from the seed is
 * safe. No move/tag/goal data changes — the gym-only tag stays; it's just driven by settings.atGym
 * now, and settings (incl. atGym) are repaired separately in normalizeState, not by this migration.
 */
function migrateRoutineV20(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 20) return routine;
  const r = deepClone(routine);
  if (seed && seed.structure) r.structure = deepClone(seed.structure);
  r.version = 20;
  return r;
}

/*
 * v4.7 -> v4.8 migration (readiness care promotion). Gated (version < 21), idempotent.
 * Stamps `helps` (the LOAD_KEY regions a move rebuilds at low load) onto the pool moves
 * by name, adds the wrist-forearm accessory family, inserts the two new wrist capacity
 * moves from the seed (insertSeedMove no-ops if present; deleted-move tombstones are
 * filtered after all migrations in normalizeState), and re-stamps structure prose.
 */
function migrateRoutineV21(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 21) return routine;
  const r = deepClone(routine);
  if (!Array.isArray(r.families)) r.families = [];
  if (!r.families.some((f) => f && f.id === 'wrist-forearm')) {
    r.families.push({ id: 'wrist-forearm', name: 'Wrist / forearm', phase: 'accessory' });
  }
  const HELPS = {
    'Heel walks': ['shin'],
    'Toe walks': ['shin', 'foot'],
    'Bent-knee (soleus) calf raises': ['shin', 'foot'],
    'Tibialis raises': ['shin', 'foot'],
    'Nordic hamstring curl': ['knee'],
    'Leg curl': ['knee'],
    'Hip abduction (band walks or side-lying)': ['knee'],
    'Dead bug': ['lumbar'],
    'Side plank hip dips': ['lumbar'],
    'Pallof press': ['lumbar'],
    'Single-leg glute bridge': ['lumbar']
  };
  ((r.blocks && r.blocks.moves) || []).forEach((ex) => {
    if (ex && HELPS[ex.name]) ex.helps = HELPS[ex.name].slice();
  });
  insertSeedMove(r, seed, 'Kneeling wrist rocks (loaded)', ['moves']);   // seed copies carry helps
  insertSeedMove(r, seed, 'Wrist curls + reverse curls', ['moves']);
  if (seed && seed.structure) r.structure = deepClone(seed.structure);
  r.version = 21;
  return r;
}

/*
 * v4.8 -> v4.9 migration. Gated (version < 22), idempotent. Prose-only: re-stamp
 * routine.structure from the seed so existing installs pick up the v22 wording — the slight
 * at-gym preference for gym-only (equipment) moves and the new per-move `enjoyment` rating.
 * NO data change: enjoyment is an optional field whose absence already means the neutral 3
 * (see moveEnjoyment), so nothing needs stamping onto the moves. structure is documentation
 * (also fed to the Coach with the routine JSON), never user-edited, so copying it wholesale
 * from the seed is safe — same pattern as migrateRoutineV20.
 */
function migrateRoutineV22(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 22) return routine;
  const r = deepClone(routine);
  if (seed && seed.structure) r.structure = deepClone(seed.structure);
  r.version = 22;
  return r;
}

// v4.9.1 (schema 23): Tibialis raises gets a `muscle` so it can superset when it sits in the
// Floor block (muscle-less moves never group). Never overwrites a muscle the user set.
function migrateRoutineV23(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 23) return routine;
  const r = deepClone(routine);
  ((r.blocks && r.blocks.moves) || []).forEach((ex) => {
    if (ex && ex.name === 'Tibialis raises' && !ex.muscle) ex.muscle = 'shins';
  });
  r.version = 23;
  return r;
}

// v4.10 (schema 24): prose-only. Re-stamp routine.structure from the seed for the Always
// enjoyment level (enjoyment: 6). No move data changes. Same pattern as migrateRoutineV22.
function migrateRoutineV24(routine, seed) {
  if (!routine || typeof routine !== 'object') return routine;
  if (typeof routine.version === 'number' && routine.version >= 24) return routine;
  const r = deepClone(routine);
  if (seed && seed.structure) r.structure = deepClone(seed.structure);
  r.version = 24;
  return r;
}

/*
 * v2.4.1 warm-up group rename. Applied UNCONDITIONALLY and idempotently in
 * normalizeState — gated on the group VALUE, not routine.version, because some
 * devices were already stamped version 3 before this rename existed. Mutates the
 * routine in place. "Feet" -> "Plantar fasciitis".
 */
function renameWarmupGroups(routine) {
  const wu = routine && routine.blocks && routine.blocks.warmup;
  if (!Array.isArray(wu)) return;
  wu.forEach((ex) => { if (ex && ex.group === 'Feet') ex.group = 'Plantar fasciitis'; });
}

// Feature D migration: old { sets, amount } overrides -> ladder { level }.
function migrateIntensity(oldIntensity, routine) {
  const out = {};
  Object.keys(oldIntensity || {}).forEach((name) => {
    const ov = oldIntensity[name];
    if (!ov) return;
    if (typeof ov.level === 'number') { out[name] = { level: ov.level }; return; }
    const ex = findExerciseByName(routine, name);
    if (!ex || typeof ov.sets !== 'number' || typeof ov.amount !== 'number') return;
    const ladder = progressionLadder(ex);
    let best = 0, bestDist = Infinity;
    ladder.forEach((entry, i) => {
      const dist = Math.abs(entry.sets - ov.sets) * 1000 + Math.abs(entry.amount - ov.amount);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
    if (best > 0) out[name] = { level: best };
  });
  return out;
}

// Fill in any missing fields so old/imported states can't crash the renderer,
// and run the one-time v2 -> v2.3 migration (goals, slots, ladders).
function normalizeState(obj) {
  const seed = SEED_ROUTINE ? deepClone(SEED_ROUTINE) : null;
  let routine = obj.routine || (seed ? deepClone(seed) : {});
  // Names of deleted moves. v4.12.3: one the stored routine itself holds is there by choice (a roll
  // back, or the Coach or the editor added it again), so it is off the list. A move only a migration
  // below puts in is not held, and stays deleted.
  const held = routine.blocks && Array.isArray(routine.blocks.moves) ? routine.blocks.moves.map((m) => m && m.name) : [];
  const tombstones = (Array.isArray(obj.deletedMoves) ? obj.deletedMoves : []).filter((n) => held.indexOf(n) === -1);
  const legacy = isLegacyRoutine(routine);
  if (legacy && seed) routine = migrateRoutine(routine, seed, obj.settings);
  // v2.3 -> v2.4: runs whenever the stored routine.version is < 3, so a routine
  // already stamped version 2 by the v2.3 migration still picks up weights, the
  // splits goal, the real warm-up block, and the calf-raise cleanup.
  if (seed) routine = migrateRoutineV3(routine, seed);
  // v2.4 -> v2.5: runs whenever the stored routine.version is < 4, so a routine
  // already stamped version 3 still drops dose ranges and the retired
  // "Couch stretch".
  if (seed) routine = migrateRoutineV4(routine, seed);
  // v2.5 -> v2.5.1: runs whenever the stored routine.version is < 5, so a routine
  // already stamped version 4 (with location "wall" stored) merges wall into floor.
  routine = migrateRoutineV5(routine);
  // v2.5 -> v3.0: goal-weighted generator. Migrate generically so user edits
  // survive; if anything about the stored shape trips the migration, fall back
  // to the fresh seed wholesale (per spec).
  if (seed) {
    try { routine = migrateRoutineV6(routine, seed); }
    catch (e) { routine = deepClone(seed); }
  }
  // v3.1 -> v3.2: add the "Shoulders" warm-up group (Shoulder lifts + Misc). Runs
  // for any stored routine.version < 7 so existing users get the new section.
  if (seed) routine = migrateRoutineV7(routine, seed);
  // v3.2 -> v3.3: rescale goal scores 0–3 -> 0–10. Seed-known moves adopt the seed's
  // new scores by name; user-added moves keep theirs. Runs for any version < 8.
  if (seed) routine = migrateRoutineV8(routine, seed);
  // v3.3 -> v3.4: stamp per-move jointFriendly from the seed by name (seed-known moves
  // only; user-added moves stay flag-less and are allowed by joint-friendly mode).
  if (seed) routine = migrateRoutineV9(routine, seed);
  // v3.4 -> v3.6: split jointFriendly into a jointStress array (['legs','arms']). Stamp
  // seed-known moves by name; a user move that was excluded before stays excluded. Runs
  // for any stored routine.version < 10.
  if (seed) routine = migrateRoutineV10(routine, seed);
  // v3.6 -> v3.7: convert per-move jointStress arrays + dayLock into the generic tag
  // system (routine gains a `tags` catalog; moves gain `tags` ids). Runs for any stored
  // routine.version < 11. See migrateRoutineV11 for the field mapping.
  if (seed) routine = migrateRoutineV11(routine, seed);
  // v3.7 -> v3.8: coach data update (shins goal + shin moves, gym-only tag, arch rocks
  // replaces wall-sit hollow press, hollow-rocks 3×12, lower-back rescoring, tibialis
  // un-day-locked). Runs for any stored routine.version < 12. See migrateRoutineV12.
  if (seed) routine = migrateRoutineV12(routine, seed);
  // v3.8 -> v3.8.1: moveset audit — stamp joint-stress-arms on Overhead press and
  // L-sit or tuck sit hold (seed-known, by name). Runs for any version < 13.
  // Doesn't use the seed, but is gated on it like the others so a failed seed
  // load can never stamp the version past the seed-dependent migrations above.
  if (seed) routine = migrateRoutineV13(routine);
  // v3.8.1 -> v3.9.1: audit gap-fill — insert the seven researched moves (home
  // pull, anti-rotation, adductor, hamstring/quad eccentrics, lateral plyo,
  // one-leg hinge). Runs for any version < 14. See migrateRoutineV14.
  if (seed) routine = migrateRoutineV14(routine, seed);
  // v3.9.5 -> v4.0: Phase 1 metadata foundation — copy the families catalog and stamp
  // family/loads/fatigue/qualitySensitive onto seed-known moves by name (no overwrite of
  // existing fields). Runs for any version < 15. See migrateRoutineV15.
  if (seed) routine = migrateRoutineV15(routine, seed);
  // v4.2 -> v4.3: Phase 5 warm-up engine — replace blocks.warmup with blocks.warmupModules,
  // carrying user doses/progression by name and preserving any user-added warm-up moves.
  // Runs for any version < 16. See migrateRoutineV16.
  if (seed) routine = migrateRoutineV16(routine, seed);
  // v4.3 -> v4.4: Phase 6 cool-down engine — replace blocks.cooldown with blocks.cooldownModules,
  // carrying user doses/progression by name and preserving any user-added cool-down moves.
  // Runs for any version < 17. See migrateRoutineV17.
  if (seed) routine = migrateRoutineV17(routine, seed);
  // v4.4 -> v4.5: Phase 7 daily practice engine — install blocks.dailyModules (no legacy block to
  // carry; the old daily stim was a hardcoded constant). Runs for any version < 18. See migrateRoutineV18.
  if (seed) routine = migrateRoutineV18(routine, seed);
  // v4.5 -> v4.6: readiness overhaul data fixes — drop the retired joint-stress tags, give daily
  // Tuck jumps full leg loads, retire two warm-up moves, rename Figure-4 → Pigeon. Version < 19.
  if (seed) routine = migrateRoutineV19(routine, seed);
  // v4.6 -> v4.7: re-stamp structure prose (At gym / At home location toggle replaces the gym-only
  // slider). Prose-only, version < 20. See migrateRoutineV20.
  if (seed) routine = migrateRoutineV20(routine, seed);
  // v4.7 -> v4.8: readiness care promotion data — helps metadata on the pool, wrist-forearm
  // family + two wrist capacity moves, structure prose. Version < 21. See migrateRoutineV21.
  if (seed) routine = migrateRoutineV21(routine, seed);
  // v4.8 -> v4.9: re-stamp structure prose (slight at-gym preference for gym-only moves, per-move
  // enjoyment rating). Prose-only, version < 22. See migrateRoutineV22.
  if (seed) routine = migrateRoutineV22(routine, seed);
  // v4.9 -> v4.9.1: Tibialis raises gains muscle 'shins' (superset-eligible on the Floor). version < 23.
  if (seed) routine = migrateRoutineV23(routine, seed);
  // v4.9.1 -> v4.10: re-stamp structure prose (Always enjoyment level). Prose-only, version < 24.
  if (seed) routine = migrateRoutineV24(routine, seed);
  // Move-viewer tombstones: a move the user deleted must never be resurrected by a
  // migration or a re-inserted seed move — filter deleted names after all migrations.
  if (tombstones.length && routine.blocks && Array.isArray(routine.blocks.moves)) {
    routine.blocks.moves = routine.blocks.moves.filter((m) => tombstones.indexOf(m && m.name) === -1);
  }
  renameWarmupGroups(routine);   // v2.4.1 warm-up group rename (see below)

  const base = freshState(routine);
  const merged = Object.assign(base, obj, {
    settings: Object.assign({}, base.settings, obj.settings || {}),
    checks: obj.checks || {},
    // v3.6: collapsed session blocks — tolerate the field being absent in older saves.
    collapsed: obj.collapsed && typeof obj.collapsed === 'object' ? obj.collapsed : {},
    intensity: obj.intensity || {},
    setsDone: obj.setsDone || {},
    rest: obj.rest && typeof obj.rest === 'object' ? obj.rest : { name: null, startedAt: null },
    routineHistory: obj.routineHistory || [],
    log: obj.log || [],
    dailyLog: Array.isArray(obj.dailyLog) ? obj.dailyLog : [],
    dismissed: obj.dismissed || {},
    // v2.5 Auto Superset — state-level toggle, default ON (NOT part of the routine migration).
    autoSuperset: typeof obj.autoSuperset === 'boolean' ? obj.autoSuperset : true,
    // v4.8.1: carry the calendar-day stamp through (string or null; default null). Old saves
    // with a `swaps` key are silently dropped — the skip-swap feature was removed in v4.8.1.
    dayStamp: typeof obj.dayStamp === 'string' ? obj.dayStamp : null,
    deletedMoves: tombstones,
    routine: routine,
    view: ['today', 'daily', 'moves', 'coach', 'settings'].indexOf(obj.view) >= 0 ? obj.view : 'today'
  });
  delete merged.settings.aerial;   // obsolete — aerial is now a goal
  delete merged.swaps;             // v4.8.1: skip-swap feature removed — drop any legacy swaps key
  // v3.9: seed the editable athlete profile on installs that predate the Coach.
  if (typeof merged.settings.coachProfile !== 'string') merged.settings.coachProfile = DEFAULT_COACH_PROFILE;

  // v3.0: collapse the old four per-block sliders into one "moves" total. When any
  // legacy slider is stored, moves = clamp(skill+core+wts+mach, 3, 15); then drop
  // the old keys. (For legacy v2 routines the raw counts, not the +2 form, are
  // summed — near enough, and the value is user-adjustable afterwards.)
  const osettings = obj.settings || {};
  if (['skill', 'core', 'wts', 'mach'].some((k) => typeof osettings[k] === 'number')) {
    const sum = (osettings.skill || 0) + (osettings.core || 0) +
      (osettings.wts || 0) + (osettings.mach || 0);
    merged.settings.moves = clamp(sum, 3, 15);
  }
  ['skill', 'core', 'wts', 'mach'].forEach((k) => delete merged.settings[k]);
  if (typeof merged.settings.moves !== 'number') merged.settings.moves = base.settings.moves;
  merged.settings.moves = clamp(merged.settings.moves, 3, 15);
  // v3.7: joint-friendly toggles are gone — map them onto the per-tag priority map.
  // A recovering-region toggle that was ON (true) becomes priority 1 ("hard avoid") for
  // that region's tag; OFF (or absent) becomes 3 ("no effect"). Then drop the retired
  // keys. The old single v3.4 jointFriendly boolean, if still present, seeds BOTH.
  // Read the STORED tagPriority (obj), not merged — merged already carries base's
  // default-3 fill, which would otherwise pre-empt the toggle→priority mapping below.
  const storedTP = (obj.settings && obj.settings.tagPriority && typeof obj.settings.tagPriority === 'object' &&
    !Array.isArray(obj.settings.tagPriority)) ? obj.settings.tagPriority : {};
  const tp = Object.assign({}, storedTP);
  const legacyBoth = merged.settings.jointFriendly === true;
  if (('jointFriendlyLegs' in merged.settings || 'jointFriendly' in merged.settings) &&
      tp['joint-stress-legs'] == null) {
    tp['joint-stress-legs'] = (merged.settings.jointFriendlyLegs === true || legacyBoth) ? 1 : 3;
  }
  if (('jointFriendlyArms' in merged.settings || 'jointFriendly' in merged.settings) &&
      tp['joint-stress-arms'] == null) {
    tp['joint-stress-arms'] = (merged.settings.jointFriendlyArms === true || legacyBoth) ? 1 : 3;
  }
  delete merged.settings.jointFriendly;
  delete merged.settings.jointFriendlyLegs;
  delete merged.settings.jointFriendlyArms;
  // Every non-auto tag gets a priority (default 3); existing entries clamp to int 1–5.
  // Auto (day) tags never appear here; orphaned/auto ids are dropped.
  const validTag = {};
  ((routine && routine.tags) || []).forEach((t) => {
    if (!t || !t.id || t.auto) return;
    validTag[t.id] = true;
    tp[t.id] = (typeof tp[t.id] === 'number') ? clamp(tp[t.id] | 0, 1, 5) : 3;
  });
  Object.keys(tp).forEach((id) => { if (!validTag[id]) delete tp[id]; });
  merged.settings.tagPriority = tp;
  // v4.7: at-gym / at-home is now a boolean toggle (settings.atGym), no longer the gym-only
  // priority slider. If the STORED settings lack a boolean atGym, derive it ONE time from the
  // stored gym-only priority: 1 → at home (false); anything else / missing → at gym (true). Read
  // the STORED obj.settings (not merged — merged already carries freshState's default true, which
  // would pre-empt the derivation) and storedTP (not the repaired tp, which carries the default-3
  // fill). The stored gym-only entry is left in tagPriority (now ignored) — atGym owns it now.
  if (typeof (obj.settings && obj.settings.atGym) !== 'boolean') {
    merged.settings.atGym = !(storedTP['gym-only'] === 1);
  }
  // v3.5/v3.7: superset bias — integer 0–30. v4.8.5: the setting is HIDDEN and pinned to 0 (bias 0
  // makes selectMoves' biasOn false, so the bias code path stays but is inert). Pinned here until it
  // returns — remove this force-line and restore the clamp-from-stored logic to re-enable it.
  merged.settings.supersetBias = 0;
  // v4.0: weeklyClasses — integer 0–2 (default 1). Missing / non-number → 1; clamp + int.
  merged.settings.weeklyClasses = typeof merged.settings.weeklyClasses === 'number'
    ? clamp(merged.settings.weeklyClasses | 0, 0, 2) : 1;
  // v4.3: warmupMode — one of short|standard|long (default standard). Unknown/garbage → standard.
  merged.settings.warmupMode = WARMUP_MODES.indexOf(merged.settings.warmupMode) >= 0
    ? merged.settings.warmupMode : 'standard';
  // v4.4: cooldownMode — short|standard|long (default standard; reuses WARMUP_MODES). If the STORED
  // settings lack a valid cooldownMode, derive it from the retired `cool` slider (cool ≤ 1 → short,
  // else standard; missing → standard). Read obj.settings, not merged — merged already carries
  // base's default 'standard', which would otherwise pre-empt the legacy mapping. Then drop cool.
  const storedCoolMode = obj.settings && obj.settings.cooldownMode;
  if (WARMUP_MODES.indexOf(storedCoolMode) >= 0) {
    merged.settings.cooldownMode = storedCoolMode;
  } else {
    const legacyCool = obj.settings && obj.settings.cool;
    merged.settings.cooldownMode = (typeof legacyCool === 'number' && legacyCool <= 1) ? 'short' : 'standard';
  }
  delete merged.settings.cool;
  // v4.5: dailyMode — one of short|standard|long (default standard; reuses WARMUP_MODES). No
  // legacy field to derive from (the daily stim was a hardcoded constant). Unknown/garbage → standard.
  merged.settings.dailyMode = WARMUP_MODES.indexOf(merged.settings.dailyMode) >= 0
    ? merged.settings.dailyMode : 'standard';
  // v4.1 (Phase 3): per-session readiness + intent (survive a mid-session reload; cleared on
  // finish). Any unknown/garbage value snaps back to its default. Not in settings/routine.
  merged.sessionIntent = sessionIntent(merged);   // reads merged.sessionIntent; unknown → 'default'
  merged.readiness = normalizeReadiness(merged.readiness);
  // v4.8.8: today-only coach session tweaks — repaired like readiness (not schema-versioned). Any
  // stamp that doesn't match the current session index is dropped (a rolled-over session invalidates them).
  merged.sessionTweaks = normalizeSessionTweaks(merged.sessionTweaks, merged.session);
  merged.doneToday = normalizeDone(merged.doneToday);
  // v4.6: the v4.2 24h-feedback region-status map is retired — drop any stale persisted copy.
  delete merged.regionStatus;

  if (legacy) {
    merged.intensity = migrateIntensity(obj.intensity || {}, routine);
    merged.routineHistory = [];   // old history is v1-shaped; clearing is acceptable per spec
  }

  // Clamp stored ladder levels to the current ladder length — a routine edit (or
  // the v2.4 weight reshape) can change a ladder's size under a saved override.
  Object.keys(merged.intensity || {}).forEach((name) => {
    const ov = merged.intensity[name];
    if (!ov || typeof ov.level !== 'number') return;
    const ex = findExerciseByName(routine, name);
    if (!ex) return;
    const lvl = clamp(ov.level, 0, progressionLadder(ex).length - 1);
    if (lvl <= 0) delete merged.intensity[name];
    else merged.intensity[name] = { level: lvl };
  });
  return merged;
}

let savedText = null;              // the stored text as this copy of the app last wrote or read it
let saveError = '';                // why the last save failed; render() shows it until one succeeds

function saveState() {
  const text = JSON.stringify(state);
  try { localStorage.setItem(V2_KEY, text); savedText = text; saveError = ''; }
  catch (e) { saveError = 'Not saved' + (e && e.name === 'QuotaExceededError' ? ': storage full' : ''); }
}

// v4.13.4: the app can be open twice (installed and in a browser tab) on the one store. What the other
// copy saved is taken over here before this one saves again: a save writes the whole state, and an older
// one would undo it all. Returns true when there was something to take over.
function adoptStored() {
  let next, raw;
  try {
    raw = localStorage.getItem(V2_KEY);
    if (!raw || raw === savedText) return false;
    next = normalizeState(JSON.parse(raw));
  } catch (e) { return false; }
  next.view = state.view;          // each copy stays on its own tab
  state = next;
  savedText = raw;
  return true;
}

async function loadSeed() {
  const res = await fetch('routine-seed.json');
  if (!res.ok) throw new Error('seed fetch ' + res.status);
  return res.json();
}

/* --- 3. Routine schema validator (Phase 3, rewritten v3.0) ---------------- *
 * Standalone, no deps. Returns { valid, errors[] } with human-readable paths.
 * Reused by the manual JSON editor and the LLM edit flow.
 *
 * v3.0 schema: goals have a `kind` ("training" | "care"); training goals carry a
 * numeric weight, care goals do not. blocks = { warmup[], moves[], cooldown[] }.
 * A `moves` entry has a `section` ("floor"|"weights"|"machines"), a `goalScores`
 * map (trainingGoalId -> integer 0..10), an optional `care` array of care-goal ids,
 * and (v3.7) an optional `tags` array of ids from the routine's top-level `tags`
 * catalog. warmup/cooldown entries keep a `goals` tag array. Extra fields (group,
 * rest, progression, tempoNote, alwaysInShort, muscle) are allowed.
 */
const SECTIONS = ['floor', 'weights', 'machines'];
// v4.0 (Phase 1): family `phase` ordering ranks and the load-region keys a move's
// `loads` object may carry. Both are data facts the Phase 2 generator reasons over.
const FAMILY_PHASES = ['power', 'strength', 'skill-strength', 'trunk', 'accessory'];
const LOAD_KEYS = ['impact', 'shin', 'knee', 'foot', 'wrist', 'elbow', 'lumbar'];
// v4.3 (Phase 5): warm-up engine. Modules carry a role and are eligible in a subset of the
// three delivery contexts; buildWarmup assembles them by context + mode + rotation + readiness.
const WARMUP_CONTEXTS = ['gym-impact', 'gym-lift', 'daily'];
const WARMUP_ROLES = ['care', 'raise', 'mobilize', 'activate', 'potentiate'];
const WARMUP_MODES = ['short', 'standard', 'long'];
// Output ordering of assembled warm-up moves: raise → care → mobilize → activate → potentiate.
const WARMUP_ROLE_ORDER = ['raise', 'care', 'mobilize', 'activate', 'potentiate'];
// v4.4 (Phase 6): cool-down engine. Modules reuse the warm-up module shape/contexts; roles are
// flex → care → downshift, which is also the assembled output order. (Two consts for symmetry
// with WARMUP_ROLES / WARMUP_ROLE_ORDER even though they're currently equal.)
const COOLDOWN_ROLES = ['flex', 'care', 'downshift'];
const COOLDOWN_ROLE_ORDER = ['flex', 'care', 'downshift'];
// v4.5 (Phase 7): daily practice engine. Modules reuse the warm-up module shape; roles are
// stim → skill → armor, which is also the assembled output order. Daily history is separate — its loads
// gate on readiness only (like the cool-down); they never feed recency or region-status decay.
const DAILY_ROLES = ['stim', 'skill', 'armor'];
const DAILY_ROLE_ORDER = ['stim', 'skill', 'armor'];

function validateRoutine(routine) {
  const errors = [];
  if (!routine || typeof routine !== 'object' || Array.isArray(routine)) {
    return { valid: false, errors: ['Routine must be a JSON object'] };
  }

  ['version', 'goals', 'blocks'].forEach((f) => {
    if (!(f in routine)) errors.push('Missing required top-level field: ' + f);
  });
  if ('version' in routine && typeof routine.version !== 'number') {
    errors.push('version must be a number');
  }

  const trainingIds = [];
  const careIds = [];
  if (!Array.isArray(routine.goals)) {
    errors.push('goals must be an array of { id, name, kind, colorId, weight? }');
  } else {
    routine.goals.forEach((g, i) => {
      if (!g || typeof g !== 'object' || Array.isArray(g)) {
        errors.push('goals[' + i + '] must be an object'); return;
      }
      if (typeof g.id !== 'string' || !g.id) errors.push('goals[' + i + '] missing string "id"');
      if (typeof g.name !== 'string' || !g.name) errors.push('goals[' + i + '] missing string "name"');
      if (g.kind !== 'training' && g.kind !== 'care') {
        errors.push('goals[' + i + '] (' + (g.id || i) + ') "kind" must be "training" or "care"');
      }
      if (g.kind === 'training') {
        if (typeof g.weight !== 'number' || g.weight < 0) {
          errors.push('goals[' + i + '] (' + (g.id || i) + ') training goal "weight" must be a number >= 0');
        }
        if (typeof g.id === 'string') trainingIds.push(g.id);
      } else if (g.kind === 'care' && typeof g.id === 'string') {
        careIds.push(g.id);
      }
    });
  }
  const knownGoals = trainingIds.concat(careIds);

  // v3.7: optional top-level `tags` catalog — [{ id, name, auto? }]. ids unique;
  // `auto`, when present, must be "day". Move `tags` are validated against these ids.
  const tagIds = [];
  if ('tags' in routine) {
    if (!Array.isArray(routine.tags)) {
      errors.push('tags must be an array of { id, name, auto? }');
    } else {
      const seenTag = new Set();
      routine.tags.forEach((t, i) => {
        if (!t || typeof t !== 'object' || Array.isArray(t)) {
          errors.push('tags[' + i + '] must be an object'); return;
        }
        if (typeof t.id !== 'string' || !t.id) errors.push('tags[' + i + '] missing string "id"');
        if (typeof t.name !== 'string' || !t.name) errors.push('tags[' + i + '] missing string "name"');
        if ('auto' in t && t.auto !== 'day') {
          errors.push('tags[' + i + '] (' + (t.id || i) + ') "auto" must be "day" when present');
        }
        if (typeof t.id === 'string' && t.id) {
          if (seenTag.has(t.id)) errors.push('tags: duplicate tag id "' + t.id + '"');
          seenTag.add(t.id); tagIds.push(t.id);
        }
      });
    }
  }

  // v4.0 (Phase 1): optional top-level `families` catalog — [{ id, name, phase, maxPerSession? }].
  // ids unique; `phase` one of the five ordering ranks; `maxPerSession` a positive integer when
  // present (defaults to 1). Move `family` is validated against these ids. Mirrors `tags` above.
  const familyIds = [];
  if ('families' in routine) {
    if (!Array.isArray(routine.families)) {
      errors.push('families must be an array of { id, name, phase, maxPerSession? }');
    } else {
      const seenFam = new Set();
      routine.families.forEach((f, i) => {
        if (!f || typeof f !== 'object' || Array.isArray(f)) {
          errors.push('families[' + i + '] must be an object'); return;
        }
        if (typeof f.id !== 'string' || !f.id) errors.push('families[' + i + '] missing string "id"');
        if (typeof f.name !== 'string' || !f.name) errors.push('families[' + i + '] missing string "name"');
        if (FAMILY_PHASES.indexOf(f.phase) === -1) {
          errors.push('families[' + i + '] (' + (f.id || i) + ') "phase" must be one of ' + FAMILY_PHASES.join(', '));
        }
        if ('maxPerSession' in f && !(Number.isInteger(f.maxPerSession) && f.maxPerSession > 0)) {
          errors.push('families[' + i + '] (' + (f.id || i) + ') "maxPerSession" must be a positive integer');
        }
        if (typeof f.id === 'string' && f.id) {
          if (seenFam.has(f.id)) errors.push('families: duplicate family id "' + f.id + '"');
          seenFam.add(f.id); familyIds.push(f.id);
        }
      });
    }
  }

  const range = routine.structure && routine.structure.sliders && routine.structure.sliders.moves;
  if (range != null && !(Array.isArray(range) && range.length === 2 && range.every(Number.isFinite) && range[0] < range[1])) {
    errors.push('structure.sliders.moves must be [lowest, highest]');
  }

  const blocks = routine.blocks;
  if (!blocks || typeof blocks !== 'object' || Array.isArray(blocks)) {
    errors.push('blocks must be an object');
    return { valid: errors.length === 0, errors };
  }

  function validateDose(ex, path, label) {
    const d = ex.dose;
    if (!d || typeof d !== 'object') {
      errors.push(path + ' (' + label + '): dose must be an object'); return;
    }
    if (!Number.isInteger(d.sets) || d.sets < 1 || d.sets > 6) {
      errors.push(path + ' (' + label + '): dose.sets must be an integer 1–6 (got ' + JSON.stringify(d.sets) + ')');
    }
    if (typeof d.amount !== 'number' || !(d.amount > 0)) {
      errors.push(path + ' (' + label + '): dose.amount must be a number > 0 (got ' + JSON.stringify(d.amount) + ')');
    }
    if ('unit' in d && !UNITS.includes(d.unit)) {
      errors.push(path + ' (' + label + '): unknown unit "' + d.unit + '" (allowed: ' + UNITS.join(', ') + ')');
    }
    if ('weight' in d && !(typeof d.weight === 'number' && d.weight > 0)) {
      errors.push(path + ' (' + label + '): dose.weight must be a number > 0 (got ' + JSON.stringify(d.weight) + ')');
    }
  }

  function validateCommon(ex, path, label) {
    if ('rest' in ex && !(Number.isInteger(ex.rest) && ex.rest > 0)) {
      errors.push(path + ' (' + label + '): rest must be a positive integer (seconds)');
    }
    if ('muscle' in ex && (typeof ex.muscle !== 'string' || !ex.muscle)) {
      errors.push(path + ' (' + label + '): muscle must be a non-empty string');
    }
    if ('progression' in ex) {
      const p = ex.progression;
      if (!p || typeof p !== 'object' || Array.isArray(p)) {
        errors.push(path + ' (' + label + '): progression must be an object');
      } else {
        ['step', 'max', 'maxSets', 'weightStep'].forEach((k) => {
          if (k in p && !(typeof p[k] === 'number' && p[k] > 0)) {
            errors.push(path + ' (' + label + '): progression.' + k + ' must be a number > 0');
          }
        });
      }
    }
  }

  // A "moves" entry: section + goalScores (+ optional care).
  function validateMove(ex, path) {
    if (!ex || typeof ex !== 'object' || Array.isArray(ex)) {
      errors.push(path + ': move must be an object'); return;
    }
    const label = ex.name ? '"' + ex.name + '"' : path;
    ['name', 'dose', 'why', 'section', 'goalScores'].forEach((f) => {
      if (!(f in ex)) errors.push(path + ' (' + label + '): missing required field "' + f + '"');
    });
    if ('section' in ex && SECTIONS.indexOf(ex.section) === -1) {
      errors.push(path + ' (' + label + '): section must be one of ' + SECTIONS.join(', ') + ' (got ' + JSON.stringify(ex.section) + ')');
    }
    if ('goalScores' in ex) {
      const gs = ex.goalScores;
      if (!gs || typeof gs !== 'object' || Array.isArray(gs)) {
        errors.push(path + ' (' + label + '): goalScores must be an object of trainingGoalId -> 0..10');
      } else {
        Object.keys(gs).forEach((id) => {
          if (trainingIds.indexOf(id) === -1) {
            errors.push(path + ' (' + label + '): goalScores references unknown training goal "' + id + '"');
          }
          const v = gs[id];
          if (!Number.isInteger(v) || v < 0 || v > 10) {
            errors.push(path + ' (' + label + '): goalScores.' + id + ' must be an integer 0–10 (got ' + JSON.stringify(v) + ')');
          }
        });
      }
    }
    if ('care' in ex) {
      if (!Array.isArray(ex.care)) {
        errors.push(path + ' (' + label + '): care must be an array of care-goal ids');
      } else {
        ex.care.forEach((id) => {
          if (careIds.indexOf(id) === -1) errors.push(path + ' (' + label + '): care references unknown care goal "' + id + '"');
        });
      }
    }
    // v3.4: optional per-move `disabled` boolean keeps a move out of the generator pool
    // (Moves tab toggle). v3.7: optional `tags` array of ids from the routine's top-level
    // `tags` catalog; absent = no tags. Reject a non-array or an unknown id (same as
    // goalScores ids are checked).
    if ('disabled' in ex && typeof ex.disabled !== 'boolean') {
      errors.push(path + ' (' + label + '): disabled must be a boolean');
    }
    // v4.8.1: optional `noSuperset` boolean keeps a move out of every superset (supersetPairOk).
    if ('noSuperset' in ex && typeof ex.noSuperset !== 'boolean') {
      errors.push(path + ' (' + label + '): noSuperset must be a boolean');
    }
    // v4.9: optional `enjoyment` integer 1–6 (absent = the neutral default 3) — 1–5 is a gentle
    // generator multiplier (see enjoymentFactor); v4.10: 6 = Always (see isAlwaysMove).
    if ('enjoyment' in ex && (!Number.isInteger(ex.enjoyment) || ex.enjoyment < 1 || ex.enjoyment > ENJOYMENT_ALWAYS)) {
      errors.push(path + ' (' + label + '): enjoyment must be an integer 1–5, or 6 for Always');
    }
    if ('tags' in ex) {
      if (!Array.isArray(ex.tags)) {
        errors.push(path + ' (' + label + '): tags must be an array of tag ids');
      } else {
        ex.tags.forEach((id) => {
          if (tagIds.indexOf(id) === -1) {
            errors.push(path + ' (' + label + '): tags references unknown tag "' + id + '"');
          }
        });
      }
    }
    // v4.0 (Phase 1): optional functional metadata. All OPTIONAL so user-/coach-added moves
    // without them stay valid. `family` — a string id resolving into routine.families (when a
    // families catalog exists). `loads` — an object of load-region -> integer 0..3 (keys ⊆
    // LOAD_KEYS). `fatigue` — integer 1..5. `qualitySensitive` — boolean.
    if ('family' in ex) {
      if (typeof ex.family !== 'string' || !ex.family) {
        errors.push(path + ' (' + label + '): family must be a non-empty string');
      } else if (familyIds.indexOf(ex.family) === -1) {
        errors.push(path + ' (' + label + '): family references unknown family id "' + ex.family + '"');
      }
    }
    if ('loads' in ex) {
      const ld = ex.loads;
      if (!ld || typeof ld !== 'object' || Array.isArray(ld)) {
        errors.push(path + ' (' + label + '): loads must be an object of load-region -> 0..3');
      } else {
        Object.keys(ld).forEach((k) => {
          if (LOAD_KEYS.indexOf(k) === -1) {
            errors.push(path + ' (' + label + '): loads has unknown region "' + k + '" (allowed: ' + LOAD_KEYS.join(', ') + ')');
          }
          const v = ld[k];
          if (!Number.isInteger(v) || v < 0 || v > 3) {
            errors.push(path + ' (' + label + '): loads.' + k + ' must be an integer 0–3 (got ' + JSON.stringify(v) + ')');
          }
        });
      }
    }
    if ('fatigue' in ex && !(Number.isInteger(ex.fatigue) && ex.fatigue >= 1 && ex.fatigue <= 5)) {
      errors.push(path + ' (' + label + '): fatigue must be an integer 1–5 (got ' + JSON.stringify(ex.fatigue) + ')');
    }
    if ('qualitySensitive' in ex && typeof ex.qualitySensitive !== 'boolean') {
      errors.push(path + ' (' + label + '): qualitySensitive must be a boolean');
    }
    // v4.13.16: not a field of these moves, but the log reads it as a list, and with anything else no new day begins.
    if ('goals' in ex && !Array.isArray(ex.goals)) errors.push(path + ' (' + label + '): goals must be an array of goal ids');
    if ('dose' in ex) validateDose(ex, path, label);
    validateCommon(ex, path, label);
  }

  // A static (warm-up / cool-down) entry: keeps a `goals` tag array.
  function validateStatic(ex, path) {
    if (!ex || typeof ex !== 'object' || Array.isArray(ex)) {
      errors.push(path + ': exercise must be an object'); return;
    }
    const label = ex.name ? '"' + ex.name + '"' : path;
    ['name', 'dose', 'goals', 'why'].forEach((f) => {
      if (!(f in ex)) errors.push(path + ' (' + label + '): missing required field "' + f + '"');
    });
    if ('goals' in ex) {
      if (!Array.isArray(ex.goals) || ex.goals.length === 0) {
        errors.push(path + ' (' + label + '): goals must be a non-empty array of goal ids');
      } else {
        ex.goals.forEach((id) => {
          if (knownGoals.indexOf(id) === -1) errors.push(path + ' (' + label + '): unknown goal "' + id + '"');
        });
      }
    }
    // v4.13.16: likewise the cards, which stop the whole tab.
    if ('care' in ex && !Array.isArray(ex.care)) errors.push(path + ' (' + label + '): care must be an array of care-goal ids');
    if ('dose' in ex) validateDose(ex, path, label);
    validateCommon(ex, path, label);
  }

  function validateArray(arr, path, validator) {
    if (!Array.isArray(arr)) { errors.push('blocks.' + path + ' must be an array'); return; }
    const seen = new Set();
    arr.forEach((ex, i) => {
      validator(ex, 'blocks.' + path + '[' + i + ']');
      if (ex && ex.name) {
        if (seen.has(ex.name)) errors.push('blocks.' + path + ': duplicate exercise name "' + ex.name + '"');
        seen.add(ex.name);
      }
    });
  }

  // v4.3 (Phase 5): a warm-up module move keeps the static shape (name/dose/goals/why +
  // optional progression, via validateStatic) and may additionally carry `loads` (real
  // tissue work — same 0..3 LOAD_KEYS as pool moves; potentiate/ankle moves use it).
  function validateWarmupMove(ex, path) {
    validateStatic(ex, path);
    if (!ex || typeof ex !== 'object') return;
    const label = ex.name ? '"' + ex.name + '"' : path;
    if ('loads' in ex) {
      const ld = ex.loads;
      if (!ld || typeof ld !== 'object' || Array.isArray(ld)) {
        errors.push(path + ' (' + label + '): loads must be an object of load-region -> 0..3');
      } else {
        Object.keys(ld).forEach((k) => {
          if (LOAD_KEYS.indexOf(k) === -1) {
            errors.push(path + ' (' + label + '): loads has unknown region "' + k + '" (allowed: ' + LOAD_KEYS.join(', ') + ')');
          }
          const v = ld[k];
          if (!Number.isInteger(v) || v < 0 || v > 3) {
            errors.push(path + ' (' + label + '): loads.' + k + ' must be an integer 0–3 (got ' + JSON.stringify(v) + ')');
          }
        });
      }
    }
  }

  // v4.3/v4.4: a module list (warm-up or cool-down). Each module: unique string id, name, a role
  // from `roles`, optional contexts/pinnedIn subsets of the three context ids (pinnedIn ⊆ effective
  // contexts), optional positive-int pick ≤ moves.length, and a non-empty moves array validated
  // like static entries (+ optional loads). `listLabel` is the blocks.* key for error paths.
  function validateModuleList(list, listLabel, roles) {
    if (!Array.isArray(list) || list.length === 0) {
      errors.push('blocks.' + listLabel + ' must be a non-empty array'); return;
    }
    const seenId = new Set();
    list.forEach((m, i) => {
      const path = 'blocks.' + listLabel + '[' + i + ']';
      if (!m || typeof m !== 'object' || Array.isArray(m)) { errors.push(path + ' must be an object'); return; }
      const label = m.id ? '"' + m.id + '"' : path;
      if (typeof m.id !== 'string' || !m.id) errors.push(path + ': module missing string "id"');
      else {
        if (seenId.has(m.id)) errors.push('blocks.' + listLabel + ': duplicate module id "' + m.id + '"');
        seenId.add(m.id);
      }
      if (typeof m.name !== 'string' || !m.name) errors.push(path + ' (' + label + '): module missing string "name"');
      if (roles.indexOf(m.role) === -1) {
        errors.push(path + ' (' + label + '): role must be one of ' + roles.join(', ') + ' (got ' + JSON.stringify(m.role) + ')');
      }
      let effContexts = WARMUP_CONTEXTS;
      if ('contexts' in m) {
        if (!Array.isArray(m.contexts) || m.contexts.some((c) => WARMUP_CONTEXTS.indexOf(c) === -1)) {
          errors.push(path + ' (' + label + '): contexts must be a subset of ' + WARMUP_CONTEXTS.join(', '));
        } else effContexts = m.contexts;
      }
      if ('pinnedIn' in m) {
        if (!Array.isArray(m.pinnedIn) || m.pinnedIn.some((c) => WARMUP_CONTEXTS.indexOf(c) === -1)) {
          errors.push(path + ' (' + label + '): pinnedIn must be a subset of ' + WARMUP_CONTEXTS.join(', '));
        } else if (m.pinnedIn.some((c) => effContexts.indexOf(c) === -1)) {
          errors.push(path + ' (' + label + '): pinnedIn must be a subset of its contexts');
        }
      }
      if (!Array.isArray(m.moves) || m.moves.length === 0) {
        errors.push(path + ' (' + label + '): moves must be a non-empty array');
      } else {
        if ('pick' in m && !(Number.isInteger(m.pick) && m.pick > 0 && m.pick <= m.moves.length)) {
          errors.push(path + ' (' + label + '): pick must be a positive integer ≤ moves.length (got ' + JSON.stringify(m.pick) + ')');
        }
        const seenMove = new Set();
        m.moves.forEach((mv, j) => {
          validateWarmupMove(mv, path + '.moves[' + j + ']');
          if (mv && mv.name) {
            if (seenMove.has(mv.name)) errors.push(path + ' (' + label + '): duplicate move name "' + mv.name + '"');
            seenMove.add(mv.name);
          }
        });
      }
    });
  }
  // blocks.warmupModules (replaces blocks.warmup), blocks.dailyModules (replaces the hardcoded
  // daily stim) and blocks.cooldownModules (replaces blocks.cooldown). The old flat blocks.warmup
  // / blocks.cooldown are no longer required or validated.
  function validateWarmupModules() { validateModuleList(blocks.warmupModules, 'warmupModules', WARMUP_ROLES); }
  function validateDailyModules() { validateModuleList(blocks.dailyModules, 'dailyModules', DAILY_ROLES); }
  function validateCooldownModules() { validateModuleList(blocks.cooldownModules, 'cooldownModules', COOLDOWN_ROLES); }

  validateWarmupModules();
  validateDailyModules();
  validateCooldownModules();

  if (!Array.isArray(blocks.moves)) {
    errors.push('blocks.moves must be an array');
  } else if (blocks.moves.length < 1) {
    errors.push('blocks.moves must have at least one move');
  } else {
    validateArray(blocks.moves, 'moves', validateMove);
  }

  return { valid: errors.length === 0, errors };
}

/* --- 4. Session selection (the Phase 4 hook) ------------------------------ */

// A on odd sessions, B on even.
function currentDay(session) { return (session % 2 === 1) ? 'A' : 'B'; }

// Goal lookups for rendering (color chip + label) and scoring.
function goalById(id) {
  const goals = (state && state.routine && state.routine.goals) || [];
  return goals.find((g) => g && g.id === id) || null;
}
function goalColor(id) { const g = goalById(id); return (g && g.colorId) || 'gray'; }
function goalName(id) { const g = goalById(id); return (g && g.name) || id; }

// v3.0: care goals are always on; a training goal is "active" iff weight > 0.
function goalActive(id) {
  const g = goalById(id);
  if (!g) return false;
  return g.kind === 'care' ? true : (typeof g.weight === 'number' && g.weight > 0);
}

// The routine's training goals (kind === "training"). Reads state.routine to
// stay consistent with buildSession(state); tests inject state via _set.
function trainingGoals() {
  return ((state && state.routine && state.routine.goals) || [])
    .filter((g) => g && g.kind === 'training');
}

// Index of a goal id within routine.goals (stable tie-break for chips/top-goal).
function goalOrderIndex(id) {
  const goals = (state && state.routine && state.routine.goals) || [];
  const i = goals.findIndex((g) => g && g.id === id);
  return i < 0 ? 999 : i;
}

// v3.7: generic tag system (replaces the joint-friendly toggles AND the dayLock
// filter). A routine carries a top-level `tags` list [{ id, name, auto? }]; a move
// carries an optional `tags` array of those ids. Each tag resolves to a 1–5 priority
// that either drops the move (1) or scales its score (see tagMultiplier).

// Index the routine's tags by id (for O(1) lookup in the scorer). Pure.
function tagIndex(routine) {
  const out = {};
  ((routine && routine.tags) || []).forEach((t) => { if (t && t.id) out[t.id] = t; });
  return out;
}

function tagById(id) {
  return ((state && state.routine && state.routine.tags) || []).find((t) => t && t.id === id) || null;
}

// v4.0 (Phase 1): resolve a move's family id to its catalog entry (for the Moves-tab chip).
// Delegates to the pure moveFamilyEntry so the catalog lookup lives in one place.
function familyById(id) {
  return moveFamilyEntry(state && state.routine, { family: id });
}

/* --- v4.0 (Phase 2): move-metadata accessors with defaults ----------------- *
 * User/coach-added moves may lack the Phase-1 metadata. These centralise the
 * defaults (loads 0 per key; fatigue 3; missing/unknown family → no cap, no
 * coverage match, ordering rank "strength"). All pure. */
function moveLoad(move, key) {
  const v = move && move.loads && move.loads[key];
  return (typeof v === 'number' && v > 0) ? v : 0;
}
function moveFatigue(move) {
  const f = move && move.fatigue;
  return (typeof f === 'number' && f >= 1) ? f : 3;
}
// A move's family id, or null if missing (used for caps/coverage/ordering).
function moveFamilyId(move) {
  return (move && typeof move.family === 'string' && move.family) ? move.family : null;
}
// A move's family catalog entry against a routine (pure — no global state). null if unknown.
function moveFamilyEntry(routine, move) {
  const id = moveFamilyId(move);
  if (!id) return null;
  return ((routine && routine.families) || []).find((f) => f && f.id === id) || null;
}
// Ordering rank of a move's family phase (power 0 … accessory 4; unknown/missing → strength 1).
function moveFamilyRank(routine, move) {
  const fam = moveFamilyEntry(routine, move);
  const idx = fam ? FAMILY_PHASES.indexOf(fam.phase) : -1;
  return idx === -1 ? 1 : idx;
}
// Per-session cap for a move's family (default 1). Missing/unknown family → no cap (Infinity).
function moveMaxPerFamily(routine, move) {
  const fam = moveFamilyEntry(routine, move);
  if (!fam) return Infinity;
  return (typeof fam.maxPerSession === 'number' && fam.maxPerSession >= 1) ? fam.maxPerSession : 1;
}
// "Arm-support" load: wrist OR elbow ≥ 2 (a budget category and a superset incompatibility).
function isArmSupport(move) {
  return moveLoad(move, 'wrist') >= 2 || moveLoad(move, 'elbow') >= 2;
}

/* --- v4.0 (Phase 2): generator budgets & coverage template ----------------- *
 * Data facts kept as code constants (no schema change this phase). Note: a move
 * whose single-key load already exceeds a session budget can never be selected
 * with that budget — e.g. an impact-3 move is excluded outright at weeklyClasses 2
 * (impact budget 2). That is intended: the classes supply that week's impact. */
const HIGH_FATIGUE = 4;                       // "high-fatigue" threshold (fatigue ≥ 4)
const GENERATOR_BUDGETS = {
  impactByClasses: { 0: 4, 1: 3, 2: 2 },      // Σ moveLoad(impact) over the session, by weeklyClasses
  highFatigue: 2,                             // max moves with fatigue ≥ 4
  armSupport: 2,                              // max arm-support moves (wrist∨elbow ≥ 2)
  lumbar: 2                                    // max moves with lumbar ≥ 2
};
// Ordered coverage slots (soft). Each lists the families that satisfy it; while an
// active slot is unfilled, candidates in its families get a ×COVERAGE_BOOST nudge.
const COVERAGE_SLOTS = [
  ['trunk-anti-extension', 'gymnastics-shape'],               // 1 trunk control
  ['trunk-anti-rotation'],                                    // 2 anti-rotation
  ['shin-dorsiflexion', 'calf-soleus'],                       // 3 shin/ankle
  ['squat-knee', 'single-leg'],                               // 4 squat/single-leg
  ['hinge-hamstring'],                                        // 5 hinge
  ['horizontal-pull', 'posture-accessory'],                   // 6 pull
  ['gymnastics-shape', 'handstand-support']                   // 7 gymnastics-specific
];
const COVERAGE_BOOST = 1.5;

// weeklyClasses is 0|1|2 (default 1). Pure reader with the default baked in.
function weeklyClasses(settings) {
  const v = settings && settings.weeklyClasses;
  return (v === 0 || v === 1 || v === 2) ? v : 1;
}

/* --- v4.1 (Phase 3): readiness caps + session intents ---------------------- *
 * Per-session body-state (state.readiness) and one intent (state.sessionIntent)
 * enter the generator as extra HARD FILTERS and BUDGET MODIFIERS. Deterministic:
 * they are read from state, never RNG/Date. Budgets only tighten (compose over the
 * weeklyClasses base via Math.min); readiness/intent caps only remove candidates. */
const SESSION_INTENTS = ['default', 'gym-prep', 'recovery', 'low-impact', 'short', 'upper'];
const INTENT_LABELS = {
  'default': 'Default', 'gym-prep': 'Gym prep', 'recovery': 'Recovery',
  'low-impact': 'Low impact', 'short': 'Short', 'upper': 'Upper'
};
// Normalized session intent for a state (unknown/missing → 'default'). Pure — also
// tolerates being handed a bare settings object (has no sessionIntent → 'default').
function sessionIntent(st) {
  const v = st && st.sessionIntent;
  return SESSION_INTENTS.indexOf(v) >= 0 ? v : 'default';
}
// Per-load-key caps this session, from readiness regions + intent. Only capped keys are
// present; value = the max allowed load for that key (a move with load > cap is out).
//   region light → 1 · region skip → 0 · back maps to lumbar · wrist light → wrist & elbow 1,
//   wrist skip → wrist 0 but elbow stays 1 (most elbow load rides on hand support, don't zero
//   it) · intent 'upper' → impact/shin/knee/foot all 0 (a legs-off day).
// When two sources cap the same key, the more restrictive (min) wins. Pure given state.
function readinessCaps(st) {
  const r = (st && st.readiness && typeof st.readiness === 'object') ? st.readiness : {};
  const caps = {};
  const cap = (key, v) => { caps[key] = (key in caps) ? Math.min(caps[key], v) : v; };
  const region = (val, key) => {
    if (val === 'light') cap(key, 1);
    else if (val === 'skip') cap(key, 0);
  };
  region(r.shins, 'shin');
  region(r.knee, 'knee');
  region(r.foot, 'foot');
  region(r.back, 'lumbar');
  if (r.wrist === 'light') { cap('wrist', 1); cap('elbow', 1); }
  else if (r.wrist === 'skip') { cap('wrist', 0); cap('elbow', 1); }
  if (sessionIntent(st) === 'upper') { cap('impact', 0); cap('shin', 0); cap('knee', 0); cap('foot', 0); }
  return caps;
}
// Does `move` respect every readiness cap (its load on each capped key ≤ the cap)? Pure.
function passesReadiness(move, caps) {
  const keys = Object.keys(caps || {});
  for (let i = 0; i < keys.length; i++) {
    if (moveLoad(move, keys[i]) > caps[keys[i]]) return false;
  }
  return true;
}
/* --- v4.8: readiness care promotion --------------------------------------- *
 * A region dialed to 'light' doesn't just shrink the session — it promotes the
 * low-load moves that rebuild that region (a move's `helps` array, keyed by LOAD_KEY).
 * Light only: at 'skip' the cap-0 filter already drops the helpers (they all carry
 * load 1 on their own region), and skip means rest it. Soft ×boost in selectMoves,
 * capped per region so a light day never turns into a rehab session; buildWarmup
 * additionally pins the region's prep module.
 */
const READINESS_CARE_BOOST = 2;      // score multiplier for a promotable helper
const READINESS_CARE_MAX = 2;        // max boosted picks per light region
// readiness dial name -> the LOAD_KEY its helpers are tagged with
const READINESS_REGION_LOADKEY = { shins: 'shin', knee: 'knee', foot: 'foot', back: 'lumbar', wrist: 'wrist' };
// warm-up module id -> the light regions that pin it
const READINESS_CARE_MODULES = { wrists: ['wrist'], ankles: ['shin', 'foot'] };
// The LOAD_KEYs whose readiness dial is exactly 'light' today. Pure.
function readinessLightKeys(st) {
  const r = (st && st.readiness && typeof st.readiness === 'object') ? st.readiness : {};
  const out = [];
  Object.keys(READINESS_REGION_LOADKEY).forEach((dial) => {
    if (r[dial] === 'light') out.push(READINESS_REGION_LOADKEY[dial]);
  });
  return out;
}
// Does `move` declare it helps (rebuilds) the region behind LOAD_KEY `key`? Pure.
function moveHelps(move, key) {
  return !!(move && Array.isArray(move.helps) && move.helps.indexOf(key) >= 0);
}
// Effective move-count budget for the session: intent 'short' trims two moves (floor 3);
// every other intent leaves settings.moves untouched. Pure given state.
function effectiveMoveBudget(st) {
  const moves = Math.max((st && st.settings && st.settings.moves) || 0, 0);
  return sessionIntent(st) === 'short' ? Math.max(3, moves - 2) : moves;
}
// This session's load budgets. Accepts EITHER a full state (applies readiness/intent
// modifiers) or a bare settings object (Phase-2 callers: base budgets only). Modifiers
// COMPOSE over the weeklyClasses base by taking the minimum — budgets only tighten. Pure.
function sessionBudgets(stateOrSettings) {
  const st = stateOrSettings || {};
  const settings = st.settings || st;               // full state carries .settings; else it IS settings
  const r = (st.readiness && typeof st.readiness === 'object') ? st.readiness : {};
  const intent = sessionIntent(st);
  let impact = GENERATOR_BUDGETS.impactByClasses[weeklyClasses(settings)];
  if (r.classSoon || intent === 'gym-prep') impact = Math.min(impact, 1);
  if (intent === 'low-impact' || intent === 'upper') impact = Math.min(impact, 0);
  let highFatigue = GENERATOR_BUDGETS.highFatigue;
  if (intent === 'recovery' || r.energy === 'low') highFatigue = Math.min(highFatigue, 1);
  let armSupport = GENERATOR_BUDGETS.armSupport;
  if (r.wrist !== undefined && r.wrist !== 'good') armSupport = Math.min(armSupport, 1);
  let lumbar = GENERATOR_BUDGETS.lumbar;
  if (r.back !== undefined && r.back !== 'good') lumbar = Math.min(lumbar, 1);
  return { impact: impact, highFatigue: highFatigue, armSupport: armSupport, lumbar: lumbar };
}
// v4.10: the load budgets that still bind a move rated Always. Always ignores the standing
// budgets (weekly classes, the per-session caps), but a budget that TODAY's readiness/intent
// dials tightened below its standing value keeps binding — "go easy today" outranks Always. Pure.
function alwaysBudgets(st) {
  const standing = sessionBudgets((st && st.settings) || {});
  const today = sessionBudgets(st);
  const out = {};
  Object.keys(today).forEach((k) => { out[k] = today[k] < standing[k] ? today[k] : Infinity; });
  return out;
}
// Would adding `move` to a session whose running `totals` are as given bust any
// `budgets`? Pure. totals = { impact, highFatigue, armSupport, lumbar }.
function bustsBudget(move, totals, budgets) {
  const impact = moveLoad(move, 'impact');   // v4.10: an Always move can overrun a budget; 0-load moves never bust it
  if (impact > 0 && totals.impact + impact > budgets.impact) return true;
  if (moveFatigue(move) >= HIGH_FATIGUE && totals.highFatigue + 1 > budgets.highFatigue) return true;
  if (isArmSupport(move) && totals.armSupport + 1 > budgets.armSupport) return true;
  if (moveLoad(move, 'lumbar') >= 2 && totals.lumbar + 1 > budgets.lumbar) return true;
  return false;
}
// Fold `move` into the running `totals` (mutates). Pure otherwise.
function addToBudgetTotals(totals, move) {
  totals.impact += moveLoad(move, 'impact');
  if (moveFatigue(move) >= HIGH_FATIGUE) totals.highFatigue += 1;
  if (isArmSupport(move)) totals.armSupport += 1;
  if (moveLoad(move, 'lumbar') >= 2) totals.lumbar += 1;
}
// Soft coverage multiplier for `move` given the per-family pick counts so far and how
// many leading slots are active: ×COVERAGE_BOOST if the move's family belongs to an
// active slot that has no chosen family yet, else ×1. Applied once. Pure.
function coverageBoost(move, famCount, activeSlots) {
  const fam = moveFamilyId(move);
  if (!fam) return 1;
  for (let s = 0; s < activeSlots && s < COVERAGE_SLOTS.length; s++) {
    const slot = COVERAGE_SLOTS[s];
    if (slot.indexOf(fam) === -1) continue;
    if (!slot.some((f) => (famCount[f] || 0) > 0)) return COVERAGE_BOOST;   // slot unfilled → boost
  }
  return 1;
}
// Number of leading coverage slots that apply for a given move count. Pure.
function activeSlotCount(moveCount) {
  return Math.min(COVERAGE_SLOTS.length, Math.max(3, (moveCount | 0) - 2));
}
// Stable-sort moves by family phase rank (power → strength → skill-strength → trunk →
// accessory; unknown → strength). Preserves prior order within a rank. Pure.
function orderByPhase(routine, moves) {
  return (moves || [])
    .map((m, i) => ({ m: m, i: i, rank: moveFamilyRank(routine, m) }))   // rank once per move
    .sort((a, b) => (a.rank - b.rank) || (a.i - b.i))
    .map((o) => o.m);
}
// Shared superset pairing predicate (v4.0) — the SINGLE rule used directly by render
// grouping (groupSupersets) and transitively by the bias scorer (wouldSuperset, which
// delegates to groupSupersets) so the two cannot drift. True iff moves `a` and `b` may
// share a superset group. Pure.
// v4.8.1: a move flagged noSuperset is never grouped into a superset, on either side.
function supersetPairOk(a, b) {
  if (!a || !b) return false;
  if (a.noSuperset || b.noSuperset) return false;                          // v4.8.1: opt out of supersets
  if ((a.location || 'floor') !== (b.location || 'floor')) return false;   // existing: same location
  if (a.muscle && b.muscle && a.muscle === b.muscle) return false;         // existing: no shared muscle
  const fa = moveFamilyId(a), fb = moveFamilyId(b);
  if (fa && fb && fa === fb) return false;                                 // different family (missing = compatible)
  if (moveFatigue(a) + moveFatigue(b) > 6) return false;                   // fatigue sum ≤ 6
  // Not both quality-sensitive — v4.9.1 exception: a jump/plyo (impact ≥ 1) may pair with a
  // no-impact quality move (e.g. Jump tucks + Hollow body hold): the legs rest while the trunk or
  // arms work, so neither set's quality suffers. Two no-impact quality moves still never pair.
  if (a.qualitySensitive && b.qualitySensitive &&
      (moveLoad(a, 'impact') >= 1) === (moveLoad(b, 'impact') >= 1)) return false;
  if (isArmSupport(a) && isArmSupport(b)) return false;                    // not both arm-support
  if (moveLoad(a, 'impact') >= 1 && moveLoad(b, 'impact') >= 1) return false; // not both impact ≥ 1
  return true;
}

// Tag priority (1–5) → score multiplier. ONE tunable table. Priority 1 is handled
// upstream as pool exclusion (never multiplied); anything outside 2–5 is neutral (×1).
const TAG_PRIORITY_MULT = { 2: 0.6, 3: 1, 4: 1.5, 5: 2.5 };
function tagMultiplier(priority) {
  return Object.prototype.hasOwnProperty.call(TAG_PRIORITY_MULT, priority) ? TAG_PRIORITY_MULT[priority] : 1;
}

// Human-readable meaning of each 1–5 level (shared by the settings sliders).
const TAG_LEVEL_LABEL = { 1: 'Hard avoid', 2: 'Lower priority', 3: 'No effect', 4: 'Slight priority', 5: 'Higher priority' };

// Effective 1–5 priority of a tag for scoring. Auto "day" tags are a SOFT preference
// derived from the session's A/B day (today's day → 4, the other → 2) — never a hard
// lock. Every other tag reads settings.tagPriority (default 3). Pure.
function tagEffectivePriority(tag, settings, day) {
  if (!tag) return 3;
  // v4.7: gym-only is no longer a slider — it's driven by the At gym / At home location toggle
  // (settings.atGym). At gym → neutral 3 on this 1–5 scale (the slight at-gym preference is a
  // separate sub-slider-step multiplier applied in tagScoreFactor, see GYM_ONLY_AT_GYM_MULT);
  // At home → hard-exclude (1).
  // settings.tagPriority['gym-only'] is ignored (kept but dead). Missing/true settings default to gym.
  if (tag.id === 'gym-only') return (settings && settings.atGym === false) ? 1 : 3;
  if (tag.auto === 'day') {
    const isToday = (day === 'A' && tag.id === 'day-a') || (day === 'B' && tag.id === 'day-b');
    return isToday ? 4 : 2;
  }
  const p = settings && settings.tagPriority && settings.tagPriority[tag.id];
  return (typeof p === 'number') ? p : 3;
}

// v4.9: a VERY slight preference for equipment (gym-only) moves while At gym — being at the
// gym is the only chance to do them, so they get a nudge, deliberately far smaller than one
// slider step (a step is ×1.5). Applied on top of the neutral priority-3 multiplier in
// tagScoreFactor; At home the tag still hard-excludes, so this never fires there.
const GYM_ONLY_AT_GYM_MULT = 1.15;

// Resolve a move's tags into { excluded, mult }: any tag at effective priority 1
// excludes the move from the pool; otherwise the per-tag multipliers multiply
// together. A move with no tags is neutral. Pure given (move, routine, settings, day).
function tagScoreFactor(move, routine, settings, day) {
  const ids = (move && Array.isArray(move.tags)) ? move.tags : [];
  if (!ids.length) return { excluded: false, mult: 1 };
  const byId = tagIndex(routine);
  let mult = 1;
  for (let i = 0; i < ids.length; i++) {
    const tag = byId[ids[i]];
    if (!tag) continue;                 // unknown id — ignore (validator rejects on save)
    const p = tagEffectivePriority(tag, settings, day);
    if (p <= 1) return { excluded: true, mult: 0 };
    mult *= tagMultiplier(p);
    // v4.9: slight at-gym bias (only reachable when At gym — At home returned p === 1 above).
    if (tag.id === 'gym-only') mult *= GYM_ONLY_AT_GYM_MULT;
  }
  return { excluded: false, mult: mult };
}

/* --- v4.9: per-move enjoyment (1–5, plus 6 = Always) ----------------------- *
 * How much the athlete likes doing a move. Stored as an optional integer `enjoyment`
 * ON THE MOVE OBJECT (routine.blocks.moves), exactly like `disabled` / `noSuperset`:
 * the field is OMITTED when it is the neutral default of 3, so no migration and no seed
 * change is needed — missing or invalid always reads back as 3. It nudges the generator
 * only: ±15% per step from neutral (1 → ×0.7 … 5 → ×1.3), well under one tag-slider step,
 * so a loved move never outranks the session's structure (family caps, load budgets,
 * readiness gating and care promotion are all untouched by it).
 * v4.10: one level above 5, ENJOYMENT_ALWAYS, is NOT a nudge: selectMoves picks those moves
 * first, every session (see alwaysBudgets for the few things that still outrank it).
 */
const ENJOYMENT_DEFAULT = 3;
const ENJOYMENT_ALWAYS = 6;
const ENJOYMENT_STEP = 0.15;
// A move's enjoyment as an integer 1–6 (6 = Always). Missing / non-number → 3; others clamp. Pure.
function moveEnjoyment(move) {
  const e = move && move.enjoyment;
  if (typeof e !== 'number' || !isFinite(e)) return ENJOYMENT_DEFAULT;
  return clamp(Math.round(e), 1, ENJOYMENT_ALWAYS);
}
// v4.10: is the move rated Always (in every session)? Pure.
function isAlwaysMove(move) {
  return moveEnjoyment(move) === ENJOYMENT_ALWAYS;
}
// Display label for an enjoyment level: '1' … '5', 'Always'. Pure.
function enjoymentLabel(enjoyment) {
  return enjoyment === ENJOYMENT_ALWAYS ? 'Always' : String(enjoyment);
}
// Score multiplier for an enjoyment level: 1 + (e - 3) × 0.15 → 0.7 / 0.85 / 1 / 1.15 / 1.3
// (Always scores like 5, which only orders Always moves among themselves). Pure.
function enjoymentFactor(enjoyment) {
  return 1 + (clamp(Math.round(enjoyment) || ENJOYMENT_DEFAULT, 1, 5) - ENJOYMENT_DEFAULT) * ENJOYMENT_STEP;
}
// Convenience: the multiplier for a move (missing enjoyment → ×1). Pure.
function moveEnjoymentFactor(move) {
  return enjoymentFactor(moveEnjoyment(move));
}

// Base goal-weighted score of a move: Σ over training goals of weight × score.
// Pure given (move, goals). A move scoring 0 is off for the current weights.
function scoreMove(move, goals) {
  const gs = (move && move.goalScores) || {};
  let total = 0;
  goals.forEach((g) => {
    const s = gs[g.id];
    if (s) total += (g.weight || 0) * s;
  });
  return total;
}

// The training goal id a move leans on most (ties -> earliest in routine.goals);
// null when the move has no positive score. Drives the primary chip + rest target.
function topGoalId(move) {
  const gs = (move && move.goalScores) || {};
  let best = null;
  Object.keys(gs).forEach((id) => {
    if (!(gs[id] > 0)) return;
    if (best == null || gs[id] > gs[best] ||
        (gs[id] === gs[best] && goalOrderIndex(id) < goalOrderIndex(best))) {
      best = id;
    }
  });
  return best;
}

// Ordered goal ids for a move's chips: positive-scored training goals (score
// desc, then routine order) followed by care ids. Used by the card renderers.
function moveChipIds(move) {
  const gs = (move && move.goalScores) || {};
  const scored = Object.keys(gs).filter((id) => gs[id] > 0)
    .sort((a, b) => (gs[b] - gs[a]) || (goalOrderIndex(a) - goalOrderIndex(b)));
  const ids = scored.slice();
  (move.care || []).forEach((id) => { if (ids.indexOf(id) === -1) ids.push(id); });
  return ids;
}

// Goal ids of any move: v3.0 moves use goalScores + care; static warm-up /
// cool-down / daily entries keep their `goals` tag array.
function moveGoalIds(ex) {
  if (ex && (ex.goalScores || ex.care)) return moveChipIds(ex);
  return (ex && ex.goals && ex.goals.length) ? ex.goals : ['recovery'];
}

// v4.13: the goal tags of a card with these moves (one, or a superset's / warm-up module's members):
// [{ id, pull }], strongest pull first. A goal at weight 0 gets no tag. `pull` is what the goal added
// to the move's score in scoreMove, its weight × the move's score for it: 0-100, on a card of several
// moves their average. It is 0 for what is never weighed: care goals, warm-up, cool-down and daily moves.
function cardTags(moves) {
  const tags = [];
  moves.forEach((ex) => moveGoalIds(ex).filter(goalActive).forEach((id) => {
    let tag = tags.find((t) => t.id === id);
    if (!tag) tags.push(tag = { id: id, pull: 0 });
    tag.pull += scoreMove(ex, [goalById(id)]) / moves.length;
  }));
  return tags.sort((a, b) => b.pull - a.pull);
}

// The names a move may have in the log, which keeps the name it had when it was done: its own, and
// `was`, those it had before the Coach renamed it (v4.13.8).
function loggedNames(ex) { return [ex.name].concat(ex.was || []); }

// Index of the most recent log entry in which this move was COMPLETED (done),
// or -1 if it was never completed.
function lastCompletedIndex(ex, log) {
  const names = loggedNames(ex);
  for (let i = log.length - 1; i >= 0; i--) {
    const hit = (log[i].exercises || []).some((e) => e.done && names.includes(e.name));
    if (hit) return i;
  }
  return -1;
}

// Per-section diminishing returns: each move already chosen in a section discounts
// that section's remaining candidates, so a strong section (usually Floor) can't
// starve Weights/Machines out of the session. Applied multiplicatively per pick.
const SECTION_DECAY = 0.85;

/*
 * v3.2 "number of moves" budget cost of a chosen set of moves. With Auto Superset
 * on, Floor moves that group into a superset (a group of >= 2) each count as HALF a
 * move — so a superset pair costs one whole move toward the slider — while every
 * other move costs one. v4.0: grouping mirrors supersetPlan exactly by phase-ordering
 * the Floor moves (orderByPhase, the render order) before groupSupersets, so the
 * selection budget and the rendered cards agree. Pure given (moves, routine).
 */
function sessionMoveCost(moves, autoSuperset, routine) {
  if (!autoSuperset) return (moves || []).length;
  const floorMoves = orderByPhase(routine, (moves || [])
    .filter((ex) => ex && (ex.section || 'floor') === 'floor' && ex.muscle));
  const grouped = new Set();
  groupSupersets(floorMoves.map((ex) => ({ ex: ex, block: 'floor' }))).forEach((g) => {
    if (g.members.length >= 2) g.members.forEach((m) => grouped.add(m.ex));
  });
  let cost = 0;
  (moves || []).forEach((ex) => { cost += grouped.has(ex) ? 0.5 : 1; });
  return cost;
}

/*
 * v3.0 move selection (replaces the staple/variety machinery). Pure given `st`.
 *   1. Pool = blocks.moves, minus disabled moves and any move a tag hard-avoids.
 *   2. baseScore = Σ training goal weight × goalScore; drop moves scoring 0.
 *   3. Recency boost: sessionsSince = sessions since the move was last completed
 *      (never -> 6, capped at 6); effective = base × (1 + 0.1 × sessionsSince).
 *      v4.9: × the move's enjoyment factor (1 + (enjoyment-3) × 0.15, default 3 = ×1).
 *      Warm-up / cool-down / Daily are rotation-picked, not scored, so enjoyment does
 *      not apply there.
 *      v4.10: moves rated Always (enjoyment 6) are taken before anything else and skip
 *      the score-0 drop, family caps, standing load budgets and the `moves` limit; they
 *      use up slots, so the rest of the session is built around them. Off, hard-avoid
 *      tags / At home, readiness caps and dial-tightened budgets still exclude them.
 *   4. Greedily take picks until the session cost reaches `moves`: each pick maximizes
 *      effective × SECTION_DECAY^(already-picked in that move's section),
 *      deterministic tie-break by pool order. The decay keeps the session from
 *      flooding with one section's moves so every populated section stays present.
 *      v4.8.1: a candidate is eligible only if adding it keeps total cost <= `moves`
 *      (superset members cost 0.5), so the session never overshoots the slider.
 * Returns the selected move objects in their original pool order.
 * v4.11: `forced` = moves already completed today that the plan would otherwise lose. They go in
 * before everything else, past every filter, and use up slots and budgets like any pick.
 */
function selectMoves(st, forced) {
  forced = forced || [];
  const b = (st.routine && st.routine.blocks) || {};
  // v3.7: drop moves the user disabled in the Moves tab, and any move a tag hard-avoids
  // (a tag at effective priority 1). Surviving moves keep a per-tag score multiplier
  // (mult) — priority 2→×0.6, 3→×1, 4→×1.5, 5→×2.5. Day A/B are auto tags: a SOFT
  // same-day preference (no hard lock), so a B-tagged move can appear on an A day.
  const day = currentDay(st.session);
  const settings = st.settings || {};
  // v4.1 (Phase 3): readiness/intent hard-filter caps — a move exceeding a capped load
  // key (shins/knee/foot/back/wrist light|skip, intent 'upper') is
  // out of today's pool, right alongside the disabled / tag-priority-1 exclusions.
  const caps = readinessCaps(st);
  const pool = [];
  const tagMults = [];
  const isForced = (move) => forced.indexOf(move) >= 0;
  const inPool = {};
  (b.moves || []).forEach((ex) => {
    if (!ex) return;
    inPool[ex.name] = true;
    const kept = forced.find((m) => m.name === ex.name);
    if (kept) { pool.push(kept); tagMults.push(1); return; }
    if (ex.disabled) return;
    if (!passesReadiness(ex, caps)) return;
    const f = tagScoreFactor(ex, st.routine, settings, day);
    if (f.excluded) return;
    pool.push(ex);
    tagMults.push(f.mult);
  });
  forced.forEach((m) => { if (!inPool[m.name]) { pool.push(m); tagMults.push(1); } });   // deleted since
  const goals = ((st.routine && st.routine.goals) || []).filter((g) => g && g.kind === 'training');
  const log = st.log || [];
  // v4.1: intent 'short' trims the move budget by two (floor 3); otherwise settings.moves.
  const count = effectiveMoveBudget(st);

  const scored = [];
  // v4.8: readiness care promotion — regions at 'light' promote their low-load helpers.
  const lightKeys = readinessLightKeys(st);
  pool.forEach((move, i) => {
    const base = scoreMove(move, goals);
    if (base <= 0 && !isAlwaysMove(move) && !isForced(move)) return;
    const last = lastCompletedIndex(move, log);
    const sessionsSince = last < 0 ? 6 : Math.min(log.length - last, 6);
    scored.push({ move, i, section: move.section || 'floor',
      helpKeys: lightKeys.filter((k) => moveHelps(move, k)),
      // v4.9: gentle per-move enjoyment nudge (×0.7 … ×1.3) folded into the effective score.
      effective: base * (1 + 0.1 * sessionsSince) * tagMults[i] * moveEnjoymentFactor(move) });
  });

  const remaining = scored.slice();
  const sectionCount = {};
  const chosen = [];
  // v4.0 (Phase 2): hard family caps + hard load budgets + soft coverage slots.
  // Family caps: once maxPerSession picks from a family, its candidates are ineligible.
  // Load budgets (session totals): a candidate whose addition busts a budget is skipped
  // this pass. Coverage: while a leading slot is unfilled, candidates in its families get
  // a ×1.5 nudge — a preference, never a quota. All deterministic (no RNG/Date).
  const budgets = sessionBudgets(st);   // v4.1: readiness/intent modifiers compose over the base
  const budgetTotals = { impact: 0, highFatigue: 0, armSupport: 0, lumbar: 0 };
  const famCount = {};
  const careCount = {};                 // v4.8: promoted care picks so far, per light LOAD_KEY
  const activeSlots = activeSlotCount(count);
  // v3.2: superset members each cost half a move toward the budget (see sessionMoveCost),
  // so a supersetting session pulls in more actual moves. Cost is measured over the chosen
  // moves in pool order, which sessionMoveCost then phase-orders exactly as they render.
  const autoSuperset = st.autoSuperset !== false;
  // v3.5/v3.7: superset bias (settings.supersetBias, 0–30, default 5). While Auto superset
  // is on, a candidate Floor move that would land in a superset group (>= 2) with the
  // already-chosen moves has its score multiplied by (1 + 0.1 * bias) — bias 10 = 2x,
  // bias 0 just disables this multiplier (the family caps / budgets / coverage of Generator
  // v2 still apply, so bias 0 no longer reproduces pre-v3.5 selection). The pair test
  // (wouldSuperset) phase-orders the floor moves to mirror render-time grouping exactly;
  // O(n^2) over the small move pool is fine.
  const bias = (st.settings && typeof st.settings.supersetBias === 'number') ? st.settings.supersetBias : 5;
  const biasOn = autoSuperset && bias > 0;
  const underBudget = () =>
    sessionMoveCost(chosen.slice().sort((a, b2) => a.i - b2.i).map((o) => o.move), autoSuperset, st.routine) < count;
  // v4.8.1: total session cost if `cand` were also chosen. Superset members cost 0.5, so a
  // 1-cost candidate can push a 5.5-cost set to 6.5 when the slider says 6 — underBudget()
  // only gates BEFORE the pick, never the result. A per-candidate check (not a blanket stop)
  // is required because a floor move can be net +0 (it pairs an existing solo 1 into two 0.5s).
  const costWith = (cand) =>
    sessionMoveCost(chosen.concat([cand]).slice().sort((a, b2) => a.i - b2.i).map((o) => o.move), autoSuperset, st.routine);
  // Move a candidate (by `remaining` index) into `chosen`, updating every running total.
  const take = (idx) => {
    const pick = remaining.splice(idx, 1)[0];
    sectionCount[pick.section] = (sectionCount[pick.section] || 0) + 1;
    const pfam = moveFamilyId(pick.move);
    if (pfam) famCount[pfam] = (famCount[pfam] || 0) + 1;
    pick.helpKeys.forEach((hk) => { careCount[hk] = (careCount[hk] || 0) + 1; });
    addToBudgetTotals(budgetTotals, pick.move);
    chosen.push(pick);
  };
  forced.forEach((m) => take(remaining.findIndex((c) => c.move === m)));   // v4.11: completed today
  // v4.10: moves rated Always go in first, best score first (ties by pool order), regardless
  // of family caps, standing load budgets or the moves slider. Only a budget today's dials
  // tightened can hold one back (alwaysBudgets).
  const mustBudgets = alwaysBudgets(st);
  remaining.filter((c) => isAlwaysMove(c.move))
    .sort((a, b2) => (b2.effective - a.effective) || (a.i - b2.i))
    .forEach((c) => {
      if (!bustsBudget(c.move, budgetTotals, mustBudgets)) take(remaining.indexOf(c));
    });
  // v4.8: guarantee ONE care pick per light region up front — the swap that makes a light
  // day purposeful. A soft boost alone can't do this: honest low-score accessories (the
  // wrist moves) never outbid the staples. Best helper by effective score; the same hard
  // gates as the main loop (family caps, load budgets — readiness caps already filtered
  // the pool) still apply, and chosen is re-sorted to pool order at the end so pre-picking
  // never reorders the rendered session.
  lightKeys.forEach((k) => {
    if ((careCount[k] || 0) >= 1 || !underBudget()) return;
    let best = -1, bestVal = -Infinity;
    for (let j = 0; j < remaining.length; j++) {
      const c = remaining[j];
      if (c.helpKeys.indexOf(k) === -1) continue;
      const fam = moveFamilyId(c.move);
      if (fam && (famCount[fam] || 0) >= moveMaxPerFamily(st.routine, c.move)) continue;
      if (bustsBudget(c.move, budgetTotals, budgets)) continue;
      if (costWith(c) > count) continue;   // v4.8.1: never overshoot the moves slider
      if (best === -1 || c.effective > bestVal || (c.effective === bestVal && c.i < remaining[best].i)) { bestVal = c.effective; best = j; }
    }
    if (best >= 0) take(best);
  });
  while (underBudget() && remaining.length) {
    let best = -1, bestVal = -Infinity;
    for (let k = 0; k < remaining.length; k++) {
      const c = remaining[k];
      const fam = moveFamilyId(c.move);
      // Hard: family cap reached, or this pick would bust a load budget → ineligible.
      if (fam && (famCount[fam] || 0) >= moveMaxPerFamily(st.routine, c.move)) continue;
      if (bustsBudget(c.move, budgetTotals, budgets)) continue;
      if (costWith(c) > count) continue;   // v4.8.1: skip picks that push total cost past the slider
      let val = c.effective * Math.pow(SECTION_DECAY, sectionCount[c.section] || 0);
      if (biasOn && wouldSuperset(chosen, c, st.routine)) val *= (1 + 0.1 * bias);
      val *= coverageBoost(c.move, famCount, activeSlots);   // soft coverage nudge
      // v4.8: a helper for a light region gets a soft boost until that region has
      // READINESS_CARE_MAX promoted picks — swap in care, don't fill the session with it.
      if (c.helpKeys.some((hk) => (careCount[hk] || 0) < READINESS_CARE_MAX)) val *= READINESS_CARE_BOOST;
      // Strictly-greater wins; exact ties fall to the earlier pool index (stable).
      if (best === -1 || val > bestVal || (val === bestVal && c.i < remaining[best].i)) { bestVal = val; best = k; }
    }
    if (best === -1) break;   // no eligible candidate remains (family caps/budgets) — terminate cleanly
    take(best);
  }

  chosen.sort((a, b2) => a.i - b2.i);           // back to pool order for stable render
  return chosen.map((o) => o.move);
}

/* --- v4.11: work completed today -------------------------------------------- *
 * The session is rebuilt on every render, so a readiness dial, a slider or a coach edit can change
 * it at any time. state.doneToday records each completed card per tab, as it was when completed:
 *   { block: 'warmup'|'main'|'cooldown'|'daily', key: its state.checks key, moves: [copies],
 *     group: main block only, the member names of the superset it was completed in ([] = alone),
 *     dose: the dose it was completed at; in the warm-up each move carries its own, as `doneDose` }
 * The builders below put these back, unchanged, into whatever they generate. An entry counts only
 * while its check is still on.
 */
function doneEntries(st, tab, block) {
  const list = (st.doneToday && st.doneToday[tab]) || [];
  return list.filter((e) => e.block === block && st.checks && st.checks[e.key]);
}

// Put completed cards back into a warm-up / cool-down / daily plan (`prepared` modules). A warm-up
// module is one card, so its moves are restored whole; elsewhere each move is its own card.
function keepDone(prepared, entries, modules, roleOrder) {
  entries.forEach((e) => {
    const name = e.moves[0].group;
    let p = prepared.find((x) => x.name === name);
    if (!p) {
      const mi = modules.findIndex((m) => m && m.name === name);
      p = { role: mi >= 0 ? modules[mi].role : roleOrder[0], name: name, mi: mi >= 0 ? mi : 999, moves: [] };
      prepared.push(p);
    }
    if (e.block === 'warmup') { p.moves = e.moves; return; }
    const at = p.moves.findIndex((m) => m.name === e.key);
    if (at >= 0) p.moves[at] = e.moves[0];
    else p.moves.push(e.moves[0]);
  });
}

/*
 * Today's main moves: the generator's picks plus the coach's tweaks, always including what is
 * already completed. Only completed moves the plan lost are forced, one at a time in the order
 * they were completed: ticking a move that is in the plan therefore never reshuffles the rest.
 */
function selectToday(st) {
  const done = doneEntries(st, 'gym', 'main');
  const forced = [];
  for (;;) {
    const picked = applySessionTweaks(st, selectMoves(st, forced));
    const lost = done.find((e) => !picked.some((ex) => ex.name === e.key));
    if (!lost) {
      return picked.map((ex) => {
        const e = done.find((d) => d.key === ex.name);
        return e ? Object.assign({}, e.moves[0], { doneGroup: e.group || [] }) : ex;
      });
    }
    forced.push(lost.moves[0]);
  }
}

/* --- v4.3 (Phase 5): warm-up engine ---------------------------------------- *
 * buildWarmup assembles the warm-up from blocks.warmupModules — pure & deterministic,
 * same contract as the generator (no RNG, no Date; all state via `st`). See REDESIGN §6.
 */
// The active warm-up length. Unknown/garbage → 'standard'. Accepts a settings object.
function warmupMode(settings) {
  const m = settings && settings.warmupMode;
  return WARMUP_MODES.indexOf(m) >= 0 ? m : 'standard';
}
// The warm-up modules on a routine (never null). Pure.
function warmupModules(routine) {
  return (routine && routine.blocks && Array.isArray(routine.blocks.warmupModules))
    ? routine.blocks.warmupModules : [];
}
// Deterministic rotation index — the count of FINISHED sessions, derived from state exactly
// as the A/B day alternation counts them (currentDay reads st.session; session starts at 1 and
// +1 on each finish). A future preview advances st.session, so the rotation advances with it.
function warmupRotationIndex(st) {
  return Math.max(0, ((st && st.session) | 0) - 1);
}
// Is a module eligible in `context`? (contexts omitted = all three.) Pure.
function warmupModuleEligible(m, context) {
  return !Array.isArray(m.contexts) || m.contexts.indexOf(context) >= 0;
}
// Is a module PINNED (always included) in `context`? Pure.
function warmupModulePinned(m, context) {
  return Array.isArray(m.pinnedIn) && m.pinnedIn.indexOf(context) >= 0;
}
// Pick `n` items from `pool` (in its own order) starting at (R mod len), wrapping, no repeats.
// n ≥ pool.length returns the whole pool in order. Deterministic. Pure.
function warmupRotatePick(pool, R, n) {
  const len = pool.length;
  if (!len || n <= 0) return [];
  if (n >= len) return pool.slice();
  const start = ((R % len) + len) % len;
  const out = [];
  for (let i = 0; i < n; i++) out.push(pool[(start + i) % len]);
  return out;
}
/*
 * Assemble the warm-up for `context` ('gym-impact'|'gym-lift'|'daily'). Pure given `st`.
 * v4.8.5: length comes from dailyMode(st.settings) when context === 'daily' (the unified Daily
 * tab drives warm-up + practice + cool-down from one toggle), else warmupMode(st.settings).
 * Steps: choose which eligible modules are IN (by mode + pinned + rotation), pick which moves
 * each `pick: n` module shows (same rotation), drop moves whose loads exceed today's readiness
 * caps (potentiate dropped whole when back is light/skip), drop any module emptied by gating.
 * Output is a flat exercise list, each entry stamped `group` = module name and ordered
 * raise → care → mobilize → activate → potentiate (seed order within a role), so warmupGroups /
 * renderWarmupGroupCard, 'warmup:'+group checks, and per-group logging keep working unchanged.
 */
function buildWarmup(st, context) {
  const r = st.routine;
  const all = warmupModules(r);
  const mode = context === 'daily' ? dailyMode(st.settings) : warmupMode(st.settings);
  const caps = readinessCaps(st);
  const R = warmupRotationIndex(st);
  const isGym = context === 'gym-impact' || context === 'gym-lift';
  const backEasy = !!(st.readiness && st.readiness.back && st.readiness.back !== 'good');
  const moduleIndex = {};
  all.forEach((m, i) => { if (m && m.id) moduleIndex[m.id] = i; });
  const eligible = all.filter((m) => m && warmupModuleEligible(m, context));

  const chosen = [];
  const seenId = {};
  const add = (m) => { if (m && m.id && !seenId[m.id]) { seenId[m.id] = true; chosen.push(m); } };

  // Pinned modules are always in (in every mode).
  eligible.forEach((m) => { if (warmupModulePinned(m, context)) add(m); });

  // v4.8: a region at 'light' pins its prep module (wrists / ankles & feet) — a light
  // day preps the tender region, not just avoids it. ('skip' does NOT pin: rest means rest.)
  const lightKeys = readinessLightKeys(st);
  if (lightKeys.length) {
    eligible.forEach((m) => {
      const regions = m && m.id && READINESS_CARE_MODULES[m.id];
      if (regions && regions.some((k) => lightKeys.indexOf(k) >= 0)) add(m);
    });
  }

  if (mode === 'long') {
    eligible.forEach(add);                                   // every eligible module (potentiate still gated below)
  } else if (isGym) {
    eligible.filter((m) => m.role === 'raise').forEach(add); // short & standard: pinned care + raise (+ core-activate, pinned)
    if (mode === 'standard') {
      // 2 rotating mobilize slots. The pool is the non-pinned mobilize modules PLUS the posture
      // module (pinned only on daily, so it joins the mobilize rotation on gym days), in seed order.
      const pool = eligible.filter((m) => !warmupModulePinned(m, context) &&
        (m.role === 'mobilize' || m.id === 'posture'));
      warmupRotatePick(pool, R, 2).forEach(add);
      // glutes + potentiate where eligible (non-pinned activate/potentiate — impact days only).
      eligible.filter((m) => !warmupModulePinned(m, context) &&
        (m.role === 'activate' || m.role === 'potentiate')).forEach(add);
    }
  } else if (mode === 'standard') {
    // Daily standard: pinned-in-daily + 1 rotating mobilize slot. (short daily = pinned only.)
    const pool = eligible.filter((m) => !warmupModulePinned(m, context) && m.role === 'mobilize');
    warmupRotatePick(pool, R, 1).forEach(add);
  }

  // Resolve each chosen module's moves (pick rotation → readiness gating → drop-if-empty),
  // then emit flat, ordered by role then module seed order, moves in module order.
  const prepared = [];
  chosen.forEach((m) => {
    if (m.role === 'potentiate' && backEasy) return;   // back light/skip drops potentiate entirely
    let moves = (m.moves || []).slice();
    if (typeof m.pick === 'number' && m.pick > 0 && m.pick < moves.length) {
      moves = warmupRotatePick(moves, R, m.pick);
    }
    moves = moves.filter((mv) => passesReadiness(mv, caps));  // drop moves whose loads exceed caps
    if (!moves.length) return;                                // module emptied by gating falls out
    prepared.push({ role: m.role, name: m.name, mi: (m.id in moduleIndex) ? moduleIndex[m.id] : 999, moves });
  });
  keepDone(prepared, doneEntries(st, context === 'daily' ? 'daily' : 'gym', 'warmup'), all, WARMUP_ROLE_ORDER);

  const out = [];
  WARMUP_ROLE_ORDER.forEach((role) => {
    prepared.filter((p) => p.role === role).sort((a, b) => a.mi - b.mi).forEach((p) => {
      p.moves.forEach((mv) => out.push(Object.assign({}, mv, { group: p.name })));
    });
  });
  return out;
}

// Delivery context for the assembled warm-up given the session's selected moves: 'gym-impact'
// if any selected move lands impact ≥ 1, else 'gym-lift'. Pure. (Daily uses 'daily' directly.)
function warmupContext(selected) {
  return (selected || []).some((m) => moveLoad(m, 'impact') >= 1) ? 'gym-impact' : 'gym-lift';
}

/* --- v4.4 (Phase 6): cool-down engine -------------------------------------- *
 * buildCooldown mirrors buildWarmup, reusing the same generic module helpers
 * (warmupModuleEligible / warmupModulePinned / warmupRotatePick / warmupRotationIndex /
 * readinessCaps / passesReadiness). Pure & deterministic. See REDESIGN §7.
 */
// The active cool-down length. Unknown/garbage → 'standard'. Reuses WARMUP_MODES. Pure.
function cooldownMode(settings) {
  const m = settings && settings.cooldownMode;
  return WARMUP_MODES.indexOf(m) >= 0 ? m : 'standard';
}
// The cool-down modules on a routine (never null). Pure.
function cooldownModules(routine) {
  return (routine && routine.blocks && Array.isArray(routine.blocks.cooldownModules))
    ? routine.blocks.cooldownModules : [];
}
/*
 * Assemble the cool-down for `context` ('gym-impact'|'gym-lift'|'daily'). Pure given `st`.
 * v4.8.5: length comes from dailyMode(st.settings) when context === 'daily' (the unified Daily
 * tab drives warm-up + practice + cool-down from one toggle), else cooldownMode(st.settings).
 * Modes: short = pinned only; standard = pinned + ONE rotating non-pinned flex/care module + all
 * eligible downshift modules; long = every eligible module. Per chosen module: apply pick-n
 * rotation, then drop moves whose loads exceed readiness caps (module emptied by gating falls
 * out). No back-easy special case (unlike the warm-up's potentiate). Output is a flat list
 * ordered flex → care → downshift (seed order within a role), each move stamped `group` = module
 * name so rendering stays per-move cards keyed by move name.
 */
function buildCooldown(st, context) {
  const r = st.routine;
  const all = cooldownModules(r);
  const mode = context === 'daily' ? dailyMode(st.settings) : cooldownMode(st.settings);
  const caps = readinessCaps(st);
  const R = warmupRotationIndex(st);
  const isGym = context === 'gym-impact' || context === 'gym-lift';
  const moduleIndex = {};
  all.forEach((m, i) => { if (m && m.id) moduleIndex[m.id] = i; });
  const eligible = all.filter((m) => m && warmupModuleEligible(m, context));

  const chosen = [];
  const seenId = {};
  const add = (m) => { if (m && m.id && !seenId[m.id]) { seenId[m.id] = true; chosen.push(m); } };

  // Pinned modules are always in (every mode) — includes the splits routine in every context.
  eligible.forEach((m) => { if (warmupModulePinned(m, context)) add(m); });

  if (mode === 'long') {
    eligible.forEach(add);                                        // every eligible module (still gated below)
  } else if (mode === 'standard') {
    // One rotating slot from the non-pinned eligible flex/care pool (seed order), then every
    // eligible downshift module (gym days). short = pinned only (nothing added here).
    const pool = eligible.filter((m) => !warmupModulePinned(m, context) &&
      (m.role === 'flex' || m.role === 'care'));
    warmupRotatePick(pool, R, 1).forEach(add);
    if (isGym) eligible.filter((m) => m.role === 'downshift').forEach(add);
  }

  // Resolve each chosen module's moves (pick rotation → readiness gating → drop-if-empty),
  // then emit flat, ordered by role then module seed order, moves in module order.
  const prepared = [];
  chosen.forEach((m) => {
    let moves = (m.moves || []).slice();
    if (typeof m.pick === 'number' && m.pick > 0 && m.pick < moves.length) {
      moves = warmupRotatePick(moves, R, m.pick);
    }
    moves = moves.filter((mv) => passesReadiness(mv, caps));      // drop moves whose loads exceed caps
    if (!moves.length) return;                                    // module emptied by gating falls out
    prepared.push({ role: m.role, name: m.name, mi: (m.id in moduleIndex) ? moduleIndex[m.id] : 999, moves });
  });
  keepDone(prepared, doneEntries(st, context === 'daily' ? 'daily' : 'gym', 'cooldown'), all, COOLDOWN_ROLE_ORDER);

  const out = [];
  COOLDOWN_ROLE_ORDER.forEach((role) => {
    prepared.filter((p) => p.role === role).sort((a, b) => a.mi - b.mi).forEach((p) => {
      p.moves.forEach((mv) => out.push(Object.assign({}, mv, { group: p.name })));
    });
  });
  return out;
}

/* --- v4.5 (Phase 7): daily practice engine --------------------------------- *
 * buildDaily is a simpler cousin of buildCooldown — always the 'daily' context, no rotating slot
 * (just 3 modules). Pure & deterministic, reusing the same generic module helpers. The Daily tab
 * is logged separately at day rollover: loads on daily moves gate on readiness ONLY (like the
 * cool-down) and never feed gym-session recency or progression. See REDESIGN §8.
 */
// The active daily-practice length. Unknown/garbage → 'standard'. Reuses WARMUP_MODES. Pure.
function dailyMode(settings) {
  const m = settings && settings.dailyMode;
  return WARMUP_MODES.indexOf(m) >= 0 ? m : 'standard';
}
// The daily modules on a routine (never null). Pure.
function dailyModules(routine) {
  return (routine && routine.blocks && Array.isArray(routine.blocks.dailyModules))
    ? routine.blocks.dailyModules : [];
}
/*
 * v4.7: the ONE goal-weight rule the Daily tab honours (buildDaily's only tie to goal weights —
 * moves-count, supersets, tag priorities, families, budgets etc. do NOT apply to the daily block).
 * A daily move is dropped ONLY when the athlete has switched off every training goal it serves:
 * it names ≥1 TRAINING goal, ALL of those training goals are at weight 0, and it carries NO care
 * goal. A care goal always keeps a move in (care work is never turned off); a move with no training
 * goals at all is also kept. Goal kind/weight come from routine.goals. Pure given (move, routine).
 * With the current seed: aerial=0 drops the handstand touch, shins=0 drops the tibialis raises, and
 * Tuck jumps always stay (they carry the care goal "recovery"), even at flip=0.
 */
function dailyMovePassesGoals(move, routine) {
  const ids = (move && Array.isArray(move.goals)) ? move.goals : [];
  if (!ids.length) return true;
  const byId = {};
  ((routine && routine.goals) || []).forEach((g) => { if (g && g.id) byId[g.id] = g; });
  let hasTraining = false, anyTrainingActive = false;
  for (let i = 0; i < ids.length; i++) {
    const g = byId[ids[i]];
    if (!g) continue;
    if (g.kind === 'care') return true;                       // a care goal always keeps a move in
    if (g.kind === 'training') {
      hasTraining = true;
      if ((typeof g.weight === 'number' ? g.weight : 0) > 0) anyTrainingActive = true;
    }
  }
  if (!hasTraining) return true;                              // no training goals to switch off
  return anyTrainingActive;                                   // keep only while some training goal is on
}
/*
 * Assemble the Daily-tab practice block (always context 'daily'). Pure given `st`.
 * Modes: short = pinned only (the jump stim + shin armor); standard AND long = all eligible
 * modules (they are identical for the daily block — only 3 modules, no rotating slot — but both
 * modes are kept so the shared header toggle cycles uniformly with the warm-up / cool-down). Each
 * chosen module: pick-n rotation (for generality; the seed has no picks), then readiness gating,
 * then the v4.7 goal-weight filter (dailyMovePassesGoals — drop a move only when every training
 * goal it serves is switched off, care goals always keep it), dropping any module emptied by either.
 * Output is flat, ordered stim → skill → armor (seed order within a role), each move stamped
 * `group` = module name. This goal filter is the ONLY goal-weight input to the daily block: the
 * moves-count, superset, weekly-classes, family/budget, and tag-priority machinery do NOT apply here.
 */
function buildDaily(st) {
  const context = 'daily';
  const all = dailyModules(st.routine);
  const mode = dailyMode(st.settings);
  const caps = readinessCaps(st);
  const R = warmupRotationIndex(st);
  const moduleIndex = {};
  all.forEach((m, i) => { if (m && m.id) moduleIndex[m.id] = i; });
  const eligible = all.filter((m) => m && warmupModuleEligible(m, context));

  const chosen = [];
  const seenId = {};
  const add = (m) => { if (m && m.id && !seenId[m.id]) { seenId[m.id] = true; chosen.push(m); } };

  // Pinned modules are always in (every mode). standard/long add every remaining eligible module.
  eligible.forEach((m) => { if (warmupModulePinned(m, context)) add(m); });
  if (mode !== 'short') eligible.forEach(add);

  const prepared = [];
  chosen.forEach((m) => {
    let moves = (m.moves || []).slice();
    if (typeof m.pick === 'number' && m.pick > 0 && m.pick < moves.length) {
      moves = warmupRotatePick(moves, R, m.pick);
    }
    moves = moves.filter((mv) => passesReadiness(mv, caps));      // drop moves whose loads exceed caps
    moves = moves.filter((mv) => dailyMovePassesGoals(mv, st.routine)); // v4.7: drop moves whose only training goals are all weight 0 (see dailyMovePassesGoals)
    if (!moves.length) return;                                    // module emptied by gating (or the goal filter) falls out
    prepared.push({ role: m.role, name: m.name, mi: (m.id in moduleIndex) ? moduleIndex[m.id] : 999, moves });
  });
  keepDone(prepared, doneEntries(st, 'daily', 'daily'), all, DAILY_ROLE_ORDER);

  const out = [];
  DAILY_ROLE_ORDER.forEach((role) => {
    prepared.filter((p) => p.role === role).sort((a, b) => a.mi - b.mi).forEach((p) => {
      p.moves.forEach((mv) => out.push(Object.assign({}, mv, { group: p.name })));
    });
  });
  return out;
}

// Section -> block title. Order here is the on-page order of the move blocks.
const MOVE_SECTIONS = [
  { key: 'floor', title: 'Floor' },
  { key: 'weights', title: 'Weights' },
  { key: 'machines', title: 'Machines' }
];

/*
 * v4.8.8: apply today-only coach session tweaks to the freshly-selected main-block moves. Pure —
 * returns the possibly-modified list, never mutates `st` or `selected`. Tweaks are keyed to the
 * current session index, so a stamp for any other session is ignored (future previews build on a
 * bumped index and naturally skip them). Main blocks only — warm-up/cool-down/daily never see this.
 *   drops : remove selected moves by name.
 *   adds  : append an EXISTING pool move by name (defensive re-checks: skip if missing, disabled, now
 *           failing readiness, or gym-only and At home — each can change after Apply). Stamped `tweaked`.
 *   doses : stamp a literal today-only dose on a move (`tweakDose`); effectiveDose returns it verbatim.
 */
function applySessionTweaks(st, selected) {
  const tw = st.sessionTweaks;
  if (!tw || tw.session !== st.session) return selected;
  let out = selected;
  const done = doneEntries(st, 'gym', 'main').map((e) => e.key);   // v4.11: never drop completed work
  const drops = (tw.drops || []).filter((n) => done.indexOf(n) === -1);
  if (drops.length) out = out.filter((ex) => drops.indexOf(ex.name) === -1);
  const adds = tw.adds || [];
  if (adds.length) {
    const caps = readinessCaps(st);
    const pool = (st.routine && st.routine.blocks && st.routine.blocks.moves) || [];
    const present = new Set(out.map((ex) => ex.name));
    out = out.slice();
    adds.forEach((name) => {
      if (present.has(name)) return;
      const mv = pool.find((x) => x && x.name === name);
      if (!mv || mv.disabled) return;
      if (!passesReadiness(mv, caps)) return;   // readiness can change after staging — re-check defensively
      if (st.settings.atGym === false && (mv.tags || []).indexOf('gym-only') !== -1) return;   // v4.13.14
      out.push(Object.assign({}, mv, { tweaked: true }));
      present.add(name);
    });
  }
  const doses = tw.doses || {};
  if (Object.keys(doses).length) {
    out = out.map((ex) => (doses[ex.name]
      ? Object.assign({}, ex, { tweakDose: doses[ex.name], tweaked: true })
      : ex));
  }
  return out;
}

// v4.8.8: true when today-only coach tweaks are actually in effect (non-null, this session, and at
// least one drop/add/dose). Pure — used to gate the Gym-tab tweak bar and the context line.
function sessionTweaksActive(st) {
  const tw = st && st.sessionTweaks;
  if (!tw || tw.session !== st.session) return false;
  return (tw.drops && tw.drops.length > 0) || (tw.adds && tw.adds.length > 0) ||
    (tw.doses && Object.keys(tw.doses).length > 0);
}

// Produce the ordered blocks for a session. Pure given `st`.
// Order: Warm-up, Floor, Weights, Machines, Cool-down (empty blocks skipped).
function buildSession(st) {
  const r = st.routine;
  const session = st.session;
  const day = currentDay(session);
  const blocks = [];

  // v4.3: the warm-up context depends on the selected middle sections (impact vs lift), so
  // selectMoves runs FIRST; the warm-up block is still pushed first so it renders at the top.
  // v4.8.8: today-only coach tweaks apply to the selected main-block moves BEFORE ordering and
  // warm-up-context derivation, so section ordering and the warm-up/cool-down context see them.
  const selected = selectToday(st);
  // v4.4: warm-up and cool-down share the SAME delivery context (they must agree on the kind
  // of day), so compute it once from the selected middle sections.
  const context = warmupContext(selected);
  const warmup = buildWarmup(st, context);
  if (warmup.length) blocks.push({ key: 'warmup', title: 'Warm-up', exercises: warmup });

  MOVE_SECTIONS.forEach((sec) => {
    // v4.0 (Phase 2): within each section, stable-sort by family phase rank so power /
    // quality-sensitive work lands while fresh and low-fatigue accessories close.
    const exercises = orderByPhase(r, selected.filter((ex) => (ex.section || 'floor') === sec.key));
    if (exercises.length) blocks.push({ key: sec.key, title: sec.title, exercises: exercises });
  });

  const cooldown = buildCooldown(st, context);
  if (cooldown.length) blocks.push({ key: 'cooldown', title: 'Cool-down', exercises: cooldown });

  return { session, day, blocks: blocks };
}

/*
 * v3.1 day preview. Build the session `offset` days in the FUTURE, honestly
 * simulating rotation so the recency boost is right. Pure — never mutates `st`.
 * offset 0 returns exactly buildSession(st). Otherwise we walk forward on a COPY:
 * each step builds that session, appends a simulated "completed" log entry (the
 * same shape finishSession writes, minus dose/intensity — recency only reads
 * name + done), and advances the session index; the target session is built from
 * the simulated state. Intensity levels are NOT advanced (preview doses show
 * at current intensity — see SPEC.md v3.1).
 */
function simulatedLogEntry(sim, build) {
  const exercises = [];
  build.blocks.forEach((bl) => {
    if (bl.key === 'cooldown') return;                          // cool-down never tracks recency
    if (bl.key === 'warmup') {
      // v4.3: warm-up moves that carry `loads` are real tissue work — they count toward region
      // recency/status like pool moves; loadless prep (chin tucks) still doesn't.
      bl.exercises.forEach((ex) => {
        if (LOAD_KEYS.some((k) => moveLoad(ex, k) >= 1)) exercises.push({ name: ex.name, done: true });
      });
      return;
    }
    bl.exercises.forEach((ex) => exercises.push({ name: ex.name, done: true }));
  });
  return { session: sim.session, day: build.day, exercises: exercises };
}

function buildFutureSession(st, offset) {
  offset = Math.max(0, offset | 0);
  if (!offset) return buildSession(st);
  const sim = deepClone(st);
  sim.log = sim.log ? sim.log.slice() : [];
  for (let step = 0; step < offset; step++) {
    const build = buildSession(sim);
    sim.log.push(simulatedLogEntry(sim, build));
    // What belongs to today ends with it, as in finishSession: the completed work (v4.11) and the
    // readiness dials / intent (v4.1). Not before the first step: that one is today's session, and
    // what it holds decides what comes next (v4.13.7).
    sim.doneToday = emptyDone();
    sim.readiness = defaultReadiness();
    sim.sessionIntent = 'default';
    sim.session += 1;
  }
  return buildSession(sim);
}

// The name of every move in the routine, module moves too.
function moveNames(routine) {
  return [].concat.apply([], collectPools(routine)).map((m) => m && m.name);
}

// v4.13.13: ticks, ladder steps and the log go by name, so a move needs one, and one no other move has. And a unit. Not in
// validateRoutine: a stored routine or a backup that breaks this must still load.
function isName(v) { return typeof v === 'string' && !!v.trim(); }

function moveErrors(routine) {
  const errors = [];
  const blocks = new Map();                // name -> the lists it is in
  collectPools(routine).forEach((pool, i) => pool.forEach((m, j) => {
    const near = [pool[j - 1], pool[j + 1]].find((x) => x && isName(x.name));
    if (!isName(m.name)) errors.push('The move ' + (near ? 'next to "' + near.name + '" ' : '') + 'has no name');
    else blocks.set(m.name, (blocks.get(m.name) || new Set()).add(i));
  }));
  blocks.forEach((lists, name) => { if (lists.size > 1) errors.push('Two moves are named "' + name + '"'); });
  [].concat(...collectPools(routine)).forEach((m) => { if (m.dose && !m.dose.unit) errors.push('"' + m.name + '" has no unit'); });
  return errors;
}

// Find an exercise object anywhere in the routine by name (base, unresolved).
function findExerciseByName(routine, name) {
  for (const pool of collectPools(routine)) {
    const f = pool.find((ex) => ex && ex.name === name);
    if (f) return f;
  }
  return null;
}

// All exercise arrays in the routine. Handles BOTH the v3.0 shape (warmup /
// moves / cooldown) and the pre-v3.0 shape (skill/core staples + variety pools,
// weightsA/B, machinesA/B) so migration-time lookups and runtime both work.
function collectPools(routine) {
  const b = (routine && routine.blocks) || {};
  const pools = [];
  ['warmup', 'moves', 'weightsA', 'weightsB', 'machinesA', 'machinesB']
    .forEach((k) => { if (Array.isArray(b[k])) pools.push(b[k]); });
  // v4.3/v4.4/v4.5: warm-up, cool-down and daily-practice moves live inside their modules'
  // .moves — surface each module's list so name lookups (ladders, intensity clamping, the splits
  // routine, tibialis raises) and migrations resolve them too.
  [b.warmupModules, b.cooldownModules, b.dailyModules].forEach((list) => {
    if (Array.isArray(list)) list.forEach((m) => { if (m && Array.isArray(m.moves)) pools.push(m.moves); });
  });
  ['skill', 'core'].forEach((k) => {
    if (b[k]) {
      if (Array.isArray(b[k].staples)) pools.push(b[k].staples);
      if (Array.isArray(b[k].varietyPool)) pools.push(b[k].varietyPool);
    }
  });
  return pools;
}

/* --- 5. Doses & intensity overrides (Phase 1) ----------------------------- */

/*
 * Progression ladder (Feature D). Each move has an implicit ladder of
 * { sets, amount } steps. Params come from ex.progression when present, else
 * are computed from the base dose:
 *   step: sec/sec/side -> 5, min -> 1, reps-type -> (base >= 12 ? 2 : 1)
 *   max:  sec-type -> base+30; reps-type ->
 *         max(round(base*1.5), base + step*2); min -> base+3
 *   maxSets: dose.sets + 1, clamped to 6
 * Weighted moves (dose.weight present) additionally carry:
 *   weight:     the base physical load (lb)
 *   weightStep: progression.weightStep, else 5 if base weight < 100 else 10
 */
function progressionParams(ex) {
  const d = ex.dose || {};
  const u = d.unit;
  const base = d.amount;
  const p = ex.progression || {};
  const isSec = (u === 'sec' || u === 'sec/side');
  const isMin = (u === 'min');
  let step;
  if (typeof p.step === 'number') step = p.step;
  else if (isSec) step = 5;
  else if (isMin) step = 1;
  else step = base >= 12 ? 2 : 1;
  let max;
  if (typeof p.max === 'number') max = p.max;
  else if (isSec) max = base + 30;
  else if (isMin) max = base + 3;
  else max = Math.max(Math.round(base * 1.5), base + step * 2);
  let maxSets;
  if (typeof p.maxSets === 'number') maxSets = p.maxSets;
  else maxSets = clamp(d.sets + 1, 1, 6);
  const out = { step: step, max: max, maxSets: maxSets };
  if (typeof d.weight === 'number' && d.weight > 0) {
    out.weight = d.weight;
    out.weightStep = (typeof p.weightStep === 'number' && p.weightStep > 0)
      ? p.weightStep : (d.weight < 100 ? 5 : 10);
  }
  return out;
}

/*
 * Build the ordered ladder of { sets, amount } pairs. Starts at the base dose,
 * climbs amount by `step` until it reaches `max`, then adds a set and resets
 * the amount to base, repeating until { maxSets, max }. Pure. Exported.
 *
 * Weighted moves use DOUBLE progression instead: reps climb from base amount to
 * `max` by `step` at a fixed set count, then the weight bumps by `weightStep`
 * and reps reset — four weight tiers beyond the base (five total, so ladder
 * length = repLevels × 5). Sets stay at the base count (maxSets is ignored).
 * Each entry is { sets, amount, weight }.
 */
function progressionLadder(ex) {
  const d = ex.dose || {};
  const startAmt = d.amount;
  const params = progressionParams(ex);
  const { step, max } = params;

  if (params.weight != null) {
    const ladder = [];
    for (let tier = 0; tier < 5; tier++) {
      const weight = params.weight + tier * params.weightStep;
      let amount = startAmt;
      ladder.push({ sets: d.sets, amount: amount, weight: weight });
      while (amount < max && step > 0) {
        amount = Math.min(max, amount + step);
        ladder.push({ sets: d.sets, amount: amount, weight: weight });
      }
    }
    return ladder;
  }

  const maxSets = params.maxSets;
  const ladder = [];
  let sets = d.sets;
  const topSets = Math.max(sets, maxSets);
  while (true) {
    let amount = startAmt;
    ladder.push({ sets: sets, amount: amount });
    while (amount < max && step > 0) {
      amount = Math.min(max, amount + step);
      ladder.push({ sets: sets, amount: amount });
    }
    if (sets >= topSets) break;
    sets += 1;
  }
  return ladder;
}

// Current ladder level for a move (0 = base).
function currentLevel(ex) {
  const ov = state.intensity[ex.name];
  return ov && typeof ov.level === 'number' ? ov.level : 0;
}

/*
 * Effective dose = ladder[level]. Level 0 shows the base dose; any higher level
 * shows a single concrete pair and flags overridden.
 */
function effectiveDose(ex) {
  // v4.8.8: a coach today-only tweak dose is LITERAL for today — it wins over the intensity ladder
  // entirely (the athlete's ladder level is untouched and returns tomorrow when the tweak clears).
  if (ex.tweakDose) {
    const t = ex.tweakDose;
    const out = { sets: t.sets, amount: t.amount, unit: t.unit, tweaked: true };
    if (t.weight != null) out.weight = t.weight;
    return out;
  }
  const d = ex.dose;
  const level = currentLevel(ex);
  if (!level) return { sets: d.sets, amount: d.amount, unit: d.unit, weight: d.weight };
  const ladder = progressionLadder(ex);
  const useLevel = clamp(level, 0, ladder.length - 1);
  const entry = ladder[useLevel];
  const out = { sets: entry.sets, amount: entry.amount, unit: d.unit, weight: entry.weight };
  if (useLevel > 0) out.overridden = true;
  return out;
}

/*
 * The dose a move was completed at today, or null. ▲ / ▼ tapped after the tick is for next time.
 * Un-ticking and re-ticking records it anew.
 */
function doneDose(ex) {
  if (ex.doneDose) return ex.doneDose;                                  // a completed warm-up card's move
  const done = state.doneToday && state.checks[ex.name] && state.doneToday.gym.concat(state.doneToday.daily)
    .find((e) => e.key === ex.name && e.dose);
  return done ? done.dose : null;
}

// The dose a card shows and counts its sets by: the one done if it is completed, else the effective one.
function cardDose(ex) {
  return (!inPreview() && doneDose(ex)) || effectiveDose(ex);
}

// The dose to log: the one done if the move is completed, else its effective dose.
function loggedDose(ex) {
  const done = doneDose(ex);
  if (done) return Object.assign({}, done);
  const eff = effectiveDose(ex);
  const dose = { sets: eff.sets, amount: eff.amount, unit: eff.unit };
  if (eff.weight != null) dose.weight = eff.weight;                     // carry physical load
  return dose;
}

// "3 × 30 sec" / "3 × 15 reps/side" / "1 × 20 sec/side" / "3 × 8 reps @ 180 lb".
function formatDose(eff) {
  return eff.sets + ' × ' + eff.amount + ' ' + eff.unit +
    (eff.weight != null ? ' @ ' + eff.weight + ' lb' : '');
}

// A card's dose line (v4.12): cardDose, then `note` if any, then "next time 3 × 9" once ▲ / ▼ has moved
// a completed move off the dose it was done at.
function renderDose(ex, note) {
  const dose = formatDose(cardDose(ex));
  // A completed card holds the move as it was then: what comes next goes by the move as it is now (v4.13.12).
  const next = effectiveDose((!ex.tweakDose && doneDose(ex) && findExerciseByName(state.routine, ex.name)) || ex);
  return escapeHtml(dose + (note || '')) + (formatDose(next) === dose ? '' :
    ' <span class="next-dose">next time ' + escapeHtml(next.sets + ' × ' + next.amount +
      (next.weight != null ? ' @ ' + next.weight + ' lb' : '')) + '</span>');
}

// Move up (dir +1 = harder) or down the ladder; level 0 clears the override.
function stepLevel(ex, dir) {
  const ladder = progressionLadder(ex);
  // Clamp the stored level first so a stale out-of-range override (from a
  // routine edit that shortened the ladder) doesn't swallow the first press.
  const cur = clamp(currentLevel(ex), 0, ladder.length - 1);
  const next = clamp(cur + dir, 0, ladder.length - 1);
  if (next <= 0) delete state.intensity[ex.name];
  else state.intensity[ex.name] = { level: next };
  saveState();
  render();
}

function resetOverride(ex) {
  delete state.intensity[ex.name];
  completeFull();
  saveState();
  render();
}

/*
 * Rest-clock target seconds (Feature E). Explicit ex.rest wins; else per-block
 * defaults (v3.0): weights/machines 90; floor 90 unless the move's top goal is
 * core (short abs rest, 60); warm-up/cool-down have no timer.
 */
function restTarget(ex, blockKey) {
  if (blockKey === 'warmup' || blockKey === 'cooldown') return null;
  if (typeof ex.rest === 'number') return ex.rest;
  if (blockKey === 'weights' || blockKey === 'machines') return 90;
  if (blockKey === 'floor') return topGoalId(ex) === 'core' ? 60 : 90;
  return null;
}

/* --- 6. Rendering --------------------------------------------------------- */

function render() {
  if (typeof document === 'undefined') return;   // no-op under Node (smoke tests call mutators directly)
  // v4.8.1: roll over a stale calendar day before drawing (cheap string compare on the common
  // path). Only mutates state/saves; it never calls render(), so this cannot recurse.
  rolloverNewDay();
  syncDone();
  const y = window.scrollY;
  renderTabs();
  const view = document.getElementById('view');
  if (state.view === 'settings') {
    renderedExercises = [];
    view.innerHTML = renderSettings();
    if (ui.routineDraft) document.getElementById('routine-json').scrollTop = ui.routineDraft.scroll;
    renderHeader(null, 'Settings');
  } else if (state.view === 'daily') {
    view.innerHTML = renderDaily();   // populates renderedExercises
    renderHeader(null, 'Daily');
  } else if (state.view === 'moves') {
    renderedExercises = [];
    view.innerHTML = renderMoves();   // populates renderedMoves
    fillAddMoveForm();
    renderHeader(null, 'Moves');
  } else if (state.view === 'coach') {
    renderedExercises = [];
    view.innerHTML = renderCoach();
    renderHeader(null, 'Coach');
    coachScrollToBottom();
  } else {
    const build = buildFutureSession(state, previewOffset);   // offset 0 = today
    view.innerHTML = renderToday(build);   // populates renderedExercises
    renderHeader(build, inPreview());
  }
  view.classList.toggle('is-preview', state.view === 'today' && inPreview());
  if (saveError) {
    document.getElementById('app-header').insertAdjacentHTML('beforeend', '<div class="errors show">' + saveError + '</div>');
  }
  syncRestTicker();
  window.scrollTo(0, y);
}

/* --- Rest clock ticker (Feature E) --------------------------------------- *
 * A single 1s interval that ONLY rewrites the #rest-timer text node — never a
 * full re-render. The element carries data-started / data-target so the tick
 * needs no state lookup; render() starts/stops the interval by presence. */
let restTicker = null;

function tickRest() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('rest-timer');
  if (!el) { stopRestTicker(); return; }
  const started = +el.dataset.started;
  const target = +el.dataset.target;
  const elapsed = Math.max(0, Math.floor((Date.now() - started) / 1000));
  const done = elapsed >= target;
  el.className = 'rest-clock' + (done ? ' rest-done' : '');
  el.textContent = restClockText(elapsed, target, done);
}

function startRestTicker() { if (!restTicker) restTicker = setInterval(tickRest, 1000); }
function stopRestTicker() { if (restTicker) { clearInterval(restTicker); restTicker = null; } }

function syncRestTicker() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('rest-timer')) startRestTicker();
  else stopRestTicker();
}

// m:ss formatting and the "Rest 0:47 / 1:30" / "Go 1:35 / 1:30" label.
function mmss(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' + s : s);
}
function restClockText(elapsed, target, done) {
  return (done ? 'Go ' : 'Rest ') + mmss(elapsed) + ' / ' + mmss(target);
}

function renderHeader(build, subtitleOrPreview) {
  const h = document.getElementById('app-header');
  if (!build) {
    h.innerHTML = '<div class="title">Tumble Trainer</div><div class="sub">' +
      escapeHtml(subtitleOrPreview || 'Settings') + '</div>';
    return;
  }
  // Preview mode: session/day only, no live progress bar (read-only future peek).
  if (subtitleOrPreview === true) {
    h.innerHTML =
      '<div class="title">Tumble Trainer</div>' +
      '<div class="sub">Preview · Session ' + build.session + ' · Day ' + build.day + '</div>';
    return;
  }
  const total = renderedExercises.length;
  const done = renderedExercises.filter((ex) => state.checks[ex.name]).length;
  const pct = total ? (done / total * 100) : 0;
  h.innerHTML =
    '<div class="title">Tumble Trainer</div>' +
    '<div class="sub">Session ' + build.session + ' · Day ' + build.day + '</div>' +
    '<div class="progress"><div class="progress-bar" style="width:' + pct + '%"></div></div>' +
    '<div class="progress-text">' + done + '/' + total + ' done</div>';
}

// v3.1: the day-preview control row at the very top of the Today view.
function renderPreviewBar(build) {
  const off = previewOffset;
  const label = off === 0 ? 'Today'
    : 'Preview — Session ' + build.session + ' · Day ' + build.day;
  return '<div class="preview-bar">' +
    '<button class="btn small ghost prev-day" data-action="prev-day"' +
      (off <= 0 ? ' disabled' : '') + ' aria-label="Previous day">◀</button>' +
    '<span class="preview-label">' + escapeHtml(label) + '</span>' +
    '<button class="btn small ghost next-day" data-action="next-day"' +
      (off >= PREVIEW_MAX ? ' disabled' : '') + ' aria-label="Next day">▶</button>' +
    (off > 0 ? '<button class="btn small back-today" data-action="back-to-today">Back to today</button>' : '') +
    '</div>';
}

function renderTabs() {
  document.getElementById('tabs').innerHTML = TABS.map((t) =>
    '<button class="tab' + (state.view === t.id ? ' active' : '') +
    '" data-action="tab" data-view="' + t.id + '">' + escapeHtml(t.label) + '</button>'
  ).join('');
}

/*
 * v3.4: the Gym tab's collapsible "Adjust session" panel. Default collapsed
 * (ui.adjustOpen, transient/in-memory). Reuses the shared session-tuning controls so
 * it's one source of truth with Settings. Changing any control fires the existing
 * onChange handlers (setting / goal-weight / tag-priority), each of which
 * re-renders — regenerating the visible session live; ui.adjustOpen keeps the panel
 * open across those re-renders.
 */
function renderAdjustPanel() {
  const open = ui.adjustOpen;
  let h = '<section class="adjust-panel' + (open ? ' is-open' : '') + '">';
  h += '<button class="adjust-toggle" data-action="toggle-adjust" aria-expanded="' + (open ? 'true' : 'false') + '">' +
    '<span>Adjust session</span><span class="adjust-caret">' + (open ? '▾' : '▸') + '</span></button>';
  if (open) {
    h += '<div class="adjust-body">' +
      renderSettingSlider('moves', 'Number of moves') +
      renderWeeklyClassesField() +
      renderTagPriorityFields() +
      renderAtGymField() +
      // v4.8.5: Superset-bias field hidden (setting pinned to 0). See renderSupersetBiasField.
      '<div class="adjust-goals-head">Goal weights</div>' +
      renderGoalWeightSliders() +
      '</div>';
  }
  return h + '</section>';
}

/*
 * v4.1 (Phase 3): the Gym tab's collapsible "Readiness check-in" panel. Default
 * collapsed (ui.readinessOpen, transient). One segmented row per region + a session
 * intent selector; every tap writes state.readiness/state.sessionIntent, saves, and
 * re-renders — regenerating the visible session live (the same live-regenerate pattern
 * as the Adjust panel). A summary chip on the collapsed header keeps any active filter
 * visible. Copy is non-diagnostic: it filters today's session, it does not assess injury.
 */
// Human-readable list of the CURRENTLY non-default readiness regions (excludes intent).
// Drives the collapsed-header chip and the Coach context line. Reads global state.
function readinessSummary() {
  const r = state.readiness || defaultReadiness();
  const out = [];
  if (r.shins !== 'good') out.push('shins ' + r.shins);
  if (r.knee !== 'good') out.push('knee ' + r.knee);
  if (r.foot !== 'good') out.push('foot ' + r.foot);
  if (r.back !== 'good') out.push('back ' + r.back);
  if (r.wrist !== 'good') out.push('wrist ' + r.wrist);
  if (r.energy !== 'normal') out.push(r.energy + ' energy');
  if (r.classSoon) out.push('class < 24h');
  return out;
}

// One segmented row: a label + a group of one-tap buttons that set `region` to a level.
function renderSegRow(label, region, current, opts) {
  const btns = opts.map((o) =>
    '<button class="seg-btn' + (current === o.v ? ' is-active' : '') +
    '" data-action="readiness-set" data-region="' + region + '" data-level="' + o.v + '">' +
    escapeHtml(o.label) + '</button>').join('');
  return '<div class="seg-row"><span class="seg-label">' + escapeHtml(label) +
    '</span><span class="seg-btns">' + btns + '</span></div>';
}
function renderReadinessPanel() {
  const open = ui.readinessOpen;
  const r = state.readiness || defaultReadiness();
  const intent = sessionIntent(state);
  const chips = readinessSummary().concat(intent !== 'default' ? [INTENT_LABELS[intent].toLowerCase()] : []);
  let h = '<section class="adjust-panel readiness-panel' + (open ? ' is-open' : '') + '">';
  h += '<button class="adjust-toggle" data-action="toggle-readiness" aria-expanded="' + (open ? 'true' : 'false') + '">' +
    '<span>Readiness check-in' +
    (chips.length ? ' <span class="readiness-chip">' + escapeHtml(chips.join(' · ')) + '</span>' : '') +
    '</span><span class="adjust-caret">' + (open ? '▾' : '▸') + '</span></button>';
  if (open) {
    h += '<div class="adjust-body">';
    const tri = [{ v: 'good', label: 'Good' }, { v: 'light', label: 'Light' }, { v: 'skip', label: 'Skip' }];
    h += renderSegRow('Shins', 'shins', r.shins, tri);
    h += renderSegRow('Knee', 'knee', r.knee, tri);
    h += renderSegRow('Foot', 'foot', r.foot, tri);
    h += renderSegRow('Back', 'back', r.back, tri);
    h += renderSegRow('Wrist', 'wrist', r.wrist, tri);
    h += renderSegRow('Energy', 'energy', r.energy, [{ v: 'low', label: 'Low' }, { v: 'normal', label: 'Normal' }, { v: 'high', label: 'High' }]);
    // classSoon: a two-segment No/Yes toggle (data-val 0/1), styled like the rows above.
    h += '<div class="seg-row"><span class="seg-label">Class within 24 h</span><span class="seg-btns">' +
      '<button class="seg-btn' + (!r.classSoon ? ' is-active' : '') + '" data-action="readiness-classsoon" data-val="0">No</button>' +
      '<button class="seg-btn' + (r.classSoon ? ' is-active' : '') + '" data-action="readiness-classsoon" data-val="1">Yes</button>' +
      '</span></div>';
    // Session intent selector (segmented, wraps).
    const intentBtns = SESSION_INTENTS.map((v) =>
      '<button class="seg-btn' + (intent === v ? ' is-active' : '') +
      '" data-action="readiness-intent" data-intent="' + v + '">' + escapeHtml(INTENT_LABELS[v]) + '</button>').join('');
    h += '<div class="seg-row seg-row-intent"><span class="seg-label">Session intent</span>' +
      '<span class="seg-btns">' + intentBtns + '</span></div>';
    h += '<p class="muted readiness-note">Filters today’s session only — it doesn’t assess injuries. ' +
      'Persistent, worsening, or neurological symptoms → clinician.</p>';
    h += '<div class="row"><button class="btn small ghost" data-action="readiness-reset">Reset</button></div>';
    h += '</div>';
  }
  return h + '</section>';
}

/*
 * v3.6: wrap a session block so its title toggles collapse. The <h2> is the tap
 * target (data-action="toggle-block", keyed by the block key) — collapse state
 * lives in state.collapsed, NOT the DOM, so it survives the app's re-render on
 * every check-off. `units` is this block's slice of renderedExercises (one entry
 * per rendered card, incl. warm-up group / superset synthetics), so the collapsed
 * header's done/total count reads the exact same state.checks data the cards do.
 * The count is skipped in preview, where state.checks reflects today, not the peek.
 */
function renderBlock(key, title, inner, units, headerExtra) {
  const collapsed = !!(state.collapsed && state.collapsed[key]);
  let countHtml = '';
  if (!inPreview() && units && units.length) {
    const done = units.filter((u) => u && state.checks[u.name]).length;
    countHtml = ' <span class="block-count">' + done + '/' + units.length + '</span>';
  }
  return '<section class="block' + (collapsed ? ' is-collapsed' : '') + '">' +
    '<h2 class="block-title" data-action="toggle-block" data-block="' + escapeHtml(key) + '">' +
    '<span class="block-chevron" aria-hidden="true"></span>' +
    '<span class="block-name">' + escapeHtml(title) + '</span>' + countHtml + (headerExtra || '') + '</h2>' +
    '<div class="block-cards">' + inner + '</div></section>';
}

// v4.3: small warm-up-length toggle on the warm-up block header (Gym tab only). Cycles
// Short → Standard → Long, persisting settings.warmupMode. Its own data-action means a tap
// cycles the mode without also firing the header's collapse toggle (closest-match wins).
function renderWarmupModeToggle() {
  const mode = warmupMode(state.settings);
  const label = { short: 'Short', standard: 'Standard', long: 'Long' }[mode];
  return ' <button class="btn small ghost wu-mode" data-action="warmup-mode" ' +
    'aria-label="Warm-up length: ' + label + ' (tap to change)">' + escapeHtml(label) + '</button>';
}

// v4.4: the cool-down length toggle on the cool-down block header (Gym tab only). Cycles
// Short → Standard → Long, persisting settings.cooldownMode. Reuses the warm-up toggle's .wu-mode
// style; its own data-action means a tap cycles the mode without firing the header's collapse.
function renderCooldownModeToggle() {
  const mode = cooldownMode(state.settings);
  const label = { short: 'Short', standard: 'Standard', long: 'Long' }[mode];
  return ' <button class="btn small ghost wu-mode" data-action="cooldown-mode" ' +
    'aria-label="Cool-down length: ' + label + ' (tap to change)">' + escapeHtml(label) + '</button>';
}

// v4.5: the daily-practice length toggle on the Daily-tab practice block header. Cycles Short →
// Standard → Long, persisting settings.dailyMode. Reuses the .wu-mode style; its own data-action
// means a tap cycles the mode without firing the header's collapse.
function renderDailyModeToggle() {
  const mode = dailyMode(state.settings);
  const label = { short: 'Short', standard: 'Standard', long: 'Long' }[mode];
  return ' <button class="btn small ghost wu-mode" data-action="daily-mode" ' +
    'aria-label="Daily practice length: ' + label + ' (tap to change)">' + escapeHtml(label) + '</button>';
}

function renderToday(build) {
  renderedExercises = [];
  const preview = inPreview();
  let html = renderPreviewBar(build);
  // Suggestions are interactive — hide them while previewing.
  if (!preview) html += renderSuggestions(build);
  // v4.8.8: a slim "Coach review" row — ask the coach to critique today's generated session and
  // (optionally) stage one-off tweaks. Hidden in preview (previews are neutral, non-interactive).
  if (!preview) html += renderCoachReviewBar();
  // v3.4: collapsible "Adjust session" — the same sliders/toggles as Settings, live in
  // the Gym tab so tuning immediately re-generates the session below. Hidden in preview.
  if (!preview) html += renderAdjustPanel();
  // v4.1: collapsible "Readiness check-in" — per-region good/light/skip + session intent that
  // hard-filter/tighten today's session. Hidden in preview (previews are neutral by design).
  if (!preview) html += renderReadinessPanel();

  // v3.0 safety note: warn when goal weights leave no scored moves to select.
  const hasMoves = build.blocks.some((bl) =>
    (bl.key === 'floor' || bl.key === 'weights' || bl.key === 'machines') && bl.exercises.length);
  if (!hasMoves) {
    html += '<p class="muted skill-empty">No moves selected — raise a goal weight in Settings.</p>';
  }

  // v2.5: when Auto Superset is on, plan the Floor supersets up front so a grouped
  // move renders once (as a combined card at its group's earliest member) and its
  // other members are skipped.
  const ssMap = state.autoSuperset ? supersetPlan(build, preview ? null : state.setsDone) : null;

  build.blocks.forEach((bl) => {
    if (!bl.exercises.length) return;   // skip empty blocks (e.g. machines at count 0)
    const startIdx = renderedExercises.length;   // v3.6: this block's slice, for the collapsed count
    let inner = '';
    if (bl.key === 'warmup') {
      // v2.4.1: collapse the warm-up block's RENDERING to one card per contiguous
      // group (data model is untouched — moves still live individually in the
      // routine). A move with no group renders as its own card, unchanged.
      warmupGroups(bl.exercises).forEach((item) => {
        const idx = renderedExercises.length;
        if (item.kind === 'group') {
          renderedExercises.push(item.card);
          inner += renderWarmupGroupCard(item.card, idx);
        } else {
          renderedExercises.push(item.ex);
          inner += renderCard(item.ex, idx, bl.key);
        }
      });
    } else if (ssMap && bl.key === 'floor') {
      // v2.5: grouped moves collapse into one superset card at the anchor
      // (members[0]); non-anchor members are skipped here (rendered at the
      // anchor's block). Ungrouped moves render as normal individual cards.
      bl.exercises.forEach((ex) => {
        const card = ssMap.get(ex);
        if (card) {
          if (card.members[0].ex !== ex) return;      // already rendered at the anchor
          const idx = renderedExercises.length;
          renderedExercises.push(card);
          inner += renderSupersetCard(card, idx);
        } else {
          const idx = renderedExercises.length;
          renderedExercises.push(ex);
          inner += renderCard(ex, idx, bl.key);
        }
      });
    } else {
      bl.exercises.forEach((ex) => {
        const idx = renderedExercises.length;
        renderedExercises.push(ex);
        inner += renderCard(ex, idx, bl.key);
      });
    }
    if (!inner) return;   // every move here was absorbed into a superset anchored elsewhere
    // v4.3/v4.4: the warm-up and cool-down headers carry a length toggle (Gym tab, live only —
    // not in preview).
    let headerExtra = '';
    if (!preview) {
      if (bl.key === 'warmup') headerExtra = renderWarmupModeToggle();
      else if (bl.key === 'cooldown') headerExtra = renderCooldownModeToggle();
    }
    html += renderBlock(bl.key, bl.title, inner, renderedExercises.slice(startIdx), headerExtra);
  });
  return html;
}

// v4.13: the goal tags as HTML (see cardTags). A tag with a pull shows it as a number and as the
// filled part of the tag. `extra` = more chips for the same row.
function renderTags(tags, extra) {
  const html = tags.map((t, i) => {
    const pull = t.pull > 0 ? Math.max(1, Math.round(t.pull)) : 0;
    return '<span class="' + (i === 0 ? 'tag' : 'chip') + ' c-' + escapeHtml(goalColor(t.id)) +
      (pull ? ' has-pull" style="--pull:' + pull + '%' : '') + '">' + escapeHtml(goalName(t.id)) +
      (pull ? ' <span class="pull">' + pull + '</span>' : '') + '</span>';
  }).join('') + (extra || '');
  return html ? '<div class="chips">' + html + '</div>' : '';
}
// The card's color: its first tag's.
function tagsColor(tags) { return tags.length ? goalColor(tags[0].id) : 'gray'; }

/*
 * v2.4.1: fold the warm-up block's moves into render items — one per contiguous
 * run of moves sharing a `group`, plus standalone items for ungrouped moves.
 * Pure; exported for tests. Each group item carries a synthetic `card` object
 * whose stable key is 'warmup:' + group (so state.checks / progress key off the
 * group, not the individual moves).
 */
function warmupGroups(exercises) {
  const items = [];
  let cur = null;
  (exercises || []).forEach((ex) => {
    const g = ex && ex.group;
    if (!g) { cur = null; items.push({ kind: 'single', ex: ex }); return; }
    if (cur && cur.groupName === g) { cur.moves.push(ex); return; }
    cur = { kind: 'group', groupName: g, moves: [ex] };
    items.push(cur);
  });
  items.forEach((it) => {
    if (it.kind !== 'group') return;
    it.card = { name: 'warmup:' + it.groupName, isWarmupGroup: true, groupName: it.groupName, moves: it.moves };
  });
  return items;
}

// One card for a whole warm-up module: union chips, module name as the title, a compact
// "Name — dose[, tempoNote]" line per move, and a single group checkbox. v4.3: the dose on each
// line reflects the persisted ladder (renderDose), a raised move shows a "modified" marker,
// and a module carrying real ladders (calf raise, pogos) becomes tap-to-expand, revealing the
// standard progression controls per laddered move — the same mechanism the cool-down uses
// (dose reflects state.intensity), reusing renderProgression via a member index like supersets.
function renderWarmupGroupCard(card, idx) {
  const preview = inPreview();
  const tags = cardTags(card.moves);
  const done = !preview && !!state.checks[card.name];
  const list = card.moves.map((m) => {
    const tempo = (m.dose && m.dose.tempoNote) ? ', ' + m.dose.tempoNote : '';
    const over = !preview && currentLevel(m) > 0;
    return '<li class="wu-move">' + escapeHtml(m.name) + ' — ' + renderDose(m, tempo) +
      (over ? ' <span class="mod">modified</span>' : '') + '</li>';
  }).join('');
  // Moves with a real ladder (more than the base step) get progression controls behind expand.
  // v4.8.5: the unified Daily tab (state.view === 'daily') hides progression entirely, so the
  // warm-up group card there is non-expandable too (the gym Today tab keeps its ladders).
  const ladderMoves = (preview || state.view === 'daily') ? [] : card.moves
    .map((m, i) => ({ m: m, i: i }))
    .filter((o) => progressionLadder(o.m).length > 1);
  const expandable = ladderMoves.length > 0;
  const expanded = expandable && ui.expanded.has(card.name);
  const mainAttrs = (preview || !expandable) ? '' : ' data-action="expand" data-idx="' + idx + '"';
  const check = preview ? '' :
    '<input type="checkbox" class="check" data-action="check" data-idx="' + idx + '"' +
      (done ? ' checked' : '') + ' aria-label="Mark ' + escapeHtml(card.groupName) + ' done">';
  const prog = expanded ? '<div class="ss-prog">' + ladderMoves.map((o) =>
    '<div class="ss-prog-move">' +
      '<div class="ss-prog-name">' + escapeHtml(o.m.name) + '</div>' +
      renderProgression(o.m, idx, o.i) +
      explainMoveBtn(o.m.name) +                   // v4.8.6: per-member Explain
    '</div>').join('') + '</div>' : '';

  return '' +
    '<div class="card cat-' + escapeHtml(tagsColor(tags)) + (done ? ' is-done' : '') + (expanded ? ' is-open' : '') + '">' +
      '<div class="card-main"' + mainAttrs + '>' +
        '<div class="card-body">' +
          renderTags(tags) +
          '<div class="card-name">' + escapeHtml(card.groupName) + '</div>' +
          '<ul class="wu-list">' + list + '</ul>' +
        '</div>' +
        check +
      '</div>' +
      prog +
    '</div>';
}

/* --- v2.5 Auto Superset -------------------------------------------------- *
 * Group same-location Floor moves into one combined "superset" card so they're
 * trained as alternating rounds. Toggle: state.autoSuperset (default ON; when off
 * the Today view renders every move as its own card, unchanged). Only Floor moves
 * that carry a `muscle` ever qualify — weights, machines, warm-up and cool-down
 * moves have no `muscle` and never superset.
 */

/*
 * Greedy grouping (pure; exported for tests). `members` is an ordered list of
 * { ex, block } — Floor moves in session order, pre-filtered to those with a
 * `muscle`. Within a group, all enforced:
 *   - every member shares the same `location` (defaults to "floor"),
 *   - no two members share the same `muscle`,
 *   - at most one member carries `largeEquipment`.
 * Each move joins a compatible existing group, else starts a new one. v4.8.5: at most 4 members
 * per group (the target search skips any group already at 4). v4.8.5 also adds a SOFT preference
 * for equal set counts — a two-pass target search first tries a compatible group whose every
 * member's base set count equals the candidate's (so superset rounds line up), then falls back to
 * first-fit (the pre-v4.8.5 behaviour). Size-1 groups are returned too; the caller renders those
 * as normal individual cards. `wouldSuperset` and `sessionMoveCost` delegate here, so both inherit
 * the 4-cap and the equal-sets preference automatically.
 */
function groupSupersets(members) {
  const groups = [];
  // Base set count from the move's AUTHORED dose (NOT effectiveDose — groupSupersets must stay
  // pure / state-free, so progression-modified set counts are intentionally not considered). → 1.
  const baseSets = (ex) => (ex && ex.dose && typeof ex.dose.sets === 'number') ? ex.dose.sets : 1;
  (members || []).forEach((m) => {
    if (!m || !m.ex || !m.ex.muscle) return;
    const loc = m.ex.location || 'floor';
    const mySets = baseSets(m.ex);
    // A group is a legal target iff: same location, not already full (4-move cap, v4.8.5), m is
    // pair-compatible with EVERY existing member (supersetPairOk folds in the old muscle-clash +
    // location rules plus family / fatigue / quality-sensitive / arm-support / impact rules), and
    // <= 1 large-equipment move total.
    const canJoin = (g) => {
      if (g.location !== loc) return false;
      if (g.members.length >= 4) return false;                                   // v4.8.5: cap supersets at 4 moves
      if (!g.members.every((x) => supersetPairOk(x.ex, m.ex))) return false;
      const large = g.members.filter((x) => x.ex.largeEquipment).length + (m.ex.largeEquipment ? 1 : 0);
      if (large > 1) return false;                                               // >1 large equipment
      return true;
    };
    // Pass 1 (v4.8.5 equal-sets preference): a compatible group where every member matches mySets.
    let target = null;
    for (let gi = 0; gi < groups.length; gi++) {
      const g = groups[gi];
      if (canJoin(g) && g.members.every((x) => baseSets(x.ex) === mySets)) { target = g; break; }
    }
    // Pass 2 (fallback): any compatible group, first-fit — the pre-v4.8.5 behaviour.
    if (!target) {
      for (let gi = 0; gi < groups.length; gi++) {
        if (canJoin(groups[gi])) { target = groups[gi]; break; }
      }
    }
    if (target) target.members.push(m);
    else groups.push({ location: loc, members: [m] });
  });
  return groups;
}

/*
 * v3.5 superset-bias predicate (pure; exported for tests). Would adding `cand` (a
 * greedy pick { move, i }) to the already-chosen picks `entries` ({ move, i }) place
 * it in a superset group of >= 2? v4.0: mirrors render-time grouping exactly — the chosen
 * floor+muscle moves plus the candidate are pool-ordered (matching selectMoves' returned
 * order) and then phase-ordered with orderByPhase (the order the Floor block renders) before
 * groupSupersets; true iff the candidate's resulting group has >= 2 members. Non-Floor /
 * muscle-less candidates never pair (return false). Pure given (entries, cand, routine).
 */
function wouldSuperset(entries, cand, routine) {
  if (!cand || !cand.move || (cand.move.section || 'floor') !== 'floor' || !cand.move.muscle) return false;
  const poolOrdered = (entries || [])
    .filter((o) => o && o.move && (o.move.section || 'floor') === 'floor' && o.move.muscle)
    .concat([cand])
    .sort((a, b) => a.i - b.i)
    .map((o) => o.move);
  const floor = orderByPhase(routine, poolOrdered).map((ex) => ({ ex: ex, block: 'floor' }));
  const groups = groupSupersets(floor);
  for (let gi = 0; gi < groups.length; gi++) {
    if (groups[gi].members.some((m) => m.ex === cand.move)) return groups[gi].members.length >= 2;
  }
  return false;
}

/*
 * Render plan for the Floor block when Auto Superset is on. Returns a Map from
 * each grouped exercise OBJECT to its superset card, ONLY for groups of size >= 2
 * (size-1 groups are omitted so those moves render as normal cards). The card
 * carries a stable synthetic `name` (state.checks / progress / the single global
 * rest clock all key off it), its ordered members with their block (needed for
 * restTarget), the union of member goal chips, and a Superset/Giant-set label.
 * The card renders once, at its earliest member (members[0], the anchor).
 * v4.12.1: `setsDone` (state.setsDone) keeps work under way together: a started superset keeps those
 * of its members the plan still has, and a move started alone stays alone.
 */
function supersetPlan(build, setsDone) {
  const members = [];
  const kept = {};          // v4.11: completed moves keep the superset they were completed in
  const started = {};
  const put = (byKey, key, m) => { if (key) (byKey[key] = byKey[key] || []).push(m); };   // no key: alone
  (build.blocks || []).forEach((bl) => {
    if (bl.key !== 'floor') return;
    bl.exercises.forEach((ex) => {
      if (!ex || !ex.muscle) return;
      const m = { ex: ex, block: bl.key };
      if (ex.doneGroup) put(kept, supersetKey(ex.doneGroup), m);
      else if (setsDone && setsDone[ex.name] > 0) put(started, ex.noSuperset ? '' : startedSuperset(ex.name, setsDone), m);
      else members.push(m);
    });
  });
  const groups = (byKey) => Object.keys(byKey).map((k) => {
    const names = supersetNames(k);
    return { location: byKey[k][0].ex.location || 'floor', size: names.length,
      members: byKey[k].sort((a, b) => names.indexOf(a.ex.name) - names.indexOf(b.ex.name)) };
  });
  const keptGroups = groups(kept).filter((g) => g.members.length === g.size);   // a member un-ticked since: the rest stand alone
  const map = new Map();
  keptGroups.concat(groups(started), groupSupersets(members)).forEach((g) => {
    if (g.members.length < 2) return;
    const moves = g.members.map((m) => m.ex);
    const card = {
      name: supersetKey(moves.map((ex) => ex.name)),
      isSuperset: true,
      location: g.location,
      members: g.members,                                   // [{ ex, block }] ordered; anchor = members[0]
      moves: moves,
      label: moves.length >= 3 ? 'Giant set' : 'Superset'
    };
    g.members.forEach((m) => map.set(m.ex, card));
  });
  return map;
}

// A superset card's name, its key in state.checks and state.setsDone, and back to its members' names.
// A | within a name stands in the key as a character no name has.
function supersetKey(names) { return names.length ? 'superset:' + names.map((n) => n.replace(/\|/g, '\u0001')).join('|') : ''; }
function supersetNames(key) {
  return key.indexOf('superset:') === 0
    ? key.slice('superset:'.length).split('|').map((n) => n.replace(/\u0001/g, '|')) : [];
}

// The key of the superset a move has rounds done in, if any.
function startedSuperset(name, setsDone) {
  return Object.keys(setsDone).find((k) => setsDone[k] > 0 && supersetNames(k).includes(name));
}

// Max of the members' individual rest targets (each in its own block's terms).
// null if none of the members carry a rest target.
function supersetRestTarget(card) {
  let max = null;
  card.members.forEach((m) => {
    const t = restTarget(m.ex, m.block);
    if (typeof t === 'number' && (max == null || t > max)) max = t;
  });
  return max;
}

// Rounds for a superset card = the most sets any member does (members may differ,
// e.g. a 2× move paired with two 3× moves). One round taps every member once.
function supersetRounds(card) {
  let max = 0;
  card.moves.forEach((ex) => { const s = cardDose(ex).sets; if (s > max) max = s; });
  return max;
}

// Rounds done: the fewest sets done by a member that has sets left (all rounds when none has).
function roundsDone(card) {
  const left = card.moves.filter((ex) => (state.setsDone[ex.name] || 0) < cardDose(ex).sets);
  return left.length ? Math.min.apply(null, left.map((ex) => state.setsDone[ex.name] || 0)) : supersetRounds(card);
}

// Live rest clock owned by a superset card (mirrors renderRestClock). The single
// global rest clock is aimed at the card's synthetic name on each round tap.
function renderSupersetRestClock(card) {
  if (inPreview()) return '';                // read-only preview: no rest timer
  const r = state.rest;
  if (!r || r.name !== card.name || !r.startedAt) return '';
  if (roundsDone(card) >= supersetRounds(card)) return '';   // hide once all rounds done
  const target = supersetRestTarget(card);
  if (target == null) return '';
  const elapsed = Math.max(0, Math.floor((Date.now() - r.startedAt) / 1000));
  const done = elapsed >= target;
  return '<div class="rest-clock' + (done ? ' rest-done' : '') + '" id="rest-timer" ' +
    'data-started="' + r.startedAt + '" data-target="' + target + '">' +
    escapeHtml(restClockText(elapsed, target, done)) + '</div>';
}

// One combined card for a superset group (mirrors renderWarmupGroupCard): union
// chips, a Superset/Giant-set label, one "Name — dose" row per member (each
// carries its own per-move progression via renderDose), an alternate-rounds
// hint, and a single group check-off. No steppers/set-circles (like warm-up).
function renderSupersetCard(card, idx) {
  const preview = inPreview();
  const tags = cardTags(card.moves);
  const done = !preview && !!state.checks[card.name];
  const expanded = !preview && ui.expanded.has(card.name);
  const rows = card.moves.map((ex) => {
    const over = currentLevel(ex) > 0;
    return '<li class="ss-move">' +
      '<span class="ss-move-name">' + escapeHtml(ex.name) +
        (over ? ' <span class="mod">modified</span>' : '') + '</span>' +
      '<span class="ss-move-dose">' + renderDose(ex) + '</span>' +
      '</li>';
  }).join('');
  const mainAttrs = preview ? '' : ' data-action="expand" data-idx="' + idx + '"';
  const check = preview ? '' :
    '<input type="checkbox" class="check" data-action="check" data-idx="' + idx + '"' +
      (done ? ' checked' : '') + ' aria-label="Mark ' + escapeHtml(card.label) + ' done">';

  return '' +
    '<div class="card ss-card cat-' + escapeHtml(tagsColor(tags)) +
      (done ? ' is-done' : '') + (expanded ? ' is-open' : '') + '">' +
      '<div class="card-main"' + mainAttrs + '>' +
        '<div class="card-body">' +
          renderTags(tags) +
          '<div class="card-name"><span class="ss-label">' + escapeHtml(card.label) + '</span></div>' +
          '<ul class="ss-list">' + rows + '</ul>' +
          '<div class="ss-hint">Alternate moves, rest after each round</div>' +
          renderRoundDots(card, idx) +
          renderSupersetRestClock(card) +
        '</div>' +
        check +
      '</div>' +
      (expanded ? renderSupersetProgression(card, idx) : '') +
    '</div>';
}

// Whole-superset round dots (mirror renderSetCircles): one tappable dot per round,
// filled up to the rounds done.
function renderRoundDots(card, idx) {
  if (inPreview()) return '';               // read-only preview: no set/round tracking
  const total = supersetRounds(card);
  if (total < 1) return '';
  const done = roundsDone(card);
  let dots = '';
  for (let k = 0; k < total; k++) {
    dots += '<button class="set-dot' + (k < done ? ' filled' : '') + '" ' +
      'data-action="round-done" data-idx="' + idx + '" data-round="' + k + '" ' +
      'aria-label="Round ' + (k + 1) + '"></button>';
  }
  return '<div class="sets-row">' + dots + '</div>';
}

// Per-member progression controls, shown when the superset card is expanded.
// Reuses renderProgression (with a member index so the shared prog/reset handlers
// resolve the member off the card), one indented block per member.
function renderSupersetProgression(card, idx) {
  return '<div class="ss-prog">' + card.members.map((m, i) =>
    '<div class="ss-prog-move">' +
      '<div class="ss-prog-name">' + escapeHtml(m.ex.name) + '</div>' +
      renderTags(cardTags([m.ex])) +               // v4.13: the card's own tags average its members
      renderProgression(m.ex, idx, i) +
      explainMoveBtn(m.ex.name) +                  // v4.8.6: per-member Explain
    '</div>').join('') + '</div>';
}

function renderCard(ex, idx, blockKey) {
  const preview = inPreview();
  const eff = cardDose(ex);
  const tags = cardTags([ex]);
  const done = !preview && !!state.checks[ex.name];
  const overridden = currentLevel(ex) > 0;
  const expanded = !preview && ui.expanded.has(ex.name);
  // v4.4/v4.5: cool-down and daily-practice cards expose the ladder behind expand (splits 5→8 min;
  // tibialis raises, handstand hold). Warm-up moves still surface their ladder via the group card.
  // v4.8.5: the unified Daily tab hides the Easier/Progress ladder entirely — no card there shows
  // progression controls (the gym Today tab keeps them).
  const showProg = expanded && blockKey !== 'warmup' && state.view !== 'daily';

  // v4.8.8: a coach today-only tweak (added move or dose override) flags the card with a "today" chip.
  const chips = renderTags(tags, ex.tweaked ? '<span class="chip tweak-chip">today</span>' : '');
  const mainAttrs = preview ? '' : ' data-action="expand" data-idx="' + idx + '"';
  const check = preview ? '' :
    '<input type="checkbox" class="check" data-action="check" data-idx="' + idx + '"' +
      (done ? ' checked' : '') + ' aria-label="Mark done">';

  return '' +
    '<div class="card cat-' + escapeHtml(tagsColor(tags)) +
      (done ? ' is-done' : '') + (expanded ? ' is-open' : '') + '">' +
      '<div class="card-main"' + mainAttrs + '>' +
        '<div class="card-body">' +
          chips +
          '<div class="card-name">' + escapeHtml(ex.name) +
            (overridden ? ' <span class="mod">modified</span>' : '') + '</div>' +
          '<div class="dose">' + renderDose(ex) + '</div>' +
          renderSetCircles(ex, idx, blockKey, eff) +
          renderRestClock(ex, blockKey, eff) +
        '</div>' +
        check +
      '</div>' +
      (showProg ? renderProgression(ex, idx) : '') +
      // v4.8.6: Explain button lives in the expanded detail area (Gym + Daily tabs), never in preview.
      (expanded ? explainMoveBtn(ex.name) : '') +
    '</div>';
}

// Per-set tracking circles (Feature E). Warm-up shows them only for multi-set
// moves (e.g. the slow-eccentric calf raise); single-set warm-ups just check.
function renderSetCircles(ex, idx, blockKey, eff) {
  if (inPreview()) return '';               // read-only preview: no set tracking
  const total = eff.sets;
  if (blockKey === 'warmup' && total <= 1) return '';
  if (total < 1) return '';
  const done = state.setsDone[ex.name] || 0;
  let dots = '';
  for (let k = 0; k < total; k++) {
    dots += '<button class="set-dot' + (k < done ? ' filled' : '') + '" ' +
      'data-action="set-done" data-idx="' + idx + '" data-set="' + k + '" ' +
      'data-block="' + escapeHtml(blockKey) + '" aria-label="Set ' + (k + 1) + '"></button>';
  }
  return '<div class="sets-row">' + dots + '</div>';
}

// Live rest clock — only on the card that owns the active global rest timer.
function renderRestClock(ex, blockKey, eff) {
  if (inPreview()) return '';                // read-only preview: no rest timer
  const r = state.rest;
  if (!r || r.name !== ex.name || !r.startedAt) return '';
  if ((state.setsDone[ex.name] || 0) >= eff.sets) return '';
  const target = restTarget(ex, blockKey);
  if (target == null) return '';
  const elapsed = Math.max(0, Math.floor((Date.now() - r.startedAt) / 1000));
  const done = elapsed >= target;
  return '<div class="rest-clock' + (done ? ' rest-done' : '') + '" id="rest-timer" ' +
    'data-started="' + r.startedAt + '" data-target="' + target + '">' +
    escapeHtml(restClockText(elapsed, target, done)) + '</div>';
}

// Progression ladder controls (Feature D) — behind expand. Hidden for warm-up cards (their
// ladder surfaces on the group card); v4.4 surfaces it on cool-down cards (splits 5→8 min).
function renderProgression(ex, idx, memberIdx) {
  const ladder = progressionLadder(ex);
  const level = clamp(currentLevel(ex), 0, ladder.length - 1);
  const atTop = level >= ladder.length - 1;
  const atBottom = level <= 0;
  const ready = progressionReady(ex, effectiveDose(ex), state.log || []);
  const upReady = ready && !atTop;
  // On a superset card the buttons carry the member index so the shared prog/reset
  // handlers resolve the member off the card (members aren't in renderedExercises).
  const mAttr = memberIdx != null ? ' data-member="' + memberIdx + '"' : '';

  let h = '<div class="progression">';
  h += '<div class="prog-controls">';
  h += '<button class="btn small prog-btn" data-action="prog" data-idx="' + idx + '"' + mAttr + ' data-dir="-1"' +
    (atBottom ? ' disabled' : '') + '>▼ Easier</button>';
  h += '<button class="btn small prog-btn prog-up' + (upReady ? ' ready' : '') + '" ' +
    'data-action="prog" data-idx="' + idx + '"' + mAttr + ' data-dir="1"' + (atTop ? ' disabled' : '') + '>' +
    '▲ Progress' + (upReady ? '<span class="ready-pip" title="Completed 4+ times at this intensity"></span>' : '') +
    '</button>';
  if (!atBottom) h += '<button class="btn small ghost reset" data-action="reset" data-idx="' + idx + '"' + mAttr + '>Reset</button>';
  h += '</div>';
  // For weighted moves, echo the effective dose so weight bumps are visible as
  // you step (non-weighted keeps the plain "Step X of Y" position line).
  const weighted = ex.dose && typeof ex.dose.weight === 'number';
  h += '<div class="prog-pos">' + (atTop
    ? 'Ladder complete — ask Coach for the next move'
    : 'Step ' + (level + 1) + ' of ' + ladder.length +
      (weighted ? ' · ' + escapeHtml(formatDose(effectiveDose(ex))) : '')) + '</div>';
  return h + '</div>';
}

// v4.8.6: small ghost button in a card's EXPANDED area that jumps to the Coach and
// asks it to explain the move. Rendered only when the card is open (never in preview).
function explainMoveBtn(name) {
  return '<div class="card-explain">' +
    '<button class="btn small ghost explain-btn" data-action="coach-explain" data-name="' +
      escapeHtml(name) + '">Explain</button>' +
    '</div>';
}

// Render the suggestion banners (Phase 4) at the very top of the Today view.
// v4.8.8: the "Coach review" bar on the Gym tab. Always offers the review button; when today-only
// tweaks are active it also shows a note and a Clear button. Never rendered in preview (caller-gated).
function renderCoachReviewBar() {
  const active = sessionTweaksActive(state);
  return '<div class="coach-review-bar">' +
    '<button class="btn small ghost" data-action="coach-review">Coach review</button>' +
    (active
      ? '<span class="coach-review-note">Coach tweaks active today</span>' +
        '<button class="btn small ghost" data-action="tweak-clear">Clear</button>'
      : '') +
    '</div>';
}

function renderSuggestions(build) {
  renderedSuggestions = computeSuggestions(state, build);
  if (!renderedSuggestions.length) return '';
  return '<div class="suggests">' + renderedSuggestions.map((s, i) =>
    '<div class="suggest suggest-' + escapeHtml(s.kind) + '">' +
      '<div class="suggest-text">' + escapeHtml(s.text) + '</div>' +
      '<div class="suggest-actions">' +
        '<button class="btn small ghost" data-action="suggest-dismiss" data-sidx="' + i + '">Dismiss</button>' +
        '<button class="btn small primary" data-action="suggest-apply" data-sidx="' + i + '">' + escapeHtml(s.applyLabel) + '</button>' +
      '</div>' +
    '</div>'
  ).join('') + '</div>';
}

/*
 * The "Daily" tab: v4.8.5 presents the whole tab as ONE unified "Daily" block — warm-up
 * items (grouped), then the daily practice moves, then the cool-down moves — under a single
 * length toggle (the daily-mode toggle, which now drives all three via buildWarmup/buildDaily/
 * buildCooldown's 'daily' context). Each card keeps its ORIGINAL per-card blockKey
 * ('warmup'|'daily'|'cooldown') so set-circle behaviour, restTarget and 'block:'+group checks
 * stay correct — only the visual block wrapper is unified. Shares state.checks with the Gym view
 * for the same warm-up / cool-down items, so a daily item stays checked across both tabs.
 */
function renderDaily() {
  renderedExercises = [];
  let html = '';

  // v4.7: the same shared Readiness check-in + Adjust-session panels the Gym tab shows. Readiness
  // gates buildWarmup/buildDaily/buildCooldown (readinessCaps), and Adjust's goal-weight sliders now
  // feed buildDaily's goal filter (dailyMovePassesGoals); their handlers call render(), which re-runs
  // this daily builder live. Panels are collapsed by default (bodies only render when expanded).
  html += renderReadinessPanel();
  html += renderAdjustPanel();

  const startIdx = renderedExercises.length;
  let inner = '';

  // Warm-up — same grouped-card rendering / check-off as the Gym view. v4.3: the Daily tab uses
  // the 'daily' context (pinned care + posture + core; standard/long add a rotating slot). v4.8.5:
  // its length now comes from the single daily-mode toggle (buildWarmup reads dailyMode for 'daily').
  const warmup = buildWarmup(state, 'daily');
  warmupGroups(warmup).forEach((item) => {
    const idx = renderedExercises.length;
    if (item.kind === 'group') {
      renderedExercises.push(item.card);
      inner += renderWarmupGroupCard(item.card, idx);
    } else {
      renderedExercises.push(item.ex);
      inner += renderCard(item.ex, idx, 'warmup');
    }
  });

  // v4.5: the daily practice moves — assembled by buildDaily (pinned jump stim + shin armor;
  // standard/long add the handstand touch). Flat per-move cards keyed by move name (so "Tuck
  // jumps" stays checked across sessions). Keeps the 'daily' blockKey.
  buildDaily(state).forEach((ex) => {
    const idx = renderedExercises.length;
    renderedExercises.push(ex);
    inner += renderCard(ex, idx, 'daily');
  });

  // Cool-down — v4.4: assembled by buildCooldown in the 'daily' context (pinned splits + calf/
  // plantar + pec/thoracic; standard/long add a rotating flex/care slot). v4.8.5: its length now
  // comes from the single daily-mode toggle too. Keeps the 'cooldown' blockKey.
  buildCooldown(state, 'daily').forEach((ex) => {
    const idx = renderedExercises.length;
    renderedExercises.push(ex);
    inner += renderCard(ex, idx, 'cooldown');
  });

  // v4.8.5: ONE block wraps the whole tab, with the single daily-length toggle on its header.
  if (inner) {
    html += renderBlock('daily', 'Daily', inner, renderedExercises.slice(startIdx), renderDailyModeToggle());
  }

  return html;
}

/* --- Move viewer (browse / add / delete the generator's move pool) -------- */

// The full pool of selectable moves, grouped by section, each with its 0–10 goal
// scores; plus an add-move form. Deleting tombstones the move (see deleteMove) so a
// seed migration can't resurrect it; adding pushes straight into routine.blocks.moves.
function renderMoves() {
  renderedMoves = [];
  const training = (state.routine.goals || []).filter((g) => g && g.kind === 'training');
  const moves = (state.routine.blocks && state.routine.blocks.moves) || [];
  let html = '<div class="moves-viewer">';

  html += '<section class="panel"><h3>Moves (' + moves.length + ')</h3>' +
    '<p class="muted">Everything the session generator can pick from, with its 0–10 goal scores ' +
    '(a goal at weight 0 is left out). ' +
    'Delete removes a move for good (it won\'t come back on updates); Add creates a new one. ' +
    'The ♥ button rates how much you enjoy a move (1–5, 3 is neutral) — it nudges the generator ' +
    'a little towards your favourites, without overriding the session structure. Tap past 5 for ' +
    '<strong>Always</strong>: the move goes into every session, even past the moves limit. Only Off, ' +
    'At home (for gym-only moves), a hard-avoid tag or today\'s readiness check-in and session intent can leave it out.</p>';
  MOVE_SECTIONS.forEach((sec) => {
    const inSec = moves.filter((m) => (m.section || 'floor') === sec.key);
    if (!inSec.length) return;
    html += '<h4 class="mv-sec">' + escapeHtml(sec.title) + '</h4>';
    inSec.forEach((m) => {
      const idx = renderedMoves.length;
      renderedMoves.push(m);
      html += renderMoveRow(m, idx, training);
    });
  });
  if (!moves.length) html += '<p class="muted">No moves yet — add one below.</p>';
  html += '</section>';

  html += renderAddMoveForm(training);
  return html + '</div>';
}

function renderMoveRow(m, idx, training) {
  const gs = m.goalScores || {};
  const scoreChips = training.filter((g) => gs[g.id] > 0 && goalActive(g.id))   // v4.13: none at weight 0
    .sort((a, b) => gs[b.id] - gs[a.id])
    .map((g) => '<span class="mv-score c-' + escapeHtml(g.colorId || 'gray') + '">' +
      escapeHtml(g.name) + ' ' + gs[g.id] + '</span>').join(' ');
  const careChips = (m.care || []).map((id) =>
    '<span class="chip c-' + escapeHtml(goalColor(id)) + '">' + escapeHtml(goalName(id)) + '</span>').join(' ');
  const meta = [escapeHtml(formatDose(m.dose || { sets: 0, amount: 0, unit: '' }))];
  // v4.0 (Phase 1): show the move's functional family as a subtle muted chip.
  if (m.family) {
    const fam = familyById(m.family);
    meta.push('<span class="mv-family">' + escapeHtml(fam ? fam.name : m.family) + '</span>');
  }
  if (m.muscle) meta.push('muscle: ' + escapeHtml(m.muscle));
  // v3.7: show the move's tags (auto day tags and priority-1 tags both matter to
  // generation; the tag's own name explains what it is).
  (m.tags || []).forEach((id) => {
    const t = tagById(id);
    meta.push('<span class="mv-tag">' + escapeHtml(t ? t.name : id) + '</span>');
  });
  const disabled = !!m.disabled;
  // v4.8.1: the "No superset" toggle only matters for Floor moves with a muscle — those are
  // the only moves supersetPairOk/sessionMoveCost ever group. Show it just for them.
  const supersetable = (m.section || 'floor') === 'floor' && !!m.muscle;
  const noSuperset = !!m.noSuperset;
  const enjoyment = moveEnjoyment(m);   // v4.9: 1–5 or 6 = Always, missing/invalid → 3
  const always = isAlwaysMove(m);
  return '<div class="mv-row' + (disabled ? ' mv-row-disabled' : '') + '">' +
    '<div class="mv-row-head">' +
      '<span class="mv-name">' + escapeHtml(m.name) +
        (disabled ? ' <span class="mv-off">disabled</span>' : '') + '</span>' +
      '<div class="mv-row-actions">' +
        // v4.9: enjoyment cycler (default 3) — tap to step 1→2→…→5→Always→1. 1–5 nudge the
        // generator gently (see enjoymentFactor), Always forces the move in; stored as `enjoyment`.
        '<button class="btn small ghost mv-enjoy' + (enjoyment === 3 ? '' : ' mv-enjoy-set') +
          (always ? ' mv-enjoy-always' : '') + '" ' +
          'data-action="mv-enjoy" data-idx="' + idx + '" title="How much you enjoy this move ' +
          '(1 = avoid, 3 = neutral, 5 = favourite, Always = in every session) — tap to change" ' +
          'aria-label="Enjoyment of ' + escapeHtml(m.name) + ': ' +
          (always ? 'Always, in every session' : enjoyment + ' of 5') + ' (tap to change)">' +
          '♥ ' + enjoymentLabel(enjoyment) + '</button>' +
        (supersetable ?
          '<label class="mv-enable" title="Keep this move out of supersets">' +
            '<input type="checkbox" data-action="mv-toggle-superset" data-idx="' + idx + '"' +
              (noSuperset ? ' checked' : '') + ' aria-label="Keep ' + escapeHtml(m.name) + ' out of supersets">' +
            '<span>No SS</span></label>' : '') +
        '<label class="mv-enable" title="Include this move in generated sessions">' +
          '<input type="checkbox" data-action="mv-toggle" data-idx="' + idx + '"' +
            (disabled ? '' : ' checked') + ' aria-label="Enable ' + escapeHtml(m.name) + '">' +
          '<span>' + (disabled ? 'Off' : 'On') + '</span></label>' +
        '<button class="btn small danger" data-action="mv-delete" data-idx="' + idx + '">Delete</button>' +
      '</div>' +
    '</div>' +
    '<div class="mv-meta">' + meta.join(' · ') + '</div>' +
    (scoreChips ? '<div class="mv-scores">' + scoreChips + '</div>' : '') +
    (careChips ? '<div class="mv-scores">' + careChips + '</div>' : '') +
    (m.why ? '<div class="mv-why">' + escapeHtml(m.why) + '</div>' : '') +
    '</div>';
}

function renderAddMoveForm(training) {
  let h = '<section class="panel add-move"><h3>Add a move</h3>';
  h += '<div class="field"><label for="mv-name">Name</label>' +
    '<input type="text" id="mv-name" placeholder="e.g. Pike push-up"></div>';
  h += '<div class="row wrap">' +
    '<div class="field"><label for="mv-section">Section</label><select id="mv-section">' +
      MOVE_SECTIONS.map((s) => '<option value="' + s.key + '">' + escapeHtml(s.title) + '</option>').join('') +
      '</select></div>' +
    '</div>';
  h += '<div class="row wrap">' +
    '<div class="field"><label for="mv-sets">Sets</label><input type="number" id="mv-sets" min="1" max="6" step="1" value="3"></div>' +
    '<div class="field"><label for="mv-amount">Amount</label><input type="number" id="mv-amount" min="1" step="1" value="10"></div>' +
    '<div class="field"><label for="mv-unit">Unit</label><select id="mv-unit">' +
      UNITS.map((u) => '<option value="' + escapeHtml(u) + '">' + escapeHtml(u) + '</option>').join('') + '</select></div>' +
    '<div class="field"><label for="mv-weight">Weight lb</label><input type="number" id="mv-weight" min="0" step="1" placeholder="—"></div>' +
    '</div>';
  h += '<div class="row wrap">' +
    '<div class="field"><label for="mv-muscle">Muscle (Floor supersets)</label><input type="text" id="mv-muscle" placeholder="optional, e.g. core"></div>' +
    '<div class="field"><label for="mv-why">Why</label><input type="text" id="mv-why" placeholder="optional purpose"></div>' +
    '</div>';
  // v4.8.1: opt a move out of supersets entirely (see supersetPairOk / noSuperset).
  h += '<div class="field"><label class="mv-tag-chip"><input type="checkbox" id="mv-no-superset"> ' +
    'No superset (never group this move into a superset)</label></div>';
  // v3.7: tag chips — every routine tag (including the auto Day A/B tags) is a toggle on
  // the new move. Plus a "new tag" affordance: typing a name adds a tag to the routine
  // (id slugified, collision-safe) and gives it a settings slider at 3.
  const tags = (state.routine && state.routine.tags) || [];
  h += '<div class="field"><label>Tags</label><div class="mv-tags">' +
    (tags.length ? tags.map((t) =>
      '<label class="mv-tag-chip"><input type="checkbox" data-mv-tag="' + escapeHtml(t.id) + '"> ' +
        escapeHtml(t.name) + '</label>').join('')
      : '<span class="muted">No tags yet.</span>') +
    '</div>' +
    '<div class="row"><input type="text" id="mv-new-tag" placeholder="New tag name"> ' +
      '<button class="btn small" data-action="mv-add-tag">Add tag</button></div>' +
    '</div>';
  h += '<div class="field"><label>Goal scores (0–10)</label><div class="mv-goal-scores">' +
    training.map((g) =>
      '<div class="mv-goal-field"><span class="chip c-' + escapeHtml(g.colorId || 'gray') + '">' +
        escapeHtml(g.name) + '</span>' +
        '<input type="number" id="mv-score-' + escapeHtml(g.id) + '" min="0" max="10" step="1" value="0">' +
      '</div>').join('') +
    '</div></div>';
  const errors = ui.newMove.errors;
  h += '<div id="mv-errors" class="errors' + (errors.length ? ' show' : '') + '">' + errors.map(escapeHtml).join('<br>') + '</div>';
  h += '<div class="row"><button class="btn primary" data-action="mv-add">Add move</button></div>';
  return h + '</section>';
}

// v4.13.9: every render() draws the form empty, so what he puts in is kept (keepAddMoveBox, at each input) and put back.
function boxKey(box) { return box.id || 'tag:' + box.dataset.mvTag; }
function keepAddMoveBox(box) {
  ui.newMove.boxes[boxKey(box)] = box.type === 'checkbox' ? box.checked : box.value;
}
function fillAddMoveForm() {
  document.querySelectorAll('.add-move input, .add-move select').forEach((box) => {
    const kept = ui.newMove.boxes[boxKey(box)];
    if (kept !== undefined) box[box.type === 'checkbox' ? 'checked' : 'value'] = kept;
  });
}

// v3.4: enable/disable a move without deleting it. A disabled move stays listed in
// the Moves tab (dimmed) but is excluded from the generator pool (see selectMoves).
// Stored as `disabled: true` on the move (the flag is omitted when enabled). `m` is a
// live reference into state.routine.blocks.moves, so mutating it persists.
function toggleMoveDisabled(i) {
  const m = renderedMoves[i];
  if (!m) return;
  if (m.disabled) delete m.disabled;
  else m.disabled = true;
  saveState();
  render();
}

// v4.8.1: toggle a move's noSuperset flag (kept out of every superset — see supersetPairOk).
// Stored as `noSuperset: true` on the move; the flag is deleted when off (absent = false).
// `m` is a live reference into state.routine.blocks.moves, so mutating it persists.
function toggleMoveNoSuperset(i) {
  const m = renderedMoves[i];
  if (!m) return;
  if (m.noSuperset) delete m.noSuperset;
  else m.noSuperset = true;
  saveState();
  render();
}

// v4.9: cycle a move's enjoyment 1 → 2 → … → 5 → Always → 1 (Moves tab ♥ button). Stored as
// `enjoyment` on the move; the field is DELETED at the neutral 3 so untouched moves stay
// clean in backups (moveEnjoyment reads a missing value back as 3). `m` is a live reference
// into state.routine.blocks.moves, so mutating it persists.
function cycleMoveEnjoyment(i) {
  const m = renderedMoves[i];
  if (!m) return;
  const next = isAlwaysMove(m) ? 1 : moveEnjoyment(m) + 1;
  if (next === ENJOYMENT_DEFAULT) delete m.enjoyment;
  else m.enjoyment = next;
  saveState();
  render();
}

// Delete (with confirm) + tombstone so no future seed migration brings it back.
function deleteMove(i) {
  const m = renderedMoves[i];
  if (!m) return;
  if (typeof confirm === 'function' &&
      !confirm('Delete "' + m.name + '"? It won\'t come back on future updates.')) return;
  const moves = (state.routine.blocks && state.routine.blocks.moves) || [];
  const at = moves.indexOf(m);
  if (at !== -1) moves.splice(at, 1);
  state.deletedMoves = state.deletedMoves || [];
  if (m.name && state.deletedMoves.indexOf(m.name) === -1) state.deletedMoves.push(m.name);
  forgetMove(m.name);
  saveState();
  render();
}

// Build a move from the add form, validate the whole routine with it, then persist.
function addMove() {
  if (typeof document === 'undefined') return;
  const g = (id) => document.getElementById(id);
  const showErr = (msgs) => { ui.newMove.errors = msgs; render(); };

  const name = ((g('mv-name') && g('mv-name').value) || '').trim();
  if (!name) { showErr(['Give the move a name.']); return; }
  // Ticks and ladder steps go by name, so no two moves share one, in whatever block.
  if (moveNames(state.routine).includes(name)) { showErr(['That name is taken.']); return; }

  const move = {
    name: name,
    section: g('mv-section').value,
    dose: { sets: Math.round(+g('mv-sets').value), amount: +g('mv-amount').value, unit: g('mv-unit').value },
    goalScores: {},
    why: ((g('mv-why') && g('mv-why').value) || '').trim() || 'Added in the Move viewer'
  };
  const w = parseFloat(g('mv-weight').value);
  if (!isNaN(w) && w > 0) move.dose.weight = w;
  const muscle = ((g('mv-muscle') && g('mv-muscle').value) || '').trim();
  if (muscle) move.muscle = muscle;
  // v4.8.1: only stamp the flag when checked (absent = false).
  if (g('mv-no-superset') && g('mv-no-superset').checked) move.noSuperset = true;
  // v3.7: collect the checked tag chips into the move's `tags` array.
  const tags = [];
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('[data-mv-tag]').forEach((cb) => {
      if (cb.checked) tags.push(cb.getAttribute('data-mv-tag'));
    });
  }
  if (tags.length) move.tags = tags;

  (state.routine.goals || []).filter((x) => x && x.kind === 'training').forEach((gg) => {
    const el = g('mv-score-' + gg.id);
    const v = el ? Math.round(+el.value) : 0;
    if (v > 0) move.goalScores[gg.id] = clamp(v, 0, 10);
  });

  const trial = deepClone(state.routine);
  trial.blocks.moves = (trial.blocks.moves || []).concat([move]);
  const v = validateRoutine(trial);
  if (!v.valid) { showErr(v.errors); return; }

  state.routine.blocks = state.routine.blocks || {};
  state.routine.blocks.moves = state.routine.blocks.moves || [];
  state.routine.blocks.moves.push(move);
  delete state.intensity[name];            // a deleted move of that name may have left its step
  ui.newMove = { boxes: {}, errors: [] };
  saveState();
  render();
}

// v3.7: slugify a free-text tag name into a lowercase-hyphen id.
function slugify(name) {
  return String(name == null ? '' : name).toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Collision-safe tag id: append -2, -3, … if the base is already taken. Pure.
function uniqueTagId(base, tags) {
  const ids = new Set((tags || []).map((t) => t && t.id));
  base = base || 'tag';
  if (!ids.has(base)) return base;
  let n = 2;
  while (ids.has(base + '-' + n)) n++;
  return base + '-' + n;
}

// v3.7: create a routine tag from the "new tag" field, give it a settings slider at 3,
// and re-render so it appears as a move chip.
function addTag() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('mv-new-tag');
  const name = ((el && el.value) || '').trim();
  if (!name) return;
  state.routine.tags = state.routine.tags || [];
  const id = uniqueTagId(slugify(name), state.routine.tags);
  if (!id) return;
  state.routine.tags.push({ id: id, name: name });
  state.settings.tagPriority = state.settings.tagPriority || {};
  state.settings.tagPriority[id] = 3;
  delete ui.newMove.boxes['mv-new-tag'];
  saveState();
  render();
}

/* --- Shared session-tuning controls (rendered in Settings AND the Gym tab) --
 * v3.4: one source of truth for the moves slider, the training-goal weight
 * sliders, and the joint-friendly + auto-superset toggles. Settings composes them
 * into its panels; the Gym tab's collapsible "Adjust session" panel reuses the same
 * markup so both stay in sync. All read live state and carry the same data-action
 * hooks, so onChange's existing handlers re-generate the session either place. */

// One session slider (moves). Range comes from routine.structure.sliders.
function renderSettingSlider(key, label) {
  const ranges = (state.routine.structure && state.routine.structure.sliders) || DEFAULT_RANGES;
  const [lo, hi] = ranges[key] || DEFAULT_RANGES[key];
  const val = clamp(state.settings[key], lo, hi);
  return '<div class="field">' +
    '<label>' + escapeHtml(label) + ' <span class="val">' + val + '</span></label>' +
    '<input type="range" data-action="setting" data-key="' + escapeHtml(key) + '" min="' + lo + '" max="' + hi + '" step="1" value="' + val + '">' +
    '</div>';
}

// A 0–10 weight slider per TRAINING goal (0 = off).
function renderGoalWeightSliders() {
  const training = (state.routine.goals || []).filter((g) => g && g.kind === 'training');
  return training.map((g) => {
    const w = clamp(typeof g.weight === 'number' ? g.weight : 0, 0, 10);
    return '<div class="field">' +
      '<label>' +
        '<span class="chip c-' + escapeHtml(g.colorId || 'gray') + '">' + escapeHtml(g.name) + '</span> ' +
        '<span class="val">' + w + '</span></label>' +
      '<input type="range" data-action="goal-weight" data-goal="' + escapeHtml(g.id) + '" ' +
        'min="0" max="10" step="1" value="' + w + '">' +
    '</div>';
  }).join('');
}

// v3.7: one 1–5 priority slider per non-auto routine tag (auto "day" tags get none).
// 1 hard-avoids the move, 3 is neutral, 5 boosts it — the label shows the current
// level's meaning. data-tag carries the tag id to the shared onChange handler.
function renderTagPriorityFields() {
  // v4.7: gym-only is excluded — it's the At gym / At home toggle (renderAtGymField), not a slider.
  const tags = ((state.routine && state.routine.tags) || []).filter((t) => t && t.id && !t.auto && t.id !== 'gym-only');
  if (!tags.length) return '';
  return tags.map((t) => {
    const raw = state.settings.tagPriority && state.settings.tagPriority[t.id];
    const val = clamp(typeof raw === 'number' ? raw : 3, 1, 5);
    return '<div class="field">' +
      '<label>' + escapeHtml(t.name) +
        ' <span class="val">' + escapeHtml(TAG_LEVEL_LABEL[val] || String(val)) + '</span></label>' +
      '<input type="range" data-action="tag-priority" data-tag="' + escapeHtml(t.id) + '" ' +
        'min="1" max="5" step="1" value="' + val + '">' +
    '</div>';
  }).join('');
}

// v4.7: the "At gym / At home" location toggle. Replaces the retired gym-only priority slider.
// "At gym" (default) leaves equipment (gym-only) moves in the pool; "At home" hard-excludes them.
// A single button cycles the two states (data-action="toggle-at-gym"), matching the .wu-mode
// length cyclers; it reads/writes state.settings.atGym and re-renders (see the click dispatcher).
function renderAtGymField() {
  const atGym = state.settings.atGym !== false;
  const label = atGym ? 'At gym' : 'At home';
  return '<div class="field toggle">' +
    '<label>Training location</label>' +
    '<button class="btn small ghost wu-mode" data-action="toggle-at-gym" ' +
      'aria-label="Training location: ' + label + ' (tap to change)">' + escapeHtml(label) + '</button>' +
    '</div>';
}

// Auto-superset toggle.
function renderAutoSupersetField() {
  return '<div class="field toggle">' +
    '<label for="auto-superset">Auto superset</label>' +
    '<input type="checkbox" id="auto-superset" data-action="toggle-superset"' +
      (state.autoSuperset ? ' checked' : '') + '>' +
    '</div>';
}

// Superset-bias slider (v3.5; range widened to 0–30 in v3.7): higher = the generator
// prefers moves that pair into supersets (applies only while Auto superset is on). Range
// is hard-coded 0–30 — NOT sourced from routine.structure.sliders. The formula is
// unchanged (×(1 + 0.1×bias)), so 10 feels as before and 30 reaches 4×.
// v4.8.5: INTENTIONALLY UNREFERENCED — the setting is hidden and pinned to 0 (freshState +
// normalizeState). This render fn and the whole bias code path (selectMoves biasOn, wouldSuperset)
// are kept intact so the setting can be re-surfaced later without rebuilding it.
function renderSupersetBiasField() {
  const val = clamp(typeof state.settings.supersetBias === 'number' ? state.settings.supersetBias : 5, 0, 30);
  return '<div class="field">' +
    '<label>Superset bias <span class="val">' + val + '</span></label>' +
    '<input type="range" data-action="setting" data-key="supersetBias" min="0" max="30" step="1" value="' + val + '">' +
    '</div>';
}

// v4.0 (Phase 2): a 3-stop slider (0/1/2) for gymnastics classes expected this week.
// More classes → a smaller session impact budget (fewer landing/jump moves). Reuses the
// generic "setting" onChange handler (data-key="weeklyClasses").
function renderWeeklyClassesField() {
  const val = weeklyClasses(state.settings);
  return '<div class="field">' +
    '<label>Gymnastics classes this week <span class="val">' + val + '</span></label>' +
    '<input type="range" data-action="setting" data-key="weeklyClasses" min="0" max="2" step="1" value="' + val + '">' +
    '</div>';
}

/* --- Settings view -------------------------------------------------------- */

function renderSettings() {
  let html = '<div class="settings">';

  // Session knobs (v3.0: one unified "moves" slider + cool-down; v3.4 adds the
  // joint-friendly toggle beside auto superset).
  html += '<section class="panel"><h3>Session</h3>' +
    renderSettingSlider('moves', 'Number of moves') +
    renderWeeklyClassesField() +
    renderTagPriorityFields() +
    renderAtGymField() +
    renderAutoSupersetField() +
    // v4.8.5: Superset-bias field hidden (setting pinned to 0). See renderSupersetBiasField.
    '<p class="muted">Each tag slider tunes how its moves are picked: 1 hard-avoids them, ' +
      '3 is neutral, 5 favours them. Training location toggles between At gym and At home — At home ' +
      'hard-excludes the gym-only (equipment) moves for a bodyweight-on-a-mat session, and At gym ' +
      'gives them a slight preference (they are the ones you can only do here). ' +
      'Day A/B are automatic — the current day is softly preferred, not locked. ' +
      'Auto superset groups same-muscle-free Floor moves into supersets — one card, alternate ' +
      'the moves, rest after each round.</p>' +
    '</section>';

  // Goals (v3.0) — a 0–10 weight slider per TRAINING goal (0 = off). Care goals
  // are always on (they live in the static warm-up / cool-down) and get no slider.
  const care = (state.routine.goals || []).filter((g) => g && g.kind === 'care');
  html += '<section class="panel"><h3>Goals</h3>' +
    renderGoalWeightSliders() +
    '<p class="muted">Higher weight pulls a goal\'s moves in more often. 0 turns it off, and its tag goes. ' +
      'The number on a move\'s tag is how much that goal counted in picking it: this weight × the move\'s ' +
      'score for it, up to 100. A superset shows the average of its moves; open it for each one\'s own.</p>' +
    '</section>';

  // Care goals — always covered in the static warm-up & cool-down (no controls).
  html += '<section class="panel"><h3>Always covered in warm-up &amp; cool-down</h3>' +
    '<div class="care-chips">' + care.map((g) =>
      '<span class="chip c-' + escapeHtml(g.colorId || 'gray') + '">' + escapeHtml(g.name) + '</span>'
    ).join(' ') + '</div>' +
    '<p class="muted">These are always on — no need to weight them.</p>' +
    '</section>';

  // Coach (v3.9) — OpenAI key (own localStorage slot, never in state/backups) + the
  // editable athlete profile the Coach reads as context.
  const hasKey = !!getOpenAIKey();
  html += '<section class="panel"><h3>Coach</h3>' +
    '<div class="field">' +
      '<label>OpenAI API key ' +
        (hasKey ? '<span class="val" style="color:var(--green)">set</span>' : '<span class="val" style="color:var(--muted)">not set</span>') +
      '</label>' +
      '<input type="password" id="coach-key" class="coach-key-input" autocomplete="off" spellcheck="false" placeholder="' +
        (hasKey ? '•••••••• (stored on this device)' : 'sk-...') + '" value="' + escapeHtml(ui.keyDraft) + '">' +
      '<div class="row wrap">' +
        '<button class="btn small primary" data-action="coach-save-key">Save key</button>' +
        (hasKey ? '<button class="btn small danger" data-action="coach-clear-key">Remove key</button>' : '') +
      '</div>' +
    '</div>' +
    '<p class="muted">Uses OpenAI\'s <code>' + escapeHtml(OPENAI_MODEL) + '</code> via a direct browser call. ' +
      'The key is stored only on this device (separate from your routine data, so it is never in a backup export). ' +
      'Set a spend limit in your OpenAI account. Chat history is not saved — it clears on reload.</p>' +
    '<div class="field">' +
      '<label for="coach-profile">Athlete profile</label>' +
      '<textarea id="coach-profile" data-action="coach-profile" spellcheck="false">' +
        escapeHtml(state.settings.coachProfile || '') + '</textarea>' +
    '</div>' +
    '<p class="muted">The Coach reads this plus your full routine, generation settings, and today\'s generated session as context.</p>' +
    '</section>';

  // Data
  html += '<section class="panel"><h3>Data</h3>' +
    '<div class="row wrap">' +
      '<button class="btn" data-action="export">Export backup</button>' +
      '<label class="btn file">Import backup<input type="file" accept="application/json,.json" data-action="import" hidden></label>' +
      '<button class="btn danger" data-action="clear">Clear all data</button>' +
    '</div>' +
    '<p class="muted">' + state.log.length + ' logged gym session' + (state.log.length === 1 ? '' : 's') +
      ' · ' + (state.dailyLog || []).length + ' logged Daily day' + ((state.dailyLog || []).length === 1 ? '' : 's') + '.</p>' +
    '</section>';

  // Routine history (Phase 3 rollback)
  html += '<section class="panel"><h3>Routine history</h3>';
  if (!state.routineHistory.length) {
    html += '<p class="muted">No previous versions yet.</p>';
  } else {
    html += '<ul class="history">';
    state.routineHistory.forEach((h, i) => {
      html += '<li>' +
        '<span>v' + (h.routine && h.routine.version != null ? h.routine.version : '?') +
          ' · ' + escapeHtml(new Date(h.timestamp).toLocaleString()) + '</span>' +
        '<button class="btn small" data-action="rollback" data-hidx="' + i + '">Roll back</button>' +
        '</li>';
    });
    html += '</ul>';
  }
  html += '</section>';

  // Raw JSON editor (Phase 3)
  const draft = ui.routineDraft;
  const errors = draft ? draft.errors : [];
  html += '<section class="panel"><h3>Routine editor (raw JSON)</h3>' +
    '<textarea id="routine-json" spellcheck="false">' +
      escapeHtml(draft ? draft.text : JSON.stringify(state.routine, null, 2)) + '</textarea>' +
    '<div id="routine-errors" class="errors' + (errors.length ? ' show' : '') + '">' + errors.map(escapeHtml).join('<br>') + '</div>' +
    '<div class="row"><button class="btn primary" data-action="save-routine">Validate &amp; save</button>' +
      '<button class="btn ghost" id="routine-discard" data-action="routine-discard"' + (draft ? '' : ' hidden') + '>Discard</button></div>' +
    '</section>';

  html += '</div>';
  return html;
}

/* --- 6b. Coach (LLM chat + staged routine edits, v3.9) -------------------- *
 * A chat tab backed by OpenAI (gpt-5.6-sol at medium reasoning effort, the
 * user's own key). The model answers
 * training questions AND proposes routine edits through function/tool calls.
 * EVERY edit is applied to a throwaway trial clone, validated with the existing
 * validateRoutine(), and staged as ui.coach.pending — never auto-applied. The
 * user reviews a summary and taps Apply (pushHistory → the same edits, made again on
 * the routine as it is by then) or Discard.
 * Chat is ephemeral (ui.coach.messages, memory only); the API key lives in its
 * own localStorage slot (OPENAI_KEY), never in `state`, so backups never leak it.
 */

function getOpenAIKey() {
  try { return localStorage.getItem(OPENAI_KEY) || ''; } catch (e) { return ''; }
}
function setOpenAIKey(v) {
  try { if (v) localStorage.setItem(OPENAI_KEY, v); else localStorage.removeItem(OPENAI_KEY); } catch (e) { /* ignore */ }
}

// Markdown-lite: escape, then **bold**, `code`, blank-line paragraphs, single \n → <br>.
function coachMarkdown(text) {
  const esc = escapeHtml(String(text == null ? '' : text));
  return esc.split(/\n{2,}/).map((block) => {
    const inline = block
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
    return '<p>' + inline + '</p>';
  }).join('');
}

function coachScrollToBottom() {
  if (typeof document === 'undefined') return;
  const list = document.getElementById('coach-messages');
  if (list) list.scrollTop = list.scrollHeight;
}

/* --- Tool schemas exposed to the model --- */
const COACH_PROGRESSION_SCHEMA = {
  type: 'object',
  description: 'the ladder up from the dose; what is left out is worked out from the dose',
  properties: {
    step: { type: 'number', description: 'amount added per step' },
    max: { type: 'number', description: 'highest amount' },
    maxSets: { type: 'integer', description: 'most sets' },
    weightStep: { type: 'number', description: 'lb added per tier, for a move with a weight' }
  },
  additionalProperties: false
};
const COACH_MOVE_SCHEMA = {
  type: 'object',
  description: 'A generator move (blocks.moves entry).',
  properties: {
    name: { type: 'string' },
    section: { type: 'string', enum: SECTIONS },
    why: { type: 'string', description: 'one-line rationale shown on the card' },
    dose: {
      type: 'object',
      properties: {
        sets: { type: 'integer', minimum: 1, maximum: 6 },
        amount: { type: 'number', description: '> 0' },
        unit: { type: 'string', enum: UNITS },
        weight: { type: 'number', description: 'optional load in lb (> 0)' }
      },
      required: ['sets', 'amount', 'unit']
    },
    goalScores: {
      type: 'object',
      description: 'map of training-goal id -> integer 0..10 (omit goals scoring 0)',
      additionalProperties: { type: 'integer', minimum: 0, maximum: 10 }
    },
    care: { type: 'array', items: { type: 'string' }, description: 'care-goal ids this move also serves' },
    tags: { type: 'array', items: { type: 'string' }, description: 'tag ids from routine.tags' },
    family: { type: 'string', description: 'functional family id — must match an existing family id in routine.families (add_family first if a new one is needed). One per move; drives Phase-2 diversity/ordering.' },
    loads: {
      type: 'object',
      description: 'per-region load facts about the move, 0..3 each; omit zero regions',
      properties: {
        impact: { type: 'integer', minimum: 0, maximum: 3 },
        shin: { type: 'integer', minimum: 0, maximum: 3 },
        knee: { type: 'integer', minimum: 0, maximum: 3 },
        foot: { type: 'integer', minimum: 0, maximum: 3 },
        wrist: { type: 'integer', minimum: 0, maximum: 3 },
        elbow: { type: 'integer', minimum: 0, maximum: 3 },
        lumbar: { type: 'integer', minimum: 0, maximum: 3 }
      },
      additionalProperties: false
    },
    fatigue: { type: 'integer', minimum: 1, maximum: 5, description: 'session-fatigue cost 1 (trivial) .. 5 (very taxing)' },
    qualitySensitive: { type: 'boolean', description: 'true when the move degrades badly under fatigue (skill/power holds)' },
    muscle: { type: 'string' },
    noSuperset: { type: 'boolean', description: 'true keeps this move out of every superset (never grouped)' },
    rest: { type: 'integer', description: 'rest seconds (> 0)' },
    progression: COACH_PROGRESSION_SCHEMA,
    disabled: { type: 'boolean' }
  },
  required: ['name', 'section', 'why', 'dose', 'goalScores']
};

// v4.8.7: a DAILY practice module move (blocks.dailyModules[].moves entry). Validated by
// validateWarmupMove = validateStatic (+ optional loads): name/dose/goals/why are all REQUIRED
// (goals a NON-EMPTY array of goal ids — training or care), plus optional loads and progression.
// No `section`/`goalScores` (those are the pool's shape); daily moves carry `goals` instead.
const COACH_DAILY_MOVE_SCHEMA = {
  type: 'object',
  description: 'A daily practice module move (blocks.dailyModules[].moves entry). Done every day and logged in Daily history — keep doses light and sub-maximal.',
  properties: {
    name: { type: 'string', description: 'unique across the WHOLE routine (pool + every warm-up/daily/cool-down module move) — per-move state is keyed by bare name' },
    why: { type: 'string', description: 'one-line rationale shown on the card' },
    dose: {
      type: 'object',
      properties: {
        sets: { type: 'integer', minimum: 1, maximum: 6 },
        amount: { type: 'number', description: '> 0' },
        unit: { type: 'string', enum: UNITS },
        weight: { type: 'number', description: 'optional load in lb (> 0)' }
      },
      required: ['sets', 'amount', 'unit']
    },
    goals: {
      type: 'array',
      items: { type: 'string' },
      description: 'non-empty array of EXISTING goal ids (training or care) this move serves. A move whose only training goals are all at weight 0 and which has no care goal is hidden from the Daily tab.'
    },
    loads: {
      type: 'object',
      description: 'per-region load facts, 0..3 each; omit zero regions. On the Daily tab these gate on the readiness check-in only.',
      properties: {
        impact: { type: 'integer', minimum: 0, maximum: 3 },
        shin: { type: 'integer', minimum: 0, maximum: 3 },
        knee: { type: 'integer', minimum: 0, maximum: 3 },
        foot: { type: 'integer', minimum: 0, maximum: 3 },
        wrist: { type: 'integer', minimum: 0, maximum: 3 },
        elbow: { type: 'integer', minimum: 0, maximum: 3 },
        lumbar: { type: 'integer', minimum: 0, maximum: 3 }
      },
      additionalProperties: false
    },
    progression: COACH_PROGRESSION_SCHEMA
  },
  required: ['name', 'dose', 'goals', 'why']
};

// v4.8.9: warm-up, cool-down and Daily modules share the same move shape. The generic
// module tools expose both module structure and the moves inside it while final routine
// validation remains the source of truth for block-specific roles and valid contexts.
const COACH_MODULE_SCHEMA = {
  type: 'object',
  description: 'A complete warm-up, cool-down or Daily module.',
  properties: {
    id: { type: 'string', description: 'unique stable id within this module block' },
    name: { type: 'string' },
    role: { type: 'string', description: 'block-specific role (warm-up: raise/care/mobilize/activate/potentiate; cool-down: flex/care/downshift; Daily: stim/skill/armor)' },
    contexts: { type: 'array', items: { type: 'string', enum: WARMUP_CONTEXTS }, description: 'omit to allow all contexts' },
    pinnedIn: { type: 'array', items: { type: 'string', enum: WARMUP_CONTEXTS }, description: 'contexts where this module is always included' },
    pick: { type: 'integer', minimum: 1, description: 'optional rotating move count, no larger than moves.length' },
    moves: { type: 'array', items: COACH_DAILY_MOVE_SCHEMA, minItems: 1 }
  },
  required: ['id', 'name', 'role', 'moves']
};

// v4.13.12: said of every tool that patches a move.
const COACH_PATCH_NOTE = 'A dose is exactly what the athlete does from then on: the progression ladder starts again at it, so ' +
  'leave dose out unless it is to change, and give all of it, a weight and tempoNote it has too. null takes an optional field off.';

// v4.13.16: the fields the Coach may give. The app reads no others, so one more changed nothing, and "Applied" was untrue.
const COACH_FIELDS = {
  'move': ['name', 'section', 'why', 'dose', 'goalScores', 'care', 'tags', 'family', 'loads', 'fatigue', 'qualitySensitive',
    'helps', 'muscle', 'noSuperset', 'rest', 'progression', 'disabled', 'enjoyment'],
  'module move': ['name', 'why', 'dose', 'goals', 'loads', 'progression', 'rest'],
  'module': ['id', 'name', 'role', 'contexts', 'pinnedIn', 'pick', 'moves'],
  'dose': ['sets', 'amount', 'unit', 'weight', 'tempoNote'],
  'progression': ['step', 'max', 'maxSets', 'weightStep']
};

// What is wrong with the fields of a move, a module or a patch of one, or ''. `now` is the move a patch is for.
function coachFieldError(kind, given, now) {
  const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const odd = Object.keys(given).filter((k) => given[k] !== null && !COACH_FIELDS[kind].includes(k));
  if (odd.length) return 'a ' + kind + ' has no "' + odd.join('", "') + '", only: ' + COACH_FIELDS[kind].join(', ');
  if (isMap(given.dose)) {
    const left = Object.keys((now && now.dose) || {}).filter((k) => !(k in given.dose));
    if (left.length) return 'a dose is replaced whole: give its ' + left.join(', ') + ' too (null takes a weight or tempoNote off)';
    if (!UNITS.includes(given.dose.unit)) return 'dose.unit must be one of ' + UNITS.join(', ');
  }
  const parts = ['dose', 'progression'].filter((k) => isMap(given[k])).map((k) => coachFieldError(k, given[k]))
    .concat((kind === 'module' && Array.isArray(given.moves) ? given.moves : []).filter(isMap).map((m) => coachFieldError('module move', m)));
  return parts.find(Boolean) || '';
}

// Responses-API tool format: flat { type, name, description, parameters }
// (the older chat-completions format nested these under a `function` key).
const COACH_TOOLS = [
  { type: 'function',
    name: 'add_move',
    description: 'Add a new generator move to blocks.moves.',
    parameters: { type: 'object', properties: { move: COACH_MOVE_SCHEMA }, required: ['move'] }
  },
  { type: 'function',
    name: 'update_move',
    description: 'Shallow-merge a patch onto the move matched by exact name. dose, goalScores, progression, tags, care and loads are replaced wholesale when present in the patch. ' + COACH_PATCH_NOTE + ' Set noSuperset: true to keep a move out of supersets (noSuperset: false clears the flag).',
    parameters: { type: 'object', properties: {
      name: { type: 'string' },
      patch: { type: 'object', description: 'partial move fields to overwrite' }
    }, required: ['name', 'patch'] }
  },
  { type: 'function',
    name: 'delete_move',
    description: 'Remove the move with this exact name (also tombstoned so seed updates never revive it).',
    parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
  },
  { type: 'function',
    name: 'set_move_disabled',
    description: 'Keep a move in the list but in/exclude it from the generator pool.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' }, disabled: { type: 'boolean' }
    }, required: ['name', 'disabled'] }
  },
  { type: 'function',
    name: 'set_enjoyment',
    description: 'Set how much the athlete enjoys a pool move: 1 (dislikes) … 3 (neutral, the default) … 5 (loves): a gentle generator nudge only (×0.7 … ×1.3). 6 = Always: forces the move into every session — only when the athlete explicitly asks for that. Match by EXACT name.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' }, enjoyment: { type: 'integer', minimum: 1, maximum: ENJOYMENT_ALWAYS }
    }, required: ['name', 'enjoyment'] }
  },
  { type: 'function',
    name: 'add_tag',
    description: 'Create a routine tag ("bool") and seed its priority slider to 3 (neutral).',
    parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
  },
  { type: 'function',
    name: 'add_family',
    description: 'Create a functional move family (id slugified from name) so moves can reference it via move.family.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' },
      phase: { type: 'string', enum: FAMILY_PHASES, description: 'ordering rank: power → strength → skill-strength → trunk → accessory' },
      maxPerSession: { type: 'integer', minimum: 1, description: 'optional; how many of this family one session may pick (default 1)' }
    }, required: ['name', 'phase'] }
  },
  { type: 'function',
    name: 'set_tag_priority',
    description: 'Set a tag\'s selection priority (1 hard-avoid, 3 neutral, 5 favour).',
    parameters: { type: 'object', properties: {
      tagId: { type: 'string' }, priority: { type: 'integer', minimum: 1, maximum: 5 }
    }, required: ['tagId', 'priority'] }
  },
  { type: 'function',
    name: 'add_goal',
    description: 'Add a goal. training goals carry a 0..10 weight and can be scored by moves; care goals are always-on (warm-up/cool-down) and take no weight.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' },
      kind: { type: 'string', enum: ['training', 'care'] },
      weight: { type: 'integer', minimum: 0, maximum: 10, description: 'training only; default 5' }
    }, required: ['name', 'kind'] }
  },
  { type: 'function',
    name: 'set_goal_weight',
    description: 'Set a training goal\'s weight 0..10 (0 turns it off).',
    parameters: { type: 'object', properties: {
      goalId: { type: 'string' }, weight: { type: 'integer', minimum: 0, maximum: 10 }
    }, required: ['goalId', 'weight'] }
  },
  { type: 'function',
    name: 'delete_goal',
    description: 'Delete a goal (training or care) by its id or exact name. Removes it from routine.goals and strips its id from every move (goalScores keys, care[] and goals[] lists). Refused while a warm-up, cool-down or Daily move serves no other goal: give each of those another goal, or delete it, earlier in the same batch. Refused for the LAST remaining training goal — the generator needs at least one to select moves. To merely turn a training goal off without deleting it, set its weight to 0 instead.',
    parameters: { type: 'object', properties: {
      goalId: { type: 'string', description: 'the goal id to delete (its exact name is also accepted)' }
    }, required: ['goalId'] }
  },
  { type: 'function',
    name: 'add_module',
    description: 'Add a complete warm-up, cool-down or Daily module, including its moves. Module ids must be unique within the selected block and every move name must be unique across the whole routine.',
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      module: COACH_MODULE_SCHEMA
    }, required: ['block', 'module'] }
  },
  { type: 'function',
    name: 'update_module',
    description: 'Update module structure (id, name, role, contexts, pinnedIn or pick). To edit its moves, use the module-move tools. Arrays replace wholesale; null takes an optional field off.',
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      moduleId: { type: 'string' },
      patch: { type: 'object', description: 'partial module fields; moves is not accepted' }
    }, required: ['block', 'moduleId', 'patch'] }
  },
  { type: 'function',
    name: 'delete_module',
    description: 'Delete a warm-up, cool-down or Daily module. Refused when it is the last module in that block.',
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      moduleId: { type: 'string' }
    }, required: ['block', 'moduleId'] }
  },
  { type: 'function',
    name: 'add_module_move',
    description: 'Add a move inside any warm-up, cool-down or Daily module. Names are unique across the whole routine.',
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      moduleId: { type: 'string' },
      move: COACH_DAILY_MOVE_SCHEMA
    }, required: ['block', 'moduleId', 'move'] }
  },
  { type: 'function',
    name: 'update_module_move',
    description: 'Shallow-merge a patch onto a move matched by exact name inside the selected warm-up, cool-down or Daily block. dose, goals, loads and progression replace wholesale. ' + COACH_PATCH_NOTE,
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      name: { type: 'string' },
      patch: { type: 'object', description: 'partial module-move fields to overwrite' }
    }, required: ['block', 'name', 'patch'] }
  },
  { type: 'function',
    name: 'delete_module_move',
    description: 'Delete a move matched by exact name inside the selected warm-up, cool-down or Daily block. Refused when it is the module\'s last move.',
    parameters: { type: 'object', properties: {
      block: { type: 'string', enum: ['warmup', 'cooldown', 'daily'] },
      name: { type: 'string' }
    }, required: ['block', 'name'] }
  },
  { type: 'function',
    name: 'add_daily_move',
    description: 'Add a move to a DAILY practice module. moduleId is the id of one of the Daily modules (blocks.dailyModules). The daily block is done EVERY day and logged in Daily history, so doses must stay light / sub-maximal (maintenance stim/skill/armor, not training volume). Move name must be unique across the whole routine.',
    parameters: { type: 'object', properties: {
      moduleId: { type: 'string' },
      move: COACH_DAILY_MOVE_SCHEMA
    }, required: ['moduleId', 'move'] }
  },
  { type: 'function',
    name: 'update_daily_move',
    description: 'Shallow-merge a patch onto the daily move matched by EXACT name (searched across all daily modules). dose, goals, loads and progression are replaced wholesale when present in the patch. ' + COACH_PATCH_NOTE + ' A new name must be unique across the whole routine.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' },
      patch: { type: 'object', description: 'partial daily-move fields to overwrite' }
    }, required: ['name', 'patch'] }
  },
  { type: 'function',
    name: 'delete_daily_move',
    description: 'Remove the daily move with this exact name (searched across all daily modules). Refused for the last remaining move of a module — add its replacement first, then delete.',
    parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
  },
  // v4.8.8 — today-only session tweaks. These edit ONLY today's generated session instance (the main
  // gym blocks: floor/weights/machines), never the routine/pool/goals, and are auto-cleared when the
  // session is finished or a new day starts. Not for warm-up/cool-down/daily. Still staged for Apply.
  { type: 'function',
    name: 'tweak_today_remove',
    description: 'TODAY ONLY: drop a move from just today\'s generated session. Does NOT change the routine/pool — the move still generates on other days. Auto-cleared when the session is finished or a new day starts. Main gym blocks only (floor/weights/machines), not warm-up/cool-down/daily. The name must be one of TODAY\'S GENERATED SESSION main-block moves. Still staged for the athlete\'s Apply.',
    parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
  },
  { type: 'function',
    name: 'tweak_today_add',
    description: 'TODAY ONLY: add an EXISTING pool move (exact name from blocks.moves) into just today\'s generated session. Does NOT change the routine/pool — it is a one-off for today, auto-cleared at finish / new day. Main gym blocks only. Errors if the move is unknown, disabled, already in today\'s session, excluded by today\'s readiness caps, or (when the athlete is At home) tagged gym-only. Still staged for Apply.',
    parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] }
  },
  { type: 'function',
    name: 'tweak_today_dose',
    description: 'TODAY ONLY: set a LITERAL dose for a move in today\'s session (no progression ladder — the value is used as-is for today, and the athlete\'s ladder level returns tomorrow). Does NOT change the routine/pool; auto-cleared at finish / new day. The move must be in today\'s (tweaked) main blocks. Still staged for Apply.',
    parameters: { type: 'object', properties: {
      name: { type: 'string' },
      dose: { type: 'object', description: 'literal dose: { sets 1-6 integer, amount > 0, unit one of ' + UNITS.join(', ') + ', optional weight (lb) > 0 }' }
    }, required: ['name', 'dose'] }
  },
  { type: 'function',
    name: 'tweak_today_clear',
    description: 'TODAY ONLY: discard all staged today-only session tweaks (drops, adds, dose overrides), returning today\'s session to the planner\'s output. Does not touch the routine/pool. Still staged for Apply.',
    parameters: { type: 'object', properties: {}, required: [] }
  }
];

// Fresh trial the tool calls mutate: a deep clone of the routine plus the one
// settings slice tools can touch (tagPriority) and a list of names deleted this run.
function coachTrialBase() {
  return {
    routine: deepClone(state.routine),
    settings: { tagPriority: deepClone(state.settings.tagPriority || {}) },
    deletedMoves: [],
    renames: [],                           // v4.13.4: [old name, new name] of each move given another name
    dosed: [],                             // v4.13.12: the moves given a dose, by the name they have before these edits
    calls: [],                             // v4.13.1: the accepted tool calls, in order: { name, args, summary }
    day: state.dayStamp,                   // the day the today-only tweaks are for
    // v4.8.8: today-only session tweaks the coach may add to (see the tweak_today_* tools). Carry the
    // athlete's current tweaks if they belong to this session; else start clean (null → lazily created).
    sessionTweaks: (state.sessionTweaks && state.sessionTweaks.session === state.session)
      ? deepClone(state.sessionTweaks) : null
  };
}

/*
 * v4.8.5: remove a goal from `routine` by exact id OR name, cleaning EVERY reference so no orphaned
 * goal id survives. Mutates `routine` in place (like the coach trial tools; pure-ish — no global
 * state). Why the cleanup matters: topGoalId / moveChipIds read raw `goalScores` keys, so a stale
 * key would surface as a gray, raw-id chip on the card; the daily filter reads move.goals; care
 * chips read move.care. So we strip the id from goalScores maps AND from care[] / goals[] arrays on
 * every move (blocks.moves + the warm-up / cool-down / daily module moves).
 * Guards: unknown goal → { ok:false, error }; a module move that would be left without a goal, likewise;
 * and we REFUSE to delete the LAST training goal, because
 * selectMoves scores moves only against training goals — an empty training-goal list scores every
 * move 0 and empties every gym session (care goals never gate the main pool, so care deletes are safe).
 * Returns { ok, error?, id, name, kind }.
 */
function deleteGoal(routine, ident) {
  const goals = (routine && routine.goals) || [];
  const key = String(ident == null ? '' : ident);
  const g = goals.find((x) => x && (x.id === key || x.name === key));
  if (!g) return { ok: false, error: 'no goal with id or name "' + key + '"' };
  if (g.kind === 'training' && goals.filter((x) => x && x.kind === 'training').length <= 1) {
    return { ok: false, error: 'cannot delete "' + g.name + '" — it is the last training goal, and the ' +
      'session generator needs at least one training goal to select moves' };
  }
  const id = g.id;
  const blocks = routine.blocks || {};
  const moduleMoves = [].concat(...[blocks.warmupModules, blocks.cooldownModules, blocks.dailyModules]
    .map((mods) => [].concat(...(mods || []).map((mod) => (mod && mod.moves) || []))));
  // v4.13.12: a module move must serve a goal (validateStatic). Said here by name, so that the Coach can mend it.
  const only = moduleMoves.filter((m) => m && Array.isArray(m.goals) && m.goals.length && m.goals.every((x) => x === id));
  if (only.length) {
    return { ok: false, error: 'these moves serve no goal but "' + g.name + '": ' + only.map((m) => '"' + m.name + '"').join(', ') +
      '. Give each another goal, or delete it, earlier in the same batch' };
  }
  routine.goals = goals.filter((x) => x !== g);
  // Scrub the id out of every move: goalScores key (training score), care[] (care ref) and goals[]
  // (the daily / warm-up / cool-down module chip lists). Each guarded, so it's a no-op where absent.
  const scrub = (m) => {
    if (!m) return;
    if (m.goalScores && Object.prototype.hasOwnProperty.call(m.goalScores, id)) delete m.goalScores[id];
    if (Array.isArray(m.care)) m.care = m.care.filter((x) => x !== id);
    if (Array.isArray(m.goals)) m.goals = m.goals.filter((x) => x !== id);
  };
  (blocks.moves || []).concat(moduleMoves).forEach(scrub);
  return { ok: true, id: id, name: g.name, kind: g.kind };
}

// Apply one tool call to `trial`. Returns { ok:true, summary } or { ok:false, error }.
function applyCoachTool(name, args, trial) {
  const ok = (summary) => ({ ok: true, summary: summary });
  const err = (msg) => ({ ok: false, error: msg });
  args = args || {};
  const moves = () => (trial.routine.blocks && trial.routine.blocks.moves) || [];
  const findMove = (n) => moves().find((x) => x && x.name === n);

  // v4.8.7 — daily-module helpers. dailyMods() = the editable daily module list.
  const dailyMods = () => (trial.routine.blocks && trial.routine.blocks.dailyModules) || [];
  const findDailyModule = (id) => dailyMods().find((m) => m && m.id === id);
  // Locate a daily move by EXACT name across every daily module → { mod, mv, idx } or null.
  const findDailyMove = (n) => {
    const mods = dailyMods();
    for (let i = 0; i < mods.length; i++) {
      const mod = mods[i];
      const arr = (mod && mod.moves) || [];
      const idx = arr.findIndex((x) => x && x.name === n);
      if (idx !== -1) return { mod: mod, mv: arr[idx], idx: idx };
    }
    return null;
  };
  // A name is unique across the WHOLE routine when it collides with no pool move and no module
  // move anywhere (warm-up / daily / cool-down) — per-move state (checks, progression) is keyed
  // by bare name, so a duplicate name would share that state. `ignore` skips the move being renamed.
  const nameTakenInRoutine = (n, ignore) => {
    const b = trial.routine.blocks || {};
    if ((b.moves || []).some((x) => x && x.name === n && x !== ignore)) return true;
    return ['warmupModules', 'dailyModules', 'cooldownModules'].some((k) =>
      (b[k] || []).some((mod) => (mod && mod.moves || []).some((x) => x && x.name === n && x !== ignore)));
  };
  // Lay a patch over a move or module. dose, goalScores, tags... replace wholesale; null takes the field off.
  const patchOn = (obj, patch) => {
    Object.assign(obj, deepClone(patch));
    [[obj, patch], [obj.dose, patch.dose]].forEach(([to, from]) => {
      Object.keys(from || {}).forEach((k) => { if (from[k] === null) delete to[k]; });
    });
  };
  const patchMove = (mv, patch) => {
    if (patch.dose) trial.dosed.push(trial.renames.reduceRight((n, r) => (r[1] === n ? r[0] : n), mv.name));
    if (patch.name && patch.name !== mv.name) {
      trial.renames.push([mv.name, patch.name]);
      mv.was = loggedNames(mv);
    }
    patchOn(mv, patch);
  };
  const moduleKey = (block) => ({
    warmup: 'warmupModules', cooldown: 'cooldownModules', daily: 'dailyModules'
  })[block] || null;
  const modulesFor = (block) => {
    const key = moduleKey(block);
    return key && trial.routine.blocks && Array.isArray(trial.routine.blocks[key])
      ? trial.routine.blocks[key] : null;
  };
  const findModuleMove = (block, n) => {
    const mods = modulesFor(block) || [];
    for (let i = 0; i < mods.length; i++) {
      const mod = mods[i];
      const arr = (mod && mod.moves) || [];
      const idx = arr.findIndex((x) => x && x.name === n);
      if (idx !== -1) return { mod: mod, mv: arr[idx], idx: idx };
    }
    return null;
  };

  // v4.13.13: a name given here is text. An empty one passed, and lost the move's step and ticks.
  if ([args.move, args.patch, args.module].some((x) => x && typeof x === 'object' && 'name' in x && !isName(x.name))) {
    return err(name + ': "name" must be a text that is not empty');
  }
  const given = [args.move, args.patch, args.module].find((x) => x && typeof x === 'object');
  if (given) {
    if (!Object.keys(given).length) return err(name + ': nothing is given to change');
    const kind = { add_move: 'move', update_move: 'move', add_module: 'module', update_module: 'module' }[name] || 'module move';
    const wrong = coachFieldError(kind, given, given === args.patch ? findExerciseByName(trial.routine, args.name) : null);
    if (wrong) return err(name + ': ' + wrong);
  }

  switch (name) {
    case 'add_move': {
      const m = args.move;
      if (!m || typeof m !== 'object') return err('add_move: missing "move" object');
      if (!m.name) return err('add_move: move.name is required');
      trial.routine.blocks = trial.routine.blocks || {};
      trial.routine.blocks.moves = trial.routine.blocks.moves || [];
      if (nameTakenInRoutine(m.name)) return err('add_move: a move named "' + m.name + '" already exists in the routine');
      trial.routine.blocks.moves.push(deepClone(m));
      return ok('Add move: ' + m.name);
    }
    case 'update_move': {
      if (!args.name) return err('update_move: "name" is required');
      if (!args.patch || typeof args.patch !== 'object') return err('update_move: "patch" object is required');
      const mv = findMove(args.name);
      if (!mv) return err('update_move: no move named "' + args.name + '"');
      if ('name' in args.patch && args.patch.name !== args.name && nameTakenInRoutine(args.patch.name, mv)) {
        return err('update_move: a move named "' + args.patch.name + '" already exists in the routine');
      }
      patchMove(mv, args.patch);
      // v4.8.1: noSuperset is an absent-means-false flag — a patch of false clears it rather than storing false.
      if (mv.noSuperset === false) delete mv.noSuperset;
      return ok('Update move: ' + args.name + ' (' + Object.keys(args.patch).join(', ') + ')');
    }
    case 'delete_move': {
      if (!args.name) return err('delete_move: "name" is required');
      const arr = moves();
      const at = arr.findIndex((x) => x && x.name === args.name);
      if (at === -1) return err('delete_move: no move named "' + args.name + '"');
      arr.splice(at, 1);
      if (trial.deletedMoves.indexOf(args.name) === -1) trial.deletedMoves.push(args.name);
      return ok('Delete move: ' + args.name);
    }
    case 'set_move_disabled': {
      if (!args.name) return err('set_move_disabled: "name" is required');
      const mv = findMove(args.name);
      if (!mv) return err('set_move_disabled: no move named "' + args.name + '"');
      if (args.disabled === true) mv.disabled = true; else delete mv.disabled;
      return ok((args.disabled === true ? 'Disable' : 'Enable') + ' move: ' + args.name);
    }
    // v4.9: per-move enjoyment 1–6 (6 = Always). Stored on the move; the neutral 3 deletes the field.
    case 'set_enjoyment': {
      if (!args.name) return err('set_enjoyment: "name" is required');
      if (!Number.isInteger(args.enjoyment) || args.enjoyment < 1 || args.enjoyment > ENJOYMENT_ALWAYS) {
        return err('set_enjoyment: "enjoyment" must be an integer 1–5, or 6 for Always');
      }
      const mv = findMove(args.name);
      if (!mv) return err('set_enjoyment: no move named "' + args.name + '"');
      if (args.enjoyment === ENJOYMENT_DEFAULT) delete mv.enjoyment; else mv.enjoyment = args.enjoyment;
      return ok('Set enjoyment: ' + args.name + ' → ' + enjoymentLabel(args.enjoyment));
    }
    case 'add_tag': {
      if (!args.name) return err('add_tag: "name" is required');
      trial.routine.tags = trial.routine.tags || [];
      const id = uniqueTagId(slugify(args.name), trial.routine.tags);
      trial.routine.tags.push({ id: id, name: args.name });
      trial.settings.tagPriority[id] = 3;
      return ok('Add tag: ' + args.name + ' (id ' + id + ', priority 3)');
    }
    case 'add_family': {
      if (!args.name) return err('add_family: "name" is required');
      if (FAMILY_PHASES.indexOf(args.phase) === -1) return err('add_family: "phase" must be one of ' + FAMILY_PHASES.join(', '));
      trial.routine.families = trial.routine.families || [];
      const id = uniqueTagId(slugify(args.name), trial.routine.families);
      const fam = { id: id, name: args.name, phase: args.phase };
      if (Number.isInteger(args.maxPerSession) && args.maxPerSession > 0) fam.maxPerSession = args.maxPerSession;
      trial.routine.families.push(fam);
      return ok('Add family: ' + args.name + ' (id ' + id + ', phase ' + args.phase +
        (fam.maxPerSession ? ', max ' + fam.maxPerSession + '/session' : '') + ')');
    }
    case 'set_tag_priority': {
      if (!args.tagId) return err('set_tag_priority: "tagId" is required');
      // v4.7: gym-only is no longer a priority — it's the At gym / At home location toggle, which
      // only the athlete controls. Reject rather than silently mapping it.
      if (args.tagId === 'gym-only') return err('set_tag_priority: "gym-only" is controlled by the At gym / At home location toggle in Settings (athlete-set) — you cannot change it.');
      const tag = (trial.routine.tags || []).find((t) => t && t.id === args.tagId && !t.auto);
      if (!tag) return err('set_tag_priority: no editable tag "' + args.tagId + '"');
      if (typeof args.priority !== 'number' || !isFinite(args.priority)) return err('set_tag_priority: "priority" must be a number 1-5');
      trial.settings.tagPriority[args.tagId] = clamp(Math.round(args.priority), 1, 5);
      return ok('Set tag priority: ' + args.tagId + ' → ' + trial.settings.tagPriority[args.tagId]);
    }
    case 'add_goal': {
      if (!args.name) return err('add_goal: "name" is required');
      if (args.kind !== 'training' && args.kind !== 'care') return err('add_goal: "kind" must be "training" or "care"');
      trial.routine.goals = trial.routine.goals || [];
      const id = uniqueTagId(slugify(args.name), trial.routine.goals);
      const used = new Set(trial.routine.goals.map((g) => g && g.colorId));
      const colorId = GOAL_COLORS.find((c) => !used.has(c)) || 'gray';
      const goal = { id: id, name: args.name, kind: args.kind, colorId: colorId };
      if (args.kind === 'training') {
        goal.weight = (typeof args.weight === 'number' && isFinite(args.weight)) ? clamp(Math.round(args.weight), 0, 10) : 5;
      }
      trial.routine.goals.push(goal);
      return ok('Add ' + args.kind + ' goal: ' + args.name + (args.kind === 'training' ? ' (weight ' + goal.weight + ')' : ''));
    }
    case 'set_goal_weight': {
      if (!args.goalId) return err('set_goal_weight: "goalId" is required');
      const g = (trial.routine.goals || []).find((x) => x && x.id === args.goalId);
      if (!g) return err('set_goal_weight: no goal "' + args.goalId + '"');
      if (g.kind !== 'training') return err('set_goal_weight: "' + args.goalId + '" is a care goal and has no weight');
      if (typeof args.weight !== 'number' || !isFinite(args.weight)) return err('set_goal_weight: "weight" must be a number 0-10');
      g.weight = clamp(Math.round(args.weight), 0, 10);
      return ok('Set goal weight: ' + args.goalId + ' → ' + g.weight);
    }
    case 'delete_goal': {
      // v4.8.5: address a goal by id or name (matching set_goal_weight's goalId + add_goal's name).
      const ident = args.goalId || args.name;
      if (!ident) return err('delete_goal: "goalId" (or "name") is required');
      const res = deleteGoal(trial.routine, ident);
      if (!res.ok) return err('delete_goal: ' + res.error);
      return ok('Delete ' + res.kind + ' goal: ' + res.name + ' (id ' + res.id + ')');
    }
    case 'add_module': {
      const mods = modulesFor(args.block);
      const mod = args.module;
      if (!mods) return err('add_module: block must be warmup, cooldown or daily');
      if (!mod || typeof mod !== 'object' || !mod.id) return err('add_module: module with an id is required');
      if (mods.some((x) => x && x.id === mod.id)) return err('add_module: module id "' + mod.id + '" already exists in ' + args.block);
      if (mods.some((x) => x && x.name === mod.name)) return err('add_module: a ' + args.block + ' module named "' + mod.name + '" already exists');
      if (!Array.isArray(mod.moves) || !mod.moves.length) return err('add_module: module.moves must contain at least one move');
      const duplicate = mod.moves.find((mv) => !mv || !isName(mv.name) || nameTakenInRoutine(mv.name) ||
        mod.moves.filter((other) => other && mv && other.name === mv.name).length > 1);
      if (duplicate) return err('add_module: every move needs a whole-routine-unique name' +
        (duplicate.name ? ' (conflict: "' + duplicate.name + '")' : ''));
      mods.push(deepClone(mod));
      return ok('Add ' + args.block + ' module: ' + mod.name + ' (' + mod.id + ')');
    }
    case 'update_module': {
      const mods = modulesFor(args.block);
      if (!mods) return err('update_module: block must be warmup, cooldown or daily');
      if (!args.patch || typeof args.patch !== 'object') return err('update_module: "patch" object is required');
      if ('moves' in args.patch) return err('update_module: edit moves with add/update/delete_module_move');
      const mod = mods.find((x) => x && x.id === args.moduleId);
      if (!mod) return err('update_module: no ' + args.block + ' module "' + args.moduleId + '"');
      if (args.patch.id && args.patch.id !== mod.id && mods.some((x) => x && x.id === args.patch.id)) {
        return err('update_module: module id "' + args.patch.id + '" already exists');
      }
      if (mods.some((x) => x && x !== mod && x.name === args.patch.name)) {
        return err('update_module: a ' + args.block + ' module named "' + args.patch.name + '" already exists');
      }
      patchOn(mod, args.patch);
      return ok('Update ' + args.block + ' module: ' + args.moduleId + ' (' + Object.keys(args.patch).join(', ') + ')');
    }
    case 'delete_module': {
      const mods = modulesFor(args.block);
      if (!mods) return err('delete_module: block must be warmup, cooldown or daily');
      const at = mods.findIndex((x) => x && x.id === args.moduleId);
      if (at === -1) return err('delete_module: no ' + args.block + ' module "' + args.moduleId + '"');
      if (mods.length <= 1) return err('delete_module: each block must keep at least one module');
      const removed = mods.splice(at, 1)[0];
      (removed.moves || []).forEach((mv) => {
        if (mv && mv.name && trial.deletedMoves.indexOf(mv.name) === -1) trial.deletedMoves.push(mv.name);
      });
      return ok('Delete ' + args.block + ' module: ' + args.moduleId);
    }
    case 'add_module_move': {
      const mods = modulesFor(args.block);
      const mv = args.move;
      if (!mods) return err('add_module_move: block must be warmup, cooldown or daily');
      const mod = mods.find((x) => x && x.id === args.moduleId);
      if (!mod) return err('add_module_move: no ' + args.block + ' module "' + args.moduleId + '"');
      if (!mv || typeof mv !== 'object' || !mv.name) return err('add_module_move: move with a name is required');
      if (nameTakenInRoutine(mv.name)) return err('add_module_move: a move named "' + mv.name + '" already exists in the routine');
      mod.moves = mod.moves || [];
      mod.moves.push(deepClone(mv));
      return ok('Add ' + args.block + ' move: ' + mv.name + ' (module ' + mod.id + ')');
    }
    case 'update_module_move': {
      if (!modulesFor(args.block)) return err('update_module_move: block must be warmup, cooldown or daily');
      if (!args.patch || typeof args.patch !== 'object') return err('update_module_move: "patch" object is required');
      const hit = findModuleMove(args.block, args.name);
      if (!hit) return err('update_module_move: no ' + args.block + ' move named "' + args.name + '"');
      if ('name' in args.patch && args.patch.name !== args.name && nameTakenInRoutine(args.patch.name, hit.mv)) {
        return err('update_module_move: a move named "' + args.patch.name + '" already exists in the routine');
      }
      patchMove(hit.mv, args.patch);
      return ok('Update ' + args.block + ' move: ' + args.name + ' (' + Object.keys(args.patch).join(', ') + ')');
    }
    case 'delete_module_move': {
      if (!modulesFor(args.block)) return err('delete_module_move: block must be warmup, cooldown or daily');
      const hit = findModuleMove(args.block, args.name);
      if (!hit) return err('delete_module_move: no ' + args.block + ' move named "' + args.name + '"');
      const arr = hit.mod.moves || [];
      if (arr.length <= 1) return err('delete_module_move: module "' + hit.mod.id + '" must keep at least one move');
      arr.splice(hit.idx, 1);
      if (Number.isInteger(hit.mod.pick) && hit.mod.pick > arr.length) hit.mod.pick = arr.length;
      if (trial.deletedMoves.indexOf(args.name) === -1) trial.deletedMoves.push(args.name);
      return ok('Delete ' + args.block + ' move: ' + args.name);
    }
    case 'add_daily_move': {
      const m = args.move;
      if (!m || typeof m !== 'object') return err('add_daily_move: missing "move" object');
      if (!m.name) return err('add_daily_move: move.name is required');
      const mod = findDailyModule(args.moduleId);
      if (!mod) return err('add_daily_move: no daily module "' + args.moduleId + '" (valid ids: ' +
        dailyMods().map((x) => x && x.id).filter(Boolean).join(', ') + ')');
      if (nameTakenInRoutine(m.name)) return err('add_daily_move: a move named "' + m.name +
        '" already exists in the routine (names must be unique across the whole routine)');
      mod.moves = mod.moves || [];
      mod.moves.push(deepClone(m));
      return ok('Add daily move: ' + m.name + ' (module ' + mod.id + ')');
    }
    case 'update_daily_move': {
      if (!args.name) return err('update_daily_move: "name" is required');
      if (!args.patch || typeof args.patch !== 'object') return err('update_daily_move: "patch" object is required');
      const hit = findDailyMove(args.name);
      if (!hit) return err('update_daily_move: no daily move named "' + args.name + '"');
      // A rename must keep the name unique across the whole routine (per-move state is name-keyed).
      if ('name' in args.patch && args.patch.name !== args.name && nameTakenInRoutine(args.patch.name, hit.mv)) {
        return err('update_daily_move: a move named "' + args.patch.name +
          '" already exists in the routine (names must be unique across the whole routine)');
      }
      patchMove(hit.mv, args.patch);
      return ok('Update daily move: ' + args.name + ' (' + Object.keys(args.patch).join(', ') + ')');
    }
    case 'delete_daily_move': {
      if (!args.name) return err('delete_daily_move: "name" is required');
      const hit = findDailyMove(args.name);
      if (!hit) return err('delete_daily_move: no daily move named "' + args.name + '"');
      const arr = hit.mod.moves || [];
      if (arr.length <= 1) return err('delete_daily_move: "' + args.name + '" is the only move in module "' +
        hit.mod.id + '" — a module must keep at least one move. Add its replacement first, then delete.');
      arr.splice(hit.idx, 1);
      // validateModuleList requires pick ≤ moves.length; the seed has no picks, but clamp defensively.
      if (Number.isInteger(hit.mod.pick) && hit.mod.pick > arr.length) hit.mod.pick = arr.length;
      if (trial.deletedMoves.indexOf(args.name) === -1) trial.deletedMoves.push(args.name);
      return ok('Delete daily move: ' + args.name);
    }
    // v4.8.8 — today-only session tweaks. Build a COMPOSITE state that overlays the trial's routine,
    // its in-progress tweaks and its tag-priority slice onto the live state, so "today's session" is
    // computed exactly as buildSession would render it after Apply. Rebuilt per call (cheap; batches
    // mutate trial.sessionTweaks between calls). Main blocks = the floor/weights/machines exercises.
    case 'tweak_today_remove':
    case 'tweak_today_add':
    case 'tweak_today_dose':
    case 'tweak_today_clear': {
      const tweaks = () => {
        if (!trial.sessionTweaks) trial.sessionTweaks = { session: state.session, drops: [], adds: [], doses: {} };
        return trial.sessionTweaks;
      };
      // main-block move names of today's build under the trial's routine + current tweaks
      const todayMainNames = () => {
        const composite = Object.assign({}, state, {
          routine: trial.routine,
          sessionTweaks: trial.sessionTweaks,
          settings: Object.assign({}, state.settings, { tagPriority: trial.settings.tagPriority })
        });
        const build = buildSession(composite);
        const names = [];
        (build.blocks || []).forEach((bl) => {
          if (bl && (bl.key === 'floor' || bl.key === 'weights' || bl.key === 'machines')) {
            (bl.exercises || []).forEach((ex) => { if (ex && ex.name) names.push(ex.name); });
          }
        });
        return names;
      };

      if (name === 'tweak_today_remove') {
        if (!args.name) return err('tweak_today_remove: "name" is required');
        if (todayMainNames().indexOf(args.name) === -1) {
          return err('tweak_today_remove: "' + args.name + '" is not in today\'s generated main-block session');
        }
        if (isDoneToday(args.name)) return err('tweak_today_remove: "' + args.name + '" is already completed today');
        const tw = tweaks();
        if (tw.drops.indexOf(args.name) === -1) tw.drops.push(args.name);
        tw.adds = tw.adds.filter((n) => n !== args.name);          // a dropped move can't also be an add
        delete tw.doses[args.name];                                 // ...nor carry a dose override
        return ok('Today only: remove ' + args.name + ' from today\'s session');
      }

      if (name === 'tweak_today_add') {
        if (!args.name) return err('tweak_today_add: "name" is required');
        const mv = findMove(args.name);
        if (!mv) return err('tweak_today_add: no pool move named "' + args.name + '" (must be an exact existing blocks.moves name)');
        if (mv.disabled) return err('tweak_today_add: "' + args.name + '" is disabled — enable it first, or pick another move');
        if (todayMainNames().indexOf(args.name) !== -1) {
          return err('tweak_today_add: "' + args.name + '" is already in today\'s session');
        }
        if (state.settings.atGym === false && (mv.tags || []).indexOf('gym-only') !== -1) {
          return err('tweak_today_add: "' + args.name + '" is a gym-only (equipment) move and the athlete is At home today');
        }
        const caps = readinessCaps(state);
        if (!passesReadiness(mv, caps)) {
          const blocked = LOAD_KEYS.filter((k) => (k in caps) && moveLoad(mv, k) > caps[k]);
          return err('tweak_today_add: "' + args.name + '" is excluded by today\'s readiness for ' + blocked.join(', '));
        }
        const tw = tweaks();
        if (tw.adds.indexOf(args.name) === -1) tw.adds.push(args.name);
        tw.drops = tw.drops.filter((n) => n !== args.name);        // adding a move cancels a prior drop
        return ok('Today only: add ' + args.name + ' to today\'s session');
      }

      if (name === 'tweak_today_dose') {
        if (!args.name) return err('tweak_today_dose: "name" is required');
        const d = args.dose;
        if (!d || typeof d !== 'object') return err('tweak_today_dose: "dose" object is required');
        if (!Number.isInteger(d.sets) || d.sets < 1 || d.sets > 6) return err('tweak_today_dose: dose.sets must be an integer 1-6');
        if (typeof d.amount !== 'number' || !isFinite(d.amount) || d.amount <= 0) return err('tweak_today_dose: dose.amount must be a finite number > 0');
        if (UNITS.indexOf(d.unit) === -1) return err('tweak_today_dose: dose.unit must be one of ' + UNITS.join(', '));
        if (d.weight != null && (typeof d.weight !== 'number' || !isFinite(d.weight) || d.weight <= 0)) return err('tweak_today_dose: dose.weight, if given, must be a finite number > 0');
        if (todayMainNames().indexOf(args.name) === -1) {
          return err('tweak_today_dose: "' + args.name + '" is not in today\'s generated main-block session');
        }
        if (isDoneToday(args.name)) return err('tweak_today_dose: "' + args.name + '" is already completed today');
        const load = findMove(args.name).dose.weight;
        if (load != null && !('weight' in d)) {
          return err('tweak_today_dose: "' + args.name + '" is done with ' + load + ' lb: give dose.weight too (null for none)');
        }
        const dose = { sets: d.sets, amount: d.amount, unit: d.unit };
        if (d.weight != null) dose.weight = d.weight;
        tweaks().doses[args.name] = dose;
        return ok('Today only: set ' + args.name + ' dose to ' + formatDose(dose));
      }

      // tweak_today_clear
      trial.sessionTweaks = null;
      return ok('Today only: clear all session tweaks');
    }
    default:
      return err('Unknown tool: ' + name);
  }
}

// v4.13.1: what waits for Apply is the list of edits, not the routine they gave: that one is as old
// as the question, and would undo whatever the athlete changed since.
function coachStagePending(trial) {
  ui.coach.pending = { calls: deepClone(trial.calls), day: trial.day };
}

// Make the staged edits on the state as it is now. Returns the trial, and in `misfits` a line for
// each edit that no longer fits (its move was deleted meanwhile, today's plan no longer has it...).
function coachReplay(pending) {
  const trial = coachTrialBase();
  const misfits = [];
  pending.calls.forEach((c) => {
    const over = c.name.indexOf('tweak_today_') === 0 && pending.day !== state.dayStamp;
    const r = over ? { ok: false, error: 'that day is over' } : applyCoachTool(c.name, c.args, trial);
    if (!r.ok) misfits.push(c.summary + ' (' + r.error.replace(c.name + ': ', '') + ')');
  });
  return { trial: trial, misfits: misfits };
}

// Compact human-readable settings snapshot for the system prompt.
function coachSettingsContext() {
  const training = (state.routine.goals || []).filter((g) => g && g.kind === 'training')
    .map((g) => g.id + '=' + (typeof g.weight === 'number' ? g.weight : 0));
  const tp = state.settings.tagPriority || {};
  // v4.7: gym-only is excluded from the priority list — it's the At gym / At home location toggle.
  const tags = ((state.routine.tags || []).filter((t) => t && t.id && !t.auto && t.id !== 'gym-only'))
    .map((t) => t.id + '=' + (typeof tp[t.id] === 'number' ? tp[t.id] : 3));
  // v4.1: readiness + intent are per-session, athlete-only inputs — surface the current
  // (non-default) values compactly so the Coach knows what filtered today's session.
  const rParts = readinessSummary();
  const intent = sessionIntent(state);
  return 'Training goal weights (0-10): ' + (training.join(', ') || '(none)') + '\n' +
    'Tag priorities (1 avoid … 3 neutral … 5 favour): ' + (tags.join(', ') || '(none)') + '\n' +
    'Training location: ' + (state.settings.atGym === false
      ? 'at home (gym-only / equipment moves excluded)'
      : 'at gym (all moves available; gym-only equipment moves get a slight ×1.15 preference)') + '\n' +
    // v4.9: only the non-default enjoyment ratings — everything unlisted is the neutral 3.
    'Move enjoyment (1 dislikes … 3 neutral … 5 loves, Always = in every session; only non-neutral shown): ' +
      (((state.routine.blocks && state.routine.blocks.moves) || [])
        .filter((m) => m && moveEnjoyment(m) !== ENJOYMENT_DEFAULT)
        .map((m) => m.name + '=' + enjoymentLabel(moveEnjoyment(m))).join(', ') || '(all neutral)') + '\n' +
    // v4.8.5: Superset bias hidden (pinned to 0) — no longer surfaced to the coach.
    'moves/session: ' + state.settings.moves +
    // v4.13.14: else a session that lists more moves than this looks like a fault of the planner.
    (state.autoSuperset ? ' (Auto superset is on: a Floor move in a superset counts as half, so a session can list more)' : '') +
    ' · gymnastics classes this week: ' + weeklyClasses(state.settings) + '\n' +
    'Readiness (today, athlete-set): ' + (rParts.length ? rParts.join(', ') : 'all good') + '\n' +
    'Session intent: ' + (intent === 'default' ? 'default' : INTENT_LABELS[intent]);
}

// The moves above step 1 of their ladder, with the dose they are at now. The step as the card says it: a
// ladder made shorter leaves a higher one stored.
function coachLadderContext() {
  return [].concat(...collectPools(state.routine)).filter((ex) => ex && currentLevel(ex) > 0).map((ex) => {
    const steps = progressionLadder(ex).length;
    return ex.name + ': step ' + Math.min(currentLevel(ex) + 1, steps) + ' of ' + steps + ', ' + formatDose(effectiveDose(ex));
  }).join('; ') || '(none)';
}

// v4.8.6: compact prose of what the session planner ACTUALLY generated today — the warm-up,
// the floor/weights/machines blocks, the cool-down (buildSession) plus the Daily practice
// block (buildDaily) — so the Coach sees the athlete's real session, not only the pool. Each
// move rendered as "name (dose)" via loggedDose/formatDose. Both builds are wrapped in
// try/catch so a generator failure degrades to a one-line note instead of breaking the prompt.
function coachSessionContext() {
  const lines = [];
  // v4.11: completed work is marked, so the Coach plans around it; v4.13.14: and work under way.
  const mark = (ex, key) => {
    const sets = state.setsDone[ex.name] || 0;
    return state.checks[key] ? ' [done]' : sets ? ' [' + sets + ' of ' + cardDose(ex).sets + ' sets done]' : '';
  };
  try {
    const built = buildSession(state);
    lines.push('Session #' + built.session + ' · Day ' + built.day);
    // Warm-up checks are per module.
    built.blocks.forEach((b) => {
      const moves = (b.exercises || []).map((ex) =>
        ex.name + ' (' + formatDose(loggedDose(ex)) + ')' +
        mark(ex, b.key === 'warmup' && ex.group ? 'warmup:' + ex.group : ex.name)).join('; ');
      lines.push(b.title + ': ' + (moves || '(none)'));
    });
  } catch (e) {
    return '(session preview unavailable)';
  }
  try {
    const daily = buildDaily(state).map((ex) =>
      ex.name + ' (' + formatDose(loggedDose(ex)) + ')' + mark(ex, ex.name)).join('; ');
    lines.push('Daily practice: ' + (daily || '(none)'));
  } catch (e) {
    lines.push('Daily practice: (unavailable)');
  }
  // v4.8.8: surface any today-only tweaks already in effect so the model knows what it changed.
  if (sessionTweaksActive(state)) {
    const tw = state.sessionTweaks;
    const parts = [];
    if (tw.drops && tw.drops.length) parts.push('drops [' + tw.drops.join(', ') + ']');
    if (tw.adds && tw.adds.length) parts.push('adds [' + tw.adds.join(', ') + ']');
    const doseNames = Object.keys(tw.doses || {});
    if (doseNames.length) parts.push('dose overrides [' + doseNames.map((n) =>
      n + ': ' + formatDose(tw.doses[n])).join('; ') + ']');
    if (parts.length) lines.push('Coach tweaks active today: ' + parts.join(', '));
  }
  return lines.join('\n');
}

// Recent completed workout context for the Coach. Gym and Daily history remain separate in
// persisted state (so Daily-only days do not affect generator recency), then merge by timestamp
// here for one chronological view. Keep it compact enough to leave room for the full routine.
function coachWorkoutHistoryContext(todayKey) {
  const gym = (state.log || []).map((entry) => ({ kind: 'Gym', entry: entry }));
  const daily = (state.dailyLog || []).map((entry) => ({ kind: 'Daily', entry: entry }));
  const recent = gym.concat(daily).sort((a, b) =>
    String(b.entry.date || '').localeCompare(String(a.entry.date || ''))).slice(0, 16);
  if (!recent.length) return '(no completed workout history yet)';
  const today = todayKey || localDayKey();
  // v4.13.14: today is logged only once it is over, so it is no rest day when something is ticked already.
  const began = Object.keys(state.checks).length > 0 || Object.keys(state.setsDone).some((k) => state.setsDone[k] > 0);
  const out = ['Today is ' + today + '.' + (began ? ' It is under way and not logged yet: see what is marked done in today\'s session.' : '')];
  // The log keeps the name a move had when it was done (`was`); the Coach knows only the one it has now.
  const pool = [].concat(...collectPools(state.routine)).filter(Boolean);
  const nameNow = (n) => (pool.find((m) => m.name === n) || pool.find((m) => loggedNames(m).includes(n)) || { name: n }).name;
  // v4.9.1: spell out the days with NOTHING logged, so the coach stops reading the list as
  // back-to-back training days. `cursor` walks from today back through each entry's date.
  let cursor = today;
  const gapLine = (newer, older, newerIsToday) => {
    const first = shiftDayKey(older, 1);
    const last = newerIsToday ? newer : shiftDayKey(newer, -1);
    const n = dayKeyDiff(first, last) + 1;
    if (n < 1 || (newerIsToday && n === 1)) return;               // today alone isn't a rest day yet
    out.push((n === 1 ? first : first + ' to ' + last) + ' - REST: no workout logged (' + n +
      ' day' + (n === 1 ? '' : 's') + (newerIsToday ? ', incl. today so far' : '') + ')');
  };
  recent.forEach((item) => {
    const entry = item.entry || {};
    const exercises = entry.exercises || [];
    const done = exercises.filter((ex) => ex && ex.done);
    const date = entry.calendarDay || (item.kind === 'Daily' && entry.day
      ? entry.day : String(entry.date || '').slice(0, 10));
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date < cursor) {
      gapLine(cursor, date, cursor === today && out.length === 1 && !began);
      cursor = date;
    }
    const label = item.kind === 'Gym'
      ? 'Gym session #' + entry.session + ' (Day ' + entry.day + ')'
      : 'Daily practice (' + (entry.mode || 'standard') + ')';
    const names = done.map((ex) => nameNow(ex.name)).join(', ') || 'nothing completed';
    out.push(date + ' - ' + label + ': ' + done.length + '/' + exercises.length + ' done - ' + names +
      (entry.note ? ' - note: ' + entry.note : ''));
  });
  return out.join('\n');
}
// YYYY-MM-DD day-key arithmetic (done in UTC so DST never skews a day). Pure.
function dayKeyToUtc(key) {
  const p = String(key).split('-');
  return Date.UTC(+p[0], +p[1] - 1, +p[2]);
}
function shiftDayKey(key, days) {
  return new Date(dayKeyToUtc(key) + days * 86400000).toISOString().slice(0, 10);
}
function dayKeyDiff(a, b) {
  return Math.round((dayKeyToUtc(b) - dayKeyToUtc(a)) / 86400000);
}

function coachSystemPrompt() {
  return [
    'You are the in-app training coach for "Tumble Trainer", a gymnastics-and-strength workout PWA.',
    'You do two things: (1) answer the athlete\'s training questions (form checks, rep definitions,',
    'programming advice) directly and briefly, and (2) edit their routine through the provided tools.',
    '',
    'HOW EDITS WORK — read carefully:',
    '- Your tool calls do NOT take effect immediately. They are collected, validated, and STAGED for the',
    '  athlete, who must tap "Apply" before anything changes. Nothing you do is applied until they approve.',
    '- If a batch of tool calls fails validation you will get the errors back — fix them and resend the',
    '  whole batch. After staging, briefly explain in chat what you proposed and why.',
    '- Another message from the athlete takes a proposal off the screen, and so does "Discard". Without an',
    '  "Applied" line after it in the chat, it was not applied. If the athlete still wants it ("yes, do',
    '  it"), stage all of it again.',
    '- When the athlete is only asking a question, just answer. Do not force an edit.',
    '',
    'SCOPE OF TOOLS:',
    '- Tools edit blocks.moves (the generator pool), routine.tags, routine.goals, tag priorities, goal',
    '  weights, and every warm-up / cool-down / Daily module and move.',
    '- Use add_module / update_module / delete_module for module structure. Use add_module_move /',
    '  update_module_move / delete_module_move for moves inside any of those three blocks. The older',
    '  add_daily_move / update_daily_move / delete_daily_move tools remain valid shortcuts for Daily moves.',
    '- A valid move needs: name, section (one of ' + SECTIONS.join(', ') + '), why, dose',
    '  { sets 1-6 integer, amount > 0, unit one of ' + UNITS.join(', ') + ' }, and goalScores',
    '  (map of training-goal id -> integer 0-10; omit goals scoring 0). Optional: care[] (care-goal ids),',
    '  tags[] (ids from routine.tags), muscle, rest (seconds), progression, dose.weight (lb), disabled,',
    '  enjoyment (integer 1-5 or 6 = Always, default 3 — see below),',
    '  noSuperset (bool — keep the move out of every superset), and',
    '  the functional metadata family (a routine.families id), loads (per-region 0-3, omit zeros),',
    '  fatigue (1-5), qualitySensitive (bool) — data the session planner reasons over.',
    '- goalScores keys must be existing TRAINING goal ids; care[] must be existing CARE goal ids; tags[]',
    '  must be existing tag ids; family must be an existing family id. Create a goal, tag or family first',
    '  (add_goal / add_tag / add_family) if you need a new one.',
    '- A move\'s dose is step 1 of its progression ladder. The athlete climbs from there with a button, so what they do now',
    '  can be more than the dose in the JSON: MOVES UP THEIR LADDER, below, lists those. A dose you set is what they do from',
    '  then on, at step 1 again.',
    '- Move names are unique. update_move/delete_move/set_move_disabled/set_enjoyment match by EXACT name.',
    '',
    'WARM-UP / COOL-DOWN / DAILY MODULES (editable):',
    '- Warm-up, cool-down and Daily are assembled from their blocks.*Modules arrays. Their module',
    '  structure (ids, names, roles, contexts, pinning, pick counts) and contained moves are editable.',
    '- The Daily modules now: ' + dailyModules(state.routine).map((m) => '"' + m.id + '" (' + m.role +
      (warmupModulePinned(m, 'daily') ? ', pinned' : '') + ')').join(', ') + '. Pinned modules appear',
    '  EVERY day; the others only show in standard/long daily mode.',
    '- The daily block is done EVERY day and is logged at the calendar-day rollover. Doses must stay light and sub-maximal:',
    '  this is stim / skill / armor maintenance, not training volume. Do not prescribe heavy or high-rep work.',
    '- A daily move needs: name (unique across the WHOLE routine — pool plus every warm-up/daily/cool-down',
    '  module move, because per-move state is name-keyed), dose { sets 1-6, amount > 0, unit }, why, and a',
    '  non-empty goals[] of EXISTING goal ids (training or care). Optional: loads (per-region 0-3 — on the',
    '  daily tab these gate on the readiness check-in only), progression, dose.weight. A daily move whose only',
    '  training goals are all at weight 0 and which has no care goal is HIDDEN from the tab.',
    '- A module, or a move in one, cannot be switched off (no "disabled", no enjoyment): to leave it out, delete it.',
    '- add_daily_move takes { moduleId, move }; update_daily_move / delete_daily_move match by EXACT name',
    '  across the daily modules. A renamed move keeps its ticks and its ladder step.',
    '',
    'TODAY-ONLY SESSION TWEAKS:',
    '- tweak_today_remove { name }, tweak_today_add { name }, tweak_today_dose { name, dose } and',
    '  tweak_today_clear {} adjust ONLY today\'s generated session instance — they never change the',
    '  routine, pool, goals or doses for any other day. They apply to the main gym blocks only',
    '  (floor / weights / machines), NOT the warm-up, cool-down or daily practice.',
    '- add only pulls in an EXISTING pool move (exact name); a tweak dose is LITERAL for today (it',
    '  ignores the progression ladder — the athlete\'s ladder level is untouched and returns tomorrow).',
    '- These tweaks are auto-cleared when the session is finished or a new calendar day starts, and',
    '  like every edit they are STAGED for the athlete to Apply — they do not take effect on their own.',
    '- Prefer a today-only tweak for one-off context (feeling beat up, short on time, a piece of',
    '  equipment is taken); use a permanent tool (update_move, set_goal_weight, set_move_disabled, ...)',
    '  only for a recurring problem you expect to persist across sessions.',
    '',
    'GUARDRAILS:',
    '- Be conservative with anything touching pain, rehab, or care items (plantar fasciitis, cubital',
    '  tunnel, posture, sciatic, joint recovery, splits). Do not remove care-serving work casually, and',
    '  for symptom/pain topics advise seeing a professional rather than prescribing rehab.',
    '- Prefer small, targeted edits over sweeping rewrites. Keep names unique. Explain reasoning briefly.',
    '- You may delete a goal (delete_goal) — but only on explicit request: deleting a goal strips it from',
    '  every move that scored or referenced it, and the LAST training goal cannot be removed (the generator',
    '  needs at least one). To simply switch a training goal off, set its weight to 0 rather than deleting it.',
    '- The session planner now enforces family caps (≤1 move per family), load budgets (Σ impact scaled by',
    '  weekly gymnastics classes, plus caps on fatigue≥4 / arm-support / lumbar≥2 moves) and coverage slots.',
    '  So structure/diversity is handled by the generator — do not try to fix it purely by nudging scores.',
    '- A pre-session readiness check-in sets a per-region session DIAL — shins/knee/foot/back/wrist each at',
    '  good / light / skip ("go normal" / "go light on this region today" / "skip loading this region today") —',
    '  plus energy and class-soon, and a session intent (gym prep, recovery, low-impact, short, upper). These',
    '  filter and budget TODAY\'s session only; the athlete sets them on the Gym tab and you cannot set them.',
    '  These are today\'s dials, NOT injuries or chronic conditions — do not treat a light/skip region as a',
    '  medical flag, do not be alarmed by it, and do not over-restrict future planning because of it.',
    '- The athlete also picks a training LOCATION (At gym / At home) that includes or excludes the',
    '  gym-only (equipment) moves. That toggle is theirs alone — you cannot set gym-only\'s priority.',
    '  At gym those equipment moves also get a slight (×1.15) preference — the gym is the only place',
    '  they can be done. At home they are hard-excluded.',
    '- Every pool move carries an ENJOYMENT rating 1-5 (default 3 = neutral, omitted from the JSON when',
    '  neutral): how much the athlete likes doing it. It multiplies the move\'s generator score by',
    '  1 + (enjoyment - 3) x 0.15 (0.7 … 1.3) — a nudge, never a filter. Use set_enjoyment when the',
    '  athlete says they love or hate a move; keep programming judgement separate from it.',
    '- Enjoyment 6 means ALWAYS: the planner puts the move into every session first, past the family cap,',
    '  load budgets, goal weights and moves/session. Only disabled, At home (gym-only), a hard-avoid tag,',
    '  or today\'s readiness/intent dials keep it out. Set or clear 6 only when the athlete asks; to leave',
    '  an Always move out for one day use tweak_today_remove.',
    '',
    'CURRENT GENERATION SETTINGS:',
    coachSettingsContext(),
    '',
    'MOVES UP THEIR LADDER (all others are at the dose in the JSON):',
    coachLadderContext(),
    '',
    'TODAY\'S GENERATED SESSION (planner output the athlete sees on the Gym tab). You CAN adjust',
    'THIS one instance with the tweak_today_* tools (one-off drops / adds / dose overrides that are',
    'auto-cleared when the session is finished or a new day starts). Editing the pool/goals instead',
    'changes FUTURE generated output. Both routes still stage for the athlete\'s Apply. [done] marks',
    'work already completed today: it stays as it is, so adjust only what is left. [n of m sets done] marks a move under way.',
    'The sets of a dose you give it include those n: with no more sets than n, it is done:',
    coachSessionContext(),
    '',
    'RECENT WORKOUT HISTORY (completed Gym sessions and Daily practice; newest first). REST lines are',
    'calendar days with nothing logged — count them when judging recovery; never assume consecutive days:',
    coachWorkoutHistoryContext(),
    '',
    'ATHLETE PROFILE:',
    (state.settings.coachProfile || '(none provided)'),
    '',
    'CURRENT ROUTINE (JSON — all warm-up / cool-down / Daily modules and their moves are editable):',
    JSON.stringify(state.routine)
  ].join('\n');
}

// Responses API, not chat completions: gpt-5.6-sol rejects function tools +
// reasoning_effort on /v1/chat/completions ("use /v1/responses").
async function coachFetch(key, instructions, input, tools) {
  let res, headers;
  try { headers = new Headers({ 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' }); }
  catch (e) { throw { coachKind: 'auth' }; }     // a character no key has, as the "…" of a shortened one
  try {
    res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: headers,
      signal: AbortSignal.timeout(COACH_TIMEOUT_MS),
      body: JSON.stringify({
        model: OPENAI_MODEL,
        instructions: instructions,
        input: input,
        tools: tools,
        tool_choice: 'auto',
        reasoning: { effort: OPENAI_REASONING_EFFORT },   // Responses API nests it (chat used reasoning_effort)
        max_output_tokens: 12000          // shared with reasoning tokens; no `temperature` — gpt-5.x rejects it
      })
    });
  } catch (e) { throw { coachKind: 'network' }; }
  if (res.status === 401) throw { coachKind: 'auth' };
  if (!res.ok) {
    let detail = '';
    try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (e2) { /* non-JSON */ }
    throw { coachKind: 'http', status: res.status, detail: detail };
  }
  try { return await res.json(); } catch (e) { throw { coachKind: 'network' }; }   // cut off on its way
}

function coachErrorText(e) {
  if (e && e.coachKind === 'auth') return 'The OpenAI API key does not work. Check or replace it in Settings.';
  if (e && e.coachKind === 'network') return 'Network error — the Coach needs a connection. Check you are online and try again.';
  if (e && e.coachKind === 'http') return 'OpenAI error ' + e.status + (e.detail ? ': ' + e.detail : '') + '.';
  if (e && e.coachKind === 'empty') return 'The Coach sent no answer' + (e.detail ? ' (' + e.detail + ')' : '') + '. Try again.';
  return 'Something went wrong: ' + (e && e.message ? e.message : String(e));
}

// The agentic loop: send messages+tools; apply/validate/stage any tool calls;
// let the model retry once on invalid, then produce its closing text.
async function coachRun() {
  const key = getOpenAIKey();
  if (!key) { ui.coach.busy = false; ui.coach.error = 'Add an OpenAI API key in Settings first.'; render(); return; }

  const instructions = coachSystemPrompt();
  const input = ui.coach.messages.map((m) => ({ role: m.role, content: m.text }));

  let trial = coachTrialBase();
  let invalidRetries = 0;
  let closed = false;
  try {
    for (let iter = 0; iter < COACH_MAX_ITERS; iter++) {
      const data = await coachFetch(key, instructions, input, COACH_TOOLS);
      const output = (data && data.output) || [];
      // Re-send everything the model produced (incl. reasoning items — required
      // for reasoning models when returning function_call_output).
      output.forEach((item) => input.push(item));
      const calls = output.filter((it) => it && it.type === 'function_call');
      if (!calls.length) {
        const text = output.filter((it) => it && it.type === 'message')
          .map((m) => (m.content || []).map((c) => (c && (c.text || c.refusal)) || '').join(''))
          .join('\n\n').trim();
        if (!text && ui.coach.pending) break;                 // the closing line below says what is staged
        const cut = data && data.status === 'incomplete';
        if (!text) {
          throw { coachKind: 'empty', detail: (data && data.error && data.error.message) || (cut ? 'it got too long' : '') };
        }
        ui.coach.messages.push({ role: 'assistant', text: text + (cut ? '\n\n(cut off)' : '') });
        closed = true;
        break;
      }

      const snapshot = deepClone(trial);                    // roll back cleanly if the batch is invalid
      const results = calls.map((tc) => {
        let args = {};
        try { args = JSON.parse(tc.arguments || '{}'); }
        catch (e) { return { id: tc.call_id, error: 'Invalid JSON arguments' }; }
        const r = applyCoachTool(tc.name || '', args, trial);
        if (r.ok) trial.calls.push({ name: tc.name, args: args, summary: r.summary });
        return { id: tc.call_id, summary: r.ok ? r.summary : null, error: r.ok ? null : r.error };
      });
      const anyErr = results.some((r) => r.error);
      const v = validateRoutine(trial.routine);

      if (anyErr || !v.valid) {
        trial = snapshot;                                   // discard the bad batch
        const errLines = results.filter((r) => r.error).map((r) => r.error).concat(v.valid ? [] : v.errors);
        calls.forEach((tc) => {
          const own = results.find((r) => r.id === tc.call_id);
          const content = (own && own.error) ? own.error
            : 'Batch rejected — fix and resend ALL edits together:\n' + errLines.join('\n');
          input.push({ type: 'function_call_output', call_id: tc.call_id, output: content });
        });
        invalidRetries++;
        if (invalidRetries > 1) {
          ui.coach.messages.push({ role: 'assistant',
            text: 'I could not build a valid change:\n' + errLines.join('\n') +
              (ui.coach.pending ? '' : '\n\nNothing was changed.') });
          closed = true;
          break;
        }
        continue;                                           // one retry
      }

      // Valid batch → stage it, with the batches before it, and report back.
      coachStagePending(trial);
      calls.forEach((tc) => {
        const own = results.find((r) => r.id === tc.call_id);
        input.push({ type: 'function_call_output', call_id: tc.call_id,
          output: 'Staged for user approval: ' + (own && own.summary ? own.summary : 'ok') });
      });
      // loop again so the model can add its closing explanation
    }
  } catch (e) {
    ui.coach.error = coachErrorText(e);
    // The question got no answer: back into the box, so that Send asks it again, and out of the chat, which
    // would send it along twice. With edits staged it did get one.
    if (!ui.coach.pending) {
      const asked = ui.coach.messages.pop();
      ui.coach.draft = ui.coach.draft || asked.text;
    }
  }
  if (!closed && !ui.coach.error) {
    ui.coach.messages.push({ role: 'assistant',
      text: ui.coach.pending ? 'I\'ve staged the changes below — review and tap Apply when ready.'
        : 'I ran out of steps before finishing. Try rephrasing.' });
  }
  ui.coach.busy = false;
  if (state.view === 'coach') render();    // no other tab shows any of this, and he may be typing there
}

// Put a question to the Coach, typed or from one of the buttons below.
function coachAsk(text) {
  ui.coach.pending = null;                 // a new message discards any stale staged edit
  ui.coach.error = null;
  ui.coach.messages.push({ role: 'user', text: text });
  ui.coach.busy = true;
  render();
  coachRun();
}

function coachSend() {
  if (ui.coach.busy) return;
  const text = ui.coach.draft.trim();
  if (!text) return;
  if (!getOpenAIKey()) { ui.coach.error = 'Add an OpenAI API key in Settings first.'; render(); return; }
  ui.coach.draft = '';
  coachAsk(text);
}

// v4.8.6: the "Explain" button on move cards — switch to the Coach tab and ask it to
// explain the move. No key, or still busy with another question → just switch: the tab shows which.
function coachExplainMove(name) {
  setView('coach');
  if (ui.coach.busy || !getOpenAIKey()) return;
  coachAsk('Explain "' + name + '": what it is and how to perform it with good form (key cues). Keep it brief.');
}

// v4.8.8: the "Coach review" button on the Gym tab — jump to the Coach and ask it to critique
// today's generated session and, if warranted, stage today-only tweaks (or permanent edits).
function coachReviewSession() {
  setView('coach');
  if (ui.coach.busy || !getOpenAIKey()) return;
  coachAsk('Review today\'s generated session (TODAY\'S GENERATED SESSION in your context). Critique it against my goals and their weights, today\'s readiness dials and intent, my recent log, and your guardrails: what is well placed, what is questionable? If changes would help, stage them: use the tweak_today_* tools for one-off adjustments to just today\'s session, and the permanent tools (update_move, set_goal_weight, ...) only for recurring issues. Small, targeted changes; brief reasoning. If the session already looks right, say so and change nothing.');
}

function coachApplyPending() {
  const p = ui.coach.pending;
  if (!p) return;
  ui.coach.pending = null;
  const say = (text) => { ui.coach.messages.push({ role: 'assistant', text: text }); };
  const { trial, misfits } = coachReplay(p);
  const v = validateRoutine(trial.routine);
  if (!v.valid || misfits.length === p.calls.length) {
    say('Nothing was changed: this no longer fits your routine as it is now. Ask me again.\n' +
      misfits.concat(v.errors).join('\n'));
    render();
    return;
  }
  pushHistory();
  const before = state.routine;
  const held = moveNames(before).filter((n) => trial.deletedMoves.indexOf(n) === -1);
  // Step 1 for a new move, and for one given a dose: that dose is what its card must show.
  const first = moveNames(trial.routine).filter((n) => held.indexOf(n) === -1).concat(trial.dosed);
  setSteps(Object.fromEntries(first.map((n) => [n, 0])));
  state.routine = trial.routine;
  renameModules(before);
  state.settings.tagPriority = trial.settings.tagPriority;
  trial.deletedMoves.forEach((name) => {
    state.deletedMoves = state.deletedMoves || [];
    if (state.deletedMoves.indexOf(name) === -1) state.deletedMoves.push(name);
    forgetMove(name);
  });
  state.dismissed = {};                    // a routine change can invalidate per-session keys (mirrors rollback)
  state.sessionTweaks = trial.sessionTweaks;   // v4.8.8: today-only tweaks (as they were when no tweak tool ran)
  trial.renames.forEach((r) => renameMove(r[0], r[1]));
  completeFull();
  say('Applied — your routine is updated. (Undo via Settings → Routine history.)' +
    (misfits.length ? '\n\nLeft out, as it no longer fits your routine as it is now:\n' + misfits.join('\n') : ''));
  saveState();
  render();
}

function coachDiscardPending() {
  ui.coach.pending = null;
  render();
}

function coachNewChat() {
  ui.coach.messages = [];
  ui.coach.pending = null;
  ui.coach.error = null;
  ui.coach.busy = false;
  ui.coach.draft = '';
  render();
}

function coachSaveKey() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('coach-key');
  const v = ((el && el.value) || '').trim();
  if (!v) return;
  setOpenAIKey(v);
  ui.keyDraft = '';
  ui.coach.error = null;
  render();
}

function coachClearKey() {
  setOpenAIKey('');
  render();
}

function coachSaveProfile(el) {
  state.settings.coachProfile = (el && el.value) || '';
  saveState();
}

function renderCoach() {
  if (!getOpenAIKey()) {
    return '<div class="coach"><div class="coach-setup">' +
      '<h3>Set up the Coach</h3>' +
      '<p class="muted">The Coach uses OpenAI (<code>' + escapeHtml(OPENAI_MODEL) + '</code>) to answer training ' +
        'questions and propose routine edits you approve. Add your OpenAI API key to get started.</p>' +
      '<button class="btn primary" data-action="tab" data-view="settings">Open Settings</button>' +
      '</div></div>';
  }
  const c = ui.coach;
  let msgs;
  if (!c.messages.length) {
    msgs = '<div class="coach-empty muted">Ask about form, rep definitions, or programming — or tell me how to ' +
      'change your routine. I stage edits for you to review; nothing changes until you tap Apply.</div>';
  } else {
    msgs = c.messages.map((m) =>
      '<div class="coach-msg coach-' + (m.role === 'user' ? 'user' : 'bot') + '">' + coachMarkdown(m.text) + '</div>'
    ).join('');
  }
  let pending = '';
  if (c.pending && !c.busy) {              // v4.13.1: not while more edits may still come
    pending = '<div class="coach-pending">' +
      '<div class="coach-pending-title">Proposed routine changes</div>' +
      '<ul>' + c.pending.calls.map((call) => '<li>' + escapeHtml(call.summary) + '</li>').join('') + '</ul>' +
      '<div class="row">' +
        '<button class="btn primary" data-action="coach-apply">Apply</button>' +
        '<button class="btn ghost" data-action="coach-discard">Discard</button>' +
      '</div></div>';
  }
  const err = c.error ? '<div class="errors show">' + escapeHtml(c.error) + '</div>' : '';
  const busy = c.busy;
  return '<div class="coach">' +
    '<div class="coach-head">' +
      '<span class="muted">Ephemeral chat · edits need your Apply</span>' +
      '<button class="btn small ghost" data-action="coach-new"' + (busy ? ' disabled' : '') + '>New chat</button>' +
    '</div>' +
    '<div id="coach-messages" class="coach-messages">' + msgs +
      (busy ? '<div class="coach-msg coach-bot coach-typing"><span></span><span></span><span></span></div>' : '') +
    '</div>' +
    pending + err +
    '<div class="coach-compose">' +
      '<textarea id="coach-input" placeholder="Ask the coach…"' + (busy ? ' disabled' : '') + '>' + escapeHtml(c.draft) + '</textarea>' +
      '<button class="btn primary" data-action="coach-send"' + (busy ? ' disabled' : '') + '>' +
        (busy ? 'Sending…' : 'Send') + '</button>' +
    '</div></div>';
}

/* --- 7. Event handling & mutations ---------------------------------------- */

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const idx = el.dataset.idx != null ? +el.dataset.idx : null;
  const ex = idx != null ? renderedExercises[idx] : null;
  // Superset member actions carry data-member; resolve the member off the card
  // (members aren't in renderedExercises — only the synthetic card is).
  const memberIdx = el.dataset.member != null ? +el.dataset.member : null;
  // Superset cards carry members ({ex,block}); v4.3 warm-up group cards carry a flat `moves`
  // array. Either way, a member index resolves the individual move off the synthetic card.
  const progEx = (memberIdx != null && ex)
    ? (ex.members ? ex.members[memberIdx].ex : (ex.moves ? ex.moves[memberIdx] : ex))
    : ex;

  switch (action) {
    case 'check': return;                       // handled by onChange
    case 'expand': toggleExpand(ex); break;
    case 'prog': stepLevel(progEx, +el.dataset.dir); break;
    case 'set-done': setDone(ex, el.dataset.block, +el.dataset.set); break;
    case 'round-done': roundDone(ex, +el.dataset.round); break;
    case 'reset': resetOverride(progEx); break;
    case 'tab': setView(el.dataset.view); break;
    // v3.1 day preview (transient — never persisted).
    case 'prev-day': setPreviewOffset(previewOffset - 1); break;
    case 'next-day': setPreviewOffset(previewOffset + 1); break;
    case 'back-to-today': setPreviewOffset(0); break;
    case 'warmup-mode': cycleWarmupMode(); break;   // v4.3 warm-up length toggle
    case 'cooldown-mode': cycleCooldownMode(); break;   // v4.4 cool-down length toggle
    case 'daily-mode': cycleDailyMode(); break;   // v4.5 daily-practice length toggle
    case 'toggle-adjust': ui.adjustOpen = !ui.adjustOpen; render(); break;   // v3.4 Gym panel
    case 'toggle-at-gym': state.settings.atGym = !(state.settings.atGym !== false); saveState(); render(); break;   // v4.7 At gym / At home
    case 'toggle-readiness': ui.readinessOpen = !ui.readinessOpen; render(); break;   // v4.1 check-in panel
    case 'readiness-set': setReadiness(el.dataset.region, el.dataset.level); break;    // v4.1 one region
    case 'readiness-classsoon': setClassSoon(el.dataset.val === '1'); break;
    case 'readiness-intent': setSessionIntent(el.dataset.intent); break;
    case 'readiness-reset': resetReadiness(); break;
    case 'toggle-block': toggleBlock(el.dataset.block); break;               // v3.6 collapse a session block
    case 'export': exportState(); break;
    case 'clear': clearData(); break;
    case 'rollback': rollback(+el.dataset.hidx); break;
    case 'save-routine': saveRoutineFromEditor(); break;
    case 'routine-discard': discardRoutineDraft(); break;
    case 'suggest-apply': applySuggestion(+el.dataset.sidx); break;
    case 'suggest-dismiss': dismissSuggestion(+el.dataset.sidx); break;
    case 'mv-delete': deleteMove(+el.dataset.idx); break;   // idx into renderedMoves
    case 'mv-enjoy': cycleMoveEnjoyment(+el.dataset.idx); break;   // v4.9 enjoyment 1–5 / Always cycler
    case 'mv-add': addMove(); break;
    case 'mv-add-tag': addTag(); break;                     // v3.7 create a routine tag
    case 'coach-send': coachSend(); break;                  // v3.9 Coach
    case 'coach-explain': coachExplainMove(el.dataset.name); break;  // v4.8.6 explain a move
    case 'coach-review': coachReviewSession(); break;                // v4.8.8 review today's session
    case 'tweak-clear': state.sessionTweaks = null; completeFull(); saveState(); render(); break;  // v4.8.8 clear today-only tweaks
    case 'coach-new': coachNewChat(); break;
    case 'coach-apply': coachApplyPending(); break;
    case 'coach-discard': coachDiscardPending(); break;
    case 'coach-save-key': coachSaveKey(); break;
    case 'coach-clear-key': coachClearKey(); break;
    default: break;
  }
}

function onChange(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'check') {
    const ex = renderedExercises[+el.dataset.idx];
    // v2.5: a superset card is one check-off covering every member — replicate a
    // per-move check for each, then (on check) start the shared rest clock.
    if (ex && ex.isSuperset) {
      toggleSuperset(ex, el.checked);
      saveState();
      render();
      return;
    }
    // v2.4.1: warm-up group cards are a single check unit with no set circles —
    // skip the setsDone/rest bookkeeping (and don't call effectiveDose on the
    // doseless synthetic card).
    if (el.checked) {
      state.checks[ex.name] = true;
      if (!ex.isWarmupGroup) {
        state.setsDone[ex.name] = effectiveDose(ex).sets;  // sync circles with the manual check
        if (state.rest && state.rest.name === ex.name) state.rest = { name: null, startedAt: null };
      }
    } else {
      delete state.checks[ex.name];
      if (!ex.isWarmupGroup) {
        state.setsDone[ex.name] = 0;                // un-checking resets set progress
        if (state.rest && state.rest.name === ex.name) state.rest = { name: null, startedAt: null };
      }
    }
    saveState();
    render();
  } else if (action === 'setting') {
    state.settings[el.dataset.key] = +el.value;
    saveState();
    render();
  } else if (action === 'goal-weight') {
    const g = (state.routine.goals || []).find((x) => x && x.id === el.dataset.goal);
    if (g && g.kind === 'training') g.weight = clamp(+el.value, 0, 10);
    saveState();
    render();
  } else if (action === 'toggle-superset') {
    state.autoSuperset = el.checked;   // v2.5 Auto Superset on/off
    saveState();
    render();
  } else if (action === 'tag-priority') {
    // v3.7: one 1–5 priority slider per non-auto tag; data-tag says which one fired.
    const id = el.dataset.tag;
    if (id) {
      state.settings.tagPriority = state.settings.tagPriority || {};
      state.settings.tagPriority[id] = clamp(+el.value, 1, 5);
    }
    saveState();
    render();
  } else if (action === 'mv-toggle') {
    toggleMoveDisabled(+el.dataset.idx);         // v3.4 Moves-tab enable/disable
  } else if (action === 'mv-toggle-superset') {
    toggleMoveNoSuperset(+el.dataset.idx);       // v4.8.1 Moves-tab no-superset flag
  } else if (action === 'coach-profile') {
    coachSaveProfile(el);                        // v3.9 persist the athlete profile on edit (no re-render)
  } else if (action === 'import') {
    importFile(el.files && el.files[0]);
    el.value = '';                               // or the same file picked again is no change, and nothing happens
  }
}

/*
 * v2.5: check/uncheck a whole superset card. Replicates a normal card check-off
 * for EACH member (state.checks + setsDone sync + clearing that member's rest
 * clock), and keeps the synthetic card key in state.checks so the progress bar
 * and the card's own done state count it as one unit. finishSession still logs
 * each member individually by name (it reads the raw build, not the card). On
 * check-off it (re)starts the single global rest clock aimed at the card, with
 * target = max of the members' rest targets (Feature E; "rest after each round").
 */
function toggleSuperset(card, checked) {
  const clearIf = (name) => {
    if (state.rest && state.rest.name === name) state.rest = { name: null, startedAt: null };
  };
  if (checked) {
    state.checks[card.name] = true;
    setRounds(card, supersetRounds(card));                 // round dots all filled
    card.moves.forEach((ex) => {
      state.checks[ex.name] = true;
      state.setsDone[ex.name] = effectiveDose(ex).sets;   // sync set circles as a manual check does
      clearIf(ex.name);
    });
    const target = supersetRestTarget(card);
    if (target != null && target > 0) state.rest = { name: card.name, startedAt: Date.now() };
  } else {
    delete state.checks[card.name];
    setRounds(card, 0);
    card.moves.forEach((ex) => {
      delete state.checks[ex.name];
      state.setsDone[ex.name] = 0;                         // un-checking resets set progress
      clearIf(ex.name);
    });
    clearIf(card.name);
  }
}

// Record that `n` rounds of this card are done. While n > 0 that key is what keeps the card's members
// together (supersetPlan), so a move is in one such key at most: a card that lost a member to a plan
// change takes over from the one it was.
function setRounds(card, n) {
  card.moves.forEach((ex) => { const k = startedSuperset(ex.name, state.setsDone); if (k) delete state.setsDone[k]; });
  state.setsDone[card.name] = n;
}

/*
 * Tap a whole-superset round dot (mirrors setDone). Tapping the next dot completes
 * a round: brings each member's setsDone up to it (capped at that member's own sets),
 * then (re)starts the shared rest clock aimed at the card. Tapping the last-filled dot
 * undoes it: brings each member's setsDone down to the round before.
 * Completing the final round auto-checks the whole card (as the checkbox would);
 * dropping below complete unchecks it.
 */
function roundDone(card, k) {
  if (!card || !card.isSuperset) return;
  const rounds = supersetRounds(card);
  const cur = roundsDone(card);
  if (k === cur) {
    setRounds(card, cur + 1);
    card.moves.forEach((ex) => {
      state.setsDone[ex.name] = Math.max(state.setsDone[ex.name] || 0, Math.min(cur + 1, effectiveDose(ex).sets));
    });
    const target = supersetRestTarget(card);
    if (target != null) state.rest = { name: card.name, startedAt: Date.now() };
  } else if (k === cur - 1) {
    setRounds(card, cur - 1);
    card.moves.forEach((ex) => { state.setsDone[ex.name] = Math.min(state.setsDone[ex.name] || 0, cur - 1); });
  } else {
    return;
  }
  if (state.setsDone[card.name] >= rounds) {
    // Final round done — behave exactly as a manual check-off, but no post-round
    // rest clock (matching setDone stopping the clock on the final set).
    completeCard(card, card.moves);
  } else if (state.checks[card.name]) {
    delete state.checks[card.name];                        // dropped below complete — unmark
    card.moves.forEach((ex) => { delete state.checks[ex.name]; });
  }
  saveState();
  render();
}

// Every set of a card is done: tick it and each of its moves, and end its rest clock.
function completeCard(card, moves) {
  state.checks[card.name] = true;
  moves.forEach((ex) => { state.checks[ex.name] = true; state.setsDone[ex.name] = effectiveDose(ex).sets; });
  if (state.rest && state.rest.name === card.name) state.rest = { name: null, startedAt: null };
}

/*
 * v4.13.15: a dose can come down to the sets already done (the Coach, a roll back, Reset...). Such a card has all its
 * dots filled and none left to tap, so it is done. Not after ▼: that may take several taps, and the first would end it.
 */
function completeFull() {
  const build = buildSession(state);
  const plan = state.autoSuperset ? supersetPlan(build, state.setsDone) : new Map();
  const today = build.blocks.filter((b) => b.key !== 'warmup').map((b) => b.exercises)
    .concat(buildDaily(state), buildCooldown(state, 'daily'));
  new Set([].concat(...today)).forEach((ex) => {
    const card = plan.get(ex);
    const moves = card ? card.moves : [ex];
    if (state.checks[ex.name] || !moves.every((m) => (state.setsDone[m.name] || 0) >= effectiveDose(m).sets)) return;
    if (card) setRounds(card, supersetRounds(card));
    completeCard(card || ex, moves);
  });
}

function toggleExpand(ex) {
  if (!ex) return;
  if (ui.expanded.has(ex.name)) ui.expanded.delete(ex.name);
  else ui.expanded.add(ex.name);
  render();
}

/*
 * Feature E: tap a set circle. Tapping the next unfilled circle completes a set
 * and (re)starts the single global rest clock aimed at this move; tapping the
 * last-filled circle undoes it. Completing the final set auto-checks the move
 * and stops its clock.
 */
function setDone(ex, blockKey, k) {
  if (!ex) return;
  const eff = cardDose(ex);
  const cur = state.setsDone[ex.name] || 0;
  // On its own card, though it has rounds done in a superset (Auto superset is off, or the plan lost
  // the other members): from here on it counts its sets alone.
  const together = startedSuperset(ex.name, state.setsDone);
  if (together) {
    const rest = supersetNames(together).filter((n) => n !== ex.name);
    if (rest.length > 1) state.setsDone[supersetKey(rest)] = state.setsDone[together];
    delete state.setsDone[together];
  }
  if (k === cur) {
    state.setsDone[ex.name] = cur + 1;
    const target = restTarget(ex, blockKey);   // warmup/cooldown => null => no clock
    if (target != null) state.rest = { name: ex.name, startedAt: Date.now() };
  } else if (k === cur - 1) {
    state.setsDone[ex.name] = cur - 1;
  } else {
    return;
  }
  const now = state.setsDone[ex.name];
  if (now >= eff.sets) {
    state.checks[ex.name] = true;
    if (state.rest && state.rest.name === ex.name) state.rest = { name: null, startedAt: null };
  } else if (state.checks[ex.name]) {
    delete state.checks[ex.name];               // dropped below complete — unmark
  }
  saveState();
  render();
}

// v4.13.19: every tab opens where he left it, one not seen today at its top.
function setView(v) {
  ui.scroll[state.view] = inPreview() ? 0 : window.scrollY;     // a look ahead ends here, and its place with it
  state.view = v;
  previewOffset = 0;               // day preview is a Today-only transient — reset on tab change
  saveState();
  render();
  window.scrollTo(0, ui.scroll[v] || 0);
}

// v3.1 day preview: clamp to [0, PREVIEW_MAX] and re-render. Transient — never
// saved (no saveState), so a refresh returns to today.
function setPreviewOffset(n) {
  previewOffset = clamp(n, 0, PREVIEW_MAX);
  render();
}

// v3.6: collapse/expand a session block by key. State lives in state.collapsed (not
// the DOM) so it survives the re-render on every check-off, and is saved so it also
// survives reload. Reset to {} on finish, so each new session starts fully expanded.
function toggleBlock(key) {
  if (!key) return;
  if (!state.collapsed || typeof state.collapsed !== 'object') state.collapsed = {};
  if (state.collapsed[key]) delete state.collapsed[key];
  else state.collapsed[key] = true;
  saveState();
  render();
}

/* --- v4.1 (Phase 3): readiness check-in mutations. Each writes state, saves, and
 * re-renders — regenerating the visible session live (like the Adjust panel). ------- */
function ensureReadiness() {
  if (!state.readiness || typeof state.readiness !== 'object') state.readiness = defaultReadiness();
  return state.readiness;
}
function setReadiness(region, level) {
  if (!region || !READINESS_LEVELS[region] || READINESS_LEVELS[region].indexOf(level) === -1) return;
  ensureReadiness()[region] = level;
  saveState();
  render();
}
function setClassSoon(on) {
  ensureReadiness().classSoon = !!on;
  saveState();
  render();
}
function setSessionIntent(intent) {
  if (SESSION_INTENTS.indexOf(intent) === -1) return;
  state.sessionIntent = intent;
  saveState();
  render();
}
function resetReadiness() {
  state.readiness = defaultReadiness();
  state.sessionIntent = 'default';
  saveState();
  render();
}
// v4.3: cycle the warm-up length Short → Standard → Long and re-generate live.
function cycleWarmupMode() {
  const cur = warmupMode(state.settings);
  state.settings.warmupMode = WARMUP_MODES[(WARMUP_MODES.indexOf(cur) + 1) % WARMUP_MODES.length];
  saveState();
  render();
}
// v4.4: cycle the cool-down length Short → Standard → Long and re-generate live.
function cycleCooldownMode() {
  const cur = cooldownMode(state.settings);
  state.settings.cooldownMode = WARMUP_MODES[(WARMUP_MODES.indexOf(cur) + 1) % WARMUP_MODES.length];
  saveState();
  render();
}
// v4.5: cycle the daily-practice length Short → Standard → Long and re-generate live.
function cycleDailyMode() {
  const cur = dailyMode(state.settings);
  state.settings.dailyMode = WARMUP_MODES[(WARMUP_MODES.indexOf(cur) + 1) % WARMUP_MODES.length];
  saveState();
  render();
}

/*
 * v4.11: bring state.doneToday in line with the checks. render() calls it before building a view,
 * so every tick is recorded under the settings it was made with, before anything can change the
 * plan. An item both tabs show is recorded for both. Un-ticking removes the record.
 */
function syncDone() {
  const before = JSON.stringify(state.doneToday);
  // A superset's own check stands only while every member is checked (a member can be un-ticked on
  // its own while Auto superset is off).
  Object.keys(state.checks).forEach((key) => {
    if (supersetNames(key).every((n) => state.checks[n])) return;
    delete state.checks[key];
    delete state.setsDone[key];
  });
  const done = state.doneToday = state.doneToday || emptyDone();
  Object.keys(done).forEach((tab) => { done[tab] = done[tab].filter((e) => state.checks[e.key]); });
  if (Object.keys(state.checks).length) {
    const add = (tab, block, key, moves, group) => {
      if (!state.checks[key] || done[tab].some((e) => e.block === block && e.key === key)) return;
      const entry = { block: block, key: key, moves: deepClone(moves) };
      if (group) entry.group = group;
      if (block === 'warmup') entry.moves.forEach((m) => { m.doneDose = effectiveDose(m); });
      else entry.dose = loggedDose(moves[0]);
      done[tab].push(entry);
    };
    const addWarmup = (tab, exercises) => warmupGroups(exercises).forEach((it) => {
      if (it.kind === 'group') add(tab, 'warmup', it.card.name, it.card.moves);
      else add(tab, 'warmup', it.ex.name, [it.ex]);
    });
    const build = buildSession(state);
    const plan = state.autoSuperset ? supersetPlan(build, state.setsDone) : new Map();
    build.blocks.forEach((bl) => {
      if (bl.key === 'warmup') { addWarmup('gym', bl.exercises); return; }
      bl.exercises.forEach((ex) => {
        if (bl.key === 'cooldown') { add('gym', 'cooldown', ex.name, [ex]); return; }
        const card = plan.get(ex);
        add('gym', 'main', ex.name, [ex],
          card && state.checks[card.name] ? card.moves.map((m) => m.name) : []);
      });
    });
    addWarmup('daily', buildWarmup(state, 'daily'));
    buildDaily(state).forEach((ex) => add('daily', 'daily', ex.name, [ex]));
    buildCooldown(state, 'daily').forEach((ex) => add('daily', 'cooldown', ex.name, [ex]));
  }
  if (JSON.stringify(done) !== before) saveState();
}

// True when the move was completed today (on either tab).
function isDoneToday(name) {
  return !!state.checks[name] && ['gym', 'daily'].some((tab) =>
    ((state.doneToday && state.doneToday[tab]) || []).some((e) => e.key === name));
}

// A move was deleted: drop its name-keyed state so a stale key can't linger. A move completed
// today keeps it, so it still shows, and is logged, as done at the dose it was done at. Its ladder step
// always stays, for a roll back that brings the move back; a new move of that name drops it.
function forgetMove(name) {
  if (!isDoneToday(name)) {
    delete state.checks[name];
    delete state.setsDone[name];
  }
  ui.expanded.delete(name);
}

// v4.13.4: a move got another name. Its ladder step goes along (and stays under the old name too, for a
// roll back), and so does what is done or changed of it today: else today's plan asks for it once more.
// The log keeps the name a move had when it was done, and is read with `loggedNames`.
function renameMove(from, to) {
  if (state.intensity[from]) state.intensity[to] = deepClone(state.intensity[from]);
  const name = (n) => (n === from ? to : n);
  const key = (k) => supersetKey(supersetNames(k).map(name)) || name(k);
  const rekey = (map) => Object.keys(map).forEach((k) => {
    if (key(k) === k) return;
    map[key(k)] = map[k];
    delete map[k];
  });
  rekey(state.checks);
  rekey(state.setsDone);
  if (state.rest && state.rest.name) state.rest.name = key(state.rest.name);
  ['gym', 'daily'].forEach((tab) => state.doneToday[tab].forEach((e) => {
    e.key = name(e.key);
    if (e.group) e.group = e.group.map(name);
    e.moves.forEach((m) => { m.name = name(m.name); });
  }));
  const tw = state.sessionTweaks;
  if (tw) { tw.drops = tw.drops.map(name); tw.adds = tw.adds.map(name); rekey(tw.doses); }
}

/* --- v4.8.1: calendar-day rollover --------------------------------------- *
 * The per-day state (checks, setsDone, rest clock, readiness dials, session intent)
 * is meant to describe TODAY. If the app is left open (or a PWA is reopened) after
 * midnight, that stale state should not carry into the new calendar day. rolloverNewDay()
 * runs at the top of render() and when the app comes back into view (onResume): it compares
 * state.dayStamp (the local day the state belongs to) against today. On a genuine day change
 * it records Daily work, auto-finishes an in-progress gym session, resets the per-day fields,
 * then re-stamps. It never runs in the pure engine (Date-free) sections.
 */
// Zero-pad a small integer to two digits ("7" -> "07"). Mutation-side helper.
function pad2(n) { return (n < 10 ? '0' : '') + n; }
// Local calendar day key "YYYY-MM-DD" (LOCAL time, not UTC — toISOString would shift days).
function localDayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

// Record the prior day's Daily-practice module when at least one of its moves was done.
// This stays separate from the gym session log so a Daily-only day does not advance the
// A/B session index or distort generator recency/progression heuristics that consume state.log.
function logDailyPractice() {
  const exercises = buildDaily(state).map((ex) => ({
    name: ex.name,
    goals: (ex.goals || []).slice(),
    dose: loggedDose(ex),
    done: !!state.checks[ex.name]
  }));
  if (!exercises.some((ex) => ex.done)) return null;
  const entry = {
    date: new Date().toISOString(),
    day: state.dayStamp || localDayKey(),
    mode: dailyMode(state.settings),
    exercises: exercises
  };
  state.dailyLog = Array.isArray(state.dailyLog) ? state.dailyLog : [];
  state.dailyLog.push(entry);
  return entry;
}

// Handle a calendar-day boundary. Returns true iff it reset/auto-finished for a new day.
function rolloverNewDay() {
  const today = localDayKey();
  if (state.dayStamp === today) return false;           // same day — nothing to do (common path)
  if (!state.dayStamp) {                                 // first run after upgrade — adopt today, keep any in-flight session
    state.dayStamp = today;
    saveState();
    return false;
  }
  // A new day has started. Any checked or partially completed MAIN gym move (not a warm-up/
  // cool-down move, which are shared with the Daily tab) means the session was under way.
  // Daily practice has its own history and never advances the gym's A/B index. Log it first
  // because finishSession clears all per-day checks.
  logDailyPractice();
  const built = buildSession(state);
  const startedGym = (built.blocks || []).some((bl) =>
    bl && bl.key !== 'warmup' && bl.key !== 'cooldown' &&
    (bl.exercises || []).some((ex) => ex && (state.checks[ex.name] || (state.setsDone[ex.name] || 0) > 0)));
  if (startedGym) {
    finishSession('Auto-completed (new day)');           // logs, advances A/B, resets per-day state + stamps dayStamp
  } else {
    // No gym work begun — just reset today's transient state (readiness dials are today's dials).
    state.checks = {};
    state.doneToday = emptyDone();
    state.setsDone = {};
    state.rest = { name: null, startedAt: null };
    state.readiness = defaultReadiness();
    state.sessionIntent = 'default';
    state.sessionTweaks = null;                          // v4.8.8: today-only tweaks don't survive the day boundary
  }
  state.dayStamp = today;
  saveState();
  // v4.13.19: a new day is read from its top, not from where the last one ended.
  ui.scroll = {};
  if (typeof document !== 'undefined' && (state.view === 'today' || state.view === 'daily')) window.scrollTo(0, 0);
  return true;
}

// v4.12.2: the phone keeps the app in memory overnight, so the day must turn when it comes back into
// view. Left to the first tap, that tap was made on yesterday's screen and counted for yesterday. Only
// the two tabs that draw the day are redrawn: the others may hold half-typed text.
function onResume() {
  if (document.hidden) {
    // Out of view the phone may end the app, and a box tells of a change only once he leaves it.
    const profile = document.getElementById('coach-profile');
    if (profile && profile.value !== (state.settings.coachProfile || '')) coachSaveProfile(profile);
    return;
  }
  const other = adoptStored();             // first: the other copy may have ended the day already
  const newDay = rolloverNewDay();
  if (swReg) swReg.update().catch(() => { /* offline */ });
  if (other) render();
  else if (newDay && (state.view === 'today' || state.view === 'daily')) { render(); startNewRelease(); }
}

// v4.13.6: the browser looks for a new release when the app starts, and an app the phone keeps in memory
// may not start for days. So onResume asks too, and the app starts anew on the first look of a new day,
// when there is nothing to lose: no talk with the Coach, no half-filled form, nothing unsaved, and the files are there.
function startNewRelease() {
  if (!newRelease || saveError || ui.coach.draft || ui.coach.messages.length || Object.keys(ui.newMove.boxes).length ||
    ui.keyDraft || ui.routineDraft) return;
  caches.match('index.html').then((hit) => { if (hit) location.reload(); });
}

// The other open copy of the app saved something.
function onStorage(e) {
  if ((e.key === V2_KEY || e.key === null) && adoptStored()) render();
}

// Finish: log the session (Phase 2), advance index, clear checks. v4.8.9: called only
// by calendar-day rollover; the manual Finish-session UI has been removed.
function finishSession(note) {
  const built = buildSession(state);
  const entry = {
    session: state.session,
    date: new Date().toISOString(),
    calendarDay: state.dayStamp || localDayKey(),
    day: built.day,
    settings: Object.assign({}, state.settings),
    exercises: []
  };
  built.blocks.forEach((bl) => {
    // v2.4.1: the warm-up logs one entry per group card (name = group, no dose),
    // matching how it now renders/checks. Ungrouped warm-up moves log per move.
    if (bl.key === 'warmup') {
      warmupGroups(bl.exercises).forEach((item) => {
        if (item.kind === 'group') {
          entry.exercises.push({ name: item.groupName, category: 'warmup', done: !!state.checks[item.card.name] });
        } else {
          entry.exercises.push({ name: item.ex.name, goals: (item.ex.goals || []).slice(), done: !!state.checks[item.ex.name] });
        }
      });
      return;
    }
    bl.exercises.forEach((ex) => {
      const dose = loggedDose(ex);
      const logged = {
        name: ex.name,
        goals: (ex.goals || []).slice(),
        dose: dose,
        done: !!state.checks[ex.name]
      };
      // v4.2: log contacts for impact families so weekly impact can be tallied against classes.
      // sets × reps ('reps'); doubled for 'reps/side'. Only when done and rep-based.
      const fam = moveFamilyId(ex);
      if (logged.done && (fam === 'landing-impact' || fam === 'jump-power') &&
          (dose.unit === 'reps' || dose.unit === 'reps/side')) {
        logged.contacts = dose.sets * dose.amount * (dose.unit === 'reps/side' ? 2 : 1);
      }
      entry.exercises.push(logged);
    });
  });
  if (note) entry.note = note;
  // v4.1: stamp non-default readiness/intent so the volume nudge can tell a deliberately
  // modified (lighter/filtered) session from a normal one.
  if (state.sessionIntent && state.sessionIntent !== 'default') entry.intent = state.sessionIntent;
  if (!readinessIsDefault(state.readiness)) entry.readiness = normalizeReadiness(state.readiness);
  if (sessionTweaksActive(state)) entry.tweaked = true;   // the Coach changed it for the day (v4.13.11)

  state.log.push(entry);
  state.session += 1;
  state.checks = {};
  state.doneToday = emptyDone();
  state.collapsed = {};          // v3.6: a fresh session starts with every block expanded
  state.setsDone = {};           // Feature E: per-session, cleared on finish
  state.rest = { name: null, startedAt: null };
  state.sessionIntent = 'default';        // v4.1: readiness/intent are a per-session input — reset
  state.readiness = defaultReadiness();
  state.sessionTweaks = null;             // v4.8.8: today-only tweaks belong to the finished session (entry already built above)
  state.lastFinished = entry.date;
  state.dayStamp = localDayKey();  // v4.8.1: state is now current as of today — see rolloverNewDay
  previewOffset = 0;             // v3.1: finishing returns the Today view to today
  saveState();
}

/* --- 8. Import / export / clear / history --------------------------------- */

function exportState() { download(JSON.stringify(state, null, 2)); }

function download(text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tumble-trainer-' + localDayKey() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function importFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try { parsed = JSON.parse(reader.result); }
    catch (e) { alert('That file is not valid JSON.'); return; }
    // Plausible-shape check before validating the routine within.
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !parsed.routine) {
      alert('That does not look like a Tumble Trainer backup.'); return;
    }
    // v4.12.3: checked as it will be used, since a backup of an older version is only valid once
    // migrated. One without a single move is checked as it is: migrating would hand it the seed's.
    const hasMoves = collectPools(parsed.routine).some((pool) => pool.length);
    let next;
    try { next = normalizeState(parsed); }
    catch (e) { alert('That backup is damaged and cannot be read.'); return; }
    const v = validateRoutine(hasMoves ? next.routine : parsed.routine);
    if (!v.valid) { alert('Backup routine failed validation:\n\n' + v.errors.join('\n')); return; }
    if (!confirm('Importing will overwrite ALL current data. Continue?')) return;
    state = next;
    ui.routineDraft = null;
    ui.expanded.clear();
    saveState();
    render();
  };
  reader.onerror = () => alert('That file could not be read.');
  reader.readAsText(file);
}

async function clearData() {
  if (!confirm('Erase all data and reset to the default routine?')) return;
  localStorage.removeItem(V2_KEY);
  localStorage.removeItem(V1_KEY);
  if (!SEED_ROUTINE) SEED_ROUTINE = await loadSeed();
  state = freshState(deepClone(SEED_ROUTINE));
  ui.routineDraft = null;
  ui.expanded.clear();
  saveState();
  render();
}

// Keep what is about to be replaced: the routine, and the tag priorities, which the Coach can change too.
// The same version again (a today-only change leaves both as they are) takes the place of its last entry,
// so it pushes no other out.
function pushHistory() {
  const now = deepClone({ routine: state.routine, tagPriority: state.settings.tagPriority });
  const last = state.routineHistory[0];
  if (last && !last.steps && JSON.stringify([last.routine, last.tagPriority]) === JSON.stringify([now.routine, now.tagPriority])) {
    state.routineHistory.shift();
  }
  state.routineHistory.unshift(Object.assign({ timestamp: new Date().toISOString() }, now));
  state.routineHistory = state.routineHistory.slice(0, 10);
}

// v4.13.12: put moves on these steps of their ladders ({ name: level }, 0 = the first). The newest history entry
// keeps the steps they leave, so that a roll back to it brings those back.
function setSteps(steps) {
  const left = {};
  Object.keys(steps).forEach((name) => {
    const level = currentLevel({ name: name });
    if (level === steps[name]) return;
    left[name] = level;
    if (steps[name]) state.intensity[name] = { level: steps[name] };
    else delete state.intensity[name];
  });
  if (Object.keys(left).length) state.routineHistory[0].steps = left;
}

// Take a whole routine from the history or the raw editor. Like a stored one it goes through
// normalizeState, so an old one is migrated now and not at the next start.
function adoptRoutine(routine, tagPriority) {
  pushHistory();                         // current becomes undoable
  const before = state.routine;
  const settings = tagPriority ? Object.assign({}, state.settings, { tagPriority: tagPriority }) : state.settings;
  state = normalizeState(Object.assign({}, state, { routine: routine, settings: settings }));
  undoRenames(before);
  renameModules(before);
}

// v4.13.12: a module that has another name than in `before` is still the same one today. Its warm-up check and what is
// done of it go by that name: else today's plan has it twice, once done and once not.
function renameModules(before) {
  ['warmup', 'cooldown', 'daily'].forEach((block) => {
    const now = state.routine.blocks[block + 'Modules'];
    const names = new Map();
    before.blocks[block + 'Modules'].forEach((m) => {
      const same = now.find((x) => x.id === m.id);
      if (same && same.name !== m.name) names.set(m.name, same.name);
    });
    if (!names.size) return;
    const key = (k) => (block === 'warmup' && names.has(k.replace(/^warmup:/, '')) ? 'warmup:' + names.get(k.replace(/^warmup:/, '')) : k);
    state.checks = Object.fromEntries(Object.entries(state.checks).map(([k, v]) => [key(k), v]));
    ['gym', 'daily'].forEach((tab) => state.doneToday[tab].filter((e) => e.block === block).forEach((e) => {
      e.key = key(e.key);
      e.moves.forEach((m) => { m.group = names.get(m.group) || m.group; });
    }));
  });
}

// v4.13.9: where the routine taken has a move of `before` under a name it had earlier, that is a rename back: its
// ladder step and what is done of it today go along (renameMove), and the log is read by the dropped name too.
function undoRenames(before) {
  const had = moveNames(before);
  const has = moveNames(state.routine);
  had.filter((n) => !has.includes(n)).forEach((name) => {
    const names = loggedNames(findExerciseByName(before, name));
    const back = names.find((n) => has.includes(n) && !had.includes(n));
    if (!back) return;
    const move = findExerciseByName(state.routine, back);
    move.was = Array.from(new Set(names.concat(move.was || []))).filter((n) => n !== back);
    delete state.intensity[back];          // its step from before the rename
    renameMove(name, back);
  });
}

function rollback(hidx) {
  const entry = state.routineHistory[hidx];
  if (!entry) return;
  if (!confirm('Roll back to this routine version?')) return;
  // The steps left since that version: of a move that left several, the one it left first.
  const steps = Object.assign({}, ...state.routineHistory.slice(0, hidx + 1).map((h) => h.steps));
  // An entry from before v4.13.3 has no tag priorities: they stay as they are.
  adoptRoutine(deepClone(entry.routine), entry.tagPriority && deepClone(entry.tagPriority));
  setSteps(steps);
  state.dismissed = {};                  // a routine change may invalidate dismissed keys
  state.sessionTweaks = null;            // v4.8.8: tweaks were staged against the replaced routine
  completeFull();
  saveState();
  render();
}

// v4.13.10: what is typed in the raw editor is kept, and drawn again, until it is saved or discarded.
function keepRoutineText(box) {
  // As drawn without a draft, the box holds the routine as it is, so that is what he types on.
  const draft = ui.routineDraft = ui.routineDraft || { base: JSON.parse(box.defaultValue), errors: [] };
  draft.text = box.value;
  draft.scroll = box.scrollTop;
  document.getElementById('routine-discard').hidden = false;
}

function discardRoutineDraft() {
  if (!ui.routineDraft || !confirm('Discard what you typed in the routine editor?')) return;
  ui.routineDraft = null;
  render();
}

// `mine` is `base` with edits made on it, `now` is what `base` has become meanwhile. Returns `now` with those edits
// made on it. Entries of a list are told apart by id or name. What both changed is as in `mine`.
function mergeEdits(base, mine, now) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (same(mine, base)) return now;
  if (same(now, base)) return mine;
  const all = [base, mine, now];
  const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const keyOf = (v) => isMap(v) && (v.id || v.name);
  const isList = (v) => Array.isArray(v) && v.every(keyOf) && new Set(v.map(keyOf)).size === v.length;
  const lists = all.every(isList);
  if (!lists && !all.every(isMap)) return mine;
  const maps = all.map((v) => new Map(lists ? v.map((x) => [keyOf(x), x]) : Object.entries(v)));
  const merged = Array.from(new Set([...maps[1].keys(), ...maps[2].keys()]))
    .map((k) => [k, mergeEdits(maps[0].get(k), maps[1].get(k), maps[2].get(k))])
    .filter((e) => e[1] !== undefined);            // deleted in the one and left alone in the other
  return lists ? merged.map((e) => e[1]) : Object.fromEntries(merged);
}

function saveRoutineFromEditor() {
  keepRoutineText(document.getElementById('routine-json'));
  const draft = ui.routineDraft;
  let routine;
  try {
    routine = mergeEdits(draft.base, JSON.parse(draft.text), state.routine);
    draft.errors = validateRoutine(routine).errors;
    // Only what this edit brings: a fault that was there before does not hold up another edit.
    if (!draft.errors.length) draft.errors = moveErrors(routine).filter((e) => !moveErrors(state.routine).includes(e));
  } catch (e) { draft.errors = ['JSON parse error: ' + e.message]; }
  if (!draft.errors.length) {
    ui.routineDraft = null;
    adoptRoutine(deepClone(routine));
    completeFull();
    saveState();
  }
  render();   // the routine as saved, or the text as typed with what is wrong with it
}

/* --- 10. Heuristics (Phase 4 — deterministic, offline, no LLM) ------------ *
 * All suggestions, never silent changes. Every function here is pure (takes
 * log/state as args) so the smoke test can exercise them directly.
 * Heuristic #3 (variety guarantee) lives in section 4 (selectVariety).
 *
 * Dismissal / re-show policy: dismissing a suggestion records the current
 * session index in state.dismissed[key]. The SAME key stays suppressed until
 * DISMISS_COOLDOWN more sessions have been finished (session index advances by
 * one per finish). If the underlying condition changes the key itself changes
 * (keys embed the target knob/value or the skipped name), so a genuinely new
 * suggestion always shows immediately regardless of cooldown.
 */

const DISMISS_COOLDOWN = 3;                    // sessions to suppress an identical dismissed key
const PARTLY_DONE = 0.6;                       // below this fraction a session, or a block, was left undone
// v4.4: the cool-down length is now a mode toggle (settings.cooldownMode), not a volume-nudge
// knob — only the unified moves count remains.
const ALL_KNOBS = ['moves'];
const RAISE_KNOBS = ['moves'];
const KNOB_LABEL = { moves: 'number of moves' };

function sliderRanges(routine) {
  return (routine && routine.structure && routine.structure.sliders) || DEFAULT_RANGES;
}

// Fraction (0..1) of an entry's exercises marked done. Empty entry => 0.
function sessionCompletion(entry) {
  const ex = (entry && entry.exercises) || [];
  if (!ex.length) return 0;
  return ex.filter((e) => e.done).length / ex.length;
}

// name -> knob map, derived from the routine so old logs still resolve. v3.0:
// every selectable move maps to the single "moves" knob. v4.4: cool-down moves no longer map to
// a knob (the cool-down is engine-assembled, length set by cooldownMode); warm-up never did.
function buildKnobMap(routine) {
  const b = (routine && routine.blocks) || {};
  const map = {};
  const add = (arr, knob) => (arr || []).forEach((ex) => {
    if (ex && ex.name) loggedNames(ex).forEach((name) => { map[name] = knob; });
  });
  add(b.moves, 'moves');
  // Tolerate pre-v3.0 logs whose names still live under the old block shape.
  if (b.skill) { add(b.skill.staples, 'moves'); add(b.skill.varietyPool, 'moves'); }
  if (b.core) { add(b.core.staples, 'moves'); add(b.core.varietyPool, 'moves'); }
  add(b.weightsA, 'moves'); add(b.weightsB, 'moves');
  add(b.machinesA, 'moves'); add(b.machinesB, 'moves');
  return map;
}

function sameKnobs(a, b, keys) {
  return !!a && !!b && keys.every((k) => a[k] === b[k]);
}

// v4.1: a session finished under a non-default intent or readiness, or changed for the day by the
// Coach (stamped on the entry by finishSession), was deliberately another one — it says nothing about
// whether the base sliders fit, so the volume nudge skips it both ways.
function unmodifiedEntry(e) {
  return !!e && !e.intent && !e.readiness && !e.tweaked;
}

// Lowest-value raisable knob (most room to grow); tie-break by RAISE_KNOBS order.
function pickRaiseKnob(settings, ranges) {
  const cands = RAISE_KNOBS.filter((k) => settings[k] < (ranges[k] || DEFAULT_RANGES[k])[1]);
  if (!cands.length) return null;
  cands.sort((x, y) => (settings[x] - settings[y]) || (RAISE_KNOBS.indexOf(x) - RAISE_KNOBS.indexOf(y)));
  return cands[0];
}

// Least-completed lowerable block's knob across the given entries; tie-break by ALL_KNOBS order. Only a
// block that was itself left undone: a skipped warm-up or cool-down is no reason for fewer moves.
function pickLowerKnob(entries, routine, settings, ranges) {
  const knobMap = buildKnobMap(routine);
  const agg = {};   // knob -> { done, total }
  entries.forEach((e) => (e.exercises || []).forEach((ex) => {
    const knob = knobMap[ex.name];
    if (!knob) return;
    agg[knob] = agg[knob] || { done: 0, total: 0 };
    agg[knob].total++;
    if (ex.done) agg[knob].done++;
  }));
  const cands = Object.keys(agg).filter((k) => settings[k] > (ranges[k] || DEFAULT_RANGES[k])[0] &&
    agg[k].done / agg[k].total < PARTLY_DONE);
  if (!cands.length) return null;
  cands.sort((x, y) =>
    (agg[x].done / agg[x].total) - (agg[y].done / agg[y].total) ||
    (ALL_KNOBS.indexOf(x) - ALL_KNOBS.indexOf(y)));
  return cands[0];
}

/*
 * Heuristic #1 — volume nudge. Returns a suggestion object or null.
 *   RAISE: last 3 logged sessions all 100% AND all logged at the CURRENT slider
 *          values (so the streak really reflects today's load) -> raise a knob.
 *   LOWER: last 2 logged sessions both < 60% complete, at the CURRENT slider
 *          values too (else the banner is back the moment it is taken) -> lower
 *          the least-completed block's knob, if < 60% of that block was done.
 *   Sessions stamped with a non-default intent/readiness or a change by the Coach
 *   are excluded from both (a cleared "short" session is not a mandate to raise
 *   the base slider).
 */
function volumeNudge(st) {
  const log = st.log || [];
  const s = st.settings;
  const ranges = sliderRanges(st.routine);
  const sameLoad = (e) => unmodifiedEntry(e) && sameKnobs(e.settings, s, ALL_KNOBS);

  if (log.length >= 3) {
    const last3 = log.slice(-3);
    const all100 = last3.every((e) => sessionCompletion(e) >= 1);
    if (all100 && last3.every(sameLoad)) {
      const knob = pickRaiseKnob(s, ranges);
      if (knob) {
        const target = s[knob] + 1;
        return {
          kind: 'raise', knob: knob, target: target,
          key: 'raise:' + knob + ':' + target,
          text: "You've cleared everything 3 sessions running — raise " + KNOB_LABEL[knob] + ' to ' + target + '?',
          applyLabel: 'Raise to ' + target
        };
      }
    }
  }

  if (log.length >= 2) {
    const last2 = log.slice(-2);
    if (last2.every((e) => sameLoad(e) && sessionCompletion(e) < PARTLY_DONE)) {
      const knob = pickLowerKnob(last2, st.routine, s, ranges);
      if (knob) {
        const target = s[knob] - 1;
        return {
          kind: 'lower', knob: knob, target: target,
          key: 'lower:' + knob + ':' + target,
          text: 'Only partly finishing lately — ease ' + KNOB_LABEL[knob] + ' down to ' + target + '?',
          applyLabel: 'Lower to ' + target
        };
      }
    }
  }
  return null;
}

/*
 * Heuristic #4 predicate: exercise completed 4+ times at the CURRENT effective
 * intensity (sets+amount+unit+weight). Bumping reps OR weight changes `cur`, so
 * the count naturally resets at the new level.
 */
function progressionReady(ex, cur, log) {
  const entries = log || [];
  const names = loggedNames(ex);
  let n = 0;
  entries.forEach((entry) => (entry.exercises || []).forEach((e) => {
    if (names.includes(e.name) && e.done && e.dose &&
        e.dose.sets === cur.sets && e.dose.amount === cur.amount && e.dose.unit === cur.unit &&
        (e.dose.weight || null) === (cur.weight || null)) {
      n++;
    }
  }));
  return n >= 4;
}

// Is `key` currently suppressed by a recent dismissal? (see policy note above)
function isDismissed(key, st) {
  const d = st.dismissed || {};
  if (!(key in d)) return false;
  return (st.session - d[key]) < DISMISS_COOLDOWN;
}

// The suggestion banners to show for the current session, minus dismissed ones.
function computeSuggestions(st, build) {
  const list = [];
  const vol = volumeNudge(st);
  if (vol && !isDismissed(vol.key, st)) list.push(vol);
  return list;
}

// Apply: the volume nudge writes the slider (a user-owned knob). state.routine is never touched.
function applySuggestion(i) {
  const sg = renderedSuggestions[i];
  if (!sg) return;
  if (sg.kind === 'raise' || sg.kind === 'lower') {
    state.settings[sg.knob] = sg.target;
  }
  saveState();
  render();
}

function dismissSuggestion(i) {
  const sg = renderedSuggestions[i];
  if (!sg) return;
  state.dismissed = state.dismissed || {};
  state.dismissed[sg.key] = state.session;
  saveState();
  render();
}

/* --- 9. Service worker + init -------------------------------------------- */

let swReg = null;
let newRelease = false;                    // a newer release has taken over since this page started

function registerSW() {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const sw = navigator.serviceWorker;
    let had = !!sw.controller;             // the very first worker is no newer release
    sw.addEventListener('controllerchange', () => { newRelease = had; had = true; });
    sw.register('sw.js').then((reg) => { swReg = reg; }).catch(() => { /* offline-first still fine */ });
  }
}

async function init() {
  // Load the seed up front so normalizeState's v2->v2.3 migration can retag
  // stored moves by name and rebuild routine.goals from it.
  SEED_ROUTINE = await loadSeed();
  const raw = localStorage.getItem(V2_KEY);
  if (raw) {
    try { state = normalizeState(JSON.parse(raw)); }
    catch (e) { showUnreadable(raw); return; }
    savedText = raw;
    if (!state.routine || !state.routine.blocks) {
      state.routine = deepClone(SEED_ROUTINE);
    }
  } else {
    const v1raw = localStorage.getItem(V1_KEY);
    if (v1raw) {
      try { state = migrateFromV1(JSON.parse(v1raw), deepClone(SEED_ROUTINE)); }
      catch (e) { state = freshState(deepClone(SEED_ROUTINE)); }
    } else {
      state = freshState(deepClone(SEED_ROUTINE));
    }
    saveState();
  }

  // v3.6: ask the browser to mark this origin's storage persistent so the
  // localStorage progression data isn't evicted under pressure (esp. Android).
  // Fire-and-forget, guarded — no UI, and it's a no-op where unsupported.
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) { /* storage API absent / blocked — app still works this session */ }

  const app = document.getElementById('app');
  app.addEventListener('click', onClick);
  app.addEventListener('change', onChange);
  app.addEventListener('input', (e) => {
    if (e.target.id === 'coach-input') ui.coach.draft = e.target.value;
    else if (e.target.id === 'coach-key') ui.keyDraft = e.target.value;
    else if (e.target.id === 'routine-json') keepRoutineText(e.target);
    else if (e.target.closest('.add-move')) keepAddMoveBox(e.target);
  });
  document.addEventListener('visibilitychange', onResume);
  window.addEventListener('storage', onStorage);
  try { render(); }
  catch (e) { if (!raw) throw e; showUnreadable(raw); return; }   // v4.13.16
  registerSW();
}

// v4.13.4: the stored data cannot be read, or not be drawn. To start over would write over it at the first save, so that
// is his to choose; left where it is, a mended version of the app can still read it.
function showUnreadable(raw) {
  document.getElementById('app').innerHTML =
    '<div class="init-error">' +
    '<h2>Couldn’t read your saved data</h2>' +
    '<p>It is still on this device.</p>' +
    '<div class="row wrap">' +
      '<button class="btn primary" id="unreadable-save">Save it to a file</button>' +
      '<button class="btn danger" id="unreadable-clear">Start empty</button>' +
    '</div></div>';
  document.getElementById('unreadable-save').addEventListener('click', () => download(raw));
  document.getElementById('unreadable-clear').addEventListener('click', () => {
    if (!confirm('Erase all data and reset to the default routine?')) return;
    localStorage.removeItem(V2_KEY);
    location.reload();
  });
  registerSW();                            // so that a mended version gets here
}

// A failed init (e.g. seed fetch blocked on the file:// protocol) must show a
// message, not a blank page.
function initFailed(e) {
  const app = document.getElementById('app');
  const overFile = location.protocol === 'file:';
  app.innerHTML =
    '<div class="init-error">' +
    '<h2>Couldn’t start Tumble Trainer</h2>' +
    (overFile
      ? '<p>This app can’t run from a <code>file://</code> URL — the browser blocks loading its data files. Serve the folder over HTTP instead, e.g.</p>' +
        '<pre>python -m http.server 8080</pre>' +
        '<p>then open <code>http://localhost:8080</code>.</p>'
      : '<p>' + escapeHtml(e && e.message ? e.message : String(e)) + '</p><p>Try reloading.</p>') +
    '</div>';
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => init().catch(initFailed));
}

// Expose a small, stable API for Phase 5 (LLM flow) and testing.
if (typeof window !== 'undefined') {
  window.TumbleTrainer = {
    validateRoutine,
    buildSession: () => buildSession(state),
    buildFutureSession: (offset) => buildFutureSession(state, offset),
    getState: () => state
  };
}

// Node smoke-test hook (kept out of the browser path).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    validateRoutine, formatDose, effectiveDose, buildSession, buildFutureSession,
    migrateFromV1, freshState, currentDay,
    // v3.0 — goal-weighted generator (pure)
    goalActive, trainingGoals, scoreMove, selectMoves, topGoalId,
    // v4.0 (Phase 2) — generator v2 pure helpers (metadata accessors, budgets, coverage, ordering, pairing)
    moveLoad, moveFatigue, moveFamilyId, moveFamilyEntry, moveFamilyRank, moveMaxPerFamily, isArmSupport,
    weeklyClasses, sessionBudgets, bustsBudget, coverageBoost, activeSlotCount, orderByPhase, supersetPairOk,
    // v4.1 (Phase 3) — readiness check-in + session intents (pure)
    defaultReadiness, normalizeReadiness, readinessIsDefault, unmodifiedEntry,
    sessionIntent, readinessCaps, passesReadiness, effectiveMoveBudget,
    // v4.8 — readiness care promotion (pure)
    readinessLightKeys, moveHelps,
    // v3.7 — generic tag system (pure)
    tagIndex, tagMultiplier, tagEffectivePriority, tagScoreFactor, defaultTagPriority,
    // v4.9 — slight at-gym preference for equipment moves + per-move enjoyment (pure)
    // (v4.10: the Always level)
    GYM_ONLY_AT_GYM_MULT, ENJOYMENT_DEFAULT, ENJOYMENT_ALWAYS, isAlwaysMove, enjoymentLabel, alwaysBudgets, moveEnjoyment, enjoymentFactor, moveEnjoymentFactor,
    slugify, uniqueTagId,
    moveGoalIds, moveChipIds, cardTags,
    // v4.3 (Phase 5) — warm-up engine (pure)
    buildWarmup, warmupContext, warmupMode, warmupModules, warmupRotationIndex, warmupModuleEligible, warmupModulePinned, warmupRotatePick,
    // v4.4 (Phase 6) — cool-down engine (pure)
    buildCooldown, cooldownMode, cooldownModules,
    // v4.5 (Phase 7) — daily practice engine (pure)
    buildDaily, dailyMode, dailyModules, dailyMovePassesGoals, DAILY_ROLES,
    progressionParams, progressionLadder, currentLevel, restTarget,
    migrateRoutine, migrateRoutineV3, migrateRoutineV4, migrateRoutineV5, migrateRoutineV6, migrateRoutineV7, migrateRoutineV8, migrateRoutineV9, migrateRoutineV10, migrateRoutineV11, migrateRoutineV12, migrateRoutineV13, migrateRoutineV14, migrateRoutineV15, migrateRoutineV16, migrateRoutineV17, migrateRoutineV18, migrateRoutineV19, migrateRoutineV20, migrateRoutineV21, migrateRoutineV22, migrateRoutineV23, migrateRoutineV24, insertSeedMove, renameWarmupGroups, warmupGroups, isLegacyRoutine, migrateIntensity, normalizeState,
    // v2.5 Auto Superset (pure grouping + plan); v3.5 adds the bias predicate; v4.0 shares supersetPairOk (above)
    groupSupersets, supersetPlan, supersetRestTarget, wouldSuperset, sessionMoveCost,
    // Phase 4 heuristics (pure — take log/state as args)
    lastCompletedIndex, sessionCompletion, buildKnobMap,
    volumeNudge, pickRaiseKnob, pickLowerKnob,
    progressionReady, isDismissed, computeSuggestions,
    findExerciseByName, collectPools, moveErrors,
    // v3.9 Coach (pure-ish — applyCoachTool mutates the trial it's given); v4.8.5 adds deleteGoal
    applyCoachTool, coachTrialBase, coachReplay, coachMarkdown, COACH_TOOLS, deleteGoal,
    // v4.8.6 Coach context builders (pure, read global state)
    coachSystemPrompt, coachSessionContext, coachSettingsContext, coachWorkoutHistoryContext,
    // v4.8.8 today-only session tweaks: pure engine helpers + repair + finishSession
    // (Node-safe — no document). coachReviewSession/tweak-clear touch document via setView, so unexported.
    applySessionTweaks, sessionTweaksActive, normalizeSessionTweaks,
    logDailyPractice, rolloverNewDay, finishSession,
    // v4.11 work completed today
    mergeEdits,
    syncDone, completeFull, isDoneToday, forgetMove, normalizeDone, selectToday, loggedDose,
    _ui: ui,
    _set: (s) => { state = s; },
    _setSeed: (s) => { SEED_ROUTINE = s; }
  };
}
