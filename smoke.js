/*
 * smoke.js: boots the real app in a headless browser and clicks through it. Not part of the app.
 *
 *   node smoke.js [days=3] [clicks=120] [seed=1]
 *
 * Needs Node 22+ (built-in fetch and WebSocket) and Playwright's Chromium, else Chrome or Edge (BROWSER=path overrides).
 * It serves this folder itself, on a free port, with a throwaway browser profile.
 *
 * What it proves:
 *   - the service worker installs, so every file sw.js precaches exists, and SPEC.md has a section
 *     for the release sw.js names;
 *   - an install of any data version in git (`git log routine-seed.json`), updated by today's app, has the routine a
 *     new install gets, and keeps his own move, dose and ladder step and what he deleted: a change to routine-seed.json
 *     without its migration fails here (`oldInstalls`);
 *   - no number in a dose, a ladder or a stored card makes a ladder or a row of dots without end, a goal weighs no more than its
 *     slider says, and "next time" has its unit when that is another one (`wrongNumbers`);
 *   - a move with all its sets done is logged as done, also in a superset that was not finished (`setsLogged`);
 *   - a move with a bar says on its card what goes on each side (`perSide`), and has a tick for it on the Moves tab (`barTick`);
 *   - a dose typed in an opened row of the Moves tab is the move's, and one that cannot be is not (`doseBoxes`);
 *   - a roll back puts a move on the step it was on with the dose that comes back, also when he typed another dose since, the
 *     Coach gave it one and he went on from there, or it was deleted and one of that name added, or renamed before, and
 *     when the dose came from the routine editor or from a roll back (`doseUndone`);
 *   - with no move left the Gym tab says why: all off, or all goals at 0 (`noMoves`);
 *   - a slider, a gauge and a tick keep the keyboard after they redrew the page; the tick of another move does not
 *     get it, nor a box he types in (`keyboard`);
 *   - with more sets done than a dose made easier has, the last dot still takes one back (`fewerSets`);
 *   - a completed move or superset made easier for next time, whose last dot is then taken back, is done at the easier dose (`takenBack`);
 *   - with a dose for today only on the card, the line under ▲ says the dose of the step (`todayOnly`);
 *   - a move the Coach takes out of today's session or puts in is out or in, also the other way round after, and goes when
 *     it is switched off or a dial forbids it (`todayTweaks`);
 *   - a goal the Coach deletes is gone from every move, and one that something cannot do without stays (`goalGone`);
 *   - a tag, family or goal of the Coach's that he made himself before Apply is there once (`madeMeanwhile`);
 *   - moves renamed under an edit in the routine editor are there once, the edit on the one it was made on (`editorRenamed`);
 *   - a logged session has the settings it was done with, whatever is changed later, and no copy of the athlete
 *     profile (`logsSettings`);
 *   - one move more or fewer is offered only when it makes the session longer or shorter (`offersCount`);
 *   - a tick anywhere on the Daily tab makes a Daily day, one that belongs to a gym session logged that day does not, and
 *     the Coach is told the doses done (`dailyDay`);
 *   - what steers a session does: goal weights, hearts, tags, day A or B, what was done last and a helper for a region at
 *     Light; the warm-up and cool-down take turns, go by their length and the dials; only moves that may do so share a
 *     superset; ▲ is marked after four times (`steers`);
 *   - the page runs no handler written into it and reaches no address but its own and OpenAI's (the policy in index.html);
 *   - the app boots and survives seeded random clicks on every tab with no exception, console
 *     error or failed request;
 *   - after every click, and over 150 random mixes of settings, dials and hearts, the plan keeps the rules it is
 *     built by: nothing over a dial, off, at home without the gym for it, or twice; the load budgets, one move a
 *     family, the number of moves, no warm-up card that is off, nor core activation before core work, the wrists before a move on the hands, and every
 *     Always move that nothing keeps out (written out in `broken`);
 *   - each readiness dial, At home (also for a move the Coach added today) and the Off of a move or a warm-up card do on screen what
 *     they say, on the Gym and the Daily tab;
 *     a set starts the rest clock, which goes on when the phone's clock is set back and says Go, and the last set ends it,
 *     as does taking the set back; a superset ticked leaves the clock of another card alone, and one that loses a move while he rests keeps its own (once);
 *   - a completed card is never changed or dropped by a later click (AGENT.md, "Completed work"),
 *     shows the dose it was done at with every set filled, and shows it when ▲ then sets a next dose;
 *   - the sets a card shows as done never change by a click elsewhere, also when that click regroups
 *     the supersets;
 *   - no card has a tag of a goal at weight 0, and the number on each other tag is the goal's weight ×
 *     the move's score (a superset: the average of its moves);
 *   - state survives a reload unchanged; after every click it is stored as it is, and a restart would leave it so, a tick by one save;
 *   - at the day rollover every completed move is logged as done, at the dose it was done at, even
 *     when ▲ was tapped after the tick; the new day keeps the routine, the settings, the ladder steps and the
 *     older log, starts with all dials at good, and Day A and B take turns;
 *   - the app left open overnight starts the new day when it comes back into view, and the first set
 *     tapped then counts for the new day (days 1, 3, 5...; on the others the day turns by a tap);
 *   - a clock set back over midnight ends no session (once);
 *   - with a readiness dial set, the look ahead to the next session shows what comes once today's is done (once);
 *   - fewer moves are offered after two sessions left undone, not when only the warm-up and cool-down were or the
 *     Coach had changed them, and not again right after the offer is taken (once);
 *   - what the Coach changed for today of a move goes when the move is deleted, on the Moves tab or in the raw editor (once);
 *   - a deleted move that a roll back brings back is still there after a reload, and a backup and a
 *     history entry from before the warm-up modules load whole (once, at the end);
 *   - the Coach, with canned answers in place of OpenAI's: its card lists every change it proposes, a new
 *     dose beside the old one, and Apply makes those and nothing else, so what was changed while it was thinking or since
 *     stays; an edit that would do nothing is not among them (once);
 *   - the Coach is told what is so: today is no rest day once something is done, a move under way is, moves, ladder
 *     steps and Daily modules as they are now, why a session lists more moves than the slider says, and that a past
 *     one was made light or at home on purpose (once);
 *   - when OpenAI refuses, breaks off or fails, the Coach says why and the question is back in its box; a batch of edits with
 *     a wrong one is not proposed, the Coach is told what was wrong and may try once more (`coachFails`, once);
 *   - Claude on the PC is asked before OpenAI, which gets the question whole when the PC gives no answer, with a line that
 *     says so; with neither he reads why (`coachPc`, once);
 *   - markup in what the Coach says or proposes stays text on every tab, before and after Apply (`coachMarkup`, once);
 *   - Explain and Coach review ask the Coach what they say, and Discard drops what it proposes (once);
 *   - what he types for the Coach outlives a look at another tab and a question that got no answer, and an
 *     answer leaves alone what he is typing on another tab (once);
 *   - a move the Coach renames keeps its ladder step and what is done of it today, also when the rename is
 *     rolled back, and a superset stays one with a "|" in the new name (once);
 *   - a move that takes the name another had until then keeps its own ladder step, and a roll back gives each its own
 *     again (once);
 *   - a move renamed and changed for today in one go is changed so under its new name, also when it was changed for
 *     today before, and a move that takes the old name is not (once);
 *   - ▲ in an opened superset steps the move it stands under and no other, and a warm-up row of the Moves tab opens on
 *     its moves (`openedCards`, once);
 *   - what is done today and then deleted stays done on its card, over a start too, and is logged (`doneDeleted`, once);
 *   - what the Coach took out of today, put in or gave another weight stays so over a rename and a start, and it is told
 *     so (`todayKept`, once);
 *   - a dose the Coach sets is what the card then shows, also on a move up its ladder, a warm-up module it renames
 *     stays done today, and a roll back undoes both (once);
 *   - a card the Coach cuts to the sets already done is done, a superset too, and stays so (once);
 *   - the add-a-move form keeps what is filled in through every other tap on the Moves tab and a look at
 *     another tab, takes no name another move has, and put back as it was counts as nothing unsaved (once);
 *   - a half-typed key and routine edit outlive every other tap, a look at another tab and a refusal, and the
 *     routine saved has that edit and what was changed on the other tabs since; it takes no move without a name
 *     or with the name of one in another block, no dose without a unit, and nothing that no tab can be drawn
 *     with; a half-typed athlete profile is
 *     saved when the app goes out of view (once);
 *   - a backup brings back everything after Clear, has no OpenAI key in it, and one cut off half way, or
 *     that no tab could be drawn with, changes nothing (once);
 *   - the app open twice: neither copy undoes what the other saved, told of it at once or only when it
 *     comes back into view, and half-typed text stays (once);
 *   - a save that fails is said on screen, and a stored state that cannot be read or drawn is left alone, saved to a file as
 *     it is, or cleared by "Start empty", which leaves the OpenAI key (once);
 *   - a start that fails, as the routine file does not come, is said on screen and changes nothing stored (once);
 *   - a new release reaches an app that is left open, on the next new day, and leaves the caches of other apps
 *     alone; with this app's cache deleted by another, it still opens without a network (once);
 *   - a roll back undoes all of that Apply, the tag priorities and a deleted move's ladder step too, and
 *     the history does not hold the same version twice in a row (once);
 *   - on a small phone (360 px) with a bar of its own at the bottom, no tab, card or row is wider than its place, also
 *     with a long word in a move's name, and the tabs keep their height (once);
 *   - a new release with a file missing leaves the old one whole (once);
 *   - the Home button is on every tab, and asks before it leaves what is half typed (once);
 *   - each tab opens where he left it, one not seen yet at its top (once), and so does a new day.
 * A failure prints the seed and the last clicks, which replay it exactly.
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');

const ROOT = __dirname;
const [DAYS, CLICKS, SEED] = [3, 120, 1].map((d, i) => +(process.argv[2 + i] || d));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json',
  png: 'image/png', webmanifest: 'application/manifest+json' };

// mulberry32: the whole run follows from SEED.
let seed = SEED >>> 0;
function rng() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const net = { down: false, next: '', gone: '' };    // no network; what the release name in sw.js gets behind it; a file that is not there

function serve() {
  const server = http.createServer((req, res) => {
    if (net.down) { req.socket.destroy(); return; }
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.join(ROOT, rel);
    if (rel === 'favicon.ico') { res.writeHead(204); res.end(); return; }
    if (rel === net.gone || !file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end(); return;
    }
    const body = rel === 'sw.js' ? fs.readFileSync(file, 'utf8').replace(/(const CACHE = '[^']+)/, '$1' + net.next) : fs.readFileSync(file);
    // max-age=0: old at once, as GitHub's files are after 10 minutes. The ETag is GitHub's too: without one Chromium
    // throws an old file away as soon as it asks for a new one, and the app has nothing left to open from offline.
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'max-age=0',
      ETag: '"' + crypto.createHash('sha1').update(body).digest('hex') + '"' });
    res.end(body);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

function findBrowser() {
  const pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean);
  // The newest Chromium that Playwright has here. Not its headless shell, which never hides a tab. Edge last: on
  // Matthew's PC a hidden one can leave icons behind in the taskbar.
  const own = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const builds = (fs.existsSync(own) ? fs.readdirSync(own) : []).filter((n) => /^chromium-\d+$/.test(n))
    .sort((a, b) => b.slice(9) - a.slice(9));
  const found = [process.env.BROWSER]
    .concat(builds.map((n) => path.join(own, n, 'chrome-win64/chrome.exe')))
    .concat(pf.map((d) => path.join(d, 'Google/Chrome/Application/chrome.exe')))
    .concat(pf.map((d) => path.join(d, 'Microsoft/Edge/Application/msedge.exe')))
    .concat(['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'])
    .find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('no Chromium, Chrome or Edge found: set BROWSER to its path');
  return found;
}

// Start the browser and return a DevTools-protocol connection attached to its one page.
async function launch(profile) {
  // The edge- flag: started by some parents (a Claude session of the Go app), Edge relaunches itself
  // and this process exits at once, leaving a browser nobody can reach or stop. Chrome ignores it.
  // The renderer flag: on a busy PC a page out of view gets hardly any processor, and each step on it took seconds.
  // The last four: else Edge signs in and fetches Matthew's own add-ons into the profile, 383 MB each run.
  const child = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-renderer-backgrounding',
    '--disable-sync', '--disable-extensions', '--disable-component-update', '--disable-background-networking',
    '--edge-skip-compat-layer-relaunch', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank']);
  const wsUrl = await new Promise((ok, fail) => {
    let err = '';
    child.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) ok(m[1]);
    });
    child.on('exit', () => fail(new Error('the browser exited before it was ready:\n' + err)));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error('no DevTools socket')); });
  const waiting = new Map();
  const handlers = {};
  let nextId = 0;
  let sessionId;
  const send = (method, params) => new Promise((ok, fail) => {
    const id = ++nextId;
    // Long: with several other sessions at work, this PC has frozen a page for over 30 s.
    const timer = setTimeout(() => fail(new Error(method + ' timed out')), 120000).unref();
    waiting.set(id, { ok, fail, timer, method });
    ws.send(JSON.stringify({ id, method, params: params || {}, sessionId: method.startsWith('Target.') || method.startsWith('Browser.') ? undefined : sessionId }));
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (!msg.id) { if (handlers[msg.method]) handlers[msg.method](msg.params); return; }
    const w = waiting.get(msg.id);
    waiting.delete(msg.id);
    clearTimeout(w.timer);
    if (msg.error) w.fail(new Error(w.method + ': ' + msg.error.message)); else w.ok(msg.result);
  };
  let page;                              // Chromium may still be opening its first tab
  for (let i = 0; i < 600 && !page; i++) {
    page = (await send('Target.getTargets')).targetInfos.find((t) => t.type === 'page');
    if (!page) await new Promise((ok) => setTimeout(ok, 50));
  }
  if (!page) throw new Error('the browser opened no tab within 30 s');
  sessionId = (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
  // End exactly the process tree started here. Not Browser.close, and no waiting for the exit:
  // on this PC a finished Edge takes some 20 s to report it, holding its profile folder meanwhile.
  const close = () => {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else child.kill();
  };
  return { send, on: (name, fn) => { handlers[name] = fn; }, close };
}

/* Runs inside the page on every load. Everything goes through window.TumbleTrainer and the DOM. */
function inPage() {
  const SKIP = /^(export|clear|import|rollback|save-routine|coach-)/;   // downloads, wipes, the network
  const state = () => window.TumbleTrainer.getState();
  const KEY = 'tumbleTrainer.openaiKey';
  const STORE = 'tumbleTrainer.v2';
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  let saves = 0;                    // by the last random click, if that was a tick, a set or a round
  const tap = (sel) => $(sel).click();
  // The way to the Daily tab is behind the dots of the Gym tab, which are left as they were.
  const tab = (view) => {
    if (view !== 'daily') { tap('[data-action="tab"][data-view="' + view + '"]'); return; }
    const open = ui.adjustOpen;
    tab('today');
    ui.adjustOpen = true;
    render();
    tap('.tools [data-action="tab"][data-view="daily"]');
    ui.adjustOpen = open;
    render();
  };
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const type = (sel, text) => {
    $(sel).value = text;
    $(sel).dispatchEvent(new Event('input', { bubbles: true }));
  };
  // Move a slider to this number, else to one it is not at.
  const slide = (el, to) => {
    el.value = to != null ? to : +el.value > 3 ? 2 : 4;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return +el.value;
  };
  // Today's plan as it is now, and its main moves.
  const session = () => buildSession(state());
  const mainMoves = () => [].concat(...session().blocks.filter((bl) => bl.key !== 'warmup' && bl.key !== 'cooldown').map((bl) => bl.exercises));
  const poolMove = (name) => state().routine.blocks.moves.find((m) => m.name === name);
  const toDo = () => mainMoves().filter((ex) => !state().checks[ex.name] && !state().setsDone[ex.name] && poolMove(ex.name));
  const trainingGoal = () => state().routine.goals.find((g) => g.kind === 'training');
  // What the Coach proposes, as [tool, its arguments], applied by the button. undo: rolled back by the one in Settings.
  const coachDoes = (calls) => {
    localStorage.setItem(KEY, 'not-a-key');
    ui.coach.pending = { day: state().dayStamp, calls: calls.map(([name, args]) => ({ name, args, summary: name })) };
    tab('coach');
    tap('[data-action="coach-apply"]');
    localStorage.removeItem(KEY);
  };
  const rename = (from, to) => ['update_move', { name: from, patch: { name: to } }];
  const doseToday = (name, dose) => ['tweak_today_dose', { name, dose: Object.assign({ sets: 2, unit: 'reps', weight: null }, dose) }];
  const undo = () => { tab('settings'); tap('[data-action="rollback"]'); };
  // Stand in for Claude on the PC, which no test may reach: away, until a check puts its answers to /ask in `onPc`.
  let onPc = null;
  let pcStatus = { ok: true, ai: true };
  const web = window.fetch;
  window.fetch = async (url, opts) => {
    if (String(url).indexOf(COACH_PC) !== 0) return web(url, opts);
    if (!onPc) throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(String(url) === COACH_PC + '/status' ? pcStatus : onPc(JSON.parse(opts.body))));
  };
  // Stand in for OpenAI: `answer` gets each request, its `input` without what the Coach is told first, and gives what comes
  // back, a whole Response where it is no plain answer. Returns what ends it.
  const openAI = (answer) => {
    const real = window.fetch;
    window.fetch = async (url, opts) => {
      if (String(url).indexOf('https://api.openai.com/') !== 0) return real(url, opts);
      const body = JSON.parse(opts.body);
      const told = body.input.shift();
      if (body.instructions || told.role !== 'developer' || !told.content.includes('CURRENT ROUTINE')) {
        throw new Error('the Coach is not told of the routine in the first message');
      }
      const back = await answer(body);
      return back instanceof Response ? back : new Response(JSON.stringify(back));
    };
    localStorage.setItem(KEY, 'not-a-key');
    return () => { window.fetch = real; localStorage.removeItem(KEY); };
  };
  const says = (text) => ({ type: 'message', content: [{ type: 'output_text', text }] });
  const toolCall = (id, name, args) => ({ type: 'function_call', call_id: id, name, arguments: JSON.stringify(args) });
  const answered = () => soon(() => !ui.coach.busy);
  // Tap a button that saves a file, and catch the file on its way to the downloads.
  const download = async (sel) => {
    const real = [URL.createObjectURL, HTMLAnchorElement.prototype.click];
    let blob, name;
    URL.createObjectURL = (b) => { blob = b; return 'blob:smoke'; };
    HTMLAnchorElement.prototype.click = function () { name = this.download; };
    tap(sel);
    [URL.createObjectURL, HTMLAnchorElement.prototype.click] = real;
    return blob && /\.json$/.test(name) ? blob.text() : '';
  };
  const kept = (tab) => (state().doneToday || {})[tab] || [];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sorted = (v) => (!v || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(sorted)
    : Object.keys(v).sort().reduce((o, k) => { o[k] = sorted(v[k]); return o; }, {}));
  const fmt = (d) => d.sets + ' × ' + d.amount + ' ' + d.unit + (d.weight != null ? ' @ ' + d.weight + ' lb' : '');
  const title = (el) => el.firstChild.textContent.trim();
  // The names of the moves on a card, warm-up groups aside.
  const members = (card) => (card.querySelector('.ss-move') ? $$('.ss-move-name', card) : [card.querySelector('.card-name')]).map(title);
  const isDone = (card) => card.classList.contains('is-done');
  const load = (m, key) => (m.loads || {})[key] || 0;
  const always = (m) => m.enjoyment === 6;
  const REGIONS = { shins: 'shin', knee: 'knee', foot: 'foot', back: 'lumbar', wrist: 'wrist' };
  // The most a move may load each region with this dial.
  const dialCaps = (dial, level) => (level === 'good' ? {} : Object.assign({ [REGIONS[dial]]: level === 'skip' ? 0 : 1 }, dial === 'wrist' ? { elbow: 1 } : {}));
  // Which rules today's plan breaks. They are written out here, not asked of the app, so that a slip there shows.
  // What is completed stays whatever the rules say. `size`: also hold the cards on screen against the number of
  // moves; only with nothing started, as work under way may cost a card more.
  const broken = (build, size) => {
    const st = state();
    const errs = [];
    const r = st.readiness;
    const caps = Object.keys(REGIONS).map((dial) => dialCaps(dial, r[dial]));
    const over = (m) => caps.some((c) => Object.keys(c).some((key) => load(m, key) > c[key]));
    const done = (tab, block, key) => kept(tab).some((e) => e.block === block && e.key === key);
    const prep = (tab, block, moves) => moves.forEach((m) => {
      if (over(m) && !done(tab, block, block === 'warmup' ? 'warmup:' + m.group : m.name)) errs.push(tab + ': the ' + block + ' has "' + m.name + '", which a dial keeps out');
    });
    const of = (key) => [].concat(...build.blocks.filter((bl) => bl.key === key).map((bl) => bl.exercises));
    prep('gym', 'warmup', of('warmup'));
    prep('gym', 'cooldown', of('cooldown'));
    // What is off is in no warm-up, and core activation in none before core work. The wrists are in before a move on the hands.
    const main = [].concat(...['floor', 'weights', 'machines'].map(of));
    const wrists = st.routine.blocks.warmupModules.find((m) => m.id === 'wrists' && !m.disabled && m.moves.some((mv) => !over(mv)));
    const hands = main.find((m) => load(m, 'wrist') >= 2);
    if (wrists && hands && !of('warmup').some((x) => x.group === wrists.name)) errs.push('no "' + wrists.name + '" in the warm-up before "' + hands.name + '"');
    const core = main.some((m) => m.muscle === 'core' || /^(trunk-(flexion|anti-)|gymnastics-shape)/.test(m.family || ''));
    st.routine.blocks.warmupModules.filter((m) => m.disabled || (core && m.id === 'core-activate')).forEach((m) => {
      if (of('warmup').some((x) => x.group === m.name) && !done('gym', 'warmup', 'warmup:' + m.name)) errs.push('the warm-up has "' + m.name + '", which is off or not for a day with core work');
    });
    prep('daily', 'warmup', buildWarmup(st, 'daily'));
    prep('daily', 'daily', buildDaily(st));
    prep('daily', 'cooldown', buildCooldown(st, 'daily'));
    // A module that shows some of its moves in turn shows as many as the dials allow; the wind-down is there but on Short.
    const turns = (tab, moves, mode) => st.routine.blocks.cooldownModules.filter((m) => m.pick).forEach((m) => {
      const shown = moves.filter((x) => x.group === m.name).length;
      const most = Math.min(m.pick, m.moves.filter((x) => !over(x)).length);
      if (shown < most && (shown || (tab === 'gym' && m.role === 'downshift' && mode !== 'short'))) errs.push(tab + ': the cool-down shows ' + shown + ' of "' + m.name + '", ' + most + ' would do');
    });
    turns('gym', of('cooldown'), st.settings.cooldownMode);
    turns('daily', buildCooldown(st, 'daily'));

    const names = main.map((m) => m.name);
    const twice = names.filter((n, i) => names.indexOf(n) !== i);
    if (twice.length) errs.push('the session has "' + twice + '" twice');
    const goals = st.routine.goals.filter((g) => g.kind === 'training');
    const why = (m) => {
      if (m.disabled) return 'is off';
      if (over(m)) return 'a dial keeps out';
      if (!st.settings.atGym && (m.tags || []).includes('gym-only')) return 'needs the gym';
      if ((m.tags || []).some((t) => st.settings.tagPriority[t] === 1 && t !== 'gym-only')) return 'has a tag to avoid';
      if (!always(m) && !goals.some((g) => g.weight * ((m.goalScores || {})[g.id] || 0) > 0)) return 'serves no goal';
      return '';
    };
    const free = (m) => done('gym', 'main', m.name) || m.tweaked;
    const chosen = (m) => m.tweaked && /^(has a tag|serves)/.test(why(m));   // the Coach may add these for today
    main.filter((m) => !done('gym', 'main', m.name) && !chosen(m) && why(m)).forEach((m) => errs.push('the session has "' + m.name + '", which ' + why(m)));

    // [what, what a move adds to it, the most of it, whether a dial lowered that most today]
    const easy = (cond, low, most) => [cond ? Math.min(low, most) : most, cond];
    const classes = { 0: 4, 1: 3 }[st.settings.weeklyClasses];
    const limits = [
      ['impact', (m) => load(m, 'impact'), classes, false],
      ['tiring moves', (m) => +(m.fatigue >= 4), 2, false],
      ['moves on the arms', (m) => +(load(m, 'wrist') >= 2 || load(m, 'elbow') >= 2)].concat(easy(r.wrist !== 'good', 1, 2)),
      ['moves that load the back', (m) => +(load(m, 'lumbar') >= 2)].concat(easy(r.back !== 'good', 1, 3))
    ].concat(st.routine.families.map((f) => ['moves of ' + f.name, (m) => +(m.family === f.id), f.maxPerSession || 1, false]));
    const sum = (l) => main.reduce((n, m) => n + l[1](m), 0);
    limits.forEach((l) => {
      const late = main.filter((m) => l[1](m) && !free(m) && !(always(m) && !l[3]));
      if (sum(l) > l[2] && late.length) errs.push('the session has ' + sum(l) + ' ' + l[0] + ', at most ' + l[2] + ' is allowed: ' + late.map((m) => m.name));
    });
    const left = st.routine.blocks.moves.filter((m) => !names.includes(m.name) && !why(m));
    const missed = left.filter((m) => always(m) && !limits.some((l) => l[3] && l[1](m)));
    if (missed.length && !st.sessionTweaks) errs.push('the session leaves out an Always move: ' + missed.map((m) => m.name));
    if (!size) return errs;

    const long = (list) => $$('.card').map((card) => card.querySelectorAll('.ss-move').length / 2 ||
      +list.includes(title(card.querySelector('.card-name')))).reduce((a, b) => a + b, 0);
    const cards = long(names);
    const want = st.settings.moves;
    if (cards > want && !main.every(always)) errs.push('the session is ' + cards + ' moves long, the slider says ' + want);
    const fits = left.filter((m) => limits.every((l) => !l[1](m) || sum(l) + l[1](m) <= l[2]));
    if (cards <= want - 1 && fits.length) errs.push('the session is ' + cards + ' moves long, the slider says ' + want + ' and there was room for ' + fits.map((m) => m.name));
    return errs;
  };
  // The names of the moves on screen.
  const drawn = () => [].concat(...$$('.card').map((card) => {
    const lines = $$('.wu-move', card).map((li) => li.textContent.split(' — ')[0]);
    return lines.length ? lines : members(card);
  }));
  const press = (sel) => {
    if (!$(sel)) tap('[data-action="toggle-adjust"]');
    tap(sel);
  };
  // Tap a gauge of the check-in until it stands at this level. What is wrong with the way it then looks?
  const turn = (dial, level) => {
    const gauge = () => $('.gauge[data-region="' + dial + '"]');
    for (let i = 0; i < 3 && state().readiness[dial] !== level; i++) gauge().click();
    const full = { good: 2, light: 1, skip: 0 }[level];
    const shown = gauge().querySelectorAll('.on').length;
    return state().readiness[dial] !== level ? ['three taps on ' + dial + ' never set it to ' + level]
      : shown !== full ? [dial + ' at ' + level + ' shows ' + shown + ' full bars, not ' + full] : [];
  };
  // All dials back as they are on a new day, by hand.
  const allGood = () => [].concat(...Object.keys(REGIONS).map((dial) => turn(dial, 'good')));
  // Hand the app a file, as the Import button does. It reads the file after this returns.
  const pick = (text) => {
    const files = new DataTransfer();
    files.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    const input = $('[data-action="import"]');
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return input.value ? ['the file stays picked: picking it again would do nothing'] : [];
  };
  const soon = async (ok) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((go) => setTimeout(go, 50)); return ok(); };
  // What is wrong with the completed cards on screen: each must show the dose it was done at.
  const misdrawn = () => {
    const errs = [];
    const look = (name, text, dose) => {
      const want = dose && fmt(dose);
      if (!want || text.indexOf(want) !== 0 || !/^( \((\d+(\.\d+)?\/side|empty bar)\))?($|,| next time | modified)/.test(text.slice(want.length))) {
        errs.push('completed "' + name + '" shows "' + text + '", done at ' + (want || 'no recorded dose'));
      }
    };
    const all = kept('gym').concat(kept('daily'));
    document.querySelectorAll('.card.is-done').forEach((card) => {
      const name = title(card.querySelector('.card-name'));
      const lines = card.querySelectorAll('.wu-move');
      if (lines.length) {
        const e = kept(state().view === 'daily' ? 'daily' : 'gym').find((x) => x.key === 'warmup:' + name);
        lines.forEach((li, i) => look(e.moves[i].name, li.textContent.slice((e.moves[i].name + ' — ').length), e.moves[i].doneDose));
        return;
      }
      const rows = card.querySelectorAll('.ss-move');
      (rows.length ? Array.from(rows) : [card]).forEach((row) => {
        const move = rows.length ? title(row.querySelector('.ss-move-name')) : name;
        look(move, row.querySelector('.ss-move-dose, .dose').textContent, (all.find((x) => x.key === move) || {}).dose);
      });
      if (card.querySelector('.set-dot:not(.filled)')) errs.push('completed "' + name + '" has an unfilled set');
    });
    return errs;
  };
  // What is wrong with the goal tags on screen (v4.13).
  const mistagged = () => {
    const errs = [];
    const goals = state().routine.goals;
    const pool = state().routine.blocks.moves.concat(kept('gym').reduce((all, e) => all.concat(e.moves), []));
    const look = (names, chips) => {
      const moves = names.map((n) => pool.find((m) => m.name === n && m.goalScores)).filter(Boolean);
      const shown = Array.from(chips ? chips.querySelectorAll('.tag, .chip:not(.tweak-chip)') : []).map((el) => el.textContent);
      const off = goals.find((g) => g.kind === 'training' && !(g.weight > 0) && shown.some((t) => t.indexOf(g.name) === 0));
      if (off) errs.push('"' + names + '" has a tag of "' + off.name + '", which is at weight 0');
      if (!moves.length) return;                       // warm-up, cool-down and daily moves have no scores
      const want = goals.filter((g) => g.kind === 'training').map((g) => [g.name,
        moves.reduce((sum, m) => sum + g.weight * (m.goalScores[g.id] || 0), 0) / moves.length])
        .filter((w) => w[1] > 0).map((w) => w[0] + ' ' + Math.max(1, Math.round(w[1])));
      const got = shown.filter((t) => / \d+$/.test(t));
      if (!same(want.sort(), got.slice().sort())) errs.push('"' + names + '" has the tags ' + got + ', not ' + want);
      const pulls = got.map((t) => +/\d+$/.exec(t)[0]);
      if (pulls.some((n, i) => i && n > pulls[i - 1])) errs.push('"' + names + '" has its tags out of order: ' + got);
    };
    document.querySelectorAll('.card').forEach((card) => {
      look(members(card), card.querySelector('.card-body .chips'));
      card.querySelectorAll('.ss-prog-move').forEach((el) => look([title(el.querySelector('.ss-prog-name'))], el.querySelector('.chips')));
    });
    return errs;
  };
  // The sets each move on screen shows as done. A superset's round is a set of each member, up to its own.
  const setsShown = () => {
    const shown = {};
    document.querySelectorAll('.card').forEach((card) => {
      if (!card.querySelector('.set-dot')) return;
      const filled = card.querySelectorAll('.set-dot.filled').length;
      const rows = card.querySelectorAll('.ss-move');
      if (!rows.length) shown[title(card.querySelector('.card-name'))] = filled;
      rows.forEach((row) => {
        shown[title(row.querySelector('.ss-move-name'))] = Math.min(filled, parseInt(row.querySelector('.ss-move-dose').textContent, 10));
      });
    });
    return shown;
  };
  window.__smoke = {
    ready: () => !!$('#tabs [data-action="tab"], .init-error'),
    state: () => JSON.stringify(sorted(state())),
    snap() {
      const unsaved = [];
      if (localStorage.getItem(STORE) !== JSON.stringify(state())) unsaved.push('what is stored is not what the app shows');
      const restart = copy(normalizeState(copy(state())));
      Object.keys(restart).filter((k) => JSON.stringify(restart[k]) !== JSON.stringify(state()[k]))
        .forEach((k) => unsaved.push('a restart would change what is stored under ' + k));
      if (saves > 1) unsaved.push('one tick saved ' + saves + ' times');
      saves = 0;
      const plan = { warmup: [], main: [], cooldown: [] };
      const build = session();
      build.blocks.forEach((bl) => {
        const names = bl.exercises.map((ex) => ex.name);
        plan[plan[bl.key] ? bl.key : 'main'].push(...names);
      });
      return { failed: !!$('.init-error'), done: state().doneToday, plan, wrong: misdrawn().concat(mistagged(), broken(build), unsaved), sets: setsShown(),
        supersets: Object.keys(state().checks).filter((k) => k.indexOf('superset:') === 0) };
    },
    // On the state of a first start: each control that keeps moves out, by its own button. Afterwards all is as it was.
    async controls() {
      const errs = [];
      const was = JSON.stringify(state());
      const b = state().routine.blocks;
      const all = b.moves.concat(...['warmupModules', 'cooldownModules', 'dailyModules'].map((k) => [].concat(...b[k].map((m) => m.moves))));
      const seen = () => [].concat(...['daily', 'today'].map((view) => { tab(view); return drawn(); })).map((n) => all.find((m) => m.name === n));
      Object.assign(state().settings, { moves: 15, weeklyClasses: 0, warmupMode: 'long', cooldownMode: 'long', dailyMode: 'long' });
      const before = seen();
      const tries = [];
      Object.keys(REGIONS).forEach((dial) => ['light', 'skip'].forEach((level) =>
        tries.push([dial + ' at ' + level, dialCaps(dial, level), () => turn(dial, level)])));
      tries.forEach(([button, caps, set]) => {
        errs.push(...allGood(), ...set());
        const now = seen();
        Object.keys(caps).forEach((key) => {
          const over = (moves) => moves.filter((m) => load(m, key) > caps[key]).map((m) => m.name);
          if (!over(before).length) errs.push('no move loads the ' + key + ' over ' + caps[key] + ', so ' + button + ' was not tried');
          if (over(now).length) errs.push('with ' + button + ' there is still ' + over(now));
        });
      });
      errs.push(...allGood());
      if (!same(seen(), before)) errs.push('with all dials back at good the session is not what it was');
      const gymOnly = () => seen().filter((m) => (m.tags || []).includes('gym-only')).length;
      if (!gymOnly()) errs.push('no move needs the gym, so At home was not tried');
      const there = seen();
      const extra = b.moves.find((m) => (m.tags || []).includes('gym-only') && !there.includes(m));
      state().sessionTweaks = { session: state().session, drops: [], adds: [extra.name], doses: {} };
      if (!seen().includes(extra)) errs.push('the move the Coach added for today is not in the session');
      this.flipGym();
      if (gymOnly()) errs.push('At home there is still a move that needs the gym');
      this.flipGym();
      const off = seen().find((m) => b.moves.includes(m));
      tab('moves');
      $('[data-action="mv-toggle"][data-idx="' + renderedMoves.indexOf(off) + '"]').click();
      if (seen().includes(off)) errs.push('"' + off.name + '" is off and still in the session');
      // A warm-up card is switched off on the Moves tab, and on again.
      const at = b.warmupModules.findIndex((m) => m.id === 'shoulders');
      const shoulders = () => session().blocks[0].exercises.some((ex) => ex.group === b.warmupModules[at].name);
      const flips = [shoulders()].concat([1, 2].map(() => { tab('moves'); tap('[data-action="wu-toggle"][data-i="' + at + '"]'); return shoulders(); }));
      if (!same(flips, [true, false, true])) errs.push('a warm-up card at first, switched off and on again is there: ' + flips);
      tab('today');

      // The rest clock, on the first card with more than one set.
      const card = () => $$('.card').find((el) => el.querySelectorAll('.set-dot').length > 1);
      const clock = () => (card().querySelector('.rest-clock') || {}).textContent || 'none';
      const dots = card().querySelectorAll('.set-dot').length;
      card().querySelector('.set-dot').click();
      if (!/^Rest 0:0\d \/ [1-9]:\d\d$/.test(clock())) errs.push('after a first set the rest clock says ' + clock());
      const now = Date.now;
      Date.now = () => now() - 3600000;        // the phone's clock set back an hour: the rest goes on
      if (!await soon(() => /^Rest 0:0[2-9]/.test(clock()))) errs.push('with the phone\'s clock set back the rest clock stays at ' + clock());
      Date.now = now;
      const el = $('.rest-clock');
      if (el) el.dataset.started -= el.dataset.target * 1000;
      if (!await soon(() => /^Go /.test(clock()))) errs.push('with the rest over, the clock says ' + clock());
      for (let i = 1; i < dots; i++) card().querySelectorAll('.set-dot')[i].click();
      if ($('.rest-clock') || !isDone(card())) errs.push('after the last set the rest clock runs on, or the card is not done');

      // On what is still to do: a set taken back, a superset ticked, a superset that loses a move.
      state().autoSuperset = true;
      tab('today');
      const resting = () => $$('.rest-clock').map((c) => [].concat(...$$('.ss-move-name, .card-name', c.closest('.card'))
        .filter((n) => !n.querySelector('.ss-label')).map(title)).join(' + ')).join(', ');
      const open = (kind) => $$('.card' + kind + ':not(.is-done)').find((c) => c.querySelectorAll('.set-dot:not(.filled)').length > 1);
      const dot = (kind) => open(kind).querySelector('.set-dot').click();
      ['.ss-card', ':not(.ss-card)'].forEach((kind) => {
        dot(kind);
        if (!resting()) errs.push('a set on ' + kind + ' starts no rest clock');
        dot(kind);
        if (resting()) errs.push('a set taken back leaves the rest clock running on ' + resting());
      });
      dot(':not(.ss-card)');
      const alone = resting();
      open('.ss-card').querySelector('.check').click();
      if (!alone || resting() !== alone) errs.push('a superset ticked while ' + alone + ' rests: the clock is on ' + (resting() || 'no card'));
      dot('.ss-card');
      const group = resting().split(' + ');
      b.moves.find((m) => m.name === group[0]).disabled = true;
      tab('today');
      if (group.length < 2 || !resting() || resting().includes(group[0])) errs.push('the superset ' + group.join(' + ') + ' lost its first move: the rest clock is on ' + (resting() || 'no card'));
      this.back(was);
      return errs;
    },
    // What the Coach is told of today and of the days before: with nothing done yet, then with one card done and one begun.
    coachTold() {
      const errs = [];
      const st = state();
      const was = JSON.stringify(st);
      const told = (text, what) => { if (!coachSystemPrompt().includes(text)) errs.push('the Coach is not told ' + what + ': "' + text + '"'); };
      const move = st.routine.blocks.moves[0];
      move.was = ['smoke before'];
      st.intensity[move.name] = { level: 999 };
      st.routine.blocks.dailyModules[0].id = 'smoke-id';
      st.log = [{ session: 1, day: 'A', date: new Date().toISOString(), calendarDay: shiftDayKey(st.dayStamp, -3), exercises: [{ name: 'smoke before', done: true }] }];
      tab('today');
      const steps = progressionLadder(move).length;
      told(move.name + ': step ' + steps + ' of ' + steps, 'the step of a move whose ladder got shorter');
      told('1/1 done - ' + move.name, 'a move done before by the name it has now');
      told('"smoke-id" (', 'the Daily modules as they are');
      told('counts as half', 'why a session can list more moves than the slider says');
      const lengths = deepClone(st.settings);
      Object.assign(st.settings, { warmupMode: 'short', cooldownMode: 'long', dailyMode: 'standard' });
      told('Warm-up short, Cool-down long, Daily tab standard', 'how long the blocks are set to be');
      st.settings = lengths;
      told('(3 days, incl. today so far)', 'that nothing is done today either');
      tap('[data-action="check"]');
      $$('.card:not(.is-done)').find((el) => el.querySelectorAll('.set-dot').length > 1).querySelector('.set-dot').click();
      told(') [done]', 'what is done today');
      told(') [1 of ', 'of a move under way');
      told('(2 days)', 'that today is no rest day');
      // The same day, at home and with a dial set, once it is over (v4.14.6).
      st.log[0].note = 'Auto-completed (new day)';
      st.log[0].calendarDay = shiftDayKey(st.dayStamp, -4);
      st.dayStamp = shiftDayKey(st.dayStamp, -1);
      st.readiness.wrist = 'light';
      st.settings.atGym = false;
      buildSession(st).blocks.concat({ exercises: buildDaily(st) }).forEach((b) => b.exercises.forEach((ex) => { st.checks[ex.name] = true; }));
      tab('today');
      told(') [wrist light, at home]: ', 'that a session was made another one on purpose');
      told('Daily tab (' + lengthMode(st.settings, 'dailyMode') + ') [wrist light]: ', 'the same of a Daily day');
      // Each tool it is told of or offered is one that applyCoachTool knows.
      const tools = COACH_TOOLS.map((t) => t.name);
      (coachSystemPrompt().match(/\b(add|update|delete|set|tweak)_[a-z_]*[a-z]\b(?!_)/g) || []).filter((n) => !tools.includes(n))
        .forEach((n) => errs.push('the Coach is told of a tool it does not have: ' + n));
      tools.filter((n) => applyCoachTool(n, { block: 'daily' }, coachTrialBase()).error === n + ': unknown tool')
        .forEach((n) => errs.push('the Coach is offered a tool that does nothing: ' + n));
      // What it says is on the screen is there, on one tab or another, with all opened that opens.
      this.back(was);
      Object.assign(ui, { adjustOpen: true, openMoves: new Set(state().routine.blocks.moves.map((m) => m.name)), openSettings: new Set(['coach', 'data', 'history', 'editor']) });
      coachDoes([['tweak_today_remove', { name: toDo()[0].name }]]);
      const seen = ['today', 'daily', 'moves', 'coach', 'settings'].map((view) => {
        tab(view);
        if (view === 'today') {
          const cards = $$('[data-action="expand"]').length;
          for (let i = 0; i < cards; i++) if (!document.body.innerText.includes('Harder')) $$('[data-action="expand"]')[i].click();
        }
        return document.body.innerText;
      }).join('\n').toLowerCase();
      COACH_SCREEN.join('\n').match(/"[^"]+"/g).filter((label) => !seen.includes(label.slice(1, -1).toLowerCase()))
        .forEach((label) => errs.push('the Coach tells of ' + label + ', which is nowhere on the screen'));
      ui.adjustOpen = false;
      [ui.openMoves, ui.openSettings, ui.expanded].forEach((s) => s.clear());
      if (coachSystemPrompt().includes('Auto-completed')) errs.push('the Coach reads "Auto-completed" as a note of his');
      this.back(was);
      return errs;
    },
    // On the screen as it is set now, with a long word in a move's name: is anything wider than what it stands in?
    fits() {
      const errs = [];
      const was = JSON.stringify(state());
      state().routine.blocks.moves[0].name = 'Hyperextensions (back bench)';
      ui.adjustOpen = ui.newMove.open = true;
      ui.openMoves = new Set(state().routine.blocks.moves.map((m) => m.name));
      ['today', 'daily', 'moves', 'coach', 'settings'].forEach((view) => {
        tab(view);
        const out = [document.scrollingElement].concat(...document.querySelectorAll('.card, .panel, .adjust-panel, .mv-row'))
          .filter((el) => el.scrollWidth > el.clientWidth + 1).pop();
        if (out) errs.push('the ' + view + ' tab is too wide for a small phone: ' + out.innerText.slice(0, 40).replace(/\s+/g, ' ') + ' (' + out.scrollWidth + ' in ' + out.clientWidth + ')');
      });
      const high = $('.tab').clientHeight;
      if (high < 44) errs.push('a phone with a bar of its own at the bottom leaves the tabs ' + high + ' px');
      ui.adjustOpen = ui.newMove.open = false;
      ui.openMoves.clear();
      this.back(was);
      return errs;
    },
    // The way back to Home: on every tab, and asked about when a question to the Coach is half typed.
    homeWay() {
      const errs = [];
      const link = () => $('#app-header .home-btn');
      const look = (where) => {
        const box = link() && link().getBoundingClientRect();
        if (!box || link().href !== 'http://localhost:8780/' || box.width < 44 || box.height < 44) errs.push('no Home button to press on ' + where);
      };
      ['today', 'daily', 'moves', 'settings', 'coach'].forEach((view) => { tab(view); look(view); });
      const real = window.confirm;
      let asked = 0;
      window.confirm = () => { asked++; return false; };
      // Does a press leave? It is stopped here either way.
      const leaves = () => {
        let left;
        const stop = (e) => { left = !e.defaultPrevented; e.preventDefault(); };
        window.addEventListener('click', stop, { once: true });
        link().click();
        return left;
      };
      if (!leaves() || asked) errs.push('Home asks something with nothing to lose');
      ui.coach.draft = 'half a question';
      if (leaves() || asked !== 1) errs.push('Home leaves a half-typed question without asking');
      ui.coach.draft = '';
      window.confirm = real;
      tab('today');
      return errs;
    },
    // Off to other tabs and back.
    places() {
      const errs = [];
      ui.scroll = {};
      [['today', 0, 900], ['daily', 0, 300], ['coach', 0, 0], ['today', 900, 900], ['settings', 0, 200], ['daily', 300, 0]].forEach(([view, at, to]) => {
        tab(view);
        if (Math.abs(scrollY - at) > 1) errs.push('the ' + view + ' tab opened ' + Math.round(scrollY) + ' px down, not ' + at);
        scrollTo(0, to);
      });
      tab('today');
      return errs;
    },
    back(was) {
      Object.assign(state(), JSON.parse(was));
      tab('today');
    },
    // Random mixes of all that shapes a session, with nothing done yet.
    mixes(seed) {
      const was = JSON.stringify(state());
      let r = seed + 1;
      const rnd = (n) => { r = r * 48271 % 2147483647; return r % n; };
      for (let i = 0; i < 150; i++) {
        const st = Object.assign(state(), JSON.parse(was));
        const hearts = [0, 12, 4][rnd(3)];                  // no Always moves, a few, or more than fit
        const dials = rnd(2) ? ['good'] : ['good', 'good', 'light', 'skip'];
        st.session = 1 + rnd(8);
        st.autoSuperset = rnd(4) > 0;
        Object.assign(st.settings, { moves: 3 + rnd(13), weeklyClasses: rnd(2), atGym: rnd(3) > 0, tagPriority: { smoke: 1 + rnd(5) } });
        st.routine.tags.push({ id: 'smoke', name: 'smoke' });
        st.routine.goals.filter((g) => g.kind === 'training').forEach((g) => { if (!rnd(4)) g.weight = rnd(11); });
        st.routine.blocks.moves.forEach((m) => {
          if (!rnd(10)) m.disabled = true;
          if (hearts && !rnd(hearts)) m.enjoyment = 6;
          if (!rnd(5)) m.fatigue = 4;
          if (!rnd(8)) m.tags = (m.tags || []).concat('smoke');
        });
        Object.keys(REGIONS).forEach((dial) => { st.readiness[dial] = dials[rnd(dials.length)]; });
        tab('today');
        const errs = broken(session(), true);
        if (errs.length) return errs.concat('(mix ' + i + ': ' + JSON.stringify([Object.assign({}, st.settings, { coachProfile: undefined }), st.readiness, st.session]) + ')');
      }
      this.back(was);
      return [];
    },
    // One click, chosen by three random numbers. A third of the time a completion tick, mostly of
    // a card not yet ticked, so completed work piles up as it does in use. Otherwise a random control
    // of a random kind, so a tab with 200 buttons of one kind can't trap the run.
    click(a, b, c) {
      const els = $$('[data-action]')
        .filter((el) => !SKIP.test(el.dataset.action) && !el.disabled);
      let pool = [];
      if (a < 0.35) {
        pool = els.filter((el) => el.dataset.action === 'check');
        const unticked = pool.filter((el) => !el.checked);
        if (unticked.length && b < 0.85) pool = unticked;
      }
      if (!pool.length) {
        const kinds = Array.from(new Set(els.map((el) => el.dataset.action)));
        pool = els.filter((el) => el.dataset.action === kinds[Math.floor(b * kinds.length)]);
      }
      const el = pool[Math.floor(c * pool.length)];
      const d = el.dataset;
      let what = state().view + ': ' + d.action + ' ' + JSON.stringify(Object.assign({}, d, { action: undefined }));
      if (el.type === 'range') {
        what += ' = ' + slide(el, +el.min + Math.round(((c * pool.length) % 1) * (el.max - el.min)));
      } else {
        const real = Storage.prototype.setItem;
        saves = 0;
        Storage.prototype.setItem = function (...args) { saves++; return real.apply(this, args); };
        el.click();
        Storage.prototype.setItem = real;
        if (!['check', 'set-done', 'round-done'].includes(d.action)) saves = 0;   // a change of the plan may take two
      }
      return what;
    },
    // The day's first clicks: one set or round on every other Gym card, so that the random clicks that
    // follow change the plan of a session under way.
    startSession() {
      tab('today');
      const firstDots = () => document.querySelectorAll('.set-dot[data-round="0"], .set-dot[data-set="0"]');
      for (let i = 0; i < firstDots().length; i += 2) firstDots()[i].click();
    },
    // The click that regroups supersets most often; random clicks alone reach one in half the runs.
    flipGym() {
      const button = () => $('[data-action="toggle-at-gym"]');
      if (!button()) tap('[data-action="toggle-adjust"]');
      button().click();
      return 'today: toggle-at-gym (start of the day)';
    },
    // The day's last clicks: ▲ on every completed Gym card that has a ladder. The log must keep the
    // dose that was done (v4.11.1), and the card must show the step (v4.12); random clicks alone
    // reach this in only half the runs.
    stepDone() {
      const press = (el) => { if (el) el.click(); return !!el; };
      const card = (i) => $$('.card.is-done')
        .filter((el) => el.querySelector('[data-action="expand"]'))[i];
      const doses = (i) => $$('.dose, .ss-move-dose, .wu-move', card(i)).map((el) => el.textContent).join('; ');
      tab('today');
      let steps = 0;
      const errs = [];
      for (let i = 0; card(i); i++) {
        if (!card(i).querySelector('[data-action="prog"]')) press(card(i).querySelector('[data-action="expand"]'));
        const was = doses(i);
        if (!press(card(i).querySelector('[data-action="prog"][data-dir="1"]:not([disabled])'))) continue;
        steps++;
        if (doses(i) === was) errs.push('▲ on a completed card changed nothing on it: ' + was);
      }
      // One superset and one single card go all the way up and back: only high on a ladder does a
      // step add sets, and the card must go on drawing the ones that were done.
      ['.ss-move-dose', '.dose'].forEach((kind) => {
        let i = 0;
        const btn = (dir) => card(i).querySelector('[data-action="prog"][data-dir="' + dir + '"]');
        while (card(i) && !(btn(1) && /^[^@]+$/.test((card(i).querySelector(kind) || {}).textContent || '@'))) i++;
        if (!card(i)) return;
        let up = 0;
        while (press(btn(1).disabled ? null : btn(1))) up++;
        errs.push.apply(errs, misdrawn());
        while (up--) btn(-1).click();
      });
      return { steps: steps, errs: errs };
    },
    // What a new day must leave alone; the logs up to the lengths given.
    stays: (log, dailyLog) => sorted({ routine: state().routine, settings: state().settings, 'ladder steps': state().intensity,
      log: state().log.slice(0, log), 'daily log': (state().dailyLog || []).slice(0, dailyLog) }),
    // Pretend the stored day is long past. What must be logged is kept for dayEnded.
    midnight() {
      this.night = { gym: kept('gym').filter((e) => e.dose), daily: kept('daily'),
        log: state().log.length, dailyLog: (state().dailyLog || []).length, session: state().session, stays: this.stays() };
      state().dayStamp = '2000-01-01';
    },
    tab,
    // The app must have logged the day and started a new one.
    dayEnded() {
      const gym = this.night.gym;
      const st = state();
      const errs = [];
      const logged = st.log.length - this.night.log;
      // With a gym session logged, a card both tabs show is of that session.
      const daily = this.night.daily.filter((e) => !logged || !st.log[st.log.length - 1].exercises.some((x) => x.name === e.key.replace(/^warmup:/, '')));
      const look = (entry, e, where) => {
        const got = entry.exercises.find((x) => x.name === e.key.replace(/^warmup:/, ''));
        if (!got || !got.done || !same(got.dose, e.dose)) {
          errs.push(where + ' log has ' + JSON.stringify(got) + ' for "' + e.key + '", completed at ' + JSON.stringify(e.dose));
        }
      };
      const loggedDaily = (st.dailyLog || []).length - this.night.dailyLog;
      if (gym.some((e) => e.block === 'main') && logged !== 1) errs.push('main moves were completed but ' + logged + ' sessions were logged');
      if (logged === 1) gym.forEach((e) => look(st.log[st.log.length - 1], e, 'gym'));
      if (loggedDaily !== (daily.length ? 1 : 0)) errs.push(daily.length + ' cards of the Daily tab alone were completed and ' + loggedDaily + ' daily entries were logged');
      if (loggedDaily === 1) daily.forEach((e) => look(st.dailyLog[st.dailyLog.length - 1], e, 'daily'));
      const now = this.stays(this.night.log, this.night.dailyLog);
      Object.keys(now).filter((k) => !same(now[k], this.night.stays[k])).forEach((k) => errs.push('the new day changed the ' + k));
      if (Object.keys(st.readiness).some((k) => st.readiness[k] !== 'good')) errs.push('the new day kept a readiness dial');
      if (st.session !== this.night.session + logged) errs.push(logged + ' sessions were logged and the count went from ' + this.night.session + ' to ' + st.session);
      if (Object.keys(st.checks).length || kept('gym').length || kept('daily').length) errs.push('the new day did not start clean');
      return { errs: errs, doses: (logged === 1 ? gym.length : 0) + (loggedDaily === 1 ? daily.length : 0) };
    },
    // With a dial set that changes today's session, look ahead one session, then do all of today's.
    lookAhead() {
      tab('today');
      allGood();
      const was = this.names(session());
      turn('knee', 'skip');
      turn('foot', 'skip');
      if (this.names(session()) === was) return ['knee and foot at skip changed nothing, so the look ahead was not tried'];
      this.ahead = this.names(buildFutureSession(state(), 1));
      session().blocks.forEach((bl) => bl.exercises.forEach((ex) => {
        state().checks[bl.key === 'warmup' ? 'warmup:' + ex.group : ex.name] = true;
      }));
      tab('today');
      return [];
    },
    // The clock goes back over midnight (a flight west), so the stored day is tomorrow: the session goes on.
    flownWest() {
      const day = state().dayStamp;
      const look = () => sorted({ checks: state().checks, sets: state().setsDone, log: state().log, session: state().session, dials: state().readiness });
      const was = look();
      state().dayStamp = '2999-01-01';
      tab('today');
      const now = look();
      return Object.keys(now).filter((k) => !same(now[k], was[k])).map((k) => 'a clock set back over midnight changed the ' + k)
        .concat(state().dayStamp === day ? [] : ['after a clock set back the day is ' + state().dayStamp]);
    },
    // A day without gym work: a block folded and a look ahead left open are of that day, not of the next.
    restDay() {
      tab('today');
      press('[data-action="toggle-block"]');
      const folded = $('.block.is-collapsed');            // looked at here: the look ahead may not have that block
      press('[data-action="next-day"]');
      const set = folded && $('#view.is-preview');
      const log = state().log.length;
      state().dayStamp = '2000-01-01';
      document.dispatchEvent(new Event('visibilitychange'));
      return (set ? [] : ['no block folded or no look ahead opened, so the day after a rest day was not tried'])
        .concat(state().log.length === log ? [] : ['a rest day was logged as a session'])
        .concat($('.block.is-collapsed') ? ['the day after a rest day has a block folded'] : [])
        .concat($('#view.is-preview') ? ['the day after a rest day opens on a look ahead'] : []);
    },
    names: (session) => session.blocks.map((bl) => bl.key + ': ' + bl.exercises.map((ex) => ex.name).join(', ')).join('\n'),
    lookedRight() {
      const came = this.names(session());
      return came === this.ahead ? [] : ['the look ahead showed\n' + this.ahead + '\nand what came is\n' + came];
    },
    // The banner that offers fewer moves, each time after two sessions with the first `n` main moves done.
    fewerMoves() {
      const errs = [];
      const offer = () => $('.suggest-lower [data-action="suggest-apply"]');
      const two = (n, coach) => {
        for (let i = 0; i < 2; i++) {
          const main = mainMoves().map((ex) => ex.name);
          if (coach) state().sessionTweaks = { session: state().session, drops: main.slice(-1), adds: [], doses: {} };
          main.slice(0, n).forEach((name) => { state().checks[name] = true; });
          tab('today');
          this.midnight();
          tab('today');
        }
        const all = state().log[state().log.length - 1].exercises;
        if (all.filter((ex) => ex.done).length / all.length >= 0.6) errs.push('too much was done to try the offer of fewer moves');
      };
      Object.assign(state().settings, { moves: 6, warmupMode: 'long', cooldownMode: 'long' });
      state().dismissed = {};
      two(99);
      if (offer()) errs.push('fewer moves are offered though every main move was done');
      two(1, true);
      if (offer()) errs.push('fewer moves are offered for sessions the Coach had changed');
      two(1);
      if (!offer()) return errs.concat('fewer moves are not offered after two sessions left undone');
      tap('.suggest-lower [data-action="suggest-dismiss"]');
      if (offer() || state().settings.moves !== 6) errs.push('Dismiss does not just take the offer of fewer moves away');
      state().dismissed = {};
      tab('today');
      offer().click();
      if (offer() || state().settings.moves !== 5) errs.push('fewer moves are offered again right after a tap on it');
      return errs;
    },
    // A question that gets no answer, twice over, and then one that comes while he fills in a form.
    async coachTyping() {
      const errs = [];
      const Q = 'smoke question';
      const box = () => $('#coach-input').value;
      const answers = [null, { status: 'incomplete', output: [] }, { status: 'completed', output: [says('Fine.')] }];
      const asked = [];
      const end = openAI((body) => {
        asked.push(body.input.length);
        if (body.store !== false) errs.push('OpenAI is not told to keep nothing of a question');
        if (!body.tools.length || body.tools.some((t) => t.strict !== false)) errs.push('OpenAI may make a tool of the Coach strict, and its patch empty');
        const answer = answers.shift();
        if (!answer) throw new TypeError('Failed to fetch');
        return answer;
      });
      tab('coach');
      type('#coach-input', Q);
      tab('today');
      tab('coach');
      if (box() !== Q) errs.push('a half-typed question is gone after a look at another tab');
      for (const what of ['without a connection', 'cut off before its first word']) {
        type('#coach-input', Q);
        tap('[data-action="coach-send"]');
        await answered();
        if (box() !== Q || !$('.errors.show')) errs.push('a question ' + what + ' is gone, or the Coach does not say that it failed');
      }
      type('#coach-input', Q);
      tap('[data-action="coach-send"]');
      tab('moves');
      type('#mv-name', 'half a na');
      await answered();
      if ($('#mv-name').value !== 'half a na') errs.push('the Coach\'s answer emptied the add-a-move form');
      if (asked.join() !== '1,1,1') errs.push('a question asked again went along more than once: ' + asked);
      tab('coach');
      if (document.querySelectorAll('.coach-msg').length !== 2) errs.push('the Coach\'s answer is not in the chat');
      // What the model writes as headings, lists and italics is drawn as such; a sum of his keeps its stars.
      const drawn = document.createElement('div');
      drawn.innerHTML = coachMarkdown('### Why\nDo it *slowly*, 3 * 10 * 2.\n\n1. **Squeeze**\n   - ribs down\n\n2. Hold\n---\n<b>End</b>');
      const lines = Array.from(drawn.children, (p) => (p.classList.contains('is-sub') ? '>' : '') + Array.from(p.childNodes, (n) => n.textContent).join('')).join('|');
      if (lines !== 'Why|Do it slowly, 3 * 10 * 2.|1.Squeeze|>•ribs down|2.Hold|<b>End</b>') errs.push('an answer of the Coach is drawn wrong: ' + lines);
      if (drawn.querySelectorAll('strong').length !== 2 || drawn.querySelectorAll('em').length !== 1) errs.push('bold or italic is missing in an answer of the Coach');
      tap('[data-action="coach-new"]');
      end();
      return errs;
    },
    // OpenAI refuses or breaks off, or the Coach's edits are wrong: he reads why, and nothing changes without Apply.
    async coachFails() {
      const errs = [];
      const Q = 'smoke question';
      const goal = trainingGoal();
      const good = () => toolCall('g', 'set_goal_weight', { goalId: goal.id, weight: goal.weight === 7 ? 6 : 7 });
      const wrong = () => toolCall('w', 'set_goal_weight', { goalId: 'smoke no goal', weight: 5 });
      // An edit that goes in, but makes no routine.
      const unfit = () => toolCall('u', 'add_move', { move: { name: 'smoke unfit', section: 'floor', why: 'x', dose: { sets: 9, amount: 5, unit: 'reps' }, goalScores: { [goal.id]: 5 } } });
      const refuse = (status, body) => () => new Response(body, { status });
      const sends = (...output) => () => ({ status: 'completed', output });
      let answers, sent;
      const end = openAI((body) => { sent.push(body.input); return answers.shift()(); });
      const before = JSON.stringify(state().routine);
      const ask = async (what, given, want) => {
        answers = given;
        sent = [];
        tab('coach');
        tap('[data-action="coach-new"]');
        type('#coach-input', Q);
        tap('[data-action="coach-send"]');
        await answered();
        const got = { error: ($('.errors.show') || {}).textContent || '', chat: $$('.coach-bot').map((el) => el.textContent).join('|'),
          staged: $$('.coach-pending li').length, box: $('#coach-input').value };
        if (answers.length) errs.push(what + ': the Coach did not go on, answers left: ' + answers.length);
        if (!want.error.test(got.error) || !want.chat.test(got.chat) || got.staged !== want.staged || got.box !== want.box) errs.push(what + ': he sees ' + JSON.stringify(got));
        if (JSON.stringify(state().routine) !== before) errs.push(what + ': the routine is changed without Apply');
      };
      const failed = (error) => ({ error, chat: /^$/, staged: 0, box: Q });
      const closes = (chat, staged) => ({ error: /^$/, chat, staged, box: '' });
      await ask('a key that does not work', [refuse(401, '{}')], failed(/key does not work/));
      await ask('no credit left', [refuse(429, '{"error":{"message":"No credit left."}}')], failed(/^OpenAI error 429: No credit left\.$/));
      await ask('a fault at OpenAI', [refuse(502, '<html>')], failed(/^OpenAI error 502\.$/));
      await ask('an answer cut off on its way', [refuse(200, '{"output": [')], failed(/connection/));
      await ask('an answer that failed', [() => ({ status: 'failed', output: [], error: { message: 'Broken.' } })], failed(/\(Broken\)\. Try again\.$/));
      await ask('a wrong edit put right', [sends(good(), wrong()), sends(good()), sends(says('Done.'))], closes(/^Done\.$/, 1));
      const replies = sent[1].filter((x) => x.type === 'function_call_output').map((x) => x.output);
      if (replies.length !== 2 || !/resend ALL/.test(replies[0]) || !/smoke no goal/.test(replies[1])) errs.push('the Coach is not told what was wrong with its edits: ' + JSON.stringify(replies));
      await ask('edits that make no routine, twice', [sends(unfit()), sends(good(), unfit())], closes(/could not build[^]*Nothing was changed/, 0));
      await ask('an edit that cannot be read', [sends(Object.assign(good(), { arguments: '{"goalId":' })), sends(good()), sends(says('Done.'))], closes(/^Done\.$/, 1));
      await ask('a right edit, then wrong ones', [sends(good()), sends(wrong()), sends(wrong())], closes(/could not build(?![^]*Nothing was changed)/, 1));
      await ask('a right edit, then no connection', [sends(good()), () => { throw new TypeError('Failed to fetch'); }], { error: /connection/, chat: /^$/, staged: 1, box: '' });
      await ask('a right edit without a word', [sends(good()), sends()], closes(/staged the changes/, 1));
      await ask('edits without end', Array.from({ length: 6 }, () => sends(good())), closes(/staged the changes/, 6));
      localStorage.setItem(KEY, 'sk-short\u2026');
      await ask('a key with a character no key has', [], failed(/key does not work/));
      tap('[data-action="coach-new"]');
      end();
      return errs;
    },
    // Claude on the PC answers first, OpenAI when it does not, and with neither he reads why and has his question back.
    async coachMarkup() {
      const errs = [];
      const X = '<img src=x data-evil><script data-evil></script>"\' data-evil="';
      const look = (where) => { if ($('[data-evil]')) errs.push('markup from the Coach is made part of the page: ' + where); };
      const goal = trainingGoal().id;
      const { moves, dailyModules } = state().routine.blocks;
      const move = { name: 'Move ' + X, section: moves[0].section, why: X, muscle: X, goalScores: { [goal]: 9 }, enjoyment: 6, bar: 45,
        dose: { sets: 3, amount: 5, unit: 'reps', weight: 95, tempoNote: X } };
      const module = { id: 'smoke ' + X, name: 'Module ' + X, role: dailyModules[0].role, contexts: dailyModules[0].contexts,
        moves: [{ name: 'Daily ' + X, why: X, dose: { sets: 1, amount: 5, unit: 'reps', tempoNote: X }, goals: [goal] }] };
      const edits = [['add_goal', { name: 'Goal ' + X, kind: 'training', weight: 10 }], ['add_tag', { name: 'Tag ' + X }], ['add_move', { move }],
        ['add_module', { block: 'daily', module }]];
      const ask = async (what, answer) => {
        onPc = () => answer;
        tab('coach');
        tap('[data-action="coach-new"]');
        type('#coach-input', 'smoke question');
        tap('[data-action="coach-send"]');
        await answered();
        look(what);
      };
      await ask('the reason for no answer', { ok: false, error: X });
      if (!($('.errors.show') || { textContent: '' }).textContent.includes(X)) errs.push('the reason for no answer is not shown as it came');
      const before = JSON.stringify(state().routine);
      await ask('words and a proposal', { ok: true, output: edits.map(([name, args], i) => toolCall(String(i), name, args))
        .concat(says('**' + X + '**\n- `' + X + '`\n# ' + X)) });
      if ($$('.coach-pending li').length !== edits.length) errs.push('not all edits with markup are proposed');
      if (JSON.stringify(state().routine) !== before) errs.push('the routine is changed without Apply');
      tap('[data-action="coach-apply"]');
      if (!state().routine.blocks.moves.some((m) => m.name === move.name)) errs.push('the move with markup is not in the routine');
      ['today', 'daily', 'moves', 'coach', 'settings'].forEach((t) => { tab(t); look('the tab ' + t); });
      onPc = null;
      undo();
      tab('coach');
      tap('[data-action="coach-new"]');
      return errs;
    },
    async coachPc() {
      const errs = [];
      const Q = 'smoke question';
      const goal = trainingGoal();
      const good = toolCall('0', 'set_goal_weight', { goalId: goal.id, weight: goal.weight === 7 ? 6 : 7 });
      const wrong = toolCall('0', 'set_goal_weight', { goalId: 'smoke no goal', weight: 5 });
      const gives = (...output) => ({ ok: true, output });
      const before = JSON.stringify(state().routine);
      let answers = [];
      let sent = [];
      let paid = 0;
      const end = openAI((body) => {
        paid++;
        if (body.input.some((x) => !x.role)) errs.push('OpenAI gets the calls of Claude on the PC');
        return { status: 'completed', output: [says('By OpenAI.')] };
      });
      onPc = (body) => { sent.push(body); return answers.shift(); };
      const ask = async (what, given, want) => {
        answers = given;
        sent = [];
        paid = 0;
        tab('coach');
        if (!want.goesOn) tap('[data-action="coach-new"]');
        type('#coach-input', Q);
        tap('[data-action="coach-send"]');
        await answered();
        const got = { chat: $$('.coach-bot').map((el) => el.textContent).pop() || '', staged: $$('.coach-pending li').length, paid,
          notes: $$('.coach-note').map((el) => el.textContent).join('|'), error: ($('.errors.show') || {}).textContent || '', box: $('#coach-input').value };
        const all = Object.assign({ chat: '', staged: 0, paid: 0, notes: '', error: '', box: '' }, want);
        Object.keys(got).filter((k) => got[k] !== all[k]).forEach((k) => errs.push(what + ': ' + k + ' is ' + JSON.stringify(got[k])));
        if (answers.length) errs.push(what + ': answers left: ' + answers.length);
        if (JSON.stringify(state().routine) !== before) errs.push(what + ': the routine is changed without Apply');
      };
      await ask('an answer of the PC', [gives(says('By Claude.'))], { chat: 'By Claude.' });
      const { instructions, tools, talk } = sent[0];
      if (!instructions.includes('CURRENT ROUTINE') || !tools.length || talk.some((t) => typeof t.who !== 'string' || typeof t.text !== 'string') ||
        !same(talk.pop(), { who: 'user', text: Q })) errs.push('Claude on the PC is not asked in the form its server takes');
      await ask('an edit of the PC', [gives(good, says('Why.'))], { chat: 'Why.', staged: 1 });
      await ask('a wrong edit of the PC put right', [gives(wrong, says('No.')), gives(good, says('Why.'))], { chat: 'Why.', staged: 1 });
      const told = sent[1].talk.pop();
      if (told.who !== 'app' || !/smoke no goal/.test(told.text)) errs.push('Claude on the PC is not told what was wrong with its edit');
      const noTime = 'Claude has no time now: OpenAI answers';
      await ask('a wrong edit, then a PC without time', [gives(wrong), { ok: false, error: 'Claude has no time now' }], { chat: 'By OpenAI.', paid: 1, notes: noTime });
      await ask('the same chat with the PC still busy', [{ ok: false, error: 'Claude is busy' }], { goesOn: true, chat: 'By OpenAI.', paid: 1, notes: noTime });
      await ask('an empty answer of the PC', [gives()], { chat: 'By OpenAI.', paid: 1, notes: 'Claude gave no answer: OpenAI answers' });
      const status = pcStatus;
      pcStatus = { ok: true, ai: false };
      await ask('a PC without Claude', [], { chat: 'By OpenAI.', paid: 1, notes: 'No Claude on the PC: OpenAI answers' });
      pcStatus = { ok: false, error: 'Not you' };
      await ask('a PC that refuses', [], { chat: 'By OpenAI.', paid: 1, notes: 'Not you: OpenAI answers' });
      pcStatus = status;
      onPc = null;
      await ask('a PC that is away', [], { chat: 'By OpenAI.', paid: 1, notes: 'PC not reached: OpenAI answers' });
      end();
      await ask('neither a PC nor a key', [], { error: 'PC not reached, and there is no OpenAI key.', box: Q });
      if (!$('[data-action="open-key"]')) errs.push('without a PC and a key no button leads to the box for the key');
      tap('[data-action="coach-new"]');
      return errs;
    },
    // The buttons that ask the Coach for him, on the Gym tab, and Discard under what it then proposes.
    async coachButtons() {
      const errs = [];
      const goal = trainingGoal();
      let asked = '';
      const end = openAI(({ input }) => {
        if (input.length > 1) return { status: 'completed', output: [says('Fine.')] };
        asked = input[0].content;
        return { status: 'completed', output: [toolCall('c1', 'set_goal_weight', { goalId: goal.id, weight: goal.weight === 7 ? 6 : 7 })] };
      });
      const proposes = async (button, about) => {
        const before = JSON.stringify(state().routine);
        asked = '';
        tap(button);
        await answered();
        if (state().view !== 'coach' || !asked.includes(about)) errs.push(button + ' does not ask the Coach about "' + about + '", but: ' + asked);
        if (!$('.coach-pending')) return errs.push(button + ': what the Coach proposes is not on screen');
        tap('[data-action="coach-discard"]');
        if ($('.coach-pending') || ui.coach.pending) errs.push('Discard leaves the proposal of the Coach there');
        if (JSON.stringify(state().routine) !== before) errs.push('Discard changed the routine');
      };
      tab('coach');
      tap('[data-action="coach-new"]');
      tab('today');
      if (!$('[data-action="coach-explain"]')) tap('.card-main');
      const explain = $('[data-action="coach-explain"]');
      await proposes('[data-action="coach-explain"]', '"' + explain.dataset.name + '"');
      tap('[data-action="coach-new"]');
      tab('today');
      if (!$('[data-action="coach-review"]')) tap('[data-action="toggle-adjust"]');
      await proposes('[data-action="coach-review"]', 'TODAY\'S GENERATED SESSION');
      tap('[data-action="coach-new"]');
      tab('today');
      tap('[data-action="toggle-adjust"]');
      // On the last step of a ladder a button asks for a harder move, and the Moves tab shows the dose of the step he is on.
      const top = mainMoves().find((ex) => poolMove(ex.name) && !poolMove(ex.name).disabled && !poolMove(ex.name).dose.weight);
      if (top) {
        const steps = progressionLadder(poolMove(top.name));
        const was = state().intensity[top.name];
        state().intensity[top.name] = { level: steps.length - 1 };
        tab('moves');
        const row = $$('.mv-line').find((el) => el.querySelector('.mv-name').textContent === top.name);
        const dose = fmt(Object.assign({ unit: top.dose.unit }, steps[steps.length - 1]));
        if (row.querySelector('.mv-dose').textContent !== dose) errs.push('the Moves tab does not show ' + top.name + ' at ' + dose);
        tab('today');
        const harder = '[data-action="coach-harder"][data-name="' + top.name + '"]';
        if (!$(harder)) $$('.card').find((c) => members(c).includes(top.name)).querySelector('.card-main').click();
        await proposes(harder, '"' + top.name + '" (' + dose + ')');
        if (was) state().intensity[top.name] = was;
        else delete state().intensity[top.name];
        tap('[data-action="coach-new"]');
        tab('today');
      }
      end();
      return errs;
    },
    // Ask the Coach something. Its first answer waits until coachAnswer.
    coachAsk() {
      const answers = [];
      let release;
      const thinking = new Promise((ok) => { release = ok; });
      // OpenAI keeps nothing (store: false), so each round must bring along whole what it answered before.
      const said = [];
      let forgot = false;
      const end = openAI(async ({ input }) => {
        if (!said.every((item) => input.some((x) => same(x, item)))) forgot = true;
        await thinking;
        const output = [{ type: 'reasoning', id: 'r' + answers.length, summary: [], encrypted_content: 'smoke' }].concat(answers.shift());
        said.push(...output);
        return { output };
      });
      // ▲ on Gym cards, until three pool moves are up their ladder: the Coach will delete one of them, and
      // the delete and the new text below may take the other two.
      const names = () => state().routine.blocks.moves.map((m) => m.name);
      const stepped = () => names().filter((n) => state().intensity[n]);
      tab('today');
      const cards = () => $$('.card').filter((el) => el.querySelector('[data-action="expand"]'));
      for (let i = 0; cards()[i] && stepped().length < 3; i++) {
        if (!cards()[i].querySelector('[data-action="prog"]')) cards()[i].querySelector('[data-action="expand"]').click();
        const up = cards()[i].querySelector('[data-action="prog"][data-dir="1"]:not([disabled])');
        if (up) up.click();
      }
      const addTag = (name) => {
        $('#mv-new-tag').value = name;
        tap('[data-action="mv-add-tag"]');
      };
      tab('moves');
      addTag('smoke before');                              // the Coach will change its priority
      const tag = state().routine.tags[state().routine.tags.length - 1].id;
      tab('coach');
      type('#coach-input', 'Change something');
      tap('[data-action="coach-send"]');
      // While it thinks: a deleted move, a heart, a new tag and its slider.
      const had = names();
      tab('moves');
      tap('[data-action="mv-delete"]');
      tap('[data-action="mv-enjoy"]');
      addTag('smoke');
      tab('settings');
      slide($$('[data-action="tag-priority"]').pop());
      // Then it proposes, in two rounds, a goal weight, a tag priority, a new text on a move, one on the
      // deleted move, and to delete a move that is up its ladder.
      const goal = state().routine.goals.filter((g) => g.kind === 'training').pop();
      const c = this.coach = { goal: goal.id, weight: goal.weight === 7 ? 6 : 7, move: names().pop(), gone: had.find((n) => !names().includes(n)) };
      c.cut = stepped().find((n) => n !== c.move);
      // With the text a dose. The proposal says it beside the one on the move's card, which goes by its ladder step.
      const mv = poolMove(c.move);
      state().intensity[c.move] = { level: 1 };
      c.dose = Object.assign({}, mv.dose, { sets: mv.dose.sets === 2 ? 3 : 2 });
      c.doses = c.move + ': ' + fmt(progressionLadder(mv)[1] ? Object.assign({ unit: mv.dose.unit }, progressionLadder(mv)[1]) : mv.dose).replace(' ' + mv.dose.unit, '') + ', now ' + fmt(c.dose);
      c.tag = tag;
      const off = c.off = state().routine.blocks.warmupModules[0].moves[0].name;
      answers.push([toolCall('x', 'update_module_move', { block: 'warmup', name: off, patch: { disabled: true } })],
        [toolCall('a', 'set_goal_weight', { goalId: c.goal, weight: c.weight }), toolCall('d', 'set_tag_priority', { tagId: c.tag, priority: 5 }),
          toolCall('e', 'delete_move', { name: c.cut })],
        [toolCall('b', 'update_move', { name: c.move, patch: { why: 'smoke', dose: c.dose } }), toolCall('c', 'update_move', { name: c.gone, patch: { why: 'smoke' } })],
        [says('Done.')]);
      this.coachAnswer = () => { tab('coach'); release(); };
      this.coachReady = () => !$('.coach-typing');
      this.coachApply = () => {
        const errs = [];
        if (forgot) errs.push('a round of the Coach\'s goes without what it answered before');
        const card = ($('.coach-pending') || {}).textContent || '';
        [c.goal, c.move, c.gone, c.tag, c.cut].forEach((t) => { if (card.indexOf(t) === -1) errs.push('the Coach\'s proposal does not list its change of "' + t + '": ' + card); });
        if (card.indexOf(c.doses) === -1) errs.push('the Coach\'s proposal does not say "' + c.doses + '": ' + card);
        if (card.indexOf(c.off) !== -1) errs.push('the Coach may switch off "' + c.off + '", which does nothing in the warm-up: ' + card);
        tab('settings');
        slide($('[data-action="goal-weight"]'));   // the first goal: the Coach changes the last
        sessionStorage.setItem('smoke.before', JSON.stringify(this.undoable()));   // for coachUndo, a reload later
        const want = copy(state());
        want.routine.goals.find((g) => g.id === c.goal).weight = c.weight;
        want.settings.tagPriority[c.tag] = 5;
        want.routine.blocks.moves = want.routine.blocks.moves.filter((m) => m.name !== c.cut);
        Object.assign(want.routine.blocks.moves.find((m) => m.name === c.move), { why: 'smoke', dose: c.dose });
        tab('coach');
        tap('[data-action="coach-apply"]');
        const got = state();
        if (!same(sorted(got.routine.goals), sorted(want.routine.goals))) errs.push('Apply left other goals or weights than his and the Coach\'s');
        if (!same(got.routine.tags, want.routine.tags) || !same(got.settings, want.settings)) errs.push('Apply changed the tags or the settings');
        const lost = want.routine.blocks.moves.filter((m) => !got.routine.blocks.moves.some((x) => same(sorted(x), sorted(m)))).map((m) => m.name);
        if (lost.length) errs.push('Apply undid a change of: ' + lost);
        if (!same(names(), want.routine.blocks.moves.map((m) => m.name))) errs.push('Apply brought back or lost a move; deleted was "' + c.gone + '"');
        if ($$('.coach-msg').pop().textContent.indexOf(c.gone) === -1) errs.push('the Coach does not say that "' + c.gone + '" could not be changed');
        end();
        return errs;
      };
    },
    // What the Coach's Apply can change for good.
    undoable: () => sorted({ routine: state().routine, 'tag priorities': state().settings.tagPriority, 'ladder steps': state().intensity }),
    // Roll back the Coach's Apply: everything must be as it was just before it.
    coachUndo() {
      const was = JSON.parse(sessionStorage.getItem('smoke.before'));
      undo();
      const now = this.undoable();
      const errs = Object.keys(was).filter((k) => !same(was[k], now[k])).map((k) => 'a roll back of the Coach\'s changes left another ' + k +
        (k === 'routine' ? '' : ': ' + JSON.stringify(now[k]) + ', it was ' + JSON.stringify(was[k])));
      tap('[data-action="save-routine"]');
      tap('[data-action="save-routine"]');                 // twice as it is
      const h = state().routineHistory;
      if (same(h[0].routine, h[1].routine)) errs.push('the history holds the same version twice in a row');
      return errs;
    },
    // The Coach renames a move that is up its ladder and completed today.
    rename() {
      const NEW = 'smoke renamed';
      tab('today');
      const main = () => kept('gym').find((x) => x.block === 'main' && progressionLadder(x.moves[0]).length > 2);   // it goes up twice
      for (let i = 0; !main(); i++) document.querySelectorAll('[data-action="check"]')[i].click();
      const old = main().key;
      const dose = main().dose;
      state().intensity[old] = { level: 1 };
      coachDoes([rename(old, NEW)]);
      tab('today');
      const errs = [];
      if (!same(state().intensity[NEW], { level: 1 })) errs.push('a renamed move lost its ladder step');
      if (!state().checks[NEW] || !same((kept('gym').find((x) => x.key === NEW) || {}).dose, dose)) errs.push('a renamed move lost what was done of it today');
      const planned = (n) => session().blocks.some((b) => b.exercises.some((x) => x.name === n));
      if (planned(old)) errs.push('today\'s plan still has "' + old + '", renamed');
      // One step further under the new name, then a roll back of the rename.
      state().intensity[NEW] = { level: 2 };
      undo();
      if (!same(state().intensity[old], { level: 2 })) errs.push('a rename rolled back lost the ladder step');
      if (planned(NEW) || !state().checks[old] || !same((kept('gym').find((x) => x.key === old) || {}).dose, dose)) errs.push('a rename rolled back lost what was done of the move today');
      if (!(poolMove(old).was || []).includes(NEW)) errs.push('a rename rolled back does not know what the log calls the move');
      return errs;
    },
    // In one go the Coach gives a move the name another had until then: once that one is renamed, once deleted.
    nameTaken() {
      const [a, b, c, d] = state().routine.blocks.moves.map((m) => m.name).filter((n) => !state().checks[n] && !state().setsDone[n]);
      if (!d) return ['no four moves left to do, so a name taken over was not tried'];
      const steps = (want) => Object.keys(want).filter((n) => (state().intensity[n] || { level: 0 }).level !== want[n]);
      const was = { [a]: 2, [b]: 0, [c]: 0, [d]: 1 };
      Object.keys(was).forEach((n) => { if (was[n]) state().intensity[n] = { level: was[n] }; else delete state().intensity[n]; });
      coachDoes([rename(a, 'smoke third'), rename(b, a), ['delete_move', { name: c }], rename(d, c)]);
      const errs = steps({ 'smoke third': 2, [a]: 0, [c]: 1 }).map((n) => 'a move took the name of another, and "' + n + '" is on the wrong step');
      undo();
      return errs.concat(steps(was).map((n) => 'a name taken over and rolled back left "' + n + '" on the wrong step'));
    },
    // In one go the Coach renames two moves, the second to the name the first had, and changes both for today. The first
    // has a dose for today already.
    todayRenamed() {
      const NEW = 'smoke today';
      const [a, b] = toDo().map((ex) => ex.name);
      if (!b) return ['no two moves left to do, so a rename with a change for today was not tried'];
      // On Always, or the second may lose its place today with its new name: the log has that as done lately.
      const loved = [a, b].map(poolMove).map((m) => [m.name, m.enjoyment]);
      loved.forEach(([n]) => { poolMove(n).enjoyment = 6; });
      coachDoes([doseToday(a, { amount: 5 })]);
      coachDoes([rename(a, NEW), doseToday(NEW, { amount: 7 }), rename(b, a), doseToday(a, { amount: 9 })]);
      const amount = (n) => ((mainMoves().find((ex) => ex.name === n) || {}).tweakDose || {}).amount;
      const errs = [[NEW, 7], [a, 9]].filter(([n, want]) => amount(n) !== want)
        .map(([n, want]) => 'renamed and set to ' + want + ' for today in one go, "' + n + '" is at ' + amount(n));
      undo();
      loved.forEach(([n, was]) => { if (was) poolMove(n).enjoyment = was; else delete poolMove(n).enjoyment; });
      saveState();
      return errs;
    },
    // A move the Coach changed for today is deleted, on the Moves tab and in the raw editor: the change goes with it.
    todayDeleted() {
      const errs = [];
      const ways = {
        'on the Moves tab': (name) => {
          tab('moves');
          const row = () => $$('[data-action="mv-open"]').find((el) => renderedMoves[+el.dataset.idx].name === name);
          if (!ui.openMoves.has(name)) row().click();
          tap('[data-action="mv-delete"][data-idx="' + row().dataset.idx + '"]');
        },
        'in the raw editor': (name) => {
          tab('settings');
          const box = document.getElementById('routine-json');
          const routine = JSON.parse(box.value);
          routine.blocks.moves = routine.blocks.moves.filter((m) => m.name !== name);
          box.value = JSON.stringify(routine);
          tap('[data-action="save-routine"]');
        }
      };
      Object.keys(ways).forEach((where) => {
        const move = toDo()[0];
        if (!move) { errs.push('no move left to do, so deleting one changed for today was not tried'); return; }
        tab('settings');
        state().sessionTweaks = null;
        coachDoes([doseToday(move.name, { amount: 5 })]);
        if (!sessionTweaksActive(state())) errs.push('a dose for today only was not taken');
        ways[where](move.name);
        if (this.hasMove(move.name)) errs.push('"' + move.name + '" was not deleted ' + where);
        if (sessionTweaksActive(state())) errs.push('"' + move.name + '" was deleted ' + where + ', and its change for today is still there');
        undo();
        if (!this.hasMove(move.name)) errs.push('a roll back did not bring "' + move.name + '" back');
      });
      return errs;
    },
    // Nothing done today, and settings that make a superset. Returns what puts all back.
    freshDay() {
      const was = JSON.stringify(state());
      Object.assign(state(), { checks: {}, setsDone: {}, doneToday: { gym: [], daily: [] }, sessionTweaks: null });
      Object.keys(state().readiness).forEach((dial) => { state().readiness[dial] = 'good'; });
      this.superset();
      tab('today');
      return () => this.back(was);
    },
    // What the next start makes of the state.
    restarted() { this.back(JSON.stringify(normalizeState(copy(state())))); },
    // An opened superset has the ladder of each of its moves, and its buttons change that one only. A warm-up row of the
    // Moves tab opens on the moves in it.
    openedCards() {
      const errs = [];
      const undone = this.freshDay();
      const card = () => $$('.card').find((el) => el.querySelector('.ss-move'));
      if (!card()) return ['no superset today, so an opened one was not tried'];
      if (!card().querySelector('.ss-prog')) card().querySelector('[data-action="expand"]').click();
      const names = members(card());
      const rows = () => $$('.ss-prog-move', card());
      const doses = () => $$('.ss-move-dose', card()).map((el) => el.textContent);
      const ladders = rows().map((el) => title(el.querySelector('.ss-prog-name')));
      if (!same(ladders, names)) errs.push('the superset ' + names + ' opens with the ladders of ' + ladders);
      let steps = 0;
      ladders.forEach((name, i) => {
        const before = doses();
        const up = rows()[i].querySelector('[data-dir="1"]');
        if (up.disabled) return;
        steps++;
        up.click();
        const now = doses();
        const moved = names.filter((n, k) => now[k] !== before[k]);
        if (!same(moved, [name])) errs.push('▲ on "' + name + '" in a superset changed the dose of ' + (moved.join(' and ') || 'none'));
        rows()[i].querySelector('[data-dir="-1"]').click();
      });
      if (!steps) errs.push('no move of the superset has a step to go, so ▲ in one was not tried');
      tab('moves');
      state().routine.blocks.warmupModules.forEach((m, i) => {
        const row = () => $$('[data-action="wu-open"]')[i];
        const shown = () => (row().nextElementSibling.hidden ? '' : row().nextElementSibling.querySelector('.mv-why').textContent);
        if (shown()) row().click();
        row().click();
        if (shown() !== m.moves.map((mv) => mv.name).join(', ')) errs.push('the warm-up row "' + m.name + '" opens on "' + shown() + '"');
        row().click();
        if (shown()) errs.push('the warm-up row "' + m.name + '" does not shut');
      });
      undone();
      return errs;
    },
    // A move of a superset done today, and a warm-up card done today, are deleted: both stay done on screen, also over a
    // start, the log has them, and the next day has neither.
    doneDeleted() {
      const errs = [];
      const undone = this.freshDay();
      const find = (name) => $$('.card').find((el) => members(el).includes(name));
      const group = $$('.card').find((el) => el.querySelector('.ss-move'));
      const warm = state().routine.blocks.warmupModules.find((m) => m.name === session().blocks[0].exercises[0].group);
      if (!group || !warm) return ['no superset or no warm-up today, so deleting what is done was not tried'];
      const names = members(group);
      [names[0], warm.name].forEach((name) => find(name).querySelector('[data-action="check"]').click());
      coachDoes([['delete_move', { name: names[1] }], ['delete_module', { block: 'warmup', moduleId: warm.id }]]);
      if (this.hasMove(names[1]) || state().routine.blocks.warmupModules.some((m) => m.id === warm.id)) errs.push('the Coach did not delete "' + names[1] + '" and "' + warm.name + '"');
      const look = (when) => {
        tab('today');
        const card = find(names[1]);
        if (!card || !isDone(card) || !same(members(card), names)) errs.push('a superset done today fell apart when "' + names[1] + '" was deleted' + when);
        if (!find(warm.name) || !isDone(find(warm.name))) errs.push('the warm-up card "' + warm.name + '", done today and then deleted, is gone' + when);
      };
      look('');
      this.restarted();
      look(', after a start');
      state().dayStamp = '2000-01-01';
      tab('today');
      const logged = state().log[state().log.length - 1].exercises.filter((ex) => ex.done).map((ex) => ex.name);
      const lost = names.concat(warm.name).filter((n) => !logged.includes(n));
      if (lost.length) errs.push('done today, and not in the log after one of them was deleted: ' + lost);
      if (find(names[1]) || find(warm.name)) errs.push('a deleted move or warm-up card is there on the next day');
      undone();
      return errs;
    },
    // What the Coach took out of today, put in, or gave another weight stays so over two renames and a start, and it is told so.
    todayKept() {
      const errs = [];
      const undone = this.freshDay();
      const [out, heavy] = [toDo().find((ex) => !ex.dose.weight), toDo().find((ex) => ex.dose.weight)];
      const spare = state().routine.blocks.moves.find((m) => !m.disabled && !mainMoves().some((ex) => ex.name === m.name));
      if (!out || !heavy || !spare) return ['no move to take out, put in or make lighter today, so that was not tried'];
      coachDoes([['tweak_today_remove', { name: out.name }], ['tweak_today_add', { name: spare.name }], doseToday(heavy.name, { amount: 4, weight: 55 })]);
      coachDoes([rename(out.name, 'smoke out'), rename(spare.name, 'smoke in')]);
      const look = (when) => {
        const now = mainMoves();
        if (now.some((ex) => ex.name === 'smoke out')) errs.push('a move the Coach took out of today is back' + when);
        if (!now.some((ex) => ex.name === 'smoke in')) errs.push('a move the Coach put in today is gone' + when);
        const dose = (now.find((ex) => ex.name === heavy.name) || {}).tweakDose || {};
        if (dose.weight !== 55 || dose.amount !== 4) errs.push('the dose of 4 reps at 55 lb the Coach set for today is ' + JSON.stringify(dose) + when);
      };
      look(' after a rename');
      this.restarted();
      look(' after a start');
      const line = coachSystemPrompt().split('\n').find((l) => l.startsWith('Coach tweaks active today')) || '';
      ['drops [smoke out]', 'adds [smoke in]', heavy.name + ': 2 × 4 reps @ 55 lb'].filter((t) => !line.includes(t))
        .forEach((t) => errs.push('of what it changed for today the Coach is not told "' + t + '" but "' + line + '"'));
      undone();
      return errs;
    },
    // The Coach gives a move that is up its ladder the dose of step 1, and another name to a warm-up module done today.
    coachDose() {
      const NEW = 'smoke module';
      const cards = (name) => $$('.card').filter((el) => title(el.querySelector('.card-name')) === name);
      const doneOnce = (name) => cards(name).length === 1 && isDone(cards(name)[0]);
      const shown = (name) => {
        const row = $$('.ss-move').find((el) => title(el.querySelector('.ss-move-name')) === name);
        return (row ? row.querySelector('.ss-move-dose') : cards(name)[0].querySelector('.dose')).textContent.replace(/ \((\d[^)]*\/side|empty bar)\)/, '');
      };
      const move = mainMoves().find((ex) => !state().checks[ex.name] && !ex.tweakDose);
      const module = state().routine.blocks.warmupModules.find((m) => m.name === session().blocks[0].exercises[0].group);
      if (!move || !module) return ['no move left to do or no warm-up today, so a dose from the Coach was not tried'];
      const was = module.name;
      state().intensity[move.name] = { level: 1 };
      tab('today');
      if (!isDone(cards(was)[0])) cards(was)[0].querySelector('[data-action="check"]').click();
      const climbed = shown(move.name);
      coachDoes([['update_move', { name: move.name, patch: { dose: move.dose } }],
        ['update_module', { block: 'warmup', moduleId: module.id, patch: { name: NEW } }]]);
      tab('today');
      const errs = [];
      if (climbed === fmt(move.dose) || shown(move.name) !== fmt(move.dose)) errs.push('the Coach set "' + move.name + '" to ' + fmt(move.dose) + ' and its card shows ' + shown(move.name));
      if (!doneOnce(NEW) || cards(was).length) errs.push('a warm-up module done today and renamed by the Coach is asked for again');
      undo();
      tab('today');
      if (shown(move.name) !== climbed) errs.push('a dose rolled back left "' + move.name + '" at ' + shown(move.name) + ', it was ' + climbed);
      if (!doneOnce(was) || cards(NEW).length) errs.push('a warm-up module renamed back is asked for again');
      return errs;
    },
    // The Coach gives a move that is up its ladder another ladder, and no dose: it stays at what he does now, else on the
    // step just under it, which the proposal says. Rolled back, it is on the step it had.
    ladderChanged() {
      const errs = [];
      const free = (m) => !state().checks[m.name] && !state().setsDone[m.name] && !(m.dose.amount % 1);
      const moves = state().routine.blocks.moves.filter(free);
      const heavy = moves.find((m) => m.dose.weight);
      const light = moves.find((m) => !m.dose.weight);
      if (!heavy || !light) return ['no move with a weight and one without left to do, so another ladder was not tried'];
      const { sets, amount, weight, unit } = heavy.dose;
      const few = light.dose;
      [[heavy, { step: 1, max: amount + 1, weightStep: 10 }, 5, { step: 1, max: amount + 1, weightStep: 5 }, { sets, amount: amount + 1, unit, weight: weight + 20 }],
        [heavy, { step: 1, max: amount + 1, weightStep: 10 }, 5, { step: 1, max: amount + 1, weightStep: 15 }, { sets, amount: amount + 1, unit, weight: weight + 15 }],
        [light, { step: 1, max: few.amount + 4, maxSets: few.sets }, 3, { step: 2, max: few.amount + 4, maxSets: few.sets }, { sets: few.sets, amount: few.amount + 2, unit: few.unit }]
      ].forEach(([move, ladder, level, other, want]) => {
        const now = () => findExerciseByName(state().routine, move.name);
        now().progression = ladder;
        state().intensity[move.name] = { level };
        const was = fmt(effectiveDose(now()));
        const call = ['update_move', { name: move.name, patch: { progression: other } }];
        const line = applyCoachTool(call[0], call[1], coachTrialBase()).summary;
        coachDoes([call]);
        const is = fmt(effectiveDose(now()));
        if (is !== fmt(want)) errs.push('another ladder took "' + move.name + '" from ' + was + ' to ' + is + ', not ' + fmt(want));
        if (line.includes(', now ' + is) !== (is !== was)) errs.push('from ' + was + ' to ' + is + ' the proposal says "' + line + '"');
        undo();
        if (fmt(effectiveDose(now())) !== was) errs.push('another ladder rolled back left "' + move.name + '" at ' + fmt(effectiveDose(now())) + ', it was ' + was);
      });
      return errs;
    },
    // A move up its ladder is renamed, then given its first dose again; and its ladder is cut short in the routine editor.
    // Rolled back, it is on the step it had, and forward again on the one after.
    stepsBack() {
      const NEW = 'smoke steps';
      const move = copy(state().routine.blocks.moves.find((m) => !state().checks[m.name] && !state().setsDone[m.name] && progressionLadder(m).length > 3));
      const top = progressionLadder(move).length - 1;
      const errs = [];
      const at = (name, want, when) => {
        const level = (state().intensity[name] || { level: 0 }).level;
        if (level !== want) errs.push(when + ' "' + name + '" is on step ' + level + ', not ' + want);
      };
      state().intensity[move.name] = { level: top };
      coachDoes([rename(move.name, NEW)]);
      coachDoes([['update_move', { name: NEW, patch: { dose: move.dose } }]]);
      at(NEW, 0, 'given a dose,');
      tab('settings');
      $$('[data-action="rollback"]')[1].click();
      at(move.name, top, 'a rename and a dose rolled back,');
      undo();
      at(NEW, 0, 'the roll back rolled back,');
      undo();
      at(move.name, top, 'rolled back once more,');
      const edited = copy(state().routine);
      Object.assign(edited.blocks.moves.find((m) => m.name === move.name), { dose: Object.assign({}, move.dose, progressionLadder(move)[top - 1]) });
      type('#routine-json', JSON.stringify(edited));
      tap('[data-action="save-routine"]');
      if (((state().intensity[move.name] || {}).level || 0) >= top) errs.push('the routine editor did not cut the ladder of "' + move.name + '"');
      undo();
      at(move.name, top, 'an edit of the dose rolled back,');
      return errs;
    },
    // The random clicks may have left settings that make no superset.
    superset() {
      state().autoSuperset = state().settings.atGym = true;
      state().settings.moves = 12;
    },
    // A superset and a card of its own, all sets done but the last; the Coach then cuts them to the sets done.
    cutToDone() {
      this.superset();
      Object.assign(state().readiness, { shins: 'good', knee: 'good', foot: 'good', back: 'good', wrist: 'good' });
      tab('today');
      const find = (dots) => $$('.card').find((el) => el.querySelectorAll(dots).length > 1);
      // Nothing done to begin with. First of all, as a superset un-ticked may be regrouped.
      const ticked = () => $$('.card.is-done').find((el) => el.querySelectorAll('.set-dot, [data-action="round-done"]').length > 1);
      while (ticked()) ticked().querySelector('[data-action="check"]').click();
      const cuts = [];
      const cut = ['[data-action="round-done"]', '[data-action="set-done"]:not([data-block="cooldown"])'].map((dots) => {
        if (!find(dots)) return null;
        const which = members(find(dots));
        const card = () => $$('.card').find((el) => same(members(el), which));
        const all = $$(dots, card());
        for (let k = all.filter((el) => el.classList.contains('filled')).length; k < all.length - 1; k++) card().querySelectorAll(dots)[k].click();
        const plan = [].concat(...session().blocks.map((b) => b.exercises));
        which.forEach((name) => {
          const d = plan.find((ex) => ex.name === name).dose;
          cuts.push(doseToday(name, Object.assign({}, d, { sets: Math.min(d.sets, all.length - 1) })));   // one with fewer sets than the card has rounds keeps them
        });
        return { card, which, early: isDone(card()) };
      });
      if (cut.includes(null)) return ['no superset or no card of its own today, so a move cut short was not tried'];
      coachDoes(cuts);
      tab('today');
      const open = () => cut.filter((c) => c.early || !c.card() || !isDone(c.card()) ||
        !c.which.every((name) => state().checks[name] && kept('gym').some((e) => e.key === name))).map((c) => c.which.join(' + '));
      const errs = open().map((n) => 'cut by the Coach to the sets done already, "' + n + '" is not done');
      tap('[data-action="tweak-clear"]');
      return errs.concat(errs.length ? [] : open().map((n) => 'done after the Coach cut it, "' + n + '" is open again once that is cleared'));
    },
    // A superset done today, one of its moves then renamed to a name with the character that joins the names in its key.
    renameInSuperset() {
      const NEW = 'smoke | side';
      this.superset();
      tab('today');
      const card = () => $$('.card').find((el) => el.querySelector('.ss-move'));
      if (!card()) return ['no superset today, so a rename in one was not tried'];
      if (!isDone(card())) card().querySelector('[data-action="check"]').click();
      const was = members(card());
      coachDoes([rename(was[0], NEW)]);
      tab('today');
      return card() && isDone(card()) && same(members(card()), [NEW].concat(was.slice(1))) ? []
        : ['a completed superset fell apart when "' + was[0] + '" was renamed "' + NEW + '"'];
    },
    // Every other control of the Moves tab, with the add-a-move form half filled in; then a name that is taken.
    addForm() {
      const errs = [];
      const ticked = () => $$('[data-mv-tag]').filter((el) => el.checked).map((el) => el.dataset.mvTag);
      tab('moves');
      // A row and the form open by a tap and close by the next; each heart sets its own number, 3 leaves no field.
      const shown = (sel) => $(sel).offsetHeight > 0;
      ['.mv-line', '[data-action="mv-form"]'].forEach((sel, i) => {
        const box = ['.mv-more', '.add-move'][i];
        const seen = [shown(box), tap(sel), shown(box), tap(sel), shown(box)].filter((v) => v !== undefined);
        if (seen.join() !== 'false,true,false') errs.push(sel + ' does not open and close ' + box + ': ' + seen);
      });
      const first = renderedMoves[0];
      [6, 1, 5, 3].forEach((n) => {
        $('[data-action="mv-enjoy"][data-level="' + n + '"]').click();
        const on = $('.mv-hearts').querySelectorAll('.is-on').length;
        if (first.enjoyment !== (n === 3 ? undefined : n) || on !== (n === 6 ? 1 : n)) errs.push('heart ' + n + ' sets ' + first.enjoyment + ' and shows ' + on);
      });
      // Each kind of box filled in and put back as it was is nothing unsaved.
      [['#mv-name', 'x', ''], ['#mv-sets', '4', '3'], ['#mv-unit', 'steps', $('#mv-unit').value]].forEach(([box, some, none]) => {
        type(box, some);
        if (!unsaved()) errs.push('what is typed in ' + box + ' is not kept');
        type(box, none);
        if (unsaved()) errs.push(box + ' put back as it was still counts as unsaved');
      });
      tap('[data-mv-tag]');
      tap('[data-mv-tag]');
      if (unsaved()) errs.push('a tag ticked and unticked still counts as unsaved');
      const fill = () => {
        type('#mv-name', 'half a na');
        type('#mv-unit', 'steps');
        type('.mv-goal-field input', '7');
        if (!$('[data-mv-tag]').checked) tap('[data-mv-tag]');
      };
      const filled = () => [$('#mv-name').value, $('#mv-unit').value, $('.mv-goal-field input').value].concat(ticked());
      fill();
      const want = filled();
      ['mv-enjoy', 'mv-toggle', 'mv-toggle-superset', 'mv-toggle-bar', 'mv-delete', 'mv-add-tag', 'tab'].forEach((action) => {
        if (action === 'mv-add-tag') type('#mv-new-tag', 'smoke form');
        $('[data-action="' + action + '"]').click();
        if (action === 'tab') tab('moves');   // the first tab, and back
        if (!same(filled(), want)) errs.push(action + ' emptied the add-a-move form');
        fill();
      });
      const chips = $$('.mv-tag-chip').map((el) => el.textContent.trim());
      if (chips.filter((t) => t === 'smoke form').length !== 1 || $('#mv-new-tag').value) errs.push('a new tag is not on the form, or still in its box');
      const b = state().routine.blocks;
      const count = b.moves.length;
      ['warmupModules', 'cooldownModules', 'dailyModules'].forEach((k) => {
        type('#mv-name', b[k][0].moves[0].name);
        tap('[data-action="mv-add"]');
        if (b.moves.length !== count || !$('#mv-errors.show')) errs.push('the form took a name that one of the ' + k + ' has');
      });
      type('#mv-name', 'smoke added');
      type('.mv-goal-field input', '0');
      tap('[data-action="mv-add"]');
      if (b.moves.length !== count || !$('#mv-errors.show')) errs.push('the form took a move without a goal score, which no session picks');
      type('.mv-goal-field input', '7');
      tap('[data-action="mv-add"]');
      const added = state().routine.blocks.moves.find((m) => m.name === 'smoke added') || { dose: {}, goalScores: {} };
      if (added.dose.unit !== 'steps' || !Object.values(added.goalScores).includes(7)) errs.push('an added move is not what the form said');
      if (!this.hasMove('smoke added') || $('#mv-name').value || ticked().length || $('#mv-errors.show')) errs.push('a move with a name of its own was not added, or its form not emptied');
      const box = $('.mv-dose-boxes');
      if (!box || title(box.closest('.mv-row').querySelector('.mv-name')) !== 'smoke added') errs.push('the row of an added move is not open');
      else if (box.getBoundingClientRect().top < 0 || box.getBoundingClientRect().bottom > innerHeight) errs.push('an added move is out of sight');
      return errs;
    },
    // A dose typed in an opened row is the move's own from then on, and what cannot be one is taken back.
    doseBoxes() {
      const errs = [];
      tab('moves');
      const m = renderedMoves.find((x) => x.dose.weight && !x.disabled);
      const was = JSON.stringify([m, state().intensity]);
      state().intensity[m.name] = { level: 2 };
      const line = () => $('.mv-line[data-idx="' + renderedMoves.indexOf(m) + '"]');
      if (!ui.openMoves.has(m.name)) line().click();
      const box = (key) => line().parentElement.querySelector('[data-field="' + key + '"]');
      const put = (key, v) => { box(key).value = v; box(key).dispatchEvent(new Event('change', { bubbles: true })); };
      const shows = () => formatDose(effectiveDose(m));
      const before = effectiveDose(m);
      put('sets', '7');
      put('amount', '0');
      put('weight', '-5');
      if (shows() !== formatDose(before) || +box('sets').value !== before.sets || +box('amount').value !== before.amount) errs.push('a dose that cannot be was taken: ' + shows());
      put('sets', '4');
      const first = shows();
      if (first !== formatDose(Object.assign({}, before, { sets: 4 }))) errs.push('a typed 4 sets makes ' + first + ' of ' + formatDose(before));
      put('amount', '9');
      put('weight', '100');
      put('unit', 'steps');
      if (shows() !== '4 × 9 steps @ 100 lb' || state().intensity[m.name]) errs.push('a typed dose is not the one of the move: ' + shows());
      put('weight', '');
      if (shows() !== '4 × 9 steps') errs.push('an emptied weight stays: ' + shows());
      const [old, steps] = JSON.parse(was);
      Object.keys(m).forEach((k) => delete m[k]);
      Object.assign(m, old);
      state().intensity = steps;
      saveState();
      line().click();
      return errs;
    },
    // What gives a move another dose starts its ladder anew. Rolled back, it is on the step it was on.
    doseUndone() {
      const errs = [];
      const [m, other] = state().routine.blocks.moves.filter((x) => x.dose.weight && !x.disabled);
      const old = m.name;
      let name = old;                        // what it is called just now
      const now = () => (currentLevel({ name }) + 1) + ': ' + formatDose(effectiveDose(poolMove(name)));
      const row = () => {
        tab('moves');
        ui.openMoves.add(name);
        render();
        return $('.mv-line[data-idx="' + renderedMoves.findIndex((x) => x.name === name) + '"]').parentElement;
      };
      const typed = () => {
        const box = row().querySelector('[data-field="sets"]');
        box.value = +box.value === 2 ? 3 : 2;
        box.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const again = () => {
        row().querySelector('[data-action="mv-delete"]').click();
        tap('[data-action="mv-form"]');
        type('#mv-name', name);
        type('#mv-score-' + trainingGoal().id, '5');
        tap('[data-action="mv-add"]');
      };
      const change = ['update_move', { name: other.name, patch: { why: 'another reason' } }];
      const dose = ['update_move', { name, patch: { dose: { sets: 2, amount: 6, unit: 'reps', weight: 50 } } }];
      const harder = () => { stepLevel({ name }, 1); stepLevel({ name }, 1); };
      const step = copy(state().intensity);
      const renamed = () => { name = 'smoke renamed'; typed(); };
      const anew = Object.assign(copy(m), { dose: { sets: 2, amount: 6, unit: 'reps', weight: 50 } });
      const tries = [['a typed dose', 5, change, typed], ['a typed dose, then \u25b2', 0, change, () => { typed(); harder(); }],
        ['a move added anew', 3, change, again], ['a dose of the Coach\'s, then \u25b2', 0, dose, harder],
        ['a typed dose after a rename', 5, rename(old, 'smoke renamed'), renamed],
        ['a move the Coach replaced, then \u25b2', 0, [['delete_move', { name: old }], ['add_move', { move: anew }]], harder]];
      tries.forEach(([what, level, call, then]) => {
        if (level) state().intensity[name] = { level };
        else delete state().intensity[name];
        const before = now();
        coachDoes(Array.isArray(call[0]) ? call : [call]);
        then();
        const changed = now();
        undo();
        name = old;
        if (changed === before || now() !== before) errs.push(what + ', rolled back, is step ' + now() + ', was step ' + before + ' (between: ' + changed + ')');
      });
      // A dose he types in the routine editor leaves the step alone, and so does a roll back where it is the same on both doses.
      delete state().intensity[name];
      const first = now();
      tab('settings');
      const text = JSON.parse($('#routine-json').value);
      text.blocks.moves.find((x) => x.name === name).dose = { sets: 2, amount: 6, unit: 'reps', weight: 50 };
      type('#routine-json', JSON.stringify(text));
      tap('[data-action="save-routine"]');
      const edited = now();
      harder();
      undo();
      if (edited === first || now() !== first) errs.push('a dose of the routine editor, then \u25b2, rolled back, is step ' + now() + ', was step ' + first);
      delete state().intensity[name];
      coachDoes([dose]);
      undo();
      harder();
      const climbed = now();
      undo();
      if (now() !== edited) errs.push('a roll back, then \u25b2, rolled back, is step ' + now() + ', was step ' + edited);
      undo();
      if (now() !== climbed) errs.push('that one rolled back too is step ' + now() + ', was step ' + climbed);
      state().intensity = step;
      ui.openMoves.delete(name);
      saveState();
      render();
      return errs;
    },
    // With no move left the Gym tab says so, and speaks of the goals only when they are all at 0.
    noMoves() {
      const undone = this.freshDay();
      const before = copy(state().routine);
      const says = (change) => {
        state().routine = copy(before);
        change(state().routine);
        render();
        return ($('.skill-empty') || { textContent: '' }).textContent;
      };
      const usual = says(() => {});
      const off = says((r) => r.blocks.moves.forEach((m) => { m.disabled = true; }));
      const zero = says((r) => {
        r.blocks.moves.forEach((m) => { delete m.enjoyment; });             // one on Always needs no goal
        r.goals.forEach((g) => { if (g.kind === 'training') g.weight = 0; });
      });
      undone();
      return !usual && /switched off/.test(off) && !/goal/.test(off) && /goal weight/.test(zero) ? []
        : ['with every move off the Gym tab says "' + off + '", with every goal at 0 "' + zero + '", else "' + usual + '"'];
    },
    // Each move with a weight, and no other, has a tick for a bar, which puts it on and off.
    barTick() {
      const errs = [];
      tab('moves');
      const pool = () => state().routine.blocks.moves;
      const ticks = $$('[data-action="mv-toggle-bar"]');
      if (ticks.length !== pool().filter((m) => m.dose.weight).length) errs.push('not each move with a weight, or one without, has a tick for a bar');
      const name = title(ticks[0].closest('.mv-row').querySelector('.mv-name'));
      const bar = () => pool().find((m) => m.name === name).bar;
      const was = !!bar();
      tap('[data-action="mv-toggle-bar"]');
      const other = !!bar();
      tap('[data-action="mv-toggle-bar"]');
      if (other === was || !!bar() !== was) errs.push('the tick for a bar on "' + name + '" does not put it on and off');
      return errs;
    },
    // What has the keyboard still has it after the redraw that its own key made.
    keyboard() {
      const errs = [];
      const stays = (sel, use) => {
        const el = $(sel);
        el.focus();
        use(el);
        if ($(sel) === el) errs.push(sel + ' was not drawn anew: nothing was tried');
        else if (document.activeElement !== $(sel)) errs.push('after one key on ' + sel + ' the next one goes nowhere');
      };
      tab('settings');
      const moves = state().settings.moves;
      stays('[data-key="moves"]', (el) => slide(el, moves > 5 ? moves - 1 : moves + 1));
      slide($('[data-key="moves"]'), moves);
      tab('today');
      for (let i = 0; i < 3; i++) stays('[data-region="knee"]', (el) => el.click());
      for (let i = 0; i < 2; i++) stays('.card .check', (el) => el.click());
      // A done card that a dial keeps out goes once its tick is taken off: the next one is not to get the keyboard.
      const first = () => title($('.card .card-name'));
      const card = first();
      tap('.card .check');
      for (let i = 0; i < 2; i++) tap('[data-region="knee"]');
      $('.card .check').focus();
      tap('.card .check');
      if (first() === card) errs.push('"' + card + '" stays with the knee at Skip: nothing was tried');
      else if (document.activeElement.matches('.check')) errs.push('with "' + card + '" gone, the next key ticks "' + first() + '"');
      tap('[data-region="knee"]');
      tab('moves');
      tap('[data-action="mv-form"]');
      $('#mv-name').focus();
      render();
      if (document.activeElement === $('#mv-name')) errs.push('a box he types in gets the keyboard back, its cursor at another place');
      tap('[data-action="mv-form"]');
      return errs;
    },
    // A key and a routine edit half typed in Settings, while a slider, a heart and a delete change the routine.
    settingsBoxes() {
      const errs = [];
      const text = () => $('#routine-json').value;
      const moves = () => state().routine.blocks.moves;
      const last = moves()[moves().length - 1].name;
      tab('settings');
      const shut = () => $$('.fold-body').filter((b) => b.hidden).length;
      const all = shut();
      $$('[data-action="settings-fold"]').forEach((b) => $('[data-fold="' + b.dataset.fold + '"]').click());
      if (all !== 4 || shut()) errs.push('the rows of Settings do not open');
      type('#coach-key', 'half a k');
      const edited = JSON.parse(text());
      edited.blocks.moves.find((m) => m.name === last).why = 'smoke typed';
      const typed = JSON.stringify(edited, null, 2);
      type('#routine-json', typed.slice(0, -1));           // its last bracket is still to come
      const stays = (after) => {
        if ($('#coach-key').value !== 'half a k') errs.push(after + ' emptied the box of the key');
        if (text() !== typed.slice(0, -1)) errs.push(after + ' undid what was typed in the routine editor');
      };
      const slider = $('[data-action="goal-weight"]');
      type('[data-action="goal-weight"]', trainingGoal().weight > 3 ? 2 : 4);
      const weight = +slider.value;
      if (slider.closest('.field').querySelector('.val').textContent !== String(weight)) errs.push('the number beside a slider does not go along');
      if (trainingGoal().weight === weight) errs.push('a slider sets its goal before the finger lifts');
      slide(slider, weight);
      stays('a slider');
      if (shut()) errs.push('a slider closes the rows of Settings');
      tab('moves');
      const gone = moves().map((m) => m.name);
      tap('[data-action="mv-delete"]');
      gone.splice(0, gone.length, ...gone.filter((n) => !moves().some((m) => m.name === n)));
      tap('[data-action="mv-enjoy"]');
      tab('settings');
      stays('a look at another tab');
      tap('[data-action="save-routine"]');
      tap('[data-action="toggle-at-gym"]');
      stays('a refusal');
      if (!$('#routine-errors.show')) errs.push('the routine editor does not say why it refused');
      const before = JSON.stringify(state().routine);
      const taken = (name) => ['a move named "' + name + '"', (r) => { r.blocks.moves.find((m) => m.name === last).name = name; }];
      [taken(''), taken(state().routine.blocks.warmupModules[0].moves[0].name),
        ['a dose without a unit', (r) => { delete r.blocks.moves[0].dose.unit; }],
        ['goals that are no list', (r) => { r.blocks.moves[0].goals = 5; }],
        ['care goals that are no list', (r) => { r.blocks.warmupModules[0].moves[0].care = 'posture'; }],
        ['a slider without a range', (r) => { r.structure.sliders.moves = 15; }]
      ].forEach(([what, spoil]) => {
        const bad = JSON.parse(typed);
        spoil(bad);
        type('#routine-json', JSON.stringify(bad));
        tap('[data-action="save-routine"]');
        if (JSON.stringify(state().routine) !== before || !$('#routine-errors.show')) errs.push('the routine editor took ' + what);
      });
      const want = copy(state().routine);
      want.blocks.moves.find((m) => m.name === last).why = 'smoke typed';
      type('#routine-json', typed);
      tap('[data-action="save-routine"]');
      if (!same(sorted(state().routine), sorted(want)) || trainingGoal().weight !== weight || gone.length !== 1 || this.hasMove(gone[0])) {
        errs.push('the routine saved from the editor is not the edit on top of what was changed since');
      }
      const now = JSON.stringify(state().routine, null, 2);
      if (text() !== now || $('#routine-errors.show')) errs.push('after a save the routine editor does not show the routine');
      type('#routine-json', 'x');
      tap('[data-action="routine-discard"]');
      if (text() !== now || !$('#routine-discard').hidden) errs.push('Discard does not bring the routine back');
      tap('[data-action="coach-save-key"]');
      if (localStorage.getItem(KEY) !== 'half a k' || $('#coach-key').value) errs.push('the key was not saved, or is still in its box');
      tap('[data-action="coach-clear-key"]');
      return errs;
    },
    // Typed in the athlete profile, and the box not left yet.
    typeProfile() {
      tab('settings');
      type('#coach-profile', 'smoke profile');
    },
    profileStored: () => (JSON.parse(localStorage.getItem(STORE)).settings.coachProfile === 'smoke profile' ? []
      : ['the athlete profile is not saved when the app goes out of view']),
    // What another open copy of the app would store: one more tick. This page gets no event of its own
    // write, as an app the phone had frozen gets none.
    otherCopyTicks(name) {
      const st = JSON.parse(localStorage.getItem(STORE));
      st.checks[name] = true;
      localStorage.setItem(STORE, JSON.stringify(st));
    },
    typeName: () => {
      tab('moves');
      type('#mv-name', 'half a na');
    },
    // Back in view: that tick is here and stays through a save, and the text is still in its box.
    otherCopySeen(name) {
      const errs = [];
      if ($('#mv-name').value !== 'half a na') errs.push('half-typed text was lost');
      tap('[data-action="mv-enjoy"]');
      if (!JSON.parse(localStorage.getItem(STORE)).checks[name]) errs.push('a save undid what another open copy had saved');
      return errs;
    },
    goalWeight: () => trainingGoal().weight,
    slideGoal() {
      tab('settings');
      return slide($('[data-action="goal-weight"]'));
    },
    // While an edit of a move stands in the routine editor it is renamed, another takes its name, and a third, deleted, gives
    // its name to a fourth: saved, each is there once, and the edit is on the move it was made on.
    editorRenamed() {
      const NEW = 'smoke editor';
      tab('settings');
      const typed = JSON.parse($('#routine-json').value);
      const [move, next, gone, last] = typed.blocks.moves;
      const count = typed.blocks.moves.length;
      move.why = 'smoke typed';
      type('#routine-json', JSON.stringify(typed));
      coachDoes([rename(move.name, NEW), rename(next.name, move.name), ['delete_move', { name: gone.name }], rename(last.name, gone.name)]);
      tab('settings');
      tap('[data-action="save-routine"]');
      const why = (name) => (poolMove(name) || {}).why;
      const errs = same([why(NEW), why(move.name), why(gone.name)], ['smoke typed', next.why, last.why]) && !this.hasMove(next.name) &&
        !this.hasMove(last.name) && state().routine.blocks.moves.length === count - 1 ? []
        : ['moves renamed while the routine editor held an edit are there twice, or the edit is on another one'];
      undo();
      undo();
      return errs;
    },
    // A second copy beside this one, tapped in turn: both hear of a save at once.
    async twoCopies() {
      const f = document.createElement('iframe');
      f.src = 'index.html';
      document.body.appendChild(f);
      await soon(() => f.contentWindow.__smoke && f.contentWindow.TumbleTrainer && f.contentWindow.__smoke.ready());
      const errs = [];
      const other = f.contentWindow.__smoke;
      const one = this.slideGoal();
      if (!await soon(() => other.goalWeight() === one)) errs.push('a second open copy did not take over a change');
      const profile = state().settings.coachProfile;
      tab('settings');
      type('#coach-profile', 'smoke half');
      const two = other.slideGoal();
      if (!await soon(() => this.goalWeight() === two)) errs.push('a change in a second open copy did not come here');
      if ($('#coach-profile').value !== 'smoke half') errs.push('a change in a second open copy took the half-typed athlete profile out of its box');
      type('#coach-profile', profile);
      $('#coach-profile').dispatchEvent(new Event('change', { bubbles: true }));
      f.remove();
      return errs;
    },
    // Fill the store, change something: the app must say it is not saved, until it is.
    storageFull() {
      const said = () => /Not saved/.test($('#app-header').textContent);
      let n = 0;
      for (let s = 'x'.repeat(1 << 20); s;) {
        try { localStorage.setItem('smoke.fill' + n, s); n++; } catch (e) { s = s.slice(Math.ceil(s.length / 2)); }
      }
      state().dismissed['smoke'.repeat(50)] = 1;            // the state itself must not fit any more
      tab('settings');
      const errs = said() ? [] : ['a save failed and the app did not say so'];
      const profile = state().settings.coachProfile;
      saveError = '';                                       // as before the first save that fails
      tab('settings');
      $('#app-header .errors').remove();
      $('#coach-profile').value += 'smoke'.repeat(50);
      $('#coach-profile').dispatchEvent(new Event('change', { bubbles: true }));
      if (!said()) errs.push('the athlete profile was not saved and the app did not say so');
      state().settings.coachProfile = profile;
      type('#coach-key', 'smoke-key');
      tap('[data-action="coach-save-key"]');
      if ($('#coach-key').value !== 'smoke-key' || !$('#coach-key-error.show')) errs.push('a key that was not saved is gone from its box, or nothing says so');
      ui.keyDraft = ui.keyError = '';
      while (n) localStorage.removeItem('smoke.fill' + --n);
      delete state().dismissed['smoke'.repeat(50)];
      tab('settings');
      if (said()) errs.push('the app says "Not saved" after it saved');
      return errs;
    },
    // Cut the stored state off half way. After a reload it must still be there, and said to be unreadable.
    // Cut off half way, or whole but with a fault its tab cannot be drawn with.
    spoilStored(cut) {
      const whole = localStorage.getItem(STORE);
      const odd = JSON.parse(whole);
      odd.view = 'moves';
      odd.routine.blocks.moves.forEach((m) => { m.care = 5; });
      const bad = cut ? whole.slice(0, whole.length / 2) : JSON.stringify(odd);
      sessionStorage.setItem('smoke.whole', whole);
      sessionStorage.setItem('smoke.bad', bad);
      localStorage.setItem(STORE, bad);
    },
    spoiltKept() {
      return this.stored() === sessionStorage.getItem('smoke.bad') && $('#unreadable-save')
        ? [] : ['a stored state that cannot be read or drawn was written over, or there is no way to save it'];
    },
    // The two buttons of that page: the first gives the stored text as it is, the second starts empty, after a reload.
    async spoiltSaved() {
      return await download('#unreadable-save') === sessionStorage.getItem('smoke.bad') ? []
        : ['"Save it to a file" does not give the stored text as it is'];
    },
    startEmpty() {
      window.__old = true;
      localStorage.setItem(KEY, 'smoke-key');
      tap('#unreadable-clear');
    },
    startedEmpty() {
      const st = state();
      const errs = st && st.session === 1 && !st.log.length && !$('.init-error') ? [] : ['"Start empty" does not start empty'];
      if (localStorage.getItem(KEY) !== 'smoke-key') errs.push('"Start empty" took the OpenAI key away');
      localStorage.removeItem(KEY);
      return errs;
    },
    unspoil: () => localStorage.setItem(STORE, sessionStorage.getItem('smoke.whole')),
    stored: () => localStorage.getItem(STORE),
    // The start failed: the page says so, and what is stored stays as it was.
    startFailed: (was) => (/Couldn’t start/.test(($('.init-error') || document.body).textContent) ? []
      : ['the routine file did not come and the app does not say that it could not start'])
      .concat(localStorage.getItem(STORE) === was ? [] : ['a start that failed changed what is stored']),
    // Delete a move, then roll back to the routine that had it. Returns its name.
    undoDelete() {
      const names = () => state().routine.blocks.moves.map((m) => m.name);
      tab('settings');
      tap('[data-action="save-routine"]');                 // as it is: that puts it in the history
      const had = names();
      tab('moves');
      tap('[data-action="mv-delete"]');
      const gone = had.filter((n) => !names().includes(n));
      undo();
      return gone.length === 1 ? gone[0] : null;
    },
    hasMove: (name) => !!poolMove(name),
    // The policy in index.html. Both addresses are answered by `main`, so nothing leaves the PC. What it refuses the
    // app itself is an error in the console, which fails the run at any other time.
    async locked() {
      const errs = [];
      let refused = 0;
      document.addEventListener('securitypolicyviolation', () => { refused++; });
      const box = document.createElement('div');
      box.innerHTML = '<b onclick="window.__ran = true"></b>';
      document.body.append(box);
      box.firstChild.click();
      box.remove();
      if (window.__ran) errs.push('a handler written into the page runs');
      const reach = (url) => fetch(url, { method: 'POST', body: '' }).then(() => true, () => false);
      if (await reach('https://example.com/')) errs.push('the page can send to any address');
      if (!await reach('https://api.openai.com/v1/responses')) errs.push('the page cannot reach OpenAI');
      if (!await web(COACH_PC + '/ask', { method: 'POST', body: '' }).then(() => true, () => false)) errs.push('the page cannot reach the PC');
      if (!errs.length && !await soon(() => refused === 2)) errs.push('the policy refused ' + refused + ' things, not 2');
      return errs;
    },
    // Export, damaged files, Clear, and the backup put back. The file is caught on its way to the downloads.
    async backup() {
      const errs = [];
      const real = window.alert;
      let said = 0;
      window.alert = () => { said++; };
      localStorage.setItem(KEY, 'smoke-key');
      tab('settings');
      const was = this.state();
      const text = await download('[data-action="export"]');
      if (!text) errs.push('Export gives no file');
      if (text.includes('smoke-key')) errs.push('the OpenAI key is in the backup');
      pick(text.slice(0, text.length / 2));
      if (!await soon(() => said) || this.state() !== was) errs.push('a backup cut off half way is not refused, or changed something');
      for (const bad of [{ log: 'text' }, { log: 5 }, { log: [{ exercises: 'text' }] }, { routineHistory: 'text' }]) {
        said = 0;
        pick(JSON.stringify(Object.assign(JSON.parse(text), bad)));
        if (!await soon(() => said) || this.state() !== was) errs.push('a backup with ' + JSON.stringify(bad) + ' is not refused, or changed something');
      }
      tap('[data-action="clear"]');
      if (!await soon(() => !state().log.length && state().session === 1)) errs.push('Clear left the log');
      tab('settings');
      pick(text);
      if (!await soon(() => this.state() === was)) {
        const old = JSON.parse(was);
        errs.push('a backup put back is not what was exported: ' + Object.keys(old).filter((k) => !same(old[k], sorted(state()[k]))));
      }
      if (localStorage.getItem(KEY) !== 'smoke-key') errs.push('a backup put back took the OpenAI key away');
      localStorage.removeItem(KEY);
      window.alert = real;
      return errs;
    },
    // Import this state as a backup of data version 15 (no warm-up, cool-down or daily modules yet),
    // with that same old routine in its history.
    importOld() {
      tab('settings');
      const old = copy(state());
      const b = old.routine.blocks;
      ['warmupModules', 'cooldownModules', 'dailyModules'].forEach((k) => { delete b[k]; });
      b.warmup = [];
      b.cooldown = [];
      old.routine.version = 15;
      old.routineHistory = [{ timestamp: '2026-07-12T12:00:00.000Z', routine: old.routine }];
      old.session = 4242;
      return pick(JSON.stringify(old));
    },
    imported: () => state().session === 4242,
    rollBack: () => tap('[data-action="rollback"]'),
    // The first set of the new day, tapped on the Gym tab as it was drawn when the app came back.
    firstSet() {
      if ($('.set-dot.filled, .card.is-done')) return ['back in view, the app still showed the day before'];
      if (scrollY) return ['back in view, the new day opened ' + Math.round(scrollY) + ' px down'];
      const logs = state().log.length;
      tap('.set-dot[data-round="0"], .set-dot[data-set="0"]');
      return state().log.length === logs && document.querySelectorAll('.set-dot.filled').length === 1 ? []
        : ['the first set of the new day was lost or logged for the day before'];
    }
  };
}

