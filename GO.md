# GO.md: the /go journal

Written by `/go` sessions (`.claude/skills/go/SKILL.md`), and read whole by each: when the log below holds more than some 15
entries, fold the oldest into **In short** (what still binds or saves a next go time) and take them out. Git and `SPEC.md` keep the story. Matthew's own queue is the phone inbox (`python I:/todo-inbox/todo.py`).

## For Matthew

What waits on your eyes or a decision. Delete an entry once answered.

- **Should a day with only the Daily tab's warm-up or cool-down ticked count as a Daily day?** Today it leaves no
  trace: such a day is not in the count in Settings, and the Coach is told you rested. Seen by running it. Yes: any tick on
  the Daily tab logs the day. No: it stays as it is, only a tick on the daily practice itself counts. (Half a minute.)

- **Should the Coach see the doses you did?** Of past days it is told which moves you completed, not at what dose. With "Hollow
  body hold 3 × 30 sec" in place of the name alone it could say when to move up. Each question gets about 6 % longer, so
  that much dearer. Yes or no. (Half a minute.)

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
- **Old sessions still hold copies of the athlete profile.** Since v4.15.7 no new ones are made; those logged before keep theirs, in the store and in each
  backup. Nothing reads them, but to take them out deletes data of his: ask him, or do it with another question.
- **Long gives the same cool-down as Standard.** At the gym, with the seed's modules: 48 of 48 sessions the same on the real functions in Node, so one
  of the three steps of that button does nothing. Out with the step, or something more in Long: he would notice, a proposal.
- **An added move lands out of sight.** The form closes and the list stays where it was, with the new row at the end of its section: some 1,280 px
  down on a phone, seen by running it. Scroll to it, or open its row. He would notice: a proposal.
- **Daily and warm-up moves never get the dot on Harder.** It counts in the log of the gym sessions, where the Daily practice is not and a warm-up
  group has no doses. By reading. The Daily tab is meant to stay light, so it may be right so: a proposal.

## Done and dead ends

Newest first: date, item, what came of it. Older than that: **In short**, below.

- **2026-12-28, free time: the dot on Harder came back right after a step down (v4.17.2).** From the Menu; another go had both to-dos of the queue.
  Now it counts since the last session at another dose (`progressionReady`, SPEC v4.17.2).
  Proof: on the real functions in Node, each of the 41 pool moves done 4 times, once a step higher, then back: the dot was on at once for 41 of 41, now for none;
  after 3 times more still none, after 4 all 41. `smoke.js` has the check (in `steers`) and passes (3 days, seed 1); that check was not run on the old `app.js`.
  Decided here: a fix, not a proposal, as the code itself said that the count starts anew at a new step.
  Left: a step up, tried and taken back on the same day leaves no trace in the log, so there the dot stays on; a slip of the finger looks the same.
  Not covered: a real phone, his own log.

- **2026-12-28, Check, bugs: the Moves tab of v4.17, by hand and by reading (v4.17.1).** Free time: another go had both to-dos of the queue.
  Found: a box of the add form filled in and put back as it was still counted as unsaved, so Home asked before it left and a new release did not start by itself; with
  the form closed nothing showed why. Older than v4.17, mended now (`keepAddMoveBox`, SPEC v4.17.1).
  Proof: the same taps in a hidden browser at 412 x 840 before and after: unsaved, now not; a half-filled form is still kept through Close, an emptied number stays
  empty, a refusal keeps the form, a move is added. `smoke.js` has the check (in `addForm`) and passes (3 days, seed 1); that check was not run on the old `app.js`.
  Nothing found, by reading: the changes of v4.16, import, roll back, the new day, ticks and rounds.
  Left: a routine edit typed and undone by hand in Settings still counts as unsaved, but there Discard is on screen to say so.
  Not covered: a real phone.

- **2026-12-28, his to-do 065f: the Moves tab at a glance (v4.17).** He approved the pictures of 12-25. The waiting patch went in as it was, but for one
  mend: a screen reader called Always "Enjoyment 6".
  Proof: in a hidden browser at 412 x 840 it looks like the pictures; hearts 5, 2 and Always and an Off set by taps are still there after a reload, a move
  added by the form is in the list, no error in the console. With the seed's 41 moves the tab is 2,342 px high (was 8,396) and has 329 words (was 1,702).
  `smoke.js` passes with its new checks (2 days, seed 1, beside it 1 day, seed 2); those checks were not run on the old `app.js`.
  Not covered: a real phone.
  Trap: `I:/go/stranger.py` crashed its page on a full PC; a short Playwright script of one's own did the look in seconds.

- **2026-12-27, his to-do 88a8: Short really short, Harder in place of Progress (v4.16).** He approved both pictures. The waiting patch went in, with
  the rule for the length in one place (`blockLength`) and a line for the Coach on what Short does.
  Proof: 30 sessions in a row on the real functions in Node: a Short day has 21 moves, warm-up and cool-down counted, where it had 31 (at home 23, had 33);
  a usual day is as before. In a hidden browser at 412 x 840: 22 cards become 14, with one ticked before that stays; after a reload the same; back at Default all 22.
  `smoke.js` has the check (in `steers`) and passes (3 days, seed 1); the check was not run on the old `app.js`.
  The patch for the Moves tab still passes `git apply --check` on this version, `sw.js` and `SPEC.md` left out.
  Not covered: a real phone, the real OpenAI.

