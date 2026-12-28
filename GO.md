# GO.md: the /go journal

Written by `/go` sessions (`.claude/skills/go/SKILL.md`), and read whole by each: when the log below holds more than some 15
entries, fold the oldest into **In short** (what still binds or saves a next go time) and take them out. Git and `SPEC.md` keep the story. Matthew's own queue is the phone inbox (`python I:/todo-inbox/todo.py`).

## For Matthew

What waits on your eyes or a decision. Delete an entry once answered.

- **Should Skip also keep these warm-up moves out?** With shins, knee or foot at Skip, each gym warm-up still has you do jumping jacks or skipping.
  With the wrist at Skip the rocks on your hands stay, with the back at Skip the leg lifts. Yes: they stay out that day, and with the legs at Skip no
  pulse raiser takes their place; Light and Good stay as they are, and Upper loses the two jumps too. No: all stays. (Half a minute.)
  For the go that reads his answer: I:/go/data/shown/tumble-dials-20261228/change.patch (`git apply --ignore-whitespace`), then the release.

- **Shall the Daily tab change from one rest day to the next?** Now part of it moves on only after a gym session: on ten days without one you get the same shoulder
  moves, the same two core moves and the same hip stretch ten times. Yes: those three take turns each day you do something there (shoulders, wrists, hips, ankles, upper
  back), as long as now. The rest, and the Gym tab, stay as they are. No: all stays. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-daily-20261228/change.patch`, then the release. No data changes.

- **Shall Harder go on where a move now ends?** Each move has a last step: the deadlift at 3 × 12 with 175 lb, V-ups at 4 × 18. In a made-up year 2 to 4 of ten
  moves you do had got there by the seventh month, and Harder then does nothing. 1. Weights go on, 5 or 10 lb at a time. 2. The other moves get a button there, Find a harder move,
  which asks the Coach (14 to 30 cents). 3. A button that does nothing looks dim. 4. The Moves tab shows the dose you are at, not the first one.
  Picture, left now, right new: I:/go/data/shown/tumble-ladder-20261228. Yes, or which ones. (One minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-ladder-20261228/change.patch`, then the release. No data changes: the steps he has now stay the same.

- **A Settings tab with far fewer words?** 1. The help texts go, and the list of what is always covered, which has nothing to press (1b). 2. Coach, Backup, Routine
  history and Routine editor become rows that open, each with how it stands: key set, 64 sessions, 7 (1b, 1c). 3. The number beside a slider moves along with your
  finger, behind the dots too; now it waits until you let go. I:/go/data/shown/tumble-design-20261228. Yes, or which ones. (One minute.)

- **Shall the Coach move to OpenAI's newer, cheaper model?** It runs on GPT-5.6 Sol. A question costs you some 14 to 30 cents there, and would cost some 6 to 10 on
  GPT-6.2 Sol, if it thinks about as long (reckoned from OpenAI's prices, not from a bill). Yes: it moves. No: it stays; OpenAI has set no end date for the old one. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-coach-20261228/change.patch`, then the release. Not only the name in `OPENAI_MODEL`: the new
  model charges the field `instructions` in full in every round, so the patch puts it in a first message. No key here to try it: should the Coach fail after it, look at that message first.

- **May the old plan of July go out of the project?** `REDESIGN.md`, 562 lines, is the plan for version 4. Most of it is built, some of it you overruled later, and three ideas in it
  were never built: tricks as goals of their own kind, a strip with the week's impact, flexibility as a goal with a weight. Yes: the file goes, and git keeps it.
  No: it stays, marked as outdated. Nothing in the app changes either way. (Half a minute.)
  For the go that reads his yes: `git rm REDESIGN.md`, its line in `AGENT.md` says where it lies in git, and the comment in `app.js` that names it ("The module engine") goes with the next release.

## Menu

Candidate free-time work, one line each.

- **Some moves never come up in any session.** With the seed's own settings 12 of the 41 pool moves in 60 sessions at the gym, 5 at home (Copenhagen plank,
  Nordic hamstring curl, face pulls...). His goals and hearts may differ: look at an export of his before proposing anything.