// Where two states differ: "path: before -> after".
function changed(a, b, at) {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [at + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b)];
  return [].concat(...Array.from(new Set(Object.keys(a).concat(Object.keys(b)))).map((k) => changed(a[k], b[k], at + '/' + k)));
}

// The standing rule: while a card stays completed, nothing about it changes and the plan keeps it.
function compare(prev, cur) {
  const errs = cur.wrong.slice();
  if (cur.failed) errs.push('the app fell back to its error page');
  ['gym', 'daily'].forEach((tab) => (cur.done[tab] || []).forEach((e) => {
    const was = (prev.done[tab] || []).find((p) => p.block === e.block && p.key === e.key);
    if (was && JSON.stringify(was) !== JSON.stringify(e)) errs.push(tab + ': completed card "' + e.key + '" changed');
    if (tab === 'gym' && e.block !== 'warmup' && !cur.plan[e.block].includes(e.key)) {
      errs.push('gym: completed "' + e.key + '" left the ' + e.block + ' plan');
    }
  }));
  cur.supersets.forEach((key) => {
    const apart = cur.done.gym.filter((e) => e.block === 'main' && key.slice(9).split('|').includes(e.key) && 'superset:' + e.group.join('|') !== key);
    if (apart.length) errs.push('completed ' + key + ' fell apart: ' + apart.map((e) => e.key).join(', '));
  });
  return errs;
}