- **2026-12-27, Check, bugs: the Coach's tools not tried before (v4.15.9).** Tag priorities, clearing today's changes, a new module and the Daily tools, mixed
  with renames, deletions and changes for today: random batches on the real functions in Node, many on a day with a change for today already; applied, drawn, stored
  and read again, rolled back, each move with a mark of its own. Those tools do what they say.
  Found, by reading, then seen: a rename and a change for today in one go. A move at 2 × 5 for today, renamed and set to 3 × 9, was proposed at 3 × 9 and shown at 2 × 5; where
  another move took the old name, its dose went to the first. The Coach was also refused a change to a renamed move it had added for today. Mended (SPEC v4.15.9).
  Proof: five such cases before and after; 1,700 random batches before the mend did not reach this mix; 1,060 after it, 200 of them aimed at it: one wrong dose
  on the old `app.js`, none on the new.
  `smoke.js` has the check (`todayRenamed`) and passes (2 days, seed 1); on the old `app.js` that check fails.
  Left: a tick lost at a roll back when another move took the name of one done that day, the same before and after (**In short**, Open).
  Off "For Matthew", on a lead of the /gos, true: the question about "Standing calf stretch". Harmless either way, and he can delete the move himself.
  Not covered: a real phone, the real OpenAI; whether the Coach ever does both in one go for him.

- **2026-12-27, Check, bugs: do the Coach's edits land right, and does undo take them back (v4.15.8).** Random batches of 1 to 6 edits (18 of the
  Coach's tools) on the real functions in Node, on a day half done with moves up their ladders: applied, drawn, stored and read again, rolled back; each move followed by a mark of its own.
  Found: a move that takes the name another had until then. "Hollow rocks" on step 4 renamed, "Dead bug" on step 1 given its name in the same go: Dead bug
  was on step 4 at once. And a deleted move whose name another took came back from a roll back on the step of that other. Both mended (SPEC v4.15.8).
  Proof: five such cases before and after; some 1,300 batches after it, two thirds of them with names used again on purpose, no wrong step. Before it, 874 batches in which no
  name was used again gave no fault but what is meant: a move done as its dose was cut stays done after a roll back. `smoke.js` has the check (`nameTaken`)
  and passes (2 days, seed 1, beside it 1 day, seed 2); on the old `app.js` that check fails.
  Left, too rare: the ticks of such a day (**In short**, Open).
  Not covered: a real phone, the real OpenAI; whether the Coach ever swaps names for him.

- **2026-12-27, free time: the notes each go reads, made short (no release).** This journal goes from 61 to 25 KB, `AGENT.md` from 18 to 14, and each go reads
  both whole. 39 entries up to 12-26 are folded into **In short** below; the design of the Moves tab stays, as it waits on him. In `AGENT.md`
  the list of releases, which `SPEC.md` has too, became the rules they left.
  Proof: each function, field and file named in both is still in the code, each version named has its section in `SPEC.md`; `smoke.js` passes (3 days, seed 1).
  Read first, for a fault: storage, the new day, the picker, the builders, the cards, the Moves tab, the Coach's talk, import and undo, about half of `app.js`. None found,
  by reading only; nothing was run for it.
  Not covered: whether a detail left out will be missed; it is in git.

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

## In short: 2026-12-19 to 12-26

39 entries, folded on 2026-12-27. In full: `git show 3cbfa1e:GO.md`; what each release changed, and why: `SPEC.md`, under its version.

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
- A clock set back over midnight: the stored day becomes the earlier one.
- A failed question to the Coach goes back into its box, so Send is the "try again".
- A routine or backup that has a move without a name, or two of one name, still loads; only new edits are refused.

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

**What the checks have looked at** (12-27: the entries above)
- Bugs: storage and two copies 12-23, the talk with OpenAI 12-23, the generator 12-24, the Coach's tools 12-24, what the Coach is told 12-24, the rest clock 12-26.
- Tests: the rules of a session, new day, backups 12-24. Simplify: the Coach's tools 12-24. Design: the Moves tab 12-25 (in since v4.17). Free time on the layout at
  412 and 360 px, old data versions, odd values in every stored field, markup in every stored field: 12-24 and 12-25.
- Never tried: a real phone, the real OpenAI, his own data. Not simplified yet: the migrations, `smoke.js`, `styles.css`.

**Traps**
- The PC full: `smoke.js` may time out, a hidden browser hangs a minute as it closes (print, then `os._exit(0)`), and a script that is done may
  take a minute to end. Two short runs side by side (2 days, 1 day) cover both ways a day turns. A stopped run leaves its Edge behind: end that process tree.
- `/tmp` and the scratch folder are shared by all gos: a folder of your own, named in full (`ls` on it takes minutes).
- `app.js` and `SPEC.md` may lie here with CRLF, `smoke.js` and `sw.js` with LF: a script that edits them keeps each as it is.
- Python reads a script from a heredoc as cp1252: a file, and `PYTHONUTF8=1`.
- `smoke.js` in a copy without git: `GIT_DIR="I:/Workout App/.git" node smoke.js`. Its `serve` wants the folder with backslashes, or each file is a 404.
- GitHub sends `max-age=600`: serve with `max-age=0` to see a fault of the cache. Edge sends a POST again when a kept connection drops.
- `eval` in DevTools' `Runtime.evaluate` runs whatever the page's policy says. `frame-src 'none'` breaks `smoke.js`.
- The seed has no tag of its own but `gym-only`, and its moves have a `max`: a test of tag priorities or of huge doses adds its own.