- **The goal tags on the cards are printed very small.** 10 and 11 px, where `I:/go/DESIGN.md` wants 12. At 12 a Gym tab of 32 lines of tags gets 3 more and is
  some 130 of 3,900 px longer (measured, the seed's moves). Fewer tags a card would pay for it. He would notice: a proposal.
- **The routine editor explains mistakes in the code's language.** It refuses with paths out of the code ("blocks.moves[3]: ..."); `I:/go/DESIGN.md` wants plain words. A proposal.
- **A move the Coach wants to add shows no dose.** The proposal says "Add move: X" without it, and field names out of the code ("also why", "goalScores"). A proposal.
- **The look ahead says twice which session it shows.** "Preview, Session 2, Day B" stands in the header and in the row under it. A proposal.
- **Settings and the dots show the same sliders twice.** Number of moves, classes, tags, location and goal weights stand in both, on purpose. With them only
  behind the dots, Settings would be five rows. Wait for his answer on the Settings tab first: a proposal.
- **The Coach cannot see which moves you left undone.** Of a past session it gets "5/9 done" and the names and doses of the five. By reading. The
  names of the rest make each question longer: a proposal.
- **Low impact still starts with jumping jacks or skipping.** Half a minute at the start of each such gym session, seen by running 60 of them. The intent
  works on the main moves only; for some that much is no matter: a proposal.
- **Nothing says how long a session takes.** Both strangers looked for minutes when short of time. Sets, doses and rests are known, his pace is not. A proposal.
- **A table from the Coach shows as raw bars and dashes.** `coachMarkdown` draws none, and on a phone one hardly fits. By reading; whether the model ever sends
  one is not known. One line in its instructions, a list instead of a table, would do: a proposal, as it steers his Coach.
- **Tapping a move in a superset opens the first one.** The controls open below the card, in its order; V-ups, third, were off the screen. A proposal.
- **At home the number of moves does nothing above 9.** The slider goes to 15, but with the seed's moves a session at home ends at about 8.5, at
  the gym at about 12.5, and nothing on screen says so. Measured in Node on the seed; his own hearts and moves may differ. A line under the slider: a proposal.
- **Old sessions still hold copies of the athlete profile.** Since v4.15.7 no new ones are made; those logged before keep theirs, in the store and in each
  backup. Nothing reads them, but to take them out deletes data of his: ask him, or do it with another question.
- **Long gives the same cool-down as Standard.** At the gym, with the seed's modules: 48 of 48 sessions the same on the real functions in Node, so one
  of the three steps of that button does nothing. Out with the step, or something more in Long: he would notice, a proposal.
- **An added move lands out of sight.** The form closes and the list stays where it was, with the new row at the end of its section: some 1,280 px
  down on a phone, seen by running it. Scroll to it, or open its row. He would notice: a proposal.
- **Two Daily moves have harder steps that nothing reaches.** The wall tibialis raises and the handstand hold stand on the Daily tab only, which shows no Harder
  on purpose (v4.8.5); the Coach alone can raise their doses. The steps could go, or Harder come back for those two: a proposal.
- **Most warm-up moves have no Explain button.** It shows only where a warm-up card opens, for a move with harder steps on the Gym tab. Chin tucks or nerve glides
  can only be asked of the Coach by typing. By reading. He would notice: a proposal.
- **The dot on Harder never lights for warm-up moves.** It counts in the log of the gym sessions, where a warm-up group has no doses. By reading. It may be right so: a proposal.
- **A block folded in the look ahead is folded today too.** Both go by one list of folds, though a fold is meant to be of its day. By reading. He
  may be used to it: a proposal.
- **Clear all data leaves the OpenAI key on the phone.** It asks "Erase all data", but only Remove key takes the key out. By reading. It may be handy
  when he only wants to start over, so either it goes too or the question says that it stays: a proposal.
- **The page for a failed start speaks the code's language.** "seed fetch 404. Try reloading.", with no button to do so. Seen by running it. Plain words
  and a button: a proposal. Rare, as the files are kept on the phone.
- **Taps get slower as the history of sessions grows.** Each tap saves all of it again, a tick only once since v4.18.11. With 300 sessions and ten old routines (1.1 MB) that one save is
  some 56 of the 105 ms of a tick, on this PC at a quarter of its speed. Mend: the two logs and the old routines under a key of their own, written only when they
  change. It touches the backup, two open copies and Clear, so not before he has a year behind him, or says that it is slow.
- **The phone's Back button leaves the app from every tab.** So also out of the look ahead or a talk with the Coach, which is lost when the phone then ends the
  app. By reading: nothing in `app.js` listens to it. Back could go to the Gym tab first. He would notice: a proposal.

## Done and dead ends

Newest first: date, item, what came of it. Older than that: **In short**, below.

- **2026-12-28, free time: a tick is saved once, not twice (v4.18.11).** The queue was empty. From the Menu (taps get slower), the half of it that needs no new way of storing.
  A tick was saved as tapped, then again with the card as `syncDone` keeps it. Each save writes all, also the ten old routines (some 290 KB), which the Menu had not counted.
  Measured in a hidden browser at a quarter of this PC's speed, ten old routines each time, saving in one tick before and after: 26 and 15 ms with no session, 47 and 28 with 70, 100 and 56 with 300.
  The whole tick with 300: 152 and 105 ms. With 70: 87 and 83, but the PC was busier in the second run (what did not change took half as long again).
  Proof: `smoke.js` passes (2 days, seed 1) with a new check: after each random click the stored text is the state, and a tick, a set or a round saves once. That check was not run on the old `app.js`.
  All five patches under For Matthew still fit (`git apply --check`), not tested anew.
  Left on purpose: a change of the plan (a length, a dial) that brings a card already ticked on the other tab may still save twice; it is rare.
  Not covered: a real phone, his own data.

- **2026-12-28, free time: the Daily tab, day after day (a question, no release).** The queue was empty. From the Menu; the tab was never tried by itself.
  By running, ten days on it alone in a hidden browser with the clock moved on: every card ticked, the count and the log of each day right, no error. But all ten days had the same cards.
  The mend is made and waits (For Matthew): the Daily tab's turn also counts the Daily days since the last gym session (`dailyRotationIndex`). The Gym tab's does not, so on a day with
  both the Core card can have other moves on each; ticked on one tab, it has the moves done there on the other too (`syncDone`).
  Proof, on a copy with it: the same ten days again, all five moving parts and all four core moves in the first five; `smoke.js` passes (2 days, seed 1) with new checks in `steers`,
  which were not run on the old `app.js`. All five patches under For Matthew go in together, this one first or last, and `smoke.js` passes with all in (1 day, seed 2).
  Tried on paper and dropped: to count all Daily days there are. With gym and rest days in turns it moves on by two, and a part with two moves would always show the same one.
  Not covered: his own modules; how often he has rest days in a row.

- **2026-12-28, Check, bugs: a whole year of training, played through (a question, no release).** Free time: the queue was empty. So far 60 sessions at most were run.
  By running, on the real functions in Node with the seed: four made-up years of 365 days (some 140 gym sessions and 130 Daily days each): usual, often sore and half done, always at
  home, all done with no dial. No fault: no day without main moves, no session twice in a row the same, nothing reshuffled by a tick, every morning's state the same after a start of the app,
  nothing odd in what the Coach is told. The store ends at 0.54 to 0.62 MB.
  Found: the ladders run out. In three more such years, with Harder taken in 35 or 70 of 100 sessions where its dot is on, 14 to 29 % of the moves he does are on their last step in the
  fifth month, 28 to 60 % in the eighth, 58 to 75 % in the twelfth. There Harder is dead but looks alive, also for weights, which end 20 to 40 lb above the first (the seed's moves).
  And the Moves tab shows the first dose of each move, not the one he is at (135 lb for a deadlift at 175).
  The mend is made and waits (For Matthew). Proof, on a copy with it: every step of today is the same step there, for all 41 moves; `smoke.js` passes (2 days, seed 1, beside it 1 day,
  seed 2) with new checks in `coachButtons` and `wrongNumbers`, which were not run on the old `app.js`; pictures at 412 px looked at, at 360 px no row too wide.
  It goes on together with the other three patches under For Matthew: `smoke.js` passes with all four in (1 day, seed 2); the dimming came after the two runs above and was in this one.
  Not covered: how fast he really climbs (his own data), what the Coach proposes when that button is pressed (no key here).

- **2026-12-28, free time: what a question to the Coach costs (a question mended, no release).** The queue was empty. Never reckoned before.
  With the seed and 12 made-up sessions a question carries some 19,000 tokens (counted with `tiktoken`): 15,000 of what the Coach is told, 4,000 of tools. At 800 to 2,500 tokens of answer
  a round that is $0.14 to 0.19 for one round and $0.29 for three (a change to the routine) on GPT-5.6 Sol. From the second round on the start is read at a tenth of the price already: nothing to mend there.
  Found: the question on GPT-6.2 Sol promised "less than half", but by OpenAI's docs that model charges the field `instructions` in full in every round: 45 % at two rounds, 52 % at three, 61 % at six.
  With the same text in a first `developer` message it is some 35 % at any length. The mend is made and waits with that question (For Matthew), which now tells the cost in cents.
  Proof, on a copy with it: `smoke.js` passes (2 days, seed 1), and its stand-in for OpenAI now refuses a question without that first message. Both other patches still fit, also after it.
  Looked at with it: 60 sessions each at Standard and Long, at the gym and at home, on the real functions in Node: every warm-up, cool-down and Daily part gets its turn, but for the ones
  known (Posture on a day with a jump, the handstand while aerials stand at 0) and what a module leaves out of the Daily tab. By reading, nothing found: the taps, the day's end, history and backup.
  Not done: the parts that change (today, the log) behind the routine, with a mark for OpenAI to keep what stands before them. It would save a few cents when he asks again within half an hour;
  not worth a try blind. Not covered: the real OpenAI (no key here), so neither a real bill nor how long the new model thinks.

- **2026-12-28, Check, design: can all text be read, and all buttons be hit (v4.18.10).** Free time: the queue was empty. Never measured before.
  By running, at 412 px on ten screens (Gym plain, with every card open and with the dots open, look ahead, Daily, Moves with its form, Coach three ways, Settings): the contrast of
  each text as drawn, its size, the size of whatever is pressed. The goal tags had 2.7 to 4.4 : 1, the hints in empty boxes 3.9, hearts not given 1.7, small text on completed cards 3.0.
  Mended in the colours only (SPEC v4.18.10). Proof: measured again, all at 4.5 or more but the small grey text on completed cards (4.2, dim on purpose) and the empty hearts (3.3, a mark);
  the two longest pages, Gym with all open and Moves, are as long as before to the pixel; pictures looked at. `smoke.js` passes (2 days, seed 1), and both patches under For Matthew still fit. No check of it in `smoke.js`.
  Left on purpose: buttons of 32 and 36 px, set dots of 24: Chromium gives a finger beside them to the button (see the dead end on tap areas), not tried again for each.
  The size of the tags: Menu. Not covered: a real phone in bright light; the two error screens.

- **2026-12-28, free time: the notes, true or outdated (no release).** The queue was empty. `REDESIGN.md`, `HOW-TO-RUN.txt` and the top of `SPEC.md` had not been looked at for this.
  `REDESIGN.md` (562 lines) was called the plan of record, but told of things long gone: the 24 h feedback, a Coach locked out of three blocks, a skills panel never built.
  `AGENT.md` now says not to go by it; whether it may go is a question (For Matthew). Its one rule that stood in no guide is in `AGENT.md` now: same state, same session.
  `HOW-TO-RUN.txt` had an old folder and no word of `smoke.js`, nor that to clear the site's data on the phone wipes all his apps at that address.
  Proof: by reading, each phase of the plan has its section in `SPEC.md` or is under **In short** as never built; the rule holds in `app.js` (no `Math.random`, no clock in the planner);
  every name in backquotes in `AGENT.md` is in the code, by a script. Both patches under For Matthew still fit (`git apply --check`). `smoke.js` passes (2 days, seed 1).
  No app file changed.

- **2026-12-28, free time: no tool of the Coach's twice (v4.18.9).** The queue was empty. From the Menu.
  The three `..._daily_move` tools were the `..._module_move` ones for the Daily block. Out they went, with the lines on them in the prompt; the note
  that Daily doses stay light moved into the shape of a module move. The tools sent with each question: 24 are 21, 20.2 thousand characters 16.7.
  Proof: six edits of a Daily move (three of them refused) by the old tools and by the ones left, on the real functions in Node: the same routine, the
  same line in the proposal. `smoke.js` passes (2 days, seed 1) with its new check in `coachTold`: each tool the Coach is told of or offered is one
  the app knows; that check was not run on a broken copy. Both patches under For Matthew still fit (`git apply --check`), not tested anew.
  Looked at with it, by reading, nothing found: the talk with OpenAI, the block builders, the notes on the rules that the seed sends to the Coach.
  Not covered: the real OpenAI (no key here), so whether the model edits Daily moves as readily as before. Should it not, look here first.

- **2026-12-28, free time: does a new release always arrive whole on the phone (`smoke.js`, no release).** The queue was empty. Never looked at before. No fault found.
  The fear: GitHub's servers keep each file up to 10 minutes, so a phone could store the new version with an old file in it, and keep that until the next release.
  Measured on one real push: `sw.js`, `app.js`, the styles, the page and the seed asked for every 2 s, all of them copied on the servers beforehand. 53 s in, all were new
  in the same round, and none went back to old in the 90 s after. So no version number behind the addresses in `sw.js`: it would mend nothing seen.
  A release with a file missing: the old one stays whole and the app starts; `smoke.js` now does this once, just before its new release.
  Proof: it passes (2 days, seed 1); on a copy whose `sw.js` takes what it can get it fails there (0 days, seed 2).
  Looked at with it, by reading, nothing found: a card with rounds done, ticked by its box instead of its dots; New chat while the Coach is at work.
  Six old lines of the Menu now say first, in plain words, what is wrong.
  Not covered: a deploy seen from other servers than the two groups that answered here (New York, Washington); less than 2 s; a real phone.

- **2026-12-28, Check, simplify: the app's own test, `smoke.js` (no release).** Free time: the queue was empty. The last file not looked at for this.
  2,301 lines are now 2,198, 147 thousand characters 133. What stood in up to 13 checks each for itself is there once: a tap, a tab, a slider, the Coach's Apply,
  the roll back, the stand-in for OpenAI, a file caught at its download, waiting, a reload. No check went out.
  Proof: old and new on copies of the app, 2 days with seed 1 and 1 day with seed 2: every click and the state at 29 points the same, line for line. All messages of
  the old one are in the new one, but for one that two checks now share. On three copies with a fault each (the dot always on, OpenAI allowed to keep a question, the key in the backup) it fails and says so.
  The waiting change for Settings (For Matthew) no longer fitted: its part for `smoke.js` is made anew, and the test passes with it (1 day, seed 2), also with the one for the dials.
  Left on purpose: the long list at its top, which `AGENT.md` sends to. `smoke.js` says the same thing twice on two runs with one seed, so a trace of it proves such a change.
  Not covered: Chrome and Edge, as it ran in Playwright's Chromium only.

- **2026-12-28, free time: every screen with larger text; the Coach's headings and lists (v4.18.8).** The queue was empty. Larger text was never looked at before.
  By running, in a hidden browser: 11 screens at 412 and 360 px with all text at 130 %, at 360 px also at 150 %. Nothing is cut off or runs over the edge at 130 %. At 150 %
  only the word Energy sticks out of its gauge and the label of the look ahead breaks into six lines: left. Sideways was not looked at, the installed app is locked upright.
  Found on the way: the Coach's answers showed `###`, `-`, `*word*` and `---` as written. Now they are drawn (SPEC v4.18.8).
  Proof: one made-up answer drawn by the old and the new `app.js` at 412 px, the new also at 360: pictures compared, no row too wide, markup stays text.
  `smoke.js` has the check (in `coachTyping`) and passes (2 days, seed 1, beside it 1 day, seed 2); that check was not run on the old `app.js`.
  Not covered: the real OpenAI, so how often its answers have headings or lists is not known; a real phone and its own way of making text larger.

- **2026-12-28, Check, bugs: does the Coach still fit what OpenAI offers (v4.18.7).** Free time: the queue was empty. The request held against OpenAI's docs of today.
  Found: the tools went out without `strict`. The Responses API then makes them strict where it can: optional fields are asked for, and an object whose fields are not listed may be closed,
  so that it comes back empty. That is how each change to a move is written (`patch`), and today's dose. Now `strict: false` is said (SPEC v4.18.7).
  Whether it did go wrong for him is not known: the docs say "when possible", else it falls back by itself. Another project's pull request (AltairaLabs/PromptKit 2765) tells of such an empty object.
  Proof: `smoke.js` looks at each tool that goes out and passes (2 days, seed 1); that check was not run on the old `app.js`.
  Nothing found, by reading the docs: the model has no end date for the API (the one of 12-23 is for ChatGPT and Codex only), its effort `medium`, `store: false` with the encrypted reasoning.
  Both patches under For Matthew still fit this version (`git apply --check`).
  Not covered: the real OpenAI (no key here).
  Trap: OpenAI's docs can be read as text: put `.md` behind the address of a page (developers.openai.com/api/docs/...).

- **2026-12-28, free time: how fast a tap answers after a year of sessions (v4.18.6).** The queue was empty. Never measured before.
  The look ahead copied the whole history at each drawing, and the planner looked for a move never done in all of it, where only the last six sessions count. Both mended.
  Proof: 240 sessions, today and 1 to 3 ahead, on 60 random states with 0 to 180 sessions behind them, old functions against new in Node: all the same, the state untouched.
  A tap on Next session in a hidden browser at a quarter of this PC's speed, old and new in turns, the PC busy: with three years behind it 312 and 315 ms, now 123 and 137; with one year
  160 and 168, now 99 and 216 (noise). `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2).
  An ordinary tap (a set, a tick, a gauge) is no faster that could be measured: there the saving counts (Menu). To open the app takes under a second, also with three years.
  Not covered: a real phone, his own data.

- **2026-12-28, Check, simplify: the steps that bring old data up to date (v4.18.5).** Free time: the queue was empty. Not looked at before.
  Seven of the 22 steps did nothing any more, as a later one undoes their work or the seed no longer has what they took from it: out. The other 15 stand in one list
  with one function round them. `app.js` is some 460 lines shorter (SPEC v4.18.5).
  Proof: the old `app.js` against the new one on each data version from 1 to 24, as in git and as each step left it, plain and with made-up changes (own
  moves, doses, steps, tags, groups, deleted moves, old settings): 1,548 loaded, all the same but for the order of fields. `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2).
  The patch for the dials (For Matthew) no longer fitted: made anew for this version, and `smoke.js` passes on a copy with it (1 day, seed 2). The one for Settings fits as it was, also after it.
  Left on purpose: the step for routines of version 1 (`migrateRoutine`): only the first day's commits had them, but a backup of that day would still load.
  Looked at first, by reading, nothing found: the dates (summer time, the new year), how the data is kept on the phone.
  Not covered: his own data, a real phone.

- **2026-12-28, Check, design: the Settings tab (a question, no release).** Free time: the queue was empty. Not looked at before.
  Found, by running it at 412 and 360 x 840 with made-up contents (a key, 64 sessions, 7 old routines): 355 words and 2,940 px, most of it help and things used once a
  month; the help explains tag sliders that are not there; the key, the raw editor and Clear all data are always open; a slider's number stands still until the finger lifts.
  The mend is made and waits (For Matthew): 56 words and 1,172 px. A closed row that holds text not saved says so; the Coach's tab without a key opens the row of the key.
  Proof, on a copy with it: `smoke.js` passes (2 days, seed 1) with its new checks in `settingsBoxes` (the rows open and a slider does not close them; the number goes along, the goal is
  set only at the end); those were not run on the old `app.js`. A slider dragged with the mouse, in Settings and behind the dots: 6, then 14 on the way, set at the end.
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-design-20261228/change.patch`, then the release. It goes in before or after the
  one for the dials (tried after it). Point 3 alone: `showSliderValue` and its line in the `input` listener.
  Not covered: a real phone, his own data.

- **2026-12-28, Check, bugs: does a dial at Skip keep out what loads that part (a question, no release).** Free time: the queue was empty. From the Menu.
  By running: 60 sessions a dial on the real functions in Node (30 at the gym, 30 at home, the seed's moves), each part at Skip. The main moves keep to it. The warm-up does not: jumping
  jacks or skipping in 60 of 60 with shins, knee or foot at Skip, and with Upper; the weight-bearing wrist rocks in 60 of 60 with the wrist at Skip; leg lifts or the
  combo with them in most with the back at Skip. These five moves carry no `loads`, so no dial sees them.
  The mend is made and waits (For Matthew), as it changes his warm-up: `loads` for the five, data version 25 with its migration, a check in `steers`.
  Proof, on a copy with it: none of the five is left in those 60; `smoke.js` passes (2 days, seed 1), all 12 old data versions updated. That check was not run on the old `app.js`.
  Left on purpose: the slow calf raises and arch curls with the foot or shins at Skip, and the wall tibialis raises on the Daily tab. They are care, light, and the
  notes in the seed say that pinned care changes only when he asks. Leg curl with the knee at Skip: seen, not judged, its `loads` are empty by choice.
  Not covered: his own routine, where moves may have been changed; a real phone.

## In short: 2026-12-19 to 12-27

39 entries, folded on 2026-12-27, in full: `git show 3cbfa1e:GO.md`; two more (v4.15.0, v4.15.1) on 12-28: `git show 6ad6910:GO.md`, two (v4.15.2, v4.15.3): `git show 37cddb6:GO.md`, two (v4.15.4, v4.15.5): `git show 0015bbd:GO.md`, two (v4.15.6, v4.15.7): `git show 8fb2f95:GO.md`, and two (the notes made short, the newest checks tried on 21 old faults): `git show f81e364:GO.md`, two (v4.15.8, v4.15.9): `git show 0a3c66c:GO.md`, two (v4.16, v4.17): `git show 807128c:GO.md`, two (v4.17.1, v4.17.2): `git show dd4eccb:GO.md`, two (v4.18, v4.18.1): `git show 6d44689:GO.md`, two (the look ahead against what comes, the test without Edge): `git show defcf23:GO.md`, two (dead lines in the styles, his key and data): `git show 592a56d:GO.md`, one (the start when things go wrong, v4.18.4): `git show 79e3f8f:GO.md`; what each release changed, and why: `SPEC.md`, under its version.

**Settled by Matthew (do not propose again)**
- The day ends at 00:00, also in the middle of a session (68cc: it won't happen).
- Completed cards stay as they were for the rest of the day; Explain says only what a move is and how to do it (869c, c0c9). A completed
  card shows the dose done, then "next time 3 × 9" (b506).
- Tags show weight × score, strongest first, none for a goal at weight 0 (4396).
- The Gym tab's top: six gauges, the rest behind the dots (1a9a). Not wanted: the other two of the three pictures.
- The Coach's proposal says "3 × 10, now 3 × 14 reps" (6a3e). To-dos live on the Go page, not in Settings (3d67).

**Decided by a go, with its reason**
- A move with only some of its sets done may still be planned away: else "skip" could not take it out.
- ▼ never ticks a card, also when the sets done are enough: it may take several taps, and the first would end the move.
- Taking a set back ends the rest clock; the one before it does not come back.
- A dose from the Coach means step 1 of the ladder. One typed in the raw editor leaves the step alone.
- The Coach is refused a field the app does not read; the raw editor is not, as he may keep a note of his own there.
- A roll back also sets the tag priorities, but leaves the ladder steps of moves whose dose did not change.
- The log keeps the name a move had; the move carries its old ones (`was`).
- Stored data that cannot be read or drawn stops the app with two buttons, so that a mended version can still read it.
- A new release starts only on the first look of a new day, never while he trains. A fold is of its day.
- With no main move begun, a warm-up card both tabs show counts for the Daily tab, whichever tab it was ticked on (v4.18).
- A clock set back over midnight: the stored day becomes the earlier one.
- A failed question to the Coach goes back into its box, so Send is the "try again".
- A backup that no tab can be drawn with, or the Coach not be told of, is refused before anything is asked (v4.15.1).
- Home asks first only when text is half typed, the Coach is at work or its proposal is not applied; none on the two error screens. `home-page` in localStorage is
  shared by all his apps, on purpose (v4.15.0).
- A routine or backup that has a move without a name, or two of one name, still loads; only new edits are refused.
- Never built of the July plan for v4, and not asked for since: tricks (back tuck, aerial) as goals of their own kind that raise the weights of what they need,
  a strip with the week's impact, flexibility as a goal with a weight. `REDESIGN.md`, sections 2.2 and 5.

**Dead ends, and what looks like a fault and is none**
- A larger area to tap round the set dots and ticks: the browser helps a finger that lands beside already (a tick takes taps on
  42 x 42 px), and with more a tick is hit by mistake and clears the sets.
- The cool-down's Posture module never comes on a gym day with a jump in it (SPEC v4.4). The superset bias does nothing and stays (SPEC v4.8.5).
- The app on screen right across midnight gives the next tap to the day before: on purpose.
- An install from data version 5 or older has Face pulls on Day A and Leg press on Day B, new ones do not. To change it would change his sessions.
- Left as it was logged: "0 done" sessions on rest days (before v4.12.2), doses never done (before v4.11.1), sessions the Coach cut without a stamp (before v4.13.11).
- The store after a year is about 1 MB of the 5 MB his apps share, and a session is built in 5 ms on this PC: no need to save there.

**Open, too rare to mend so far**
- A move renamed in the raw editor is a new move. A module whose id and name the Coach changes in one go loses today's tick.
- A move that takes the name of one done today shows as done for that day, and rolled back the same day such moves may lose a tick; so may one renamed
  and deleted in one go. The steps are right (v4.15.8).
- Two names that differ only by a space or a capital count as two moves. A `why` that is an object is drawn as "[object Object]" (raw editor only).
- A half-typed key or routine edit is gone when the phone ends the app. A proposal for today is refused after the clock went back.
- Where the raw editor and a slider changed the same thing, the editor wins.
- A step up, tried and taken back on the same day, leaves no trace in the log, so the dot on Harder stays on (v4.17.2). A routine edit undone by hand still counts as unsaved.

**What the checks have looked at** (12-27: the entries above)
- Bugs: the Coach's tools in random batches 12-27 (v4.15.8, v4.15.9), storage and two copies 12-23, the talk with OpenAI 12-23, the generator 12-24, the Coach's tools 12-24, what the Coach is told 12-24, the rest clock 12-26, the Moves tab 12-28 (v4.17.1).
- Bugs: the look ahead against the sessions that then came, 1,000 compared, none differs; no mix of dials and intent leaves a session without main moves: 12-28.
- Security 12-28 (v4.18.2: `store: false`; markup in 255 stored fields, no key in any commit; all apps at this address can read the key, known and left). Simplify: the three block builders 12-27 (v4.15.6), the styles 12-28 (v4.18.3), the migrations and `smoke.js` 12-28 (above).
- Stranger: the Gym tab, its dots and the look ahead 12-27 (Claude and Codex, five errands each; what they stumbled on is on the Menu).
- Tests: a start that fails and both buttons for unreadable data 12-28 (v4.18.4); the rules of a session, new day, backups 12-24; what steers a session (`steers`) and 21 mended faults put back, all caught, 12-27. Simplify: the Coach's tools 12-24. Design: the Moves tab 12-25 (in since v4.17), Settings 12-28 (above). Free time on the layout at
  412 and 360 px, old data versions, odd values in every stored field, markup in every stored field: 12-24 and 12-25.
- A year of training, and ten days on the Daily tab alone: 12-28 (above).
- Larger text, 130 and 150 %, and the contrast of all text: 12-28 (above).
- Never tried: a real phone, the real OpenAI, his own data.

**Traps**
- Looking for dead lines in the styles: putting a rule back by its own `cssText` loses a `border` with a `var()` in it: write back the text of the file.
- `I:/go/stranger.py` crashed its page on a full PC; a short Playwright script of one's own did the look in seconds.
- The PC full: `smoke.js` may time out, a hidden browser hangs a minute as it closes (print, then `os._exit(0)`), and a script that is done may
  take a minute to end. Two short runs side by side (2 days, 1 day) cover both ways a day turns. A stopped run leaves its browser behind: end that process tree.
- `/tmp` and the scratch folder are shared by all gos: a folder of your own, named in full (`ls` on it takes minutes).
- `app.js` and `SPEC.md` may lie here with CRLF, `smoke.js` and `sw.js` with LF: a script that edits them keeps each as it is.
- Python reads a script from a heredoc as cp1252: a file, and `PYTHONUTF8=1`.
- `smoke.js` in a copy without git: `GIT_DIR="I:/Workout App/.git" node smoke.js`. Its `serve` wants the folder with backslashes, or each file is a 404.
- Playwright starts Chromium with some features off, which can hide a fault: use the flags of `smoke.js`. Its server sends an ETag, as GitHub does: without one the app
  does not open offline there, which is no fault of the app. A `fetch` from the page fills the app's own cache. The page's policy refuses `wait_for_function`: poll with `evaluate`.
- GitHub sends `max-age=600`: serve with `max-age=0` to see a fault of the cache. Edge sends a POST again when a kept connection drops.
- A page of your own that puts data in needs `<meta charset="utf-8">`, or the arrows in it are garbled.
- A Bash command with two dollar signs in a row in it (the test's own `$$`) may be refused as a dangerous delete: put the script in a file with the Write tool.
- `eval` in DevTools' `Runtime.evaluate` runs whatever the page's policy says. `frame-src 'none'` breaks `smoke.js`.
- The seed has no tag of its own but `gym-only`, and its moves have a `max`: a test of tag priorities or of huge doses adds its own.