// Sets done: `seen` holds what each move last showed, also of moves not on screen now. Only a click on
// a card's own controls may change it, and starts `seen` afresh.
function compareSets(seen, cur, click) {
  if (/ (check|set-done|round-done|prog|reset) /.test(click)) Object.keys(seen).forEach((name) => { delete seen[name]; });
  const errs = [];
  Object.keys(cur.sets).forEach((name) => {
    if (name in seen && seen[name] !== cur.sets[name]) {
      errs.push('"' + name + '" showed ' + seen[name] + ' sets done, now ' + cur.sets[name]);
    }
    seen[name] = cur.sets[name];
  });
  return errs;
}

// Where routine `a` is not as `b`, as readable lines. The order in a list of moves, goals or modules does not count.
function differences(a, b, at) {
  const isObj = (x) => x && typeof x === 'object';
  if (!isObj(a) || !isObj(b)) return a === b ? [] : [at + ' is ' + JSON.stringify(a) + ', new installs have ' + JSON.stringify(b)];
  const keyed = (x) => (Array.isArray(x) ? Object.fromEntries(x.map((v, i) => [isObj(v) ? v.id || v.name || i : v, v])) : x);
  a = keyed(a);
  b = keyed(b);
  return [].concat(...[...new Set(Object.keys(a).concat(Object.keys(b)))].map((k) => differences(a[k], b[k], at + ' > ' + k)));
}

