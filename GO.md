# GO.md: the /go journal

Written by `/go` sessions (`.claude/skills/go/SKILL.md`). Matthew's own queue is the phone inbox (`python I:/todo-inbox/todo.py`).

## For Matthew

What waits on your eyes or a decision. Delete an entry once answered.

- **Short really short, and Harder in place of Progress?** 1. The button beside Easier says Harder (1b): both strangers wondered what Progress does.
  2. Short makes the warm-up and cool-down short too: on the pictured day 13 cards, not 16 (2b). I:/go/data/shown/tumble-stranger-20261227. Yes, or which ones. (Half a minute.)

- **A Moves tab you can take in at a glance?** 1. One line a move: name, dose, and your heart or Off when set; a tap opens the rest (1b, 1c).
  2. Five hearts and Always to tap, in place of one button that steps through them; the nine lines of help go (1c). 3. Add move is a button at the top, not
  a form 7,400 pixels down (2b). I:/go/data/shown/tumble-design-20261225. Yes, or which ones. (One minute.)

- **Should a day with only the Daily tab's warm-up or cool-down ticked count as a Daily day?** Today it leaves no
  trace: such a day is not in the count in Settings, and the Coach is told you rested. Seen by running it. Yes: any tick on
  the Daily tab logs the day. No: it stays as it is, only a tick on the daily practice itself counts. (Half a minute.)

- **Should the Coach see the doses you did?** Of past days it is told which moves you completed, not at what dose. With "Hollow
  body hold 3 × 30 sec" in place of the name alone it could say when to move up. Each question gets about 6 % longer, so
  that much dearer. Yes or no. (Half a minute.)

- **Does your warm-up still list "Standing calf stretch"?** v4.6 took it out in July, as calf stretching is in the cool-down.
  A phone that did not open the app between 00:13 and 15:26 on 13 July kept it, on the card Hips & knees. If it is there, tell the
  Coach "delete it", or keep it if you like it. Not there: nothing to do. (Half a minute.)

## Menu

Candidate free-time work, one line each.

- With the seed's own settings, 12 of the 41 pool moves never come in 60 sessions at the gym, 5 at home (Copenhagen plank,
  Nordic hamstring curl, face pulls...). His goals and hearts may differ: look at an export of his before proposing anything.
- The rotating part of the Daily warm-up moves on only with a finished gym session (`warmupRotationIndex`), so rest days in
  a row show the same one. By reading. A change he would notice: a proposal.
- The routine editor refuses with paths out of the code ("blocks.moves[3]: ..."); `I:/go/DESIGN.md` wants plain words. A proposal.
- The Coach is offered the three `..._daily_move` tools beside the `..._module_move` ones that do the same: 3.6 of the 20 thousand
  characters of tools sent with each question. Out with them and the lines on them in the prompt; what the real model then does is not known.
- The Coach's proposal says "Add move: X" without its dose, and field names out of the code ("also why", "goalScores"). A proposal.
- The look ahead says "Preview, Session 2, Day B" twice, in the header and in the row under it. A proposal.
- **A slider's number stands still while you drag it.** It changes when the finger lifts (`onChange`; `input` does not handle sliders). By reading.
  A change he would notice: a proposal.
- **The Coach cannot see which moves you left undone.** Of a past session it gets "5/9 done" and the names of the five. By reading. The
  names of the rest make each question longer: goes with the question about doses above.
- **Jumping jacks stay in with the knee at Skip.** The move has no `loads`, so no dial keeps it out; both strangers doubted it at Light. By reading. With loads, Upper
  would drop it too and leave no pulse raiser, so it needs one that spares the legs. Changes his warm-up: a proposal.
- **Nothing says how long a session takes.** Both strangers looked for minutes when short of time. Sets, doses and rests are known, his pace is not. A proposal.
- **Tapping a move in a superset opens the first one.** The controls open below the card, in its order; V-ups, third, were off the screen. A proposal.
- **At home the number of moves does nothing above 9.** The slider goes to 15, but with the seed's moves a session at home ends at about 8.5, at
  the gym at about 12.5, and nothing on screen says so. Measured in Node on the seed; his own hearts and moves may differ. A line under the slider: a proposal.
- **Progress is marked ready again right after a step back.** The dot on it counts all the times a dose was ever done, so back at the easier step (done 4 times
  before) it is on at once: 40 of 40 moves on the real functions in Node. Counting only since the last step down would mend it. He would notice: a proposal.
- **Old sessions still hold copies of the athlete profile.** Since v4.15.7 no new ones are made; those logged before keep theirs, in the store and in each
  backup. Nothing reads them, but to take them out deletes data of his: ask him, or do it with another question.
- **Long gives the same cool-down as Standard.** At the gym, with the seed's modules: 48 of 48 sessions the same on the real functions in Node, so one
  of the three steps of that button does nothing. Out with the step, or something more in Long: he would notice, a proposal.

## Done and dead ends

Newest first: date, item, what came of it.

- **2026-12-27, Check, tests: do the newest checks catch their fault, and what does none see (`smoke.js`, no release).**
  Many entries below say "the check was not run on the old `app.js`". Now 21 mended faults were put back, each in its own copy of today's app
  (from v4.13.19 on): `smoke.js` caught all 21, each by the check meant for it.
  Then 14 things that shape a session were switched off, one a copy, and 13 went by unseen: hearts, goal weights, tag priorities, day A or B, what was done
  last, the turns of the warm-up, the helper and the preparation for a region at Light, no jumps with a sore back, a goal at 0 on
  the Daily tab, the length buttons, who may share a superset, the mark on ▲. The app does all of them right; only the test did not look.
  Now it does: `steers`, in Node, under a second. Run alone it passes on the app and fails on each of those 13 copies.
  Proof: that, and the whole `smoke.js` passes on the app (3 days, seed 1). No app file changed.
  Found with it: Long and Standard give the same cool-down (Menu).
  Not covered: the size of a nudge (a heart is held to count, not to count 15 %); the coverage of families and the decay by section, not tried;
  the length buttons go by the setting, not by a tap. Of the older mends only these 21 were put back.

- **2026-12-27, Check, bugs: what a finished session writes into the log (v4.15.7).** Found by reading `finishSession`. It logged all the settings, the athlete
  profile with them, so each session kept a copy of that text: what he takes out of the profile stayed in the store and in every backup. And the tag
  priorities in it were the live ones: a slider moved later changed them in the sessions logged since the app was started. Both mended (SPEC v4.15.7).
  Proof: 216 sessions (a year) on the real functions in Node, before and after: 216 copies, now none; an old session said 5 after the slider was moved, now
  the 3 it was done with. With a profile of 2,000 characters that log goes from 1.01 to 0.57 million characters, with the short one of the seed from 0.62 to 0.57.
  `smoke.js` has the check (`logsSettings`) and passes (3 days, seed 1); the check was not run on the old `app.js`.
  Decided here: sessions logged before keep their copy (Menu).
  Read with it, nothing found: the module engine, the ladder, ticking and supersets, import, roll back, the service worker; no dead class in `styles.css`.
  Both waiting patches (Harder and Short, the Moves tab) still pass `git apply --check`, `sw.js` and `SPEC.md` left out.
  Not covered: a real phone; how long his own profile is.