const app = require('./app.js');
const SEED_FILE = fs.readFileSync(path.join(ROOT, 'routine-seed.json'), 'utf8');
// The state of a new install, which the app then works on.
const fresh = () => {
  const st = app.freshState(JSON.parse(SEED_FILE));
  app._set(st);
  return st;
};
const fail = (errs) => { if (errs.length) throw new Error(errs.join('\n')); };

// The seed never reaches an install that is there already; only a migration does. Runs in Node, without the browser.
function oldInstalls() {
  const git = (args, input) => execFileSync('git', ['-C', ROOT, ...args], { input: input, windowsHide: true, maxBuffer: 1e8 });
  const now = JSON.parse(SEED_FILE);
  app._setSeed(now);
  // Known and left alone: until version 5 a move of one day only was so by its block, and kept the tag of that day.
  const dayTag = /^ > blocks > moves > (Face pulls or band pull-aparts > tags > day-a|Leg press \(light-moderate\) > tags > day-b) /;
  const errs = [];
  const commits = String(git(['log', '--format=%h', '--', 'routine-seed.json'])).trim().split('\n');
  // Every version by one call, as each start of git takes a second on a busy PC: "<id> blob <size>", then the file.
  let files = git(['cat-file', '--batch'], commits.map((c) => c + ':routine-seed.json\n').join(''));
  commits.forEach((c) => {
    const head = files.indexOf('\n') + 1;
    const end = head + +String(files.subarray(0, head)).trim().split(' ')[2];
    const text = String(files.subarray(head, end));
    files = files.subarray(end + 1);
    const old = JSON.parse(text);
    const load = (routine, rest) => app.normalizeState(Object.assign({ routine: routine, settings: {}, session: 0, log: [] }, rest));
    const where = 'an install of data version ' + old.version + ' (' + c + '), updated: ';
    differences(load(old).routine, now, '').filter((d) => !(old.version <= 5 && dayTag.test(d))).forEach((d) => errs.push(where + d));

    const his = JSON.parse(text);
    const pool = app.collectPools(his).find((p) => p.some((m) => m.name === 'Dead bug'));
    const bug = pool.find((m) => m.name === 'Dead bug');
    bug.dose.amount += 1;
    his.structure = Object.assign({}, his.structure, { sliders: { moves: [4, 9] } });
    pool.push(Object.assign({}, bug, { name: 'His own move' }));
    app.collectPools(his).forEach((p) => p.splice(0, p.length, ...p.filter((m) => m.name !== 'V-ups')));
    const st = load(his, { intensity: { 'Hollow body hold': { level: 1 } }, deletedMoves: ['V-ups'] });
    const has = (name) => app.findExerciseByName(st.routine, name);
    if (!has('His own move')) errs.push(where + 'his own move is gone');
    if (has('V-ups')) errs.push(where + 'a move he deleted is back');
    if (old.version > 5 && st.routine.structure.sliders.moves.join() !== '4,9') errs.push(where + 'his range of the moves slider is not kept');
    if (old.version > 5 && st.settings.moves !== 9) errs.push(where + 'the number of moves is outside the range of its slider');
    if (has('Dead bug').dose.amount !== bug.dose.amount) errs.push(where + 'a dose he changed is not kept');
    if ((st.intensity['Hollow body hold'] || {}).level !== 1) errs.push(where + 'a ladder step is lost');
    if (old.version === 28) {
      const renamed = JSON.parse(text);
      Object.assign(renamed.blocks.moves.find((m) => m.name === 'Bridge push-ups'), { name: 'His bridge', was: ['Bridge push-ups'] });
      if (app.moveLoad(app.findExerciseByName(load(renamed).routine, 'His bridge'), 'lumbar') !== 2) errs.push(where + 'a bridge the Coach renamed does not load the back');
    }
  });
  fail(errs.length > 12 ? errs.slice(0, 12).concat('... ' + errs.length + ' in all') : errs);
  return commits.length;
}

// One wrong number, typed, from the Coach or in a backup, must not freeze the app: it would again at every start.
// Numbers that end, if late, so that a fault fails here and does not hang the test.
function wrongNumbers() {
  const errs = [];
  const dose = (sets, amount) => ({ sets: sets, amount: amount, unit: 'reps' });
  [[dose(3, 1e5)], [dose(3, 10), { step: 0.0001 }], [dose(3, 10), { max: 1e5 }], [dose(3, 10), { maxSets: 1e5 }],
    [Object.assign(dose(3, 1e5), { weight: 50 })]].forEach(([d, p]) => {
    const n = app.progressionLadder({ name: 'x', dose: d, progression: p }).length;
    if (n > 1010) errs.push('a ladder of ' + n + ' steps for ' + JSON.stringify([d, p]));
  });
  const heavy = app.progressionLadder({ name: 'x', dose: Object.assign(dose(3, 10), { weight: 135 }), progression: { step: 1, max: 12, weightStep: 10 } });
  if (heavy.length < 100 || heavy[14].weight !== 175 || heavy[15].weight !== 185) errs.push('a weight does not go on past its fifth step up');
  [[{ weight: 45 }, { weightStep: 2.2 }], [{ amount: 0.5 }, { step: 0.1, max: 3 }]].forEach(([d, p]) => {
    const odd = app.progressionLadder({ name: 'x', dose: Object.assign(dose(3, 10), d), progression: p }).find((e) => /\d{7}/.test(e.amount + ' ' + e.weight));
    if (odd) errs.push('a ladder in fractions has a step of ' + odd.amount + ' at ' + odd.weight);
  });
  const kept = (d) => [
    app.normalizeDone({ gym: [{ block: 'main', key: 'x', moves: [{ name: 'x', dose: dose(3, 10) }], dose: d }] }).gym.length,
    Object.keys(app.normalizeSessionTweaks({ session: 1, doses: { x: d } }, 1).doses).length].join();
  if (kept(dose(8, 10)) !== '1,1') errs.push('a dose of 8 sets, done or for today, is lost at the next start');
  if (kept(dose(1e6, 10)) !== '0,0') errs.push('a stored dose of a million sets is drawn');
  const st = fresh();
  st.routine.goals.find((g) => g.kind === 'training').weight = 20;
  if (app.normalizeState(st).routine.goals.find((g) => g.kind === 'training').weight !== 10) errs.push('a goal weight of 20 counts for more than the 10 its slider says');
  const next = app.renderDose({ name: 'x', doneDose: { sets: 1, amount: 5, unit: 'min' }, dose: { sets: 1, amount: 300, unit: 'sec' } });
  if (!next.includes('next time 1 × 300 sec')) errs.push('done at 5 min, a dose of 300 sec reads "' + next + '"');
  return errs;
}