- **2026-12-27, Check, simplify: the warm-up, cool-down and Daily builders, their buttons, the offer of a move more or fewer (v4.15.6).**
  `app.js` is 294 lines shorter (7,343 to 7,049). The three builders held the same engine three times, so the fault of v4.15.2 had to be mended
  in each; now it is one, `assembleModules`. The length of a block, its button and the tap on it stood there three times too, and the offer
  was written for several sliders where one is left (SPEC v4.15.6).
  Proof: old `app.js` against new in Node, 300 random states (dials, intents, lengths, goals, logs, 2,274 completed cards put back): the
  warm-up, cool-down, Daily, session, look ahead, offers (34 up, 58 down) and the HTML of the Gym and Daily tabs are the same each time; Settings, Moves,
  what the Coach is told and the deletion of a goal in 30. `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2).
  What differs: the refusal of an unknown warm-up role names the roles in another order.
  Left alone: the superset bias, some 45 lines that do nothing since v4.8.5; SPEC says to keep them so that the slider can return.
  The waiting patch for Harder and Short no longer fitted: made anew on this version, the same change; both patches pass `git apply --check`, and `smoke.js` passes on a copy with this one in (1 day, seed 3).
  Not covered: a real phone. Not looked at for this check: the migrations, `smoke.js`, `styles.css`.

- **2026-12-27, Check, bugs: "raise number of moves" that changed nothing (v4.15.5).** Found by reading `volumeNudge` after the Short of v4.15.3: the
  same cause. On the real functions in Node, 24 sessions in a row at each number of moves: at home with the slider at 10 the offer of one more, after all was
  done, gave the very same session 21 times of 21, and so did one fewer, after little was done, 22 of 22. Taken, it came again some sessions later, one
  number on. At the gym the same from 13 up. Now it is offered only when a normal day gets longer or shorter by it (`changesLength`, SPEC v4.15.5).
  Proof: that script before and after: no offer left that gives the same session; from 3 to 7 at home and up to 11 at the gym they come as often as
  before. In between it also stays away on days when the moves would differ but not their number. `smoke.js` has the check (`offersCount`) and passes (2 days, seed 1, beside it 1 day, seed 2: half a minute). The check was not run on the old `app.js`.
  Decided here: only empty offers go, none is new. An offer to go from 12 straight to 8, where it would tell at home, would cut his gym days too.
  Both waiting patches (Harder and Short, the Moves tab) still pass `git apply --check`, `sw.js` and `SPEC.md` left out.
  Not covered: a real phone; his own moves and hearts, with which the numbers may be others.

- **2026-12-27, free time: Easier and Progress with a dose for today only (v4.15.4).** From the Menu, and wider than it said: not only on a
  completed move. On the real functions in Node, a today-only dose on each of the 40 pool moves with 3 steps or more: ▲ never said the new
  dose (40 of 40), with a weight the line gave today's dose as the step's, and the dot "done 4 times" went by the dose for today (40 of 40).
  Now the line says "Step 2 of 7 · next time 3 × 35 sec", and the steps are those of the move in the routine (`ladderMove`, SPEC v4.15.4).
  Proof: that script before and after (0 and 0); pressed on an open giant set in a hidden browser at 412 x 840; `smoke.js` has the check
  (`todayOnly`) and passes (3 days, seed 1). The check was not run on the old `app.js`.
  Decided here: the card's own dose line stays as it was, today's dose alone; the next one stands only by the buttons.
  Both waiting patches (Harder and Short, the Moves tab) still pass `git apply --check` on this version, `sw.js` and `SPEC.md` left out.
  Not covered: a real phone, the real OpenAI.

- **2026-12-27, Check, stranger: the Gym tab, its dots and the look ahead (v4.15.3).** The first check of this kind here. A copy with made-up training data and the health
  words reworded; one Claude (Explore) and Codex, a hidden phone browser each, the same five errands: sore knee, tick and undo a round, a move too easy, at home
  with little time, next session and back. Both did all five; neither lost a tick.
  Mended: both pressed Short and saw nothing change. On the real functions in Node, 30 sessions in a row: at home with the slider at 12, 30 of 30 were the same
  with Short as without, at 10 five were, as the moves that fit run out before the slider does. Now Short is two fewer than that day has (SPEC v4.15.3):
  43 sets become 35 at both. At the gym at 6, 8, 10 and 12 the averages are as before.
  Proof: that script before and after; 616 ticks in Short sessions with the knee at each level, none changed the plan; `smoke.js` has the check (`broken`) and
  passes (3 days, seed 1). The check was not run on the old `app.js`.
  Presented: Harder, and Short for warm-up and cool-down (above). `change.patch` applies on v4.15.3, and `smoke.js` passes on the copy; the release is still to do.
  Both stumbled on: Progress, no word that it lasts beyond today, no minutes, jumping jacks with a sore knee, the numbers on the tags, the bars over Knee.
  Only Claude's: the house taken for "I am at home", At home still set in the next session. Only Codex: Giant set, the circles beside the square box; it also told of a step
  that did not move, but its own picture shows step 2.
  Left alone: the house, the gauges, the tags' numbers and the dots are his picks, and he knows them.
  Claude's stranger had seen the app's name and that it is for workouts, so what it took the screen for is no fair test.
  Also looked at, before: 60 sessions in a row in 12 settings, each warm-up and cool-down move gets its turn (Doorway pec stretch only on days without impact, as
  meant); `node smoke.js 6 200 41` passes; no key in the repo's history.
  Not covered: a real phone.
  Trap: a page of your own that puts the data in needs `<meta charset="utf-8">`, or the arrows in it are garbled.

- **2026-12-27, free time: every second session had no wind-down (v4.15.2).** Found by playing 240 sessions in a row on the real functions in Node.
  With the knee at Skip or the intent Upper, each Day B ended without a wind-down: it was the turn of Child's pose, which loads the knee, and
  "Legs up the wall" did not take its place. The Daily cool-down lost its hip stretch the same way. Now the next move that fits takes the turn (SPEC v4.15.2).
  The PC crashed before the go that wrote this could save it; the next one found it in the folder, whole, checked it and sent it out.
  Proof: old `app.js` against new, 24 sessions in each of the three lengths. No wind-down in 24 of 48 standard and long gym sessions before, in none after, with the knee at
  Skip and with Upper; with no dial, the knee at Light or Low-impact every plan is the same. A wind-down done before the dial was set stays, with no second one.
  `smoke.js` has the check (`turns`, in `broken`) and passes (3 days, seed 1); it was not run on the old `app.js`.
  Not covered: a real phone.

- **2026-12-27, free time: a damaged backup, and dots that stopped answering (v4.15.1).** Two from the Menu, there by reading, both seen on the real
  functions in Node. A backup whose `log` or `routineHistory` is no list, or with a session in it without a list of moves, passed Import and then could not be
  drawn: the good data was gone. Now it is refused before anything is asked or saved. And with three sets done of a dose now two, no dot did
  anything; now the last one takes a set back (SPEC v4.15.1).
  Proof: every top field of the stored data, and five of a logged session, each with eight wrong values, today and with an old day stamp; the dots on the old
  `app.js` and the new. `smoke.js` has both checks (in `backup`, and `fewerSets`) and passes (3 days, seed 1); they were not run on the old `app.js`.
  Decided here: a backup the Coach cannot be told of is refused too, as each question would fail.
  Small: no ladder of the seed drops far enough for the dots to stop, only one with a `maxSets` set by the Coach or the editor.
  Also off the Menu: the session cut in two at midnight. He settled that on 2026-12-23 (68cc).
  Not covered: a real phone.

- **2026-12-27, lead from Home (his to-do 0097): a Home button (v4.15.0).** True: there was no way back. Now a house stands first in the header of
  every tab, from `I:/hub/home-button.html`, and opens Home in the same tab (SPEC v4.15).
  Proof: the app at its public address (its files answered by the test, Home a stand-in page) in a hidden browser: a stranger and a visitor from another
  site see no button; opened from Home it is there, still so when the app is opened by itself later, and a press lands on Home. Looked at
  on all five tabs at 412 px and the Gym tab at 1600: 44 px, in the same place on each. `smoke.js` has the check (`homeWay`) and passes (3 days, seed 1).
  Decided here: it asks "Leave? What you have not saved is lost." when text is half typed, the Coach is at work or its proposal is not
  applied; a talk with the Coach that is only read goes without asking, as it does when the app is closed. No button on the two error screens.
  `home-page` in localStorage has no `tumbleTrainer.` in front: all his apps at this address share it, on purpose.
  Not covered: a real phone, the installed app there, and his real Home.

- **2026-12-26, free time: the Coach reads past sessions right (v4.14.6).** From the Menu, there by reading only. On the real functions in Node with a
  faked clock, six days: a Short one, one with the knee at Skip, one at home, one the Coach changed. Its history named none of that, and every
  gym session ended in "note: Auto-completed (new day)", as each has since v4.8.9. Now "[knee skip, low energy]", "[intent Short]", "[at home]",
  "[today-only tweaks]" stands behind the day, and that note is gone, from older entries too (SPEC v4.14.6).
  Proof: that script before and after (the six lines together are 11 characters shorter); `smoke.js` has the check (`coachTold`: a day ended by
  the real rollover) and passes (3 days, seed 1). The check was not run on the old `app.js`.
  Decided here: the Daily log now keeps dials and intent as well; Daily days logged before this have none.
  Not covered: the real OpenAI, so what its answers make of it is not known.
  Trap: `git diff` warns that `smoke.js` and `sw.js` will become CRLF; they are LF in the folder and stay so.

- **2026-12-26, Check, bugs: the rest clock (v4.14.5).** From the Menu (ticking a superset), and the rest of that code read with it. Three faults,
  each seen on the real functions in Node: a superset ticked by its box ended another card's clock; a set or round taken back left its clock
  running; a superset that lost a move in its rest, or was taken apart, lost its clock. All mended (SPEC v4.14.5).
  Proof: that script before and after; `smoke.js` has the checks (in `controls`) and passes (3 days, seed 1). They were not run on the old `app.js`.
  Decided here: taking a set back ends the clock; the one that ran before that set does not come back. Taken apart into single cards (Auto
  superset off), each of them shows the clock until the next set.
  The Moves tab's `change.patch` still applies (`git apply --check`), its version is then v4.14.5 or later.
  Not covered: a real phone. Not looked at in this check: the rest of the app.
  Trap: `app.js`, `SPEC.md` have CRLF here, `smoke.js`, `sw.js` LF: a script that edits them must keep each as it is.

- **2026-12-25, Check, design: the Moves tab (nothing shipped).** The first check of this kind here. Measured on the seed's 41 moves in a hidden browser at
  412 x 840, today against new: 8,396 px high against 2,342, 1,702 words against 321, 82 buttons under 44 px high against none, seven text sizes
  against three (rows closed); the first move at 311 px against 169. Off the Menu with it: the nine lines of help, and the small things to tap.
  Built in a copy of v4.14.4; pictures and `change.patch` (app.js, styles.css, smoke.js) are in the folder named above.
  Proof on the copy: the whole `smoke.js` passes (3 days, seed 1), with new checks for the rows, the form and each heart, and with every row
  open at 360 px nothing is wider than its place. Not tried: a real phone; the new checks against a broken copy.
  For the go that lays it in: `git apply --ignore-whitespace` takes it on v4.14.4. The release (`sw.js`, `SPEC.md`, the ♥ line in `AGENT.md`) is still to do.
  Closed rows and the closed form stay in the page when closed (`hidden`), so the test's taps on them work as before.

- **2026-12-25, free time: one wrong number froze the app (v4.14.4).** From the Menu, which had only the doctored backup. The same loop had real ways in: on
  the released `app.js` a move typed with 100000000 reps froze it when its card was opened, and at every start once it was a step up; a tiny
  `step` or huge `maxSets` on a move above step 1 likewise. Now a ladder ends at 1000 steps, and a stored dose must have sets that can be drawn (SPEC v4.14.4).
  Proof: those six cases in Node, the real functions with a made-up page, a hang before and none after. Then 1e8, 1e300, 1e-6, -1 and text in each kind of field of the doses, ladders,
  completed cards, settings and dials (850 cases, all tabs): what still hangs is a base dose of a hundred million sets, which Import, the editor and the
  Coach refuse. `smoke.js` has the check (`wrongNumbers`) and passes (3 days, seed 1); the check was not run on the old `app.js`.
  Not covered: a real phone, real taps on such a move, other kinds of field in full (log, history: 340 of 1,730 cases left out for time).
  Trap: a seed move has its own `max`, so a huge amount on it does nothing; test with a move without `progression`.
  Trap: `/tmp` is shared with the other gos: a folder of your own there.

- **2026-12-25, lead from Meal Planner: a lock on the page that guards the OpenAI key (v4.14.3).** True: no Content-Security-Policy here. Now
  one in `index.html`: only the app's own files run, requests go only to the app and OpenAI (SPEC v4.14.3). Of the apps at that address only this
  one and Meal Planner are published, and both have one now.
  Also: 255 kinds of field of the stored data, each filled with markup, drawn on all five tabs in Node. One came through unescaped, the version in
  the routine history (Settings); closed, and drawn again: nothing. Data that Import refuses was left out.
  Proof: `smoke.js` has the check (`locked`), which fails on the old `index.html`, and passes (3 days, seed 1); Export saves a real file.
  Not covered: a real phone, the real OpenAI (its address was answered by the test). A script that got in all the same could still
  send the page itself elsewhere; no policy of this kind stops that.
  Trap: `frame-src 'none'` breaks `smoke.js`, which opens a second copy of the app in a frame; the default, `'self'`, does.
  Trap: `eval` in DevTools' `Runtime.evaluate` runs whatever the policy says, so that proves nothing.

- **2026-12-25, free time: a folded block stayed folded the next day (v4.14.2).** From the Menu, there by reading only. On the real functions
  in Node, two blocks folded, then a new day: after a rest day and after a Daily-only day both were still folded, after a gym day neither. So a
  folded Daily tab opened with no move to see. The list of what a day clears stood there twice, and the one for days without gym work
  lacked the folds and the look ahead. Now it is one function, `clearDay` (SPEC v4.14.2).
  Proof: that script before and after (now none folded in all three); `smoke.js` has the check (`restDay`: fold, look ahead, a rest day) and
  passes (3 days, seed 1). The check was not run on the old `app.js`; that the look ahead stayed was seen in the code only.
  Decided here: a fold is of its day, as SPEC v3.6 has it for a new session. Would he rather keep a fold for good, that is another feature.
  Left as they are: cards he opened and the panel behind the dots stay open over a new day while the app is in memory.
  Not covered: a real phone.

- **2026-12-25, free time: a clock set back over midnight ended the session (v4.14.1).** From the Menu, there by reading only. In Node with
  a faked clock, one move ticked at 00:20 on the 26th, then 23:40 on the 25th: the session was logged, ticks, sets and the knee's dial
  gone, session 2 on. Now all of it stays, and the next morning logs it once (SPEC v4.14.1).
  Proof: that script before and after; `smoke.js` has the check (`flownWest`) and passes (3 days, seed 1). The check was not run on the old `app.js`.
  Decided here: the stored day becomes the earlier one. Kept at the later one, the session would still stand there the next morning.
  Not covered: a real phone. A proposal of the Coach for today only, waiting while the clock goes back, is refused as "that day is over"
  (`coachReplay`; by reading): ask again. Too rare for code of its own.
  Trap: Python here reads a script from a heredoc as cp1252, so text with "—" is not found: `PYTHONUTF8=1`, and a script file.

- **2026-12-24, to-do 1a9a: the Gym tab's new top, C (v4.14.0).** His pick. The check-in is six gauges, a tap takes full, half, empty; Coach
  review, the look ahead, class, intent and Adjust session are behind the dots; the same on the Daily tab (SPEC v4.14.0).
  Proof: in a hidden browser with the seed's session the first card starts at 203 px of 840 (414 before, measured by the go that drew it),
  Daily at 193; nothing wider than the screen at 412 and 360 px. `smoke.js` now sets every dial by its gauge, compares the bars with the
  level and looks for the number on the dots; it passes (3 days, seed 1).
  Different from the picture: the six intents stand in an even grid of three by two, not in a ragged row.
  Decided here: offers come under the gauges, no longer above everything. No Reset: a gauge is back at good after two taps at most.
  Not covered: a real phone; the Coach review button was not pressed in its new place (its handler is unchanged).

- **2026-12-24, to-do 6a3e: the Coach's proposal shows the new dose (v4.13.21).** His yes. "Wrist lifts: 3 × 10, now 3 × 14 reps", also for
  warm-up, cool-down and Daily moves (SPEC v4.13.21).
  Proof: the real functions in Node (a move up its ladder, renamed in the same batch, another unit, a weight, a tempo, the same dose);
  the card in a hidden browser at 412 x 840, nothing wider than the screen; `smoke.js` has the check and passes (3 days, seed 1).
  Decided here: the first dose is the one his card shows, not the base of the ladder. A today-only dose keeps its line, which had the number.
  Not covered: the real OpenAI; a ▲ tapped between the proposal and Apply leaves the first number as it was.
  Trap: `smoke.js` in a copy without git: `GIT_DIR="I:/Workout App/.git" node smoke.js`.

- **2026-12-24, Check, simplify: the Coach's tools (v4.13.20).** The first check of this kind; this part changed most since v4.11.
  `app.js` is 125 lines shorter (7,435 to 7,310). Three tools for the Daily moves were second copies of the ones for any module;
  the dose, loads and block descriptions stood there twice to six times; each refusal wrote out its tool's name (SPEC v4.13.20).
  Proof: old `app.js` against new in Node, 707 calls of all the tools, right and wrong ones, each alone, twice over with the knee at Skip at
  home, and all in one row: the same routine, tweaks and summary each time, and the tools sent to OpenAI are the same text. `smoke.js`
  passes (3 days, seed 1). What differs is the wording of some refusals, which the Coach reads; the fuller of two stayed.
  Not covered: the real OpenAI. Not looked at for this check: the migrations, the drawing of the cards, Settings, `smoke.js`, `styles.css`.

- **2026-12-24, free time: a look at another tab lost his place in the session (v4.13.19).** Found by reading `setView`; no go had
  scrolled before switching. In a hidden browser at 412 x 840, from 900 px down the Gym tab: Daily opened 900 px down, its
  first cards out of sight; Coach and back left the Gym tab at its top; a new day opened 900 px down. Now each tab opens where
  he left it, one not seen yet at its top, and a new day at its top (SPEC v4.13.19).
  Proof: the same taps before and after; `smoke.js` has both checks and passes (2 days, seed 1, beside it 1 day, seed 2). The new
  checks were not run on the old `app.js`; the taps were.
  Decided here: a look ahead (▶) keeps no place, so back from it by another tab the Gym tab opens at its top.
  Not covered: a real phone; the place is in memory only, so it is gone when the phone ends the app.
  Trap: a script of your own that borrows `serve` from `smoke.js` must give it the folder with backslashes, or each file is a 404.

- **2026-12-24, free time: do the updates of old data miss anything? (v4.13.18).** Only assumed until now. All 12 versions of the seed
  in git, each updated by every later release in turn, as a phone was: the same as a new install, but for the order of the lists.
  With releases skipped on the way (all 77 pairs of first and next version) his phone could lack only what the next paragraph
  names. The stretch is asked above; the rest takes a skip of 10 July, and would show as no superset ever, or Shins at 0.
  One more difference, left alone: an install from data version 5 or older has Face pulls as a Day A move and Leg press as a Day B
  move, new ones do not. It nudges how often they come, and to change it would change his sessions.
  Loaded in one step, as a backup or a roll back is, old data came short: from version 1 no move had a muscle, so no superset ever;
  up to version 5 the goal Shins stood at 0, not 6; up to version 15 a retired warm-up stretch was back. Mended (SPEC v4.13.18).
  Proof: `oldInstalls`, new in `smoke.js`, names all of those on the released `app.js` and none on the new one, and his own move, a
  changed dose, a deleted move and a ladder step come through each version; the whole `smoke.js` passes (3 days, seed 1).
  It fails too when the seed is changed without a migration, the first gotcha of `AGENT.md`; that was not tried on purpose.
  Not covered: his real data, and settings of old versions (only the routine and the ladder steps are compared).

- **2026-12-24, free time: the first move higher up the Gym tab, three pictures (nothing shipped).** `I:/go/DESIGN.md` names the four
  boxes as the fault. Three ways built as real code in copies of v4.13.17 and pictured at 412 x 840 with the knee at Light.
  The first card starts at 414 px of 840 today, at 235 with A, 143 with B, 206 with C; words on the tab 425, 417, 407, 412.
  Proof: the new buttons pressed in all three at 360 px (check-in, class, adjust, at home, next session and back): each does what it did in
  its old place, no error, nothing wider than the screen. Coach was not pressed.
  Beside the pictures lie `change-A.patch`, `-B`, `-C` (app.js and styles.css; `git apply --ignore-whitespace` takes them on v4.13.17).
  For the go that lays one in: `smoke.js` was not run on them. It presses `toggle-readiness`, which C no longer has. The styles
  `adjust-toggle`, `adjust-caret` and `readiness-chip` are then dead, with C the old check-in panel and its Reset too.
  **Dead end on the way: a larger area to tap round the set dots and ticks.** The Menu had them at 24 and 26 px, by their boxes. But the
  browser itself helps a finger that lands beside: with a touch of 10 px radius in Chromium a tick takes taps on 42 x 42 px, a dot on 36 px of height
  and most of the gap to the next one. With the larger area on top a tick took 60 x 62, and a tick hit by mistake clears the
  sets. Taken out again. Not tried on a real phone.
  Trap: on a full PC closing a hidden browser hangs for a minute: print, then `os._exit(0)`.

- **2026-12-24, free time: nothing runs off the phone (v4.13.17).** No go had measured the layout. Every tab, panels and cards open, in
  a hidden browser at 412 and 360 px, with the seed's names and with long ones. Two faults, both mended in `styles.css` alone (SPEC v4.13.17):
  on the Moves tab a long word in a name ("Hyperextensions") pushed Delete out of its row at his 412 px, and at 360 px most
  rows ran off the screen; and with a phone's own bar over the page the tabs were 35 px high (gestures) or 11 (three buttons), not 59.
  Proof: the same measuring after gives none, and the tabs keep 59 px. Old stylesheet against new at 412 px with the seed's
  moves: every box where it was, but for one row that stuck out by a hair (Copenhagen plank, when off). `smoke.js` has the
  check (`fits`): it passes (2 days, seed 1; 1 day, seed 2) and fails on the old stylesheet.
  Not covered: a real phone. Chrome's guide says Android puts such a page under its gesture bar, not in so many words for an installed app.
  Looked at and fine at both sizes: Gym, Daily, Coach, Settings, supersets and "next time" lines with long names.
  Trap: a call with several `python` starts in a row hung for 2 minutes at 100 % CPU, and its edit was made all the same: look before you do it again.

- **2026-12-24, free time: edits that did nothing, or stopped the app (v4.13.16).** Nobody had asked what the app takes that
  it cannot use. On the real functions in Node, 13 likely slips of the Coach: 13 of 13 accepted. "Switch off" a warm-up or
  Daily move, or `sets` beside the dose, came back as "Applied" with nothing different; a dose without its unit
  showed as "3 × 35 undefined", one without its weight lost the weight. Now 13 of 13 are refused with the reason, which the Coach
  gets for its second try, and 6 sound edits pass. Then every field with 13 odd values (2,093 cases): `care` or `goals` that is
  no list, and a slider without a range, passed the check and stopped a tab, so the app would not have opened again. Now
  refused everywhere (985 accepted ones drawn, none stops; 70 with the app's own `doneDose` or `tweakDose` typed into a move show "undefined"). Stored data that cannot be drawn gets the "Save it to a file" screen.
  Three dead styles are out (SPEC v4.13.16).
  Proof: those two scripts before and after; `smoke.js` passes (2 days, seed 1; 1 day, seed 2). With the last release's `app.js` it
  fails on the Coach's check; the editor's and the store's new checks were not seen to fail in the browser, only in Node.
  Decided here: the Coach is refused an unknown field, the raw editor is not, as he may keep a note of his own there.
  Also mended in `smoke.js`: it broke off in `cutToDone` ("reading 'querySelectorAll'") when the superset it picked was done
  already, as one un-ticked may be regrouped. The released version did so too (`node smoke.js 1 120 2`).
  Not covered: the real OpenAI, so how often the Coach slips like this, and whether its second try is right; it has only one.
  Left: a `why` that is an object is drawn as "[object Object]"; nothing but the raw editor could bring one.

- **2026-12-24, free time: a move cut to the sets done was not done (v4.13.15).** Found by reading the drawing of the cards,
  which no go had gone through whole. Two of three sets in, and the Coach makes it two for today: the card had every dot filled, no
  tick and no dot left to tap, and the log had it as not done. On the real functions in Node: 120 of 120, now 0 of 120.
  The same for a superset, and for a dose that comes down by Clear, Reset, a roll back or the raw editor (SPEC v4.13.15).
  Proof: that script before and after; 60 random days, 18 of them with a superset: each full card ticked and logged, no other
  one ticked. `smoke.js` cuts a superset
  and a single card by the Coach and clears the cut; it passes (3 days, seed 1).
  Decided here: ▼ does not tick. Four sets of 30 with three done goes down to three of 60 first, so the first tap would
  end the move at a dose he did not do. There the full, unticked card stays: the checkbox does it.
  Not covered: the real OpenAI, so whether it heeds the new line that a dose's sets include those done.
  Looked at and fine: the seed's session is never empty, also with every dial at Skip, at the gym and at home; no action without
  a handler, no function without a caller but the superset bias (kept on purpose).
  Trap: at 100 % CPU and 3 GB free, a script that has printed its result may take another minute to end: no endless loop.

- **2026-12-24, Check, bugs: is what the Coach is told true? (v4.13.14).** Never looked at before. Over 400 random days on
  the real functions in Node: today was called a rest day in 138 of 296 days with work done; a session longer than
  "moves/session" had no reason with it, 261 of 261; a move with some sets done looked not begun, 200 of 200; a renamed
  move stood in the history under a name the routine no longer has, 58 of 58; the Daily modules were a fixed list; the
  step on a shortened ladder did not exist, 36 of 41. Found on the way: an equipment move the Coach had added for today
  stayed after a switch to At home, 191 of 191. All mended (SPEC v4.13.14). Past days and rest days were told right.
  Proof: the same script gives 0 on each after the change (120 days, two seeds). The new checks in `smoke.js` fail the old
  `app.js` on every point; the app passes (2 days, seed 1, and beside it 1 day, seed 2).
  Decided here: only what was untrue or misleading is mended; that the Coach hears more is a proposal (above).
  Not covered: the real OpenAI, so whether its answers get better; a renamed warm-up module keeps its old name in the history.
  Trap: two short `smoke.js` runs side by side (2 days and 1 day) took 2 min at 100 % CPU and cover both ways a day turns.

- **2026-12-24, free time: a move without a name (v4.13.13).** The Menu item was real and wider than it said. On the real
  functions in Node the Coach's tools took 14 of 24 bad names (empty, blanks, a number, null); one renamed to nothing was
  not even noted as renamed, so its step and ticks were lost. The raw editor took those too, and a pool move with the name
  of a warm-up move, which share one tick. Now 0 of 24, and the editor refuses both and names the move (SPEC v4.13.13).
  Proof: that script before and after; `smoke.js` tries both in the editor and passes (3 days, seed 1).
  Decided here: a routine or backup that has the fault already still loads and takes other edits, so the check is not in
  `validateRoutine`.
  Found by other gos: (1) the food tracker entry under For Matthew is out, as asked. (2) True: the test's Edge signed in and
  fetched his add-ons; with four flags its profile is 17 MB and 317 files, and the result the same. (3) `node smoke.js 1 25 1`
  red after a rolled-back dose: true of the test as released with v4.13.12, a fault of the test and not of the app, and
  mended by the commit four minutes after that note (80573b3): the old copy still fails, today's passes.
  Off the Menu: `renderSupersetBiasField` is not dead code; its comment says it is kept on purpose for when the setting returns.
  Not covered: two names that differ only by a space or a capital count as two moves.

- **2026-12-24, Check, tests: the rules a session is built by, a new day, the rest clock, backups (`smoke.js`, no release).**
  Until now no check looked at what is IN a session (a dial that does nothing, say). Now `smoke.js` holds
  the plan against the rules after every click and over 150 random mixes of settings, dials and hearts (`broken`, the rules
  written out there, not asked of the app); taps each dial, Upper, At home, a move's Off and a set (rest clock) on
  screen; checks that a new day keeps the routine, settings, ladder steps and older log; and exports, clears and imports.
  The app held up everywhere: no fault found in it, no app file changed.
  Proof: 13 copies of the app with one fault each, every one caught by the new check meant for it; the app itself passes
  (3 days, 120 clicks, seed 1; 1 day, 60 clicks, seed 2).
  Also mended in `smoke.js`: it could fail on a sound app ("the state changed across a reload"), as it put the L-sit, whose
  ladder has two steps, on a third; that message now names what changed; it waits 30 s for a page, not 10 (busy PC).
  And it is quicker when the PC is full: Edge gave a page out of view hardly any processor, so steps of a few ms took 3 to 8 s.
  Side by side at 100 % CPU, a short run took 30 s with the new flag; without it 127 s, and it failed.
  Not covered: the Coach's today-only changes are left out of some rules; a session may be up to one move under the slider
  without a word; the file is caught before the browser saves it, so the phone's own download is not tried.

- **2026-12-24, Check, bugs: the tools the Coach edits the routine with (v4.13.12).** Never looked at one by one before. On
  the real functions in Node, a dose the Coach set on a move up its ladder was not what the card then showed, 240 of
  240 (every move, two or three steps); a module it renamed after it was done that day was asked for again or stood there
  twice, 18 of 18; 9 of the seed's goals could not be deleted, for a reason the Coach could not read; it could not take a
  field off a move; two warm-up modules could share one name and one tick. All mended (SPEC v4.13.12).
  Proof: the same script after the change gives 0, 0, a refusal that names the moves, done, refused; a roll back brings
  step and name back, also three times to and fro. `smoke.js` checks the first two in the browser; it passes (3 days, seed 1).
  Decided here: a dose from the Coach always means step 1, also when it is the one the ladder already begins at ("back
  to 3 × 30"). A dose typed in the raw editor leaves the step alone, as before.
  Looked at and fine: the store after a year (365 days, 216 sessions) is 1 MB of the 5 MB his apps share, a session is
  built in 5 ms on this PC.
  Not covered: the real OpenAI, so whether the model leaves the dose out when it is not about it; a module whose id
  and name the Coach changes in one go.

- **2026-12-24, free time: "ease number of moves down" when nothing was left undone (v4.13.11).** The banner on the Gym tab
  that offers one move more or fewer, which no go had looked at. Three faults, on the real functions in Node: with every
  main move done and no warm-up or cool-down, two sessions brought it (at the lengths Standard and Long); taken, it was
  back at once, from 10 down to 3 in seven taps; three sessions the Coach had cut to 2 moves brought "raise to 11".
  Proof: the same script after the change brings none of the three, and two empty sessions still bring one offer, once.
  The new check in `smoke.js` taps the banner in the browser; it passes (3 days, seed 1), and v4.13.10 fails it on all three.
  Decided here: only wrong offers go, none is new. One move more is still offered only when everything was ticked,
  warm-up and cool-down too, as the spec has it.
  Not covered: sessions the Coach changed before this version have no stamp and still count.

- **2026-12-24, free time: Settings keeps what is typed (v4.13.10).** The Menu item was real, and two more like it
  (SPEC v4.13.10). With real taps in a hidden browser at phone size, a half-typed key and a routine edit were gone after
  a button or a look at another tab, a refused edit with its reason too, and a typed athlete profile was not stored when
  the app went out of view. Now all of them stay. An edit is saved on top of what a slider, a heart or a delete
  changed since it was begun.
  Proof: the same taps after the change; 400 random pairs of edits on the real merge function, none lost on either side;
  new checks in `smoke.js`, which passes (3 days, seed 1; 1 day, seed 2).
  Decided here: a Discard button, there only while something is typed, as nothing else drops the text any more. Where the
  edit and a slider changed the same thing, the edit wins.
  Not covered: a key or an edit is kept in memory only, so it is gone when the phone ends the app. A move renamed in the
  editor while its heart is changed on the Moves tab gets the new name without the new heart.
  Trap: `smoke.js` failed once with "Failed to load resource: ERR_FAILED manifest.webmanifest" right after a reload, in a
  run that took 6 minutes at 100 % CPU; the same seed then passed in 54 s. Taken for a load the reload cut off, not proven.

- **2026-12-24, free time: a half-filled form and an undone rename (v4.13.9).** Two Menu items, both real, both mended
  (SPEC v4.13.9). In a hidden browser at phone size the add-a-move form came back empty after a look at another tab; now
  with all that was in it, and the reason it was refused. On the real functions in Node, a rename by the Coach, done
  today and then rolled back: in 40 of 40 the move counted as never done, lost its ladder step and kept the dropped name
  on its card; now in 0 of 40. `smoke.js` checks both and passes (3 days, seed 1).
  Decided here: the ladder step of a move whose rename is undone is the one it has now, not the one from before the
  rename, as a roll back leaves every other move's step alone too.
  Not covered: a rename typed into the raw editor is a new move, as before, unless it gives back an earlier name.
  Trap: `ls` on the PC's temp folder takes over 2 minutes; make a folder of your own there and name it in full.

- **2026-12-24, free time: adding and renaming moves (v4.13.8).** Four Menu items, all real, all mended (SPEC v4.13.8):
  every other tap on the Moves tab emptied a half-filled add-a-move form; the form took the name of a warm-up, cool-down
  or Daily move; a move the Coach renamed counted as never done; a `|` in a new name split a completed superset.
  Proof: new checks in `smoke.js` failed v4.13.7 on every point and pass now (3 days, seeds 1 and 2). The rename in the
  log is checked by a Node script on the real functions, not by `smoke.js`: over 250 random renames the next session was
  another one in 69 before and in 0 now, the "completed 4+ times" mark was lost in 59 of 59 and now in none. The form
  looked at in a hidden browser at phone size: the page does not move under the tap.
  Decided here: the log keeps the old name, as v4.13.4 settled; the move carries its earlier names (`was`) instead.
  Not covered: a move renamed before this version, or in the raw editor, has no `was`.
  Trap: `app.js` may lie on disk with CRLF, so a script that replaces several lines at once must allow for it.

- **2026-12-24, Check, bugs: the generator (v4.13.7).** One fault, mended: with a readiness dial or an intent set, ▶ on the
  Gym tab showed a next session that did not come. It played today's session through as if no dial were set.
  Proof, on the real functions in Node over random states: before, wrong on 239 of 409 days with a dial and on 0 of 449
  without; after, on 0 of 32 with one, and in a second script 603 looks 1 to 3 sessions ahead all came true. New check
  in `smoke.js`, which passes (3 days, seed 1); with v4.13.6's `app.js` it fails.
  Held up, over 1,045 random days with Always moves, ticks, dials and the Coach's today-only changes: no completed move lost
  or doubled, no tick changes the plan, no Always move left out without a reason. Over 858 without those: never over the
  slider, a family's limit or a load budget, no move that is off, over a dial or needs the gym at home; the cards drawn
  are the ones the picker counted.
  Not covered: his own routine and log; a look ahead still takes it that all of today's session gets done.
  Looks like a fault and is none: the cool-down's Posture module never comes on a gym day with a jump in it (SPEC v4.4).
  Trap: at 100 % CPU a tool call that starts `sed` took over 2 minutes; read files with the Read tool then.

- **2026-12-24, free time: no signal, no app; and an app left open never got a new release (v4.13.6).** The last Menu
  item, "to try", was real: 3 mornings in memory, 0 times asked. Reading `sw.js` for it showed the worse one: the food
  tracker is on the same address, and each release of either app deleted the other's offline copy. Both seen in
  headless Edge with the two apps on one local address (SPEC v4.13.6).
  Proof: the same script before and after. Without a network after the other app's update: Tumble Trainer did not
  open, nor did the food tracker; now both do. Left open: now it asks each morning and runs the new release the
  morning after. New checks for both in `smoke.js`, which passes (3 days, seed 1).
  Decided here: it starts anew only on the first look of a new day, so a release may come a day late, but never while he trains.
  Not covered: a real phone, and how long its browser keeps the files the way round needs. The food tracker's half
  went to Meal Planner's next go.
  Trap: with GitHub's `max-age=600` a test sees no fault in the first 10 minutes, as the browser's cache answers; serve
  with `max-age=0`.

- **2026-12-23, Check, bugs: the Coach's talk with OpenAI (v4.13.5).** Twelve suspects from reading, each made to happen
  in headless Edge with a local server in OpenAI's place (drops the line, stops half way, never answers, answers empty);
  all real, all mended (SPEC v4.13.5). The ones he could meet: an answer emptied the add-a-move form he was filling in, a
  half-typed or failed question was gone, "(no reply)" gave no reason, a dead connection left "Sending…" for good.
  Proof: the same twelve after the change; screenshots at phone size; a new check in `smoke.js`, which passes
  (3 days, seed 1) and fails v4.13.4 on every point of it.
  Decided here: a failed question goes back into the box and out of the chat, so Send is the "try again"; 5 minutes is a
  guess at what no real answer takes. Not covered: the real OpenAI, so whether the model heeds the new line in its
  prompt ("yes, do it" = stage it again) is not known.
  Trap: Edge itself sends a POST again when a kept connection drops, so a stand-in server gets it twice.
  Parts not looked at yet: the generator, the service worker's update.

- **2026-12-23, Check, bugs: how the app keeps his data (saving, loading, two copies open, backup files, names) (v4.13.4).**
  Seven suspects from reading, each made to happen in headless Edge; all real, five mended (SPEC v4.13.4): with the
  app open twice, a tap in one copy undid 3 of 3 ticks of the other; a stored state cut short by 20 characters was
  replaced by an empty one; with the store full 6 ticks showed and 0 were there after a reload; a renamed move
  went from step 3 to 0 and was asked for again; the same backup file picked twice did nothing the second time.
  The sixth, a Daily day of warm-up alone, is his to decide (above). The seventh, a `|` in a name, is on the Menu.
  Proof: the same taps after the change, and new checks in `smoke.js`; it passes, and v4.13.3 fails it.
  Decided here: an unreadable store stops the app with two buttons instead of starting empty, so that a mended version
  can still read it. Not covered: two copies on a real phone; a tap within milliseconds of one in the other copy.
- **2026-12-23, free time: a roll back undid only part of the Coach's changes (v4.13.3).** Two Menu items, both real:
  in headless Edge with canned answers, "Undo via Settings" left the tag priority the Coach had set, and a move it
  had deleted came back at step 1 of its ladder; the unchanged routine went into the history again each time. Now a
  roll back sets the priorities too, the step outlives a delete (a new move of that name still starts at step 1), and
  the same version twice in a row is one entry (SPEC v4.13.3). Proof: `smoke.js` rolls the Coach's Apply back and
  compares routine, priorities and steps; it failed on v4.13.2 with all three faults and passes now (3 days, seed 1).
  A Node script on the real functions: three today-only Applies cost one entry, not three; a delete on the Moves tab,
  the form, the Coach adding a move again, and history entries from before this version.
  Decided here: a roll back also takes back a tag slider moved by hand since, as it always did a goal weight.
  Trap: the seed routine has no tag of its own but `gym-only`, so a test of tag priorities must add one first.
- **2026-12-23, by a go of the Go page (its to-do 3d67): To-dos is out of Settings (v4.13.2).** His ask: one list for all apps, on the Go page (PC and phone); the
  old to-do page with its server is gone. Proof: `smoke.js`, and Settings opened in a hidden browser.

- **2026-12-23, to-do 68cc: the day still ends at 00:00.** His answer to "a gym session that runs past midnight is
  cut in two": it won't happen, so whatever is simple. Simplest is no change. Do not propose it again.
- **2026-12-23, free time: the Coach's Apply undid what he changed meanwhile (v4.13.1).** Reproduced with real taps
  in headless Edge and canned answers in place of OpenAI's: a heart, a deleted move and a new tag from while the
  Coach was thinking, and a goal weight from after its proposal, were all undone by Apply. The same run showed a
  second fault: the card listed only the last round of the Coach's edits, and Apply made them all. Now Apply makes the
  listed edits on the routine as it is, all are listed, and one that no longer fits is left out and named (SPEC v4.13.1).
  Proof: `smoke.js` asks the Coach once per run; it failed on v4.13.0 with both faults and passes now (3 days, seed 1).
  A Node script on the real functions: a today-only change is made the same day and not the day after; when nothing
  fits, or the result is not valid, the state stays as it was.
  Also mended in `smoke.js`: it failed now and then because the service worker had cached the browser's favicon too.
  Not covered: the real OpenAI.

- **2026-12-22, to-do 4396: tags show how much each goal counted (v4.13.0).** No tag for a goal at weight 0; on the
  others the goal's weight × the move's score as a number and as the filled part of the tag, strongest first. A
  superset shows the average, and each move's own when opened (SPEC v4.13). Decided here: care tags stay, without a
  number, as they have no weight; the Moves tab keeps the 0 to 10 scores but hides goals at weight 0 too.
  Proof: screenshots before and after at phone size; over 24 generated sessions, 51 different cards, one tag row got
  a line longer and three got shorter; `smoke.js` now checks every card's tags after every click: passes on seeds 1
  to 7, and fails on 4 of 4 copies with one fault put in (weight 0 shown, score alone, sum for average, unordered).
- **2026-12-21, free time: undo and old backups did not hold (v4.12.3).** Reproduced with real taps in headless Edge:
  a deleted move brought back by a roll back, or added again by the Coach, was gone at the next start; a roll back to
  a routine of July left the session without warm-up and cool-down and the Daily tab empty until the next start; a
  backup of each of the 7 data versions before v4.5 in git was refused. Now all of them stay or load, 9 of 9 backups,
  and 7 damaged files are still refused with the data untouched (SPEC v4.12.3).
  Proof: the same taps before and after; over the 12 data versions times all pool moves (492 cases) no deleted move
  came back with an update, and none put back was lost (v4.12.2 lost 369); `smoke.js` now ends with a delete and
  roll back, an old backup and an old routine: passes on seeds 1 to 6, fails on v4.12.2 and on 3 copies with one
  fault put in, 2 of 2 seeds each.
  Not covered: `smoke.js` never talks to the Coach; the Coach was run here with canned answers instead of OpenAI's.

- **2026-12-21, free time: the first tap of the morning counted for yesterday (v4.12.2).** An app the phone kept in
  memory overnight turned the day only at the first tap. Reproduced with real taps in headless Edge (a real tab switch,
  the clock moved on 24 h): after a rest day the first set logged a gym session that never happened, 0 of 26 done, and
  moved Day A on to Day B; a first tick on the Daily tab and a first readiness dial were lost; after a gym day the tick
  went into yesterday's log. Now the day turns when the app comes back into view (`onResume`, SPEC v4.12.2); the same
  taps all stay, on the right day, and half-typed text on the Moves tab is left alone.
  Proof: those four taps before and after; `smoke.js` now ends every other day behind another tab, brings the app back
  and taps a first set. It passes on seeds 1 to 6; v4.12.1's app.js fails it on 2 of 2 seeds, and so does a copy that
  turns the day without redrawing.
  Not covered, on purpose: the app on screen right across midnight still gives the next tap to the day before.
  Phantom sessions logged before this stay in the history: a "0 done" Gym line on a rest day is probably one.
- **2026-12-21, free time: rounds done on a superset vanished when the plan changed (v4.12.1).** Reproduced with real
  clicks: two rounds done, then At gym to At home, and the card showed 0 of 3 with the rest clock gone. In 220 of
  400 random plan changes a started superset was regrouped, in 147 of them with all its moves still in the plan.
  Now work under way stays together, as completed work has since v4.11 (SPEC v4.12.1). Proof: over 1,500 random
  states the cards are identical to v4.12.0 with nothing started, a first tap moves no other card, and 2,836
  started cards kept together through 1 to 3 plan changes; `smoke.js` passes on seeds 1 to 5. It now starts half the
  cards each day and compares the sets shown after every click: v4.12.0 fails it on 5 of 5 seeds.
  Copies with one fault put in: the plan ignoring started work fails 5 of 5; the three narrower ones 2 to 4 of 5,
  so run several seeds after touching supersets.
  The price: a plan change in mid-session left one card more than before in 19 % of those states, two or more in 3 %.
  Traps: a stopped smoke run leaves its Edge behind (end that process tree yourself), and the scratch folder is
  shared by all gos of the Go app, so work in a folder of your own there.
- **2026-12-21, to-do b506: a completed card shows the dose you did, then "next time 3 × 9" (v4.12.0).** Matthew's
  "Sure" to the proposal. On single cards, superset rows and warm-up lines; the set dots follow the dose done too
  (SPEC v4.12). Proof: real clicks in headless Edge at phone size, with screenshots; `smoke.js` now compares every
  completed card on screen with its recorded dose after every click, takes one superset and one single card to the
  top of the ladder each day, and passes on seeds 1 to 5 and on 6 days of 250 clicks. Copies with one fault put in
  failed 14 of 15 runs (5 faults, 3 seeds: the raised dose shown, no "next time", dots or rounds by the next dose,
  the warm-up dose not recorded).
  Two notes: with the PC at 100 % CPU from other sessions, `smoke.js` hit its 30 s page limit three times, so the
  limit is now 120 s; the Browser pane, hidden, never answered a script, so to look, take screenshots from headless
  Edge (`launch` in `smoke.js` does the hard part).
- **2026-12-21, to-do 186a: `smoke.js`, the test the cut-off /go had begun.** `node smoke.js` clicks through the
  real app in headless Edge (3 days, 360 seeded random clicks, 20 to 60 s by how busy the PC is); `AGENT.md`,
  Verification, says when. Proof: it passes on the app with seeds 1 to 5 and fails on 8 of 8 copies with one fault
  put in (the log takes the ladder's dose; the plan forgets completed moves; a handler throws; a missing precache
  file; ticks lost on reload; no SPEC section; a completed card's dose drifts; the daily log loses a tick).
  The first of those had passed because random clicks tapped ▲ on a completed card too rarely: a better click
  chooser still caught it in only 3 of 5 seeds, so now every test day ends with ▲ on all completed cards: 5 of 5.
  Also mended: from a Go app session Edge relaunched itself, so the test never started and left a browser running.
  No app file changed, so no release.
- **2026-12-21, free time: ▲ / ▼ on a completed move rewrote its logged dose (v4.11.1).** Reproduced with real
  clicks in headless Edge: 17 of 17 completed moves were logged at a dose that was not done, which also fed
  the "completed 4+ times" pip, the impact contacts and the Coach. Now each completed card records its dose
  and the log uses it (`loggedDose`, SPEC v4.11.1). Proof: that repro gives 0 of 17; 188 random days of
  clicks (1,791 logged doses, 196 ▲ / ▼ / Reset on completed moves, readiness dials in 69 of the days) gave
  0 wrong, where v4.11.0 got 5 of 137 wrong; with no late ▲ / ▼ both versions wrote identical logs over 25 days.
  Entries logged before this stay as they are: nothing in them tells a wrong dose from a right one.
- **2026-12-19, to-dos 869c + c0c9 (v4.11.0).** Explain no longer asks why a move is in the plan. Completed cards now stay as they were for the rest of the day (`state.doneToday`, SPEC v4.11). Before: one dial or slider change dropped 205 of 780 main moves and re-keyed 90 of 120 superset cards, so their ticks vanished. Proof: with nothing ticked, output is identical to v4.10.1 over 600 random states; 750 random days (5,209 ticks, 23,575 kept-card checks) lost, re-dosed or reshuffled nothing and logged everything done; real clicks in headless Edge agreed. Decided: a card with only some sets filled is still replanned, so "skip" can take a half-done move away.