// The plates for each side of a bar, the bar itself taken off first.
function perSide() {
  fresh();
  const line = (weight, bar) => app.renderDose({ name: 'x', bar: bar, dose: { sets: 3, amount: 10, unit: 'reps', weight: weight } });
  return [[135, 45, ' (45/side)'], [70, 45, ' (12.5/side)'], [45, 45, ' (empty bar)'], [40, 45, ''], [145, 55, ' (45/side)'], [180, undefined, '']]
    .filter(([weight, bar, want]) => line(weight, bar) !== '3 × 10 reps @ ' + weight + ' lb' + want)
    .map(([weight, bar]) => weight + ' lb with a bar of ' + bar + ' reads "' + line(weight, bar) + '"');
}

// Three of four sets done, then ▼ down to a dose of two: both dots are filled, and a tap on the last must do something.
function fewerSets() {
  const ex = { name: 'x', dose: { sets: 2, amount: 10, unit: 'reps' } };
  const st = fresh();
  st.setsDone.x = 3;
  app.setDone(ex, 'floor', 1);
  if (st.setsDone.x !== 1) return ['three sets done of a dose now two: a tap on the last dot leaves ' + st.setsDone.x];
  app.setDone(ex, 'floor', 1);
  return st.setsDone.x === 2 && st.checks.x ? [] : ['that dot tapped again does not complete the move'];
}

// Done at three sets, its step then brought down to two, and its last dot taken back: two of two is done, at the dose of two.
// Seen on the Gym tab, for a move and for a superset.
function takenBack() {
  const errs = [];
  [false, true].forEach((together) => {
    const st = fresh();
    st.autoSuperset = together;
    st.routine.blocks.moves.forEach((m) => {
      m.dose.sets = 2;
      m.progression = { max: m.dose.amount, maxSets: 3 };      // the next step is a set more
      if (m.muscle) delete m.dose.weight;
    });
    const plan = app.supersetPlan(app.buildSession(st), st.setsDone);
    const card = together ? [...plan.values()][0]
      : [].concat(...app.buildSession(st).blocks.map((b) => b.exercises)).find((ex) => ex.muscle);
    if (!card) { errs.push('no superset in the first session, so a round taken back was not tried'); return; }
    const moves = card.moves || [card], what = together ? 'a superset' : 'a move';
    const now = () => [...app.supersetPlan(app.buildSession(st), st.setsDone).values()].find((c) => c.name === card.name);
    const tap = (k) => (together ? app.roundDone(now(), k) : app.setDone(card, 'floor', k));
    moves.forEach((ex) => { st.intensity[ex.name] = { level: 1 }; });
    [0, 1, 2].forEach(tap);
    app.syncDone();
    if (!moves.every((ex) => st.checks[ex.name] && app.loggedDose(ex).sets === 3)) { errs.push(what + ' with three sets done is not done at three'); return; }
    st.intensity = {};
    tap(2);
    app.syncDone();
    if (!moves.every((ex) => st.checks[ex.name] && st.setsDone[ex.name] === 2 && app.loggedDose(ex).sets === 2)) errs.push(what + ' with two of two sets left is not done at two');
    tap(1);
    app.syncDone();
    if (moves.some((ex) => st.checks[ex.name] || st.setsDone[ex.name] !== 1)) errs.push(what + ' with one of two sets left is still done');
  });
  return errs;
}

// A dose of the Coach's for today only stays on the card when ▲ is tapped: the line under the buttons says what the step is.
function todayOnly() {
  const st = fresh();
  const errs = [];
  st.routine.blocks.moves.forEach((move) => {
    const today = Object.assign({}, move.dose, { amount: move.dose.amount + 1000 });
    st.sessionTweaks = { session: st.session, drops: [], adds: [], doses: { [move.name]: today } };
    const [ex] = app.applySessionTweaks(st, [move]);
    st.log = [1, 2, 3, 4].map(() => ({ exercises: [{ name: move.name, done: true, dose: today }] }));
    const ladder = app.progressionLadder(move);
    if (ladder.length < 3) return;
    st.intensity[move.name] = { level: 1 };
    const html = app.renderProgression(ex, 0);
    if (!html.includes('next time ' + app.formatDose(Object.assign({ unit: move.dose.unit }, ladder[1])))) errs.push('"' + move.name + '", with a dose for today, does not say what step 2 is');
    if (html.includes('ready-pip')) errs.push('"' + move.name + '" is marked ready for more by a dose for one day');
  });
  return errs;
}

// What the Coach takes out of today's session or puts in, and then the other way round; a move put in goes when it is
// switched off or a dial forbids it, and then the Coach cannot put it in.
function todayTweaks() {
  const st = fresh();
  const errs = [];
  const has = (name) => app.buildSession(st).blocks.filter((b) => ['floor', 'weights', 'machines'].includes(b.key))
    .reduce((n, b) => n + b.exercises.filter((ex) => ex.name === name).length, 0);
  const does = (tool, name) => {
    const trial = app.coachTrialBase();
    const res = app.applyCoachTool(tool, { name }, trial);
    if (res.ok) st.sessionTweaks = trial.sessionTweaks;
    return res;
  };
  const want = (n, name, what) => { if (has(name) !== n) errs.push('"' + name + '", ' + what + ', is in today\'s session ' + has(name) + ' times'); };
  const pool = st.routine.blocks.moves;
  const planned = pool.find((m) => has(m.name));
  const other = pool.find((m) => !has(m.name) && !m.disabled && (m.loads || {}).knee);
  for (const [name, tools] of [[planned.name, ['remove', 'add', 'remove']], [other.name, ['add', 'remove', 'add']]]) {
    tools.forEach((tool) => {
      const res = does('tweak_today_' + tool, name);
      if (!res.ok) errs.push(res.error);
      want(tool === 'add' ? 1 : 0, name, 'after ' + tool);
    });
  }
  const barred = (what, reason) => {
    want(0, other.name, 'put in and then ' + what);
    st.sessionTweaks = null;
    const res = does('tweak_today_add', other.name);
    if (res.ok || !reason.test(res.error)) errs.push('a move ' + what + ' can be put in today, or the Coach is not told why not: ' + res.error);
  };
  st.readiness.knee = 'skip';
  barred('kept out by a dial', /readiness for knee/);
  st.readiness.knee = 'good';
  does('tweak_today_add', other.name);
  other.disabled = true;
  barred('switched off', /is disabled/);
  return errs;
}

// Each goal the Coach may delete is gone from every move, and what is left is a routine the app takes. One that a move
// of a module cannot do without, and the last training goal, it is refused.
function goalGone() {
  const st = fresh();
  const errs = [];
  const moves = (routine) => [].concat(...app.collectPools(routine));
  const users = (routine, id) => moves(routine).filter((m) => id in (m.goalScores || {}) || (m.care || []).concat(m.goals || []).includes(id));
  st.routine.goals.forEach((goal) => {
    const trial = app.coachTrialBase();
    const only = moves(trial.routine).filter((m) => m.goals && m.goals.length && m.goals.every((id) => id === goal.id));
    const drop = () => app.applyCoachTool('delete_goal', { goalId: goal.id }, trial);
    if (only.length) {
      if (drop().ok) errs.push('the goal "' + goal.name + '" can be deleted, though a move serves no other');
      only.forEach((m) => { m.goals.push(st.routine.goals.find((g) => g !== goal).id); });
    }
    const res = drop();
    if (!res.ok) errs.push(res.error);
    const left = users(trial.routine, goal.id).map((m) => m.name);
    if (left.length || trial.routine.goals.some((g) => g.id === goal.id)) errs.push('the goal "' + goal.name + '", deleted, is still there, in ' + left);
    if (moves(trial.routine).length !== moves(st.routine).length) errs.push('the goal "' + goal.name + '" took moves along');
    errs.push(...app.validateRoutine(trial.routine).errors);
  });
  const last = app.coachTrialBase();
  last.routine.goals = last.routine.goals.filter((g) => g.kind !== 'training').concat(app.trainingGoals(st.routine)[0]);
  if (app.applyCoachTool('delete_goal', { goalId: app.trainingGoals(st.routine)[0].id }, last).ok) errs.push('the last training goal can be deleted');
  const add = (more) => app.applyCoachTool('add_move', { move: Object.assign({ name: 'smoke unscored', section: 'floor', why: 'x',
    dose: { sets: 3, amount: 10, unit: 'reps' }, goalScores: {} }, more) }, last).ok;
  if (add() || !add({ enjoyment: 6 })) errs.push('the Coach may add a move no session picks, or not one on Always');
  return errs;
}

// The Coach's new tag, family or goal waits for Apply, and he makes one of that name himself: one is left, and the edits after it go by it.
function madeMeanwhile() {
  const errs = [];
  const name = 'Smoke new';
  [['add_tag', 'tags', {}, { tags: ['smoke-new'] }], ['add_family', 'families', { phase: 'trunk' }, { family: 'smoke-new' }],
    ['add_goal', 'goals', { kind: 'training' }, { goalScores: { 'smoke-new': 5 } }]].forEach(([tool, list, more, patch]) => {
    const st = fresh();
    const move = st.routine.blocks.moves[0].name;
    const args = Object.assign({ name }, more);
    const staged = app.coachTrialBase();
    const calls = [[tool, args], ['update_move', { name: move, patch }]].map(([n, a]) => Object.assign({ name: n, args: a }, app.applyCoachTool(n, a, staged)));
    const made = (routine) => routine[list].filter((x) => x.name === name).length;
    const plain = app.coachReplay({ calls, day: st.dayStamp });
    if (plain.misfits.length || made(plain.trial.routine) !== 1) errs.push(tool + ' does not come through Apply');
    const his = app.coachTrialBase();
    app.applyCoachTool(tool, args, his);
    st.routine = his.routine;
    const { trial, misfits } = app.coachReplay({ calls, day: st.dayStamp });
    if (made(trial.routine) !== 1 || misfits.length !== 1) errs.push(tool + ' makes a second one of a name he made meanwhile, or does not say so');
    errs.push(...app.validateRoutine(trial.routine).errors);
  });
  return errs;
}

// What a session logs of the settings is a copy of its own, without the athlete profile.
function logsSettings() {
  const st = fresh();
  st.settings.coachProfile = 'smoke profile';
  st.settings.tagPriority.smoke = 2;
  app.finishSession();
  st.settings.tagPriority.smoke = 5;
  const logged = st.log[0].settings;
  const errs = [];
  if (logged.moves !== st.settings.moves || logged.tagPriority.smoke !== 2) errs.push('a logged session has not the settings it was done with');
  if (JSON.stringify(st.log).includes('smoke profile')) errs.push('a logged session has a copy of the athlete profile');
  if (st.settings.coachProfile !== 'smoke profile') errs.push('logging a session took the athlete profile out of Settings');
  return errs;
}

// Three rounds of a superset of moves of 3 and 4 sets, then the day ends: the first is done, the second is not.
function setsLogged() {
  const st = fresh();
  const [a, b] = app.buildSession(st).blocks.find((bl) => bl.key === 'floor').exercises;
  Object.assign(st.setsDone, { [a.name]: app.effectiveDose(a).sets, [b.name]: app.effectiveDose(b).sets - 1 });
  app.finishSession();
  const done = st.log[0].exercises.filter((ex) => ex.done).map((ex) => ex.name).join();
  return done === a.name ? [] : ['with all sets of "' + a.name + '" done and not all of "' + b.name + '", the log has as done: ' + (done || 'nothing')];
}

// What makes a Daily day, and what the Coach is told of it. The gym and the Daily tab share the tick of a card both show.
function dailyDay() {
  const errs = [];
  const day = (tick, want) => {
    const st = fresh();
    // So that the Daily tab has a warm-up card the gym has not.
    Object.assign(st.settings, { warmupMode: 'short', cooldownMode: 'short', dailyMode: 'long' });
    const gym = app.buildSession(st).blocks;
    const of = (key) => [].concat(...gym.filter((bl) => bl.key === key).map((bl) => bl.exercises));
    const both = app.buildWarmup(st, 'daily').find((ex) => of('warmup').some((x) => x.group === ex.group));
    const own = app.buildWarmup(st, 'daily').find((ex) => !of('warmup').some((x) => x.group === ex.group));
    const main = of('floor')[0];
    const cool = app.buildCooldown(st, 'daily')[0];
    const names = { both: 'warmup:' + both.group, own: 'warmup:' + own.group, main: main.name, cool: cool.name, practice: app.buildDaily(st)[0].name };
    tick.forEach((k) => { st.checks[names[k]] = true; });
    app.syncDone();
    st.dayStamp = '2000-01-01';
    app.rolloverNewDay();
    const got = [st.log, st.dailyLog].map((log) => log.map((e) => e.exercises.filter((ex) => ex.done).length).join()).join(' / ');
    if (got !== want) errs.push('with ' + (tick.join(' and ') || 'nothing') + ' ticked, the gym / Daily log has "' + got + '" cards done, not "' + want + '"');
    return { told: app.coachWorkoutHistoryContext('2000-01-02'), main: main, cool: cool };
  };
  day([], ' / ');
  day(['both'], ' / 1');
  day(['own'], ' / 1');
  day(['practice', 'both'], ' / 2');
  day(['main', 'both'], '2 / ');
  day(['main', 'own'], '1 / 1');
  day(['main', 'both', 'practice'], '2 / 1');
  const cool = day(['cool'], ' / 1');
  const main = day(['main'], '1 / ');
  [[cool.told, cool.cool], [main.told, main.main]].forEach(([told, ex]) => {
    if (!told.includes(ex.name + ' ' + app.formatDose(ex.dose))) errs.push('the Coach is not told at what dose "' + ex.name + '" was done');
  });
  return errs;
}

// One move more or fewer is offered only when it makes the session longer or shorter: at home the moves that fit run out
// long before the slider does. At each number of moves, at the gym and at home, after all done and after little done.
function offersCount() {
  const errs = [];
  const seen = {};
  [true, false].forEach((atGym) => [1, 0].forEach((all) => {
    for (let moves = 4; moves <= 14; moves++) {
      const st = fresh();
      Object.assign(st.settings, { moves: moves, atGym: atGym });
      const length = (n) => app.sessionMoveCost(app.selectMoves(Object.assign({}, st, { settings: Object.assign({}, st.settings, { moves: n }) })), true, st.routine);
      for (let i = 0; i < 3; i++) {
        const main = [].concat(...app.buildSession(st).blocks.filter((bl) => bl.key !== 'warmup' && bl.key !== 'cooldown').map((bl) => bl.exercises));
        st.log.push({ session: st.session++, settings: Object.assign({}, st.settings), exercises: main.map((ex, k) => ({ name: ex.name, done: !!all || k === 0 })) });
      }
      const changes = length(moves + (all ? 1 : -1)) !== length(moves);
      const offer = !!app.volumeNudge(st);
      seen[atGym + ' ' + offer] = true;
      if (offer !== changes) {
        errs.push((all ? 'one move more' : 'one move fewer') + ' than ' + moves + (atGym ? ' at the gym' : ' at home') +
          (offer ? ' is offered and changes nothing' : ' is not offered'));
      }
    }
  }));
  if (Object.keys(seen).length < 4) errs.push('the offer of one move more or fewer was not tried both ways');
  return errs;
}

// What steers his sessions from day to day. Two moves are the same but for one thing, and there is room for one: the
// first wins a draw, so the second in the session means that thing counts. The rest is on the routine of a new install.
function steers() {
  const errs = [];
  const did = (name) => ({ exercises: [{ name: name, done: true }] });
  const wins = (set) => {
    const st = fresh();
    const [a, b] = ['a', 'b'].map((name) => ({ name: name, section: 'floor', dose: { sets: 3, amount: 10, unit: 'reps' }, goalScores: { core: 5 } }));
    st.routine.blocks.moves = [a, b];
    st.settings.moves = 1;
    set(a, b, st);
    return app.selectMoves(st).map((m) => m.name).join();
  };
  const goal = (st, id) => st.routine.goals.find((g) => g.id === id);
  const helper = (dial) => (a, b, st) => { b.helps = ['shin']; b.goalScores = { core: 1 }; st.readiness.shins = dial; };
  const duels = {
    'nothing sets them apart': ['a', () => {}],
    'the goal of the second weighs more': ['b', (a, b, st) => { b.goalScores = { flip: 5 }; goal(st, 'core').weight = 4; goal(st, 'flip').weight = 7; }],
    'the goal of the second weighs less': ['a', (a, b, st) => { b.goalScores = { flip: 5 }; goal(st, 'core').weight = 7; goal(st, 'flip').weight = 4; }],
    'the second has a heart more': ['b', (a, b) => { b.enjoyment = 4; }],
    'the first has a heart less': ['b', (a) => { a.enjoyment = 2; }],
    'the first was done last time': ['b', (a, b, st) => { st.log = [did('a')]; }],
    'the first was done last time, under its old name': ['b', (a, b, st) => { a.was = ['old']; st.log = [did('old')]; }],
    'the first was done after the second': ['b', (a, b, st) => { st.log = [did('b'), did('a')]; }],
    'the tag of the second has a higher priority': ['b', (a, b, st) => { st.routine.tags.push({ id: 'smoke', name: 'smoke' }); b.tags = ['smoke']; st.settings.tagPriority.smoke = 4; }],
    'the tag of the first has a lower priority': ['b', (a, b, st) => { st.routine.tags.push({ id: 'smoke', name: 'smoke' }); a.tags = ['smoke']; st.settings.tagPriority.smoke = 2; }],
    'the second is for day B, on day B': ['b', (a, b, st) => { b.tags = ['day-b']; st.session = 2; }],
    'the first is for day A, on day B': ['b', (a, b, st) => { a.tags = ['day-a']; st.session = 2; }],
    'the second needs the gym he is at': ['b', (a, b) => { b.tags = ['gym-only']; }],
    'the second, far weaker, helps the shins, at Light': ['b', helper('light')],
    'the second, far weaker, helps the shins, at Good': ['a', helper('good')]
  };
  Object.keys(duels).forEach((what) => {
    const got = wins(duels[what][1]);
    if (got !== duels[what][0]) errs.push('of two moves the session has "' + got + '", not "' + duels[what][0] + '", though ' + what);
  });

  const BUILD = { warmup: app.buildWarmup, cooldown: app.buildCooldown, daily: app.buildDaily };
  const block = (key, context, set) => {
    const st = fresh();
    if (set) set(st);
    return BUILD[key](st, context).map((m) => m.group + ': ' + m.name);
  };
  const b = fresh().routine.blocks;
  const has = (list, id) => list.some((x) => x.indexOf(b.warmupModules.find((m) => m.id === id).name + ': ') === 0);
  const mode = (key, value) => (st) => { st.settings[key] = value; goal(st, 'aerial').weight = 5; };

  // Longer has all that shorter has and something more; with the modules of a new install only the warm-up has more than
  // Standard at Long. The Daily tab has one length for its three blocks.
  [['warmup', 'gym-impact', 'warmupMode'], ['cooldown', 'gym-impact', 'cooldownMode'], ['warmup', 'daily', 'dailyMode'], ['cooldown', 'daily', 'dailyMode'], ['daily', 'daily', 'dailyMode']].forEach(([key, context, setting]) => {
    const [short, standard, long] = ['short', 'standard', 'long'].map((m) => block(key, context, mode(setting, m)));
    const more = (x, y, by) => y.length >= x.length + by && x.every((n) => y.includes(n));
    if (!more(short, standard, 1) || !more(standard, long, key === 'warmup' ? 1 : 0)) {
      errs.push(setting + ' changes nothing or the wrong thing in the ' + key + ' (' + context + '): ' + [short, standard, long].map((x) => x.length) + ' moves');
    }
  });
  // On the Daily tab each day done there has another turn than the one before, however many gym sessions (`gym`) lie between.
  const rest = (n, gym) => (st) => {
    st.settings.dailyMode = 'standard';
    st.log = Array.from({ length: gym || 0 }, (x, i) => ({ date: '2026-01-1' + i, exercises: [] }));
    st.session = 1 + st.log.length;
    st.dailyLog = Array.from({ length: n }, (x, i) => ({ date: '2026-01-1' + i, exercises: [] }));
  };
  [['warmup', 'warmupModules'], ['cooldown', 'cooldownModules']].forEach(([key, list]) => {
    const seen = new Set([].concat(...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => block(key, 'daily', rest(n)))));
    b[list].filter((m) => !m.disabled && (!m.contexts || m.contexts.includes('daily'))).forEach((m) => {
      if (![...seen].some((x) => x.indexOf(m.name + ': ') === 0)) errs.push('ten Daily days in a row and "' + m.name + '" was never in the ' + key);
    });
    for (let n = 0; n < 10; n++) [0, 1, 2].forEach((gym) => {
      if (String(block(key, 'daily', rest(n, 3))) === String(block(key, 'daily', rest(n + 1, 3 + gym)))) errs.push('two Daily days with ' + gym + ' gym sessions between them have the same ' + key);
    });
  });
  // A warm-up card ticked on one tab has the moves done there on the other too.
  ['today', 'daily'].forEach((view) => {
    const st = fresh();
    rest(1)(st);
    st.settings.warmupMode = st.settings.dailyMode = 'long';
    st.view = view;
    const cards = (tab) => app.warmupGroups(tab === 'today' ? app.buildSession(st).blocks.find((bl) => bl.key === 'warmup').exercises : app.buildWarmup(st, 'daily'))
      .filter((it) => it.kind === 'group').map((it) => [it.card.name, it.card.moves.map((m) => m.name).join()]);
    const [here, there] = [cards(view), new Map(cards(view === 'today' ? 'daily' : 'today'))];
    const other = here.find(([name, moves]) => there.has(name) && there.get(name) !== moves);
    if (!other) { errs.push('no warm-up card has other moves on the Gym than on the Daily tab'); return; }
    st.checks[other[0]] = true;
    app.syncDone();
    const now = new Map(cards(view === 'today' ? 'daily' : 'today')).get(other[0]);
    if (now !== other[1]) errs.push('ticked on the tab ' + view + ' with ' + other[1] + ', the card has ' + now + ' on the other');
  });
  // One that comes to the other tab only later, after a tap on Harder, has the dose it was done at there too.
  {
    const st = fresh();
    Object.assign(st.settings, { warmupMode: 'long', dailyMode: 'short' });
    const card = 'warmup:' + b.warmupModules.find((m) => m.id === 'shoulders').name;
    const doses = (tab) => st.doneToday[tab].filter((e) => e.key === card).map((e) => e.moves.map((m) => app.formatDose(m.doneDose)).join()).join();
    st.checks[card] = true;
    app.syncDone();
    app.stepLevel(st.doneToday.gym.find((e) => e.key === card).moves[0], 1);
    st.settings.dailyMode = 'long';
    app.syncDone();
    if (!doses('gym') || doses('gym') !== doses('daily')) errs.push('a warm-up card done at ' + doses('gym') + ' has ' + doses('daily') + ' on the Daily tab');
  }
  // A cool-down move that takes turns, done on one tab, is the one the other shows, and no second one beside it.
  ['today', 'daily'].forEach((view) => {
    const st = fresh();
    rest(1)(st);
    st.settings.cooldownMode = st.settings.dailyMode = 'long';
    const turn = b.cooldownModules.find((m) => m.id === 'hips-extra').name;
    const shown = (tab) => (tab === 'today' ? app.buildSession(st).blocks.find((bl) => bl.key === 'cooldown').exercises : app.buildCooldown(st, 'daily'))
      .filter((m) => m.group === turn).map((m) => m.name).join();
    const other = view === 'today' ? 'daily' : 'today';
    const did = shown(view);
    if (!did || !shown(other) || did === shown(other)) { errs.push('"' + turn + '" has not two moves in turns on the two tabs'); return; }
    st.checks[did] = true;
    app.syncDone();
    if (shown(other) !== did || shown(view) !== did) errs.push('with ' + did + ' done on the tab ' + view + ', the other asks for ' + shown(other));
  });
  // In twelve sessions every move that takes turns has had one.
  [['warmup', 'gym-impact', 'warmupModules'], ['cooldown', 'gym-impact', 'cooldownModules']].forEach(([key, context, list]) => {
    const seen = new Set();
    for (let n = 1; n <= 12; n++) block(key, context, (st) => { st.session = n; }).forEach((x) => seen.add(x));
    b[list].filter((m) => !m.disabled && (!m.contexts || m.contexts.includes(context))).forEach((m) => m.moves.forEach((mv) => {
      if (!seen.has(m.name + ': ' + mv.name)) errs.push('twelve sessions at the gym and "' + mv.name + '" was never in the ' + key);
    }));
  });
  // A region at Skip has nothing in the warm-up that jumps on it or bears weight on it; at Good each of these comes in its turn.
  [['shins', 'raise'], ['knee', 'raise'], ['foot', 'raise'], ['wrist', 'Weight-bearing wrist rocks'], ['back', 'Leg lifts'], ['back', 'Curl + leg lift combo']].forEach(([dial, what]) => ['good', 'skip'].forEach((level) => {
    let there = false;
    for (let n = 1; n <= 12; n++) {
      const list = block('warmup', 'gym-impact', (st) => { st.session = n; st.readiness[dial] = level; });
      there = there || (what === 'raise' ? has(list, what) : list.some((x) => x.endsWith(': ' + what)));
    }
    if (there !== (level === 'good')) errs.push('with ' + dial + ' at ' + level + ' twelve warm-ups have ' + (there ? '' : 'never ') + '"' + what + '"');
  }));
  // A region at Light brings its preparation into even the shortest warm-up; a sore back takes the jumps out of it.
  [['wrist', 'wrists'], ['shins', 'ankles'], ['foot', 'ankles']].forEach(([dial, id]) => ['good', 'light'].forEach((level) => {
    const there = has(block('warmup', 'gym-lift', (st) => { st.settings.warmupMode = 'short'; st.readiness[dial] = level; }), id);
    if (there !== (level === 'light')) errs.push('with ' + dial + ' at ' + level + ' the short warm-up has ' + (there ? '' : 'not ') + 'the module "' + id + '"');
  }));
  ['good', 'light', 'skip'].forEach((level) => {
    const there = has(block('warmup', 'gym-impact', (st) => { st.readiness.back = level; }), 'potentiate');
    if (there !== (level === 'good')) errs.push('with back at ' + level + ' the warm-up has ' + (there ? '' : 'no ') + 'jumps');
  });
  // On the Daily tab a move goes when every training goal it is for is at 0, unless it is for a care goal too.
  const training = fresh().routine.goals.filter((g) => g.kind === 'training').map((g) => g.id);
  [0, 5].forEach((weight) => {
    const got = block('daily', 'daily', (st) => { training.forEach((id) => { goal(st, id).weight = weight; }); });
    const want = [].concat(...b.dailyModules.map((m) => m.moves)).filter((m) => weight || m.goals.some((id) => !training.includes(id)));
    if (got.length !== want.length || !want.length) errs.push('with all goals at ' + weight + ' the daily practice is ' + got.join(', '));
  });

  // Who shares a superset, in 60 sessions with each number of moves.
  const load = (m, key) => (m.loads || {})[key] || 0;
  const arms = (m) => load(m, 'wrist') >= 2 || load(m, 'elbow') >= 2;
  const why = (x, y) => (x.muscle === y.muscle ? 'the same muscle'
    : x.family && x.family === y.family ? 'the same family'
    : (x.fatigue || 3) + (y.fatigue || 3) > 6 ? 'too tiring together'
    : arms(x) && arms(y) ? 'both on the arms'
    : load(x, 'impact') && load(y, 'impact') ? 'both jumps'
    : x.qualitySensitive && y.qualitySensitive && !load(x, 'impact') && !load(y, 'impact') ? 'both need full care'
    : x.noSuperset || y.noSuperset ? 'one is to stand alone' : '');
  const wrong = new Set();
  let pairs = 0;
  [6, 9, 12, 15].forEach((moves) => {
    const st = fresh();
    st.settings.moves = moves;
    for (let i = 0; i < 60; i++) {
      const build = app.buildSession(st);
      new Set(app.supersetPlan(build, {}).values()).forEach((card) => card.moves.forEach((x, k) => card.moves.slice(k + 1).forEach((y) => {
        pairs++;
        if (why(x, y)) wrong.add('a superset has "' + x.name + '" and "' + y.name + '": ' + why(x, y));
      })));
      st.log.push({ session: st.session++, exercises: [].concat(...build.blocks.map((bl) => bl.exercises)).map((ex) => ({ name: ex.name, done: true })) });
    }
  });
  if (!pairs) errs.push('no superset in 240 sessions, so who shares one was not tried');
  errs.push(...wrong);

  // ▲ is marked once a dose was done four times.
  const st = fresh();
  const move = st.routine.blocks.moves.find((m) => app.progressionLadder(m).length > 1);
  [3, 4].forEach((times) => {
    st.log = Array.from({ length: times }, () => ({ exercises: [{ name: move.name, done: true, dose: move.dose }] }));
    if (app.renderProgression(move, 0).includes('ready-pip') !== (times === 4)) errs.push('done ' + times + ' times at its dose, a move is ' + (times === 4 ? 'not ' : '') + 'marked ready for more');
  });
  // After a step back the count starts anew; a dose for one day only (`tweaked`) does not end it (v4.17.2).
  const at = (dose, times, more) => Array.from({ length: times }, () => Object.assign({ exercises: [{ name: move.name, done: true, dose: dose }] }, more));
  const other = Object.assign({}, move.dose, { amount: move.dose.amount + 1 });
  [['back from a harder step', at(move.dose, 9).concat(at(other, 1)), false],
    ['done 3 times since a step back', at(move.dose, 9).concat(at(other, 1), at(move.dose, 3)), false],
    ['done 4 times since a step back', at(other, 1).concat(at(move.dose, 4)), true],
    ['done 4 times, then at a dose for one day', at(move.dose, 4).concat(at(other, 1, { tweaked: true })), true]
  ].forEach(([what, log, ready]) => {
    st.log = log;
    if (app.renderProgression(move, 0).includes('ready-pip') !== ready) errs.push(what + ', a move is ' + (ready ? 'not ' : '') + 'marked ready for more');
  });
  return errs;
}

async function main() {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const cache = /const CACHE = '([^']+)'/.exec(sw)[1];
  const assets = /const ASSETS = \[([^\]]*)\]/.exec(sw)[1].split(',').filter((s) => s.trim()).length;
  const version = cache.replace(/^.*-v/, '');
  const heading = new RegExp('^## v' + version.replace(/\.0$/, '(\\.0)?').replace(/\./g, '\\.') + '\\b', 'm');
  if (!heading.test(fs.readFileSync(path.join(ROOT, 'SPEC.md'), 'utf8'))) {
    throw new Error('sw.js names release v' + version + ' but SPEC.md has no "## v' + version + '" section');
  }

  const versions = oldInstalls();
  [wrongNumbers, perSide, fewerSets, takenBack, todayOnly, todayTweaks, goalGone, madeMeanwhile, offersCount, logsSettings, setsLogged, dailyDay, steers].forEach((test) => fail(test()));

  // A fresh profile per run. One a just-ended browser still holds is swept by a later run, an hour
  // on, so that a run going on beside this one keeps its own.
  const rm = (dir, age) => {
    try { if (Date.now() - fs.statSync(dir).mtimeMs >= age) fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* still held */ }
  };
  fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('tumble-smoke-')).forEach((n) => rm(path.join(os.tmpdir(), n), 3600e3));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tumble-smoke-'));
  const server = await serve();
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const cdp = await launch(profile);
  const trail = [];
  const problems = [];
  let clicks = 0, kept = 0, steps = 0, doses = 0;
  let yes = false;                       // answer every question of the app with OK
  try {
    const ev = async (expr) => {
      const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(expr.slice(0, 60) + ': ' + (r.exceptionDetails.exception || {}).description);
      return r.result.value;
    };
    const until = async (expr, err, tries = 200) => {
      for (let i = 0; i < tries; i++) {
        if (await ev(expr).catch(() => false)) return;
        await new Promise((ok) => setTimeout(ok, 50));
      }
      throw new Error(err);
    };
    const ready = () => until('!!(window.__smoke && window.TumbleTrainer && __smoke.ready())', 'the app did not draw within 30 s', 600);
    const reload = async () => { await cdp.send('Page.reload'); await ready(); };
    // Call a function of __smoke in the page; `test` one that gives back what is wrong.
    const page = (name, ...args) => ev('__smoke.' + name + '(' + args.map((a) => JSON.stringify(a)).join() + ')');
    const check = (errs) => fail(errs.concat(problems.splice(0)));
    const test = async (name, ...args) => check(await page(name, ...args));
    const expected = (text) => problems.splice(0, problems.length, ...problems.filter((p) => !text.test(p)));   // an error this test makes on purpose
    cdp.on('Runtime.exceptionThrown', (p) => problems.push('exception: ' + (p.exceptionDetails.exception || {}).description));
    cdp.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') problems.push('console.error: ' + p.args.map((a) => a.value || a.description).join(' ')); });
    // favicon.ico is the browser's own wish, no file of the app: Chromium asks for it offline too.
    cdp.on('Log.entryAdded', (p) => { if (p.entry.level === 'error' && !/\/favicon\.ico$/.test(p.entry.url || '')) problems.push('browser: ' + p.entry.text + ' ' + (p.entry.url || '')); });
    cdp.on('Page.javascriptDialogOpening', () => cdp.send('Page.handleJavaScriptDialog', { accept: yes || rng() < 0.5 }));
    for (const domain of ['Page', 'Runtime', 'Log']) await cdp.send(domain + '.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: '(' + inPage + ')()' });

    // Bring a browser tab to the front, and wait until the app's page knows it is hidden or shown.
    const mine = (await cdp.send('Target.getTargets')).targetInfos.find((t) => t.type === 'page').targetId;
    const other = (await cdp.send('Target.createTarget', { url: 'about:blank' })).targetId;
    const show = async (targetId, hidden) => {
      await cdp.send('Target.activateTarget', { targetId });
      await until('document.hidden === ' + hidden, 'the browser did not ' + (hidden ? 'hide' : 'show') + ' the app within 30 s', 600);
    };
    await show(mine, false);

    await cdp.send('Page.navigate', { url });
    await ready();
    check((await page('snap')).failed ? ['the app fell back to its error page on first load'] : []);
    const cached = await ev('Promise.race([navigator.serviceWorker.ready.then(() => caches.open(' + JSON.stringify(cache) +
      ')).then((c) => c.keys()).then((k) => k.length), new Promise((ok) => setTimeout(() => ok(-1), 15000))])');
    // More is fine: it also keeps what the page asked for since (the browser's favicon.ico).
    check(cached >= assets ? [] : ['the service worker cached ' + cached + ' of the ' + assets + ' files sw.js lists (-1: it never installed)']);

    cdp.on('Fetch.requestPaused', (p) => cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200,
      responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }] }));
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://example.com/*' }, { urlPattern: 'https://api.openai.com/*' }, { urlPattern: 'https://desktop.tail595cdb.ts.net:8445/*' }] });
    check([]);
    const open = await page('locked');
    await cdp.send('Fetch.disable');
    expected(/Content Security Policy/);
    check(open);

    await test('controls');
    await test('mixes', SEED);
    await test('coachTold');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 1, mobile: true });
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 48 } });
    await test('fits');
    await test('doseBoxes');
    await test('barTick');
    await test('keyboard');
    await test('homeWay');
    check(await ev('scrollTo(0, 0), __smoke.places()'));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
    await cdp.send('Emulation.clearDeviceMetricsOverride');

    for (let day = 1; day <= DAYS; day++) {
      await page('startSession');
      let prev = await page('snap');
      const seen = Object.assign({}, prev.sets);
      for (let i = -2; i < CLICKS; i++) {
        trail.push(await (i < 0 ? page('flipGym') : page('click', rng(), rng(), rng())));
        clicks++;
        const cur = await page('snap');
        check(compare(prev, cur).concat(compareSets(seen, cur, trail[trail.length - 1])));
        kept = Math.max(kept, cur.done.gym.length + cur.done.daily.length);
        prev = cur;
      }
      const late = await page('stepDone');
      steps += late.steps;
      trail.push('(▲ on ' + late.steps + ' completed cards)');
      check(late.errs);
      const last = await page('snap');
      check(compare(prev, last));
      const stored = await page('state');
      await reload();
      trail.push('(reload)');
      check((await page('state')) === stored ? [] : ['state changed across a reload']);
      check(compare(last, await page('snap')));
      trail.push('(end of day ' + day + ')');
      const overnight = day % 2 === 1;
      if (overnight) {
        await ev('__smoke.tab("today"), scrollTo(0, 500)');
        await show(other, true);
        await page('midnight');
        await show(mine, false);
      } else {
        await ev('__smoke.midnight(), __smoke.tab("today")');
      }
      const end = await page('dayEnded');
      doses += end.doses;
      check(end.errs);
      if (overnight) await test('firstSet');
    }

    await test('lookAhead');
    trail.push('(a session with knee and foot at skip, all done)');
    await test('flownWest');
    await ev('__smoke.midnight(), __smoke.tab("today")');
    check((await page('dayEnded')).errs.concat(await page('lookedRight')));
    trail.push('(a rest day)');
    await test('restDay');
    trail.push('(sessions left undone)');
    await test('fewerMoves');

    // The Coach, then getting things back. Each time the state must be what the next start makes of it.
    yes = true;
    const whole = async (what) => {
      const plan = (await page('snap')).plan;
      check(Object.keys(plan).filter((block) => !plan[block].length).map((block) => what + ', the session has no ' + block + ' moves'));
      const stored = await page('state');
      await reload();
      const now = await page('state');
      check(now === stored ? [] : [what + ', the state changed across a reload: ' + changed(JSON.parse(stored), JSON.parse(now), '').slice(0, 5).join('; ')]);
    };
    trail.push('(questions to the Coach that fail)');
    await test('coachTyping');
    await test('coachFails');
    await test('coachPc');
    await test('coachMarkup');
    await test('coachButtons');
    await ev('__smoke.coachAsk(), __smoke.coachAnswer()');
    trail.push('(the Coach proposed changes, applied)');
    await until('__smoke.coachReady()', 'the Coach never came to an end');
    await test('coachApply');
    await whole('after the Coach\'s changes were applied');
    trail.push('(rolled the Coach\'s changes back)');
    await test('coachUndo');
    await whole('after the Coach\'s changes were rolled back');
    const back = await page('undoDelete');
    trail.push('(deleted ' + back + ', rolled back)');
    check(back && await page('hasMove', back) ? [] : ['the roll back did not bring the deleted move back']);
    await whole('after a deleted move was rolled back');
    await test('rename');
    trail.push('(the Coach renamed a move, rolled back)');
    await whole('after a rename was rolled back');
    await test('nameTaken');
    trail.push('(the Coach gave two moves the names of others, rolled back)');
    await whole('after names taken over were rolled back');
    await test('todayRenamed');
    await test('todayDeleted');
    await test('openedCards');
    await test('doneDeleted');
    await test('todayKept');
    trail.push('(the Coach renamed two moves and changed them for today, rolled back)');
    await whole('after a rename with a change for today was rolled back');
    await test('coachDose');
    trail.push('(the Coach set a dose and renamed a module, rolled back)');
    await whole('after a dose was rolled back');
    await test('ladderChanged');
    await test('stepsBack');
    await test('doseUndone');
    await test('noMoves');
    trail.push('(steps rolled back over a rename, an edit and other doses)');
    await whole('after ladder steps were rolled back');
    await test('cutToDone');
    trail.push('(the Coach cut two cards to the sets done, cleared)');
    await whole('after the Coach cut a card to the sets done');
    check((await page('renameInSuperset')).concat(await page('addForm')));
    trail.push('(a move of a superset renamed, a move added)');
    await whole('after a move was added');
    await test('settingsBoxes');
    trail.push('(a routine edit typed and saved)');
    await whole('after a routine edit was saved');
    await test('editorRenamed');
    trail.push('(a move renamed under a routine edit, rolled back)');
    await whole('after a move was renamed under a routine edit');
    await test('backup');
    trail.push('(a backup, Clear, and the backup put back)');
    await whole('after a backup was put back');
    await page('typeProfile');
    await show(other, true);
    await test('profileStored');
    await show(mine, false);
    trail.push('(another open copy of the app)');
    await page('typeName');
    await show(other, true);
    await page('otherCopyTicks', 'smoke tick');
    await show(mine, false);
    await test('otherCopySeen', 'smoke tick');
    await test('twoCopies');
    trail.push('(the store is full, then unreadable)');
    await test('storageFull');
    for (const cut of [true, false]) {
      await page('spoilStored', cut);
      await reload();
      await test('spoiltKept');
      await test('spoiltSaved');
      if (!cut) {
        await page('startEmpty');
        await until('!window.__old', '"Start empty" did not start the app anew');
        await ready();
        await test('startedEmpty');
      }
      await page('unspoil');
      await reload();
    }
    trail.push('(the routine file does not come)');
    const before = await page('stored');
    await ev('caches.open("' + cache + '").then((c) => c.delete("routine-seed.json")).then(() => 1)');
    net.gone = 'routine-seed.json';
    await reload();
    expected(/404 .*routine-seed\.json$/);
    await test('startFailed', before);
    net.gone = '';
    await reload();
    check(await page('stored') === before && !(await page('snap')).failed ? [] : ['after a start that failed, the next one does not have what was stored']);
    await test('importOld');
    trail.push('(imported an old backup)');
    await until('__smoke.imported()', 'the app refused a backup of an older version');
    await whole('after importing an old backup');
    await page('rollBack');
    trail.push('(rolled back to an old routine)');
    await whole('after a roll back to an old routine');
    trail.push('(a new release with a file missing)');
    net.next = '.broken';
    net.gone = 'styles.css';
    await show(other, true);
    await show(mine, false);
    await until('caches.has("' + cache + '.broken").then((has) => has && navigator.serviceWorker.getRegistration()).then((r) => !!r && !r.installing)',
      'an app left open did not try the new release');
    check(await ev('caches.open("' + cache + '").then((c) => c.keys()).then((k) => k.length)') >= assets ? []
      : ['a new release with a file missing took the place of the whole one']);
    await reload();
    check((await page('snap')).failed ? ['after a new release with a file missing, the app does not start'] : []);
    net.gone = '';
    trail.push('(a new release, with the app left open)');
    await ev('__smoke.tab("today"), window.__old = true, caches.open("another-app").then(() => 1)');
    net.next = '.next';
    await show(other, true);
    await show(mine, false);
    await until('caches.keys().then((k) => k.includes("' + cache + '.next") && !k.includes("' + cache + '"))', 'an app left open did not take the new release');
    check(await ev('caches.has("another-app")') ? [] : ['the new release deleted the cache of another app']);
    await show(other, true);
    await page('midnight');
    await show(mine, false);
    await until('!window.__old', 'the app did not start the new release on a new day');
    await ready();
    trail.push('(no network, and the cache deleted)');
    await ev('caches.keys().then((k) => Promise.all(k.map((name) => caches.delete(name)))).then(() => 1)');
    net.down = true;
    await reload();
    check((await page('snap')).failed ? ['with its cache deleted, the app does not open without a network'] : []);
    console.log('smoke: ok. v' + version + ', ' + DAYS + ' days, ' + clicks + ' clicks, up to ' + kept +
      ' completed cards held at once, ' + steps + ' stepped up after the tick, ' + doses + ' logged doses checked, ' +
      versions + ' old data versions updated (seed ' + SEED + ').');
  } catch (e) {
    console.error('smoke: FAILED (node smoke.js ' + DAYS + ' ' + CLICKS + ' ' + SEED + ')\n' + e.message +
      '\nlast clicks:\n  ' + trail.slice(-12).join('\n  '));
    process.exitCode = 1;
  } finally {
    cdp.close();
    server.close();
    rm(profile, 0);
  }
}

main().catch((e) => { console.error('smoke: could not run: ' + e.message); process.exitCode = 1; })
  .then(() => process.exit());   // the dead browser's pipes would hold Node open for seconds more
