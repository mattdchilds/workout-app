# GO.md: the /go journal

Written by `/go` sessions (`.claude/skills/go/SKILL.md`), and read whole by each: when the log below holds more than some 15
entries, fold the oldest into **In short** (what still binds or saves a next go time) and take them out. Git and `SPEC.md` keep the story. Matthew's own queue is the phone inbox (`python I:/todo-inbox/todo.py`).

## For Matthew

What waits on your eyes or a decision. Delete an entry once answered.

- **Shall the phone's Back button stay in the app?** Now it leaves the app from every tab, also in the middle of a talk with the Coach.
  Yes: Back goes one step back first: out of the look ahead, the dots shut, any other tab to the Gym tab. From the Gym tab it leaves, as now.
  The price: from another tab, leaving takes one press more. On the PC, Esc does the same. No: all stays. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-back-20261228/change.patch`, then the release. No data changes.

- **Shall every move on your list get its turn?** With the app's own goals and 10 moves a session, 13 of the 41 never came in 60 sessions: leg curl, face pulls, Nordic curl,
  Copenhagen plank... With 6 moves it is 18. Yes: the longer a move has waited, the stronger it pulls. With 10 moves all 41 came, with 6 all but 5.
  The price: some you get often come less, the deadlift in 43 of 60 sessions in place of 60, V-ups in 18 in place of 30; and the first three sessions have 2 to 5 of the new ones each.
  One you leave undone does not push harder for it. Your own goals and hearts may give other numbers. No: all stays. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-turns-20270102/change.patch`, then the release. No data changes.

- **Shall an empty tick be an outline in place of a white square?** The white squares are the brightest thing on every screen, brighter than the move. An outline looks like the empty dots
  do. Ticked ones stay as they are. Picture, left now, right new: I:/go/data/shown/tumble-ticks-20270102. Yes or no. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-ticks-20270102/change.patch`, then the release. Styles only.

- **Shall a sore back keep bridge push-ups and the overhead press out too?** With the back at Light the arch holds and the deadlift stay away, bridge push-ups do not: at home they came in
  all 60 of 60 sessions, at the gym in 20. With the back at Skip the overhead press still came in 45 of 60. Yes: no bridges at Light or Skip, no overhead press at Skip.
  Days with the back at Good stay exactly as they are. The price: at home with the back at Light a session has one move less. Your own goals and hearts may give other numbers. No: all stays. (Half a minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-sore-back-20270102/change.patch`, then the release. Data schema 29, its migration is in it.

- **Shall a move's sets and reps be yours to type on the Moves tab?** Now a wrong number takes the Coach, or Delete and the whole form again. 1. An opened row has boxes for sets, amount, unit and
  weight. 2. A new move starts on reps, not seconds. 3. Once added it stands open and in view; now the list stays where it was. 4. The form says first that one goal needs a score.
  A dose you type is step 1 of Harder again. Pictures, today and new: I:/go/data/shown/tumble-stranger-20270102. Yes, or which ones. (A minute.)
  For the go that reads his yes: `git apply --ignore-whitespace I:/go/data/shown/tumble-stranger-20270102/change.patch`, then the release. No data changes.

## Menu

Candidate free-time work, one line each.

- [low] **The goal tags on the cards are printed very small.** 10 and 11 px, where `I:/go/DESIGN.md` wants 12. At 12 a Gym tab of 32 lines of tags gets 3 more and is
  some 130 of 3,900 px longer (measured, the seed's moves). Fewer tags a card would pay for it. He would notice: a proposal.
- [low] **The routine editor explains mistakes in the code's language.** It refuses with paths out of the code ("blocks.moves[3]: ..."); `I:/go/DESIGN.md` wants plain words. A proposal.
- [low] **A move the Coach wants to add shows no dose.** The proposal says "Add move: X" without it, "Update move: X (name)" without the new name, and field names out of the
  code ("also why", "goalScores"). Its words beside it do say all that. A proposal.
- [low] **A move set to Always can push a better one out.** Face pulls on Always took the deadlift out of that day's session and brought the leg curl in: seen by running it on made-up
  data. By reading: each move picked makes the others of its section count for less, and Always goes first. A proposal.
- [low] **The look ahead says twice which session it shows.** "Preview, Session 2, Day B" stands in the header and in the row under it. A proposal.
- [low] **Settings and the dots show the same sliders twice.** Number of moves, classes, tags, location and goal weights stand in both, on purpose. With them only
  behind the dots, Settings would be five rows. A proposal.
- [low] **The Coach cannot see which moves you left undone.** Of a past session it gets "5/9 done" and the names and doses of the five. By reading. The
  names of the rest make each question longer: a proposal.
- [low] **Nothing says how long a session takes.** Both strangers looked for minutes when short of time. Sets, doses and rests are known, his pace is not. A proposal.
- [low] **A table from the Coach shows as raw bars and dashes.** `coachMarkdown` draws none, and on a phone one hardly fits. By reading; whether the model ever sends
  one is not known. One line in its instructions, a list instead of a table, would do (Claude on the PC has it since v4.21): a proposal, as it steers his Coach.
- [low] **Tapping a move in a superset opens the first one.** The controls open below the card, in its order; V-ups, third, were off the screen. A proposal.
- [low] **At home the number of moves does nothing above 9.** The slider goes to 15, but with the seed's moves a session at home ends at about 8.5, at
  the gym at about 12.5, and nothing on screen says so. Measured in Node on the seed; his own hearts and moves may differ. A line under the slider: a proposal.
- [low] **Old sessions still hold copies of the athlete profile.** Since v4.15.7 no new ones are made; those logged before keep theirs, in the store and in each
  backup. Nothing reads them, but to take them out deletes data of his: ask him, or do it with another question.
- [low] **Long gives the same cool-down as Standard.** At the gym, with the seed's modules: 48 of 48 sessions the same on the real functions in Node, so one
  of the three steps of that button does nothing. Out with the step, or something more in Long: he would notice, a proposal.
- [low] **Two Daily moves have harder steps that nothing reaches.** The wall tibialis raises and the handstand hold stand on the Daily tab only, which shows no Harder
  on purpose (v4.8.5); the Coach alone can raise their doses. The steps could go, or Harder come back for those two: a proposal.
- [low] **Most warm-up moves have no Explain button.** It shows only where a warm-up card opens, for a move with harder steps on the Gym tab. Chin tucks or nerve glides
  can only be asked of the Coach by typing. By reading. He would notice: a proposal.
- [low] **The dot on Harder never lights for warm-up moves.** It counts in the log of the gym sessions, where a warm-up group has no doses. By reading. It may be right so: a proposal.
- [low] **A block folded in the look ahead is folded today too.** Both go by one list of folds, though a fold is meant to be of its day. By reading. He
  may be used to it: a proposal.
- [low] **Clear all data leaves the OpenAI key on the phone.** It asks "Erase all data", but only Remove key takes the key out. By reading. It may be handy
  when he only wants to start over, so either it goes too or the question says that it stays: a proposal.
- [low] **The page for a failed start speaks the code's language.** "seed fetch 404. Try reloading.", with no button to do so. Seen by running it. Plain words
  and a button: a proposal. Rare, as the files are kept on the phone.
- [low] **Taps get slower as the history of sessions grows.** Each tap saves all of it again, a tick only once since v4.18.11. With 300 sessions and ten old routines (1.1 MB) that one save is
  some 56 of the 105 ms of a tick, on this PC at a quarter of its speed. Mend: the two logs and the old routines under a key of their own, written only when they
  change. It touches the backup, two open copies and Clear, so not before he has a year behind him, or says that it is slow.
- [low] **The Coach cannot see the warm-up of the Daily tab.** It is told today's gym session and the Daily practice moves only, and since v4.19 the warm-up cards may
  hold other moves on each tab. By reading. A line more in each question: a proposal.
- [low] **Routine history opens to an empty row when there is none.** The row in Settings says "none" and opens all the same, on nothing. By reading. Rare: any change to the routine fills it.

- [low] **What the Coach writes beside an edit is never shown, when OpenAI answers.** (Claude on the PC gives both in one.) `coachRun` shows only the text of its last answer; OpenAI's docs call the text before a tool call a
  passing remark, so mostly nothing is lost. Asked two things at once, the Coach may answer one of them there. By reading, never seen (no key here): a proposal.
- [low] **A change the Coach fails to make is explained in code.** After two wrong tries he reads "I could not build a valid change: set_goal_weight: no goal ...". Seen by running
  it. Plain words, or only that it did not work: a proposal.

- [low] **The Coach's empty page says the same thing twice.** "Ephemeral chat · edits need your Apply" stands above "nothing changes until you tap Apply", 30 words in all; `I:/go/DESIGN.md`
  wants six. Seen on screen. A proposal.

- [low] **A sore back still gets the big jumps.** With the back at Skip each of 30 gym sessions had one (jump tucks, broad jumps, straight jump to tuck), though the warm-up leaves its own
  jumps out then. Measured in Node on the seed. It may be meant so: a proposal.

- [low] **The handstand on the Daily tab often has no wrist warm-up.** It stands there only while the goal aerial has a weight. The Wrists card comes on one day in three, in its turn
  (20 of 60 days in Node on the seed, Standard). His yes of 2027-01-02 was asked about the gym sessions, so v4.23 left this tab alone: a proposal.

## Done and dead ends

Newest first: date, item, what came of it. Older than that: **In short**, below.

- **2027-01-02, his to-do b8eb: the wrists warmed up before every handstand or bridge (v4.23.0).** His yes to the question of the same day; the waiting change went in as it was.
  Proof, old and new `app.js` in Node on the seed, 60 sessions each: moves on the hands with no Wrists card, 6 moves 15 before, the shins at Skip 30, the foot at Skip at home 30, on Short 60; now 0 in all. On
  Standard as many cards as before, on Short one more, the main moves the same in every session. `smoke.js` passes (3 days, seed 1), with the rule in `broken`. Looked at on 360 px, Standard and Short.
  The notes in `structure` (seed) do not name the rule, as that takes a data version; the Coach has it in its instructions.
  Codex on the commit: no findings. The other five waiting changes still fit, each alone (`git apply --check`), not tested anew.
  Left: the Daily tab (Menu). Not covered: his own routine: a wrist module of his with another id than `wrists` does not come in.

- **2027-01-02, Check, bugs: does a restart, a backup or a roll back change anything (no release).** Free time: the queue was empty. Random taps in Node with a stand-in for the page, on the Gym, Daily, Moves and
  Settings tabs, with days that turn and with edits of the Coach's (names, doses, ladders, deletes, goals, today only). No fault found.
  After each tap: what the next start makes of the data is the data (27 runs of 150 taps, and 27 more with opened cards and roll backs); every fifth time also all screens and what the Coach is told, drawn from both, the
  same to the letter, and the routine valid and a backup of it accepted. 118 edits of the Coach's applied and rolled back at once: routine, tags, steps, ticks and sets as before.
  The look ahead against the session that then came, measured again since the planner changed (12-28): 1,080 compared, mixed settings, goals, hearts and moves off, none differs.
  Left out of the comparison: the list of deleted moves, from which a start takes those the routine has again. It is meant so.
  The corners (all goals at 0, all moves off or deleted, all dials at Skip at home, all Always): each is drawn. One wrong line, under **Open**.
  New in `smoke.js`: after every click a start must leave the data as it is, where before only each reload was compared. Seen to fail once on a copy whose start changed a setting; passes on the app
  (2 days, seed 1, beside it 1 day, seed 2).
  All six waiting changes: `app.js` is as it was. Not covered: a real phone, his own data, typed edits in the routine editor, adding a move by the form.

- **2027-01-02, Check, bugs: dots and ticks that must agree (v4.22.10).** Free time: the queue was empty. Random taps in Node with a stand-in for the page, on dots, ticks, Harder, Easier, Reset, Auto superset,
  the number of moves, the dials, At home and both tabs, with sets and ladders made uneven; after each tap every card is read: all dots and no tick, a tick with dots open, a rest clock on a done card,
  the log saying otherwise, a card twice.
  Found and mended: a card done, its step then brought down for next time, its last dot taken back: all dots, no tick (it stood under **Open**). My first mend left the old record beside the new tick; the
  same taps showed it. Found and left: a superset taken apart half way (under **Open**, with why). The others never came.
  Proof: some 30 runs of 200 taps before and after, the same seeds: that kind gone, no new one. `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2) with a new check `takenBack`, a move and a superset, not run on the old `app.js`.
  Codex on the commit: no findings.
  All six waiting changes still fit, each alone (`git apply --check`), not tested anew.
  Not covered: a real phone, the Coach's doses for today in those taps, his own data.

- **2027-01-02, Check, bugs: does the warm-up prepare for what follows (no release, a question).** Free time: the queue was empty. Looked at as a trainer would, in Node on the seed: the steps of Harder of every move,
  which moves share a superset, and the warm-up against the main moves. The first two: nothing wrong seen.
  The warm-up: the Wrists module is pinned on days with a jump only (v4.3); on the others it comes in its turn, whether or not there is a handstand. Moves with wrist load 2 and no Wrists card, in 60 sessions, Standard:
  10 moves and no dial 0; 6 moves 10; the shins or the foot at Skip 30, at the gym and at home; on Short all 60. The overhead press alone does not count, it bears no weight on the hands.
  In the waiting change: 0 in all of these, and on Standard the warm-up is as long as before.
  Proof: `smoke.js` passes on a copy with it (2 days, seed 1, beside it 1 day, seed 2) with a new rule in `broken`, seen to fail on the app of now.
  All six waiting changes together, for the first time: put on one after the other (stranger, sore back, turns, Back, ticks, wrists), each fits, and `smoke.js` passes with all in (2 days, seed 3, beside it 1 day, seed 2).
  No Codex review, as `app.js` is as it was. Not covered: a screen looked at with it, his own routine (a wrist module of his with another id than the seed's stays as it is).

- **2027-01-02, Check, stranger: the Moves and Settings tabs, and the way to Daily (no release, a question).** Free time: the queue was empty, and the strangers of 12-27 had seen the Gym tab only. Seven errands
  on a copy with the seed's data, at 412 px: never this move again, add one, correct it, a warm-up card off, handstands first, the daily practice, a new phone.
  Claude did them all. Codex broke off after 36 steps and told nothing ("No Codex stranger: 32,701"), so of it only its pictures count.
  Both were refused for want of a goal score, which nothing had said before; Codex went away with the move not added. Only Claude got as far as the rest: a wrong dose could be put right by deleting the
  move and filling in the form anew; the move just added was out of sight; "sec" was nearly missed. These four are the question under **For Matthew**.
  Looked up and no fault: with broad jumps off, four more warm-up cards went from that day: with no jump left in it, it is a lifting day, and those come before jumps only.
  "Leave?" at Home came of a question to the Coach that had failed and was back in its box. No goal is called handstand: the goals are his.
  Said by one and left: nothing on the page says that Export worked (a phone shows its own download), and "It won't come back on future updates" at Delete sounds as if the name were gone for good.
  Proof of the waiting change: the kettlebell swing added and put right by taps in a hidden browser at 412 and 360 px, no row too wide, and a tap into the next box keeps its place; `smoke.js` passes on
  the copy (2 days, seed 1, beside it 1 day, seed 2) with a new check `doseBoxes` and one in `addForm`, neither run without the change.
  All five waiting changes go on one after the other, this one first (`git apply`); together they were not run.
  Found beside it, in the test only, mended: `todayRenamed` counted on a renamed move keeping its place in today's session, which the planner does not promise; the two are on Always for it now.
  `smoke.js` passes on the app as it is (1 day, seed 2). Not covered: a real phone with its own keyboard, his own moves.

- **2027-01-02, Check, bugs: what the Coach is told, against the app since v4.22 (v4.22.9).** Free time: the queue was empty, and the Coach had last been asked for real on v4.21.1. Read: its
  instructions, what it is told of the settings, the session and the log, its tools, and `structure`, each against the code. Then eight questions to the real Claude (the way under **Traps**), on the seed with a made-up month.
  Found: asked whether the number of moves set behind the dots stays, it said "Only for today", which is wrong: its notes had "Settings has the same controls for good". And it could not see the lengths of the
  warm-up, the cool-down and the Daily tab, and guessed. Both mended, in what it is told only. Right at the first try: no core activation and why, a warm-up card off for good or only for today,
  an easy day for the legs, where the Daily tab is and that it does not steer the gym sessions.
  Proof: the two questions asked again, both right, and a third, on what he must set again tomorrow. `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2); its new check in `coachTold`, on the lengths, was seen
  to fail with the `app.js` of v4.22.8. No check looks at what it says of the dots. Codex: no findings.
  All four waiting changes still fit, each alone (`git apply --check`), not tested anew. Not covered: OpenAI, which gets the same text; his own data, his phone.

- **2027-01-02, Check, bugs: the keyboard on the PC (v4.22.8).** Free time: the queue was empty. Read for faults: the planner, the cards, ticks and log, the Moves and Settings tabs, backup, history, how the
  Coach is reached and its tools; nothing found there by reading. What no go had tried: the keys. Each control draws the page anew, and the one that had the keyboard was gone with it.
  Seen in a hidden browser on v4.22.7: three presses of an arrow moved a slider once, the second Enter on a gauge and the second Space on a tick did nothing. Mended in `render`.
  Proof: the same keys before and after; on an emulated phone no ring after taps on all tabs, and no two controls of a tab that it could mix up; `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2) with a new check
  `keyboard`, seen to fail on v4.22.7. Before the change v4.22.7 passed 6 days of 200 clicks with a seed never used (31).
  Codex on the commit: one find, true (seen in the new check), mended before the push: with a card gone after its tick was taken off, the next key ticked the card that came in its place.
  The change for Back (For Matthew) no longer fitted, for lines beside it: put right in its file, `smoke.js` passes on a copy with it (1 day, seed 2). The other three still fit (`git apply --check`).
  Left: a card and a block title open by tap only, no key reaches them. Not covered: a real phone, Firefox or Safari, a screen reader.

- **2027-01-02, bugs: what a dial at Light or Skip still lets through among the main moves (no release, a question).** Free time: the queue was empty. The check of 12-28 found that the main moves keep to
  their `loads`; whether those loads are right had not been asked. Read: the loads of all 41 moves of the seed. Two do not fit the rest: bridge push-ups load the lower back 1, the arch hold and arch rocks 2;
  the overhead press 0. The sessions that came of it, in Node on the seed with 10 moves: under **For Matthew**.
  In the waiting change they are 2 and 1. With that alone bridges went from 15 to 1 of 30 on good days at the gym, as at most two moves of 2 may be in a session; so that most is 3 now. It never
  bound before: of the three moves with 2, two are of one family.
  Proof: with the back at Good the old and the new app chose the same main moves in all 216 mixes tried (gym and home, six numbers of moves, a class or none, the other dials; 60 sessions each). The migration keeps loads set
  otherwise, and a deleted move stays gone (four tries). `smoke.js` passes on a copy with it (2 days, seed 1, beside it 1 day, seed 2; 16 old data versions updated), its own number for the most changed along; no new check in it.
  It applies alone, and after it the other three waiting changes go on too; `smoke.js` passes with all four in (2 days, seed 3).
  Left, not judged: the Copenhagen plank says nothing of the knee, leg curl neither (by choice). Not covered: his own routine and log, his own moves that load the back by 2, a screen looked at.

- **2027-01-02, Check, design: every screen looked at (v4.22.7).** Free time: the queue was empty, and v4.22 had changed much since the last look. All tabs, the dots, the dials, the look ahead, an opened
  card and superset, the rest clock, the Coach with a talk, Settings all open, the Add form: at 412 px after six made-up days, some at 360 and 1600 px.
  Mended, styles only: "Explain" in an opened superset or warm-up card stood 6 px further in than the buttons above it, two ticks in Settings and behind the dots 9 px short of the edge.
  The white squares of the empty ticks are a question now (For Matthew), two smaller things are on the Menu.
  Proof: pictures before and after at 412 px; `smoke.js` passes (3 days, seed 1). The waiting change for the ticks: looked at in a copy, nothing moves when one is ticked in the Add form, `smoke.js`
  passes there (1 day, seed 2). `color-scheme: dark` was tried for it first: it fills them a muddy brown-grey, so no.
  It fits with each of the other two waiting changes alone on today's app (`git apply --check`); together they were not tried. No Codex review, as `app.js` is as it was.
  Not covered: a proposal of the Coach's on screen, the offer of a move more or fewer, a real phone (its own empty ticks may look a little different), his own data.

- **2027-01-02, Menu: why some moves never come up (no release, a question).** Free time: the queue was empty. The bonus for waiting stops at six sessions (x 1.6), so a move whose goals
  score under some two thirds of its rivals never wins a place. In the waiting change it goes on to 30 sessions (x 4), counted from when the move last stood in a session; from when it was
  last done it counts to six, as now. So one left undone does not grow.
  Measured in Node on the seed, all done each time, 60 sessions the old way and then 60 more, old against new: moves that never come, at the gym with 10 moves 13 to 0, with 6 moves 18 to 5;
  at home 5 to 0 and 7 to 0. The goal score of an average pick falls by 3 to 5 %. Shorter waits (12, 20) and a flatter rise left more of them out.
  To build a session takes 4.5 ms in place of 2.7 on this PC.
  Proof: `smoke.js` passes on a copy with the change in (2 days, seed 1) and two new checks in `steers`; the first of them fails on the old `app.js`. It fits with the change for Back, each alone and both
  together (`git apply --check`); both together were not run. Not covered: his own goals, hearts and log (no export of his is on hand), sessions with dials, the look on a screen.
  Looked at first and left: ▲ on a move of a superset that is done before the others (under **Open**): which dose is meant there is open, and the log is one step off at most.

- **2027-01-02, Check, tests: what the test never runs, measured again (no release).** Free time: the queue was empty, and much is new since the last time (v4.19.3). `smoke.js` (2 days, seed 1) runs
  all but 4,300 of the 349,000 characters of `app.js`. What is left is guards against data that cannot be, old migrations of routines no version in git has, the superset bias, and some corners. Those were tried
  by hand in a hidden browser: an opened superset with each ▲, Reset and round dots; the warm-up rows; what is done and then deleted; the Coach deleting, adding and renaming modules, its changes for today over renames
  and a start, cut off, refusing, without end; a Short warm-up with all its cards off. No fault in the app but one too rare to mend (under **Open**).
  An opened superset and a finished move then deleted came up in `smoke.js` by luck only, or never. Now they have checks: `openedCards`, `doneDeleted`, `todayKept`, each seen to fail once on a copy with a fault put in.
  Proof: `smoke.js` passes with them (2 days, seed 1, beside it 1 day, seed 2); without them also with two seeds never used, 11 and 12, 4 days of 200 clicks each.
  `app.js` is as it was, so the change for Back (For Matthew) fits as before. Not covered: a real phone, the real Coach, his own data.

- **2027-01-02, Check, simplify: how the screens are drawn (v4.22.6).** Free time: the queue was empty; this part had never been looked at for that. The three kinds of card had each a copy of the same
  frame, tick and dots, the sliders four of theirs, the switches of the Moves tab four, its toggles four. One of each now (`renderFrame`, `renderSetDots`, `renderMemberLadders`, `renderSlider`,
  `renderSwitch`, `renderRowTick`, `changeMove`): 214 lines less in `app.js`. He sees no difference.
  Proof: the same 2,000 random taps on the old and the new `app.js`, three seeds, in Node with a stand-in for the page: header, tabs, page and stored data the same, letter by letter, at every step.
  It caught a slip of mine first: the log lost the names of the warm-up cards. `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2). Codex: no findings.
  Not tapped in that comparison, only in `smoke.js` as far as it goes: adding and deleting a move, a new tag, the Coach's answers, the routine editor.
  The change for Back (For Matthew) no longer fitted, for one line beside it: put right in its file, it fits (`git apply --check`), not tested anew. Not covered: a real phone, his own data.

- **2027-01-02, Check, bugs: the Coach's changes, by reading (v4.22.5).** Free time: the queue was empty. Read: what 12-30 had left out (the Coach's tools, the validator, `sw.js`), and again how an
  answer of the Coach is staged and applied, the history and the routine editor. Not read: the old migrations.
  Found: when the Coach changed only how a move gets harder, he stayed on the step of the same number, which on the new ladder is another dose, and the proposal did not say so. In Node on the seed:
  the deadlift at 165 lb went to 195 (rises of 20), or 150 (rises of 5). Mended: the same dose, else the step just under it, and the proposal says it. Whether the Coach ever did that to him is not known.
  Proof: eight such changes in Node before and after; in a hidden browser at 360 px the proposal looked at and applied; `smoke.js` passes (3 days, seed 1; after the last mend 2 days, seed 1, beside it
  1 day, seed 2) with a new check `ladderChanged`, not run on the old `app.js`.
  Codex on the commit: one find, true, mended before the push: with a move named "constructor" the new code lost its step, or stopped (seen in Node). No check of that in `smoke.js`.
  Looked for dead code after v4.22 by names used once: only the superset bias, kept on purpose.
  The change for Back (For Matthew) still fits (`git apply --check`), not tested anew. Not covered: a real phone, the real Coach on its new line, his own data.

- **2027-01-01, a lead of ChatGPT's: numbers that said two things (v4.22.4).** The queue was empty. Codex looked through the app for faults of numbers and named three. Each tried in a hidden
  browser on v4.22.3 first, all three true, all three mended: in a superset left unfinished the moves with all their sets done were logged as not done (sets of 3, 3 and 4, three rounds done: none of
  them in the log, now two); a goal weight of 20 typed in the routine editor counted as 20 while the slider said 10; "next time 1 × 300" after "1 × 5 min" had no unit.
  With it a move whose last dots were filled by ▼ is logged as done too. Days logged before stay as they are. Still so: such a move can be planned away by a dial before its superset is finished, and is
  then not in the log (by reading; decided earlier for moves with only some sets done).
  Proof: the same script before and after; the card looked at, 412 px; `smoke.js` passes (3 days, seed 1) with new checks (`setsLogged`, two in `wrongNumbers`), not run on the old `app.js`.
  Codex on the commit: one find, true (seen in Node), left: under **Open, too rare to mend**.
  The change for Back (For Matthew) still fits (`git apply --check`), not tested anew. Not covered: a real phone, his own data.

- **2027-01-01, a lead of ChatGPT's: what changes under a half-done edit (v4.22.3).** The queue was empty. Codex looked through the app for faults of two open copies and named four. Each tried in a
  hidden browser on v4.22.2 first, all four happen; three mended:
  a move the Coach renames while an edit stands in the routine editor was there twice after Save (one window is enough for that); a tag he made himself while the Coach's waited for Apply was there
  twice; a half-typed athlete profile left its box when the other copy saved.
  The fourth, two copies that save at once and the later one undoes the earlier: lost at 0 ms apart, kept at 20 and 100 ms. No hand is that fast: left, under **Open, too rare to mend**.
  Found beside it by `smoke.js` with seed 2, and there in v4.22.2 too: a tap on a set dot that does nothing broke up a begun superset, unsaved. Mended in `setDone`. The same seed then tripped over
  the test's own rest day, which folded a warm-up that its look ahead did not have: `restDay` put right.
  Proof: the same script before and after; `smoke.js` passes (2 days, seed 1, beside it 1 day, seed 2), with new checks `editorRenamed`, `madeMeanwhile` and one in `twoCopies`, not run on the old `app.js`.
  Codex on the commit: two finds. True: an edit went to the move that had taken the old name; seen, mended before the push, in `editorRenamed` now. Not so in a real browser: that the kept
  profile text is never saved after such a redraw (Chromium tells of the change as the box goes, and it was there after a restart).
  The change for Back (For Matthew) still fits (`git apply --check`), not tested anew. Not covered: a real phone, the real Coach, his own data.

## In short: 2026-12-19 to 12-27

39 entries, folded on 2026-12-27, in full: `git show 3cbfa1e:GO.md`; two more (v4.15.0, v4.15.1) on 12-28: `git show 6ad6910:GO.md`, two (v4.15.2, v4.15.3): `git show 37cddb6:GO.md`, two (v4.15.4, v4.15.5): `git show 0015bbd:GO.md`, two (v4.15.6, v4.15.7): `git show 8fb2f95:GO.md`, and two (the notes made short, the newest checks tried on 21 old faults): `git show f81e364:GO.md`, two (v4.15.8, v4.15.9): `git show 0a3c66c:GO.md`, two (v4.16, v4.17): `git show 807128c:GO.md`, two (v4.17.1, v4.17.2): `git show dd4eccb:GO.md`, two (v4.18, v4.18.1): `git show 6d44689:GO.md`, two (the look ahead against what comes, the test without Edge): `git show defcf23:GO.md`, two (dead lines in the styles, his key and data): `git show 592a56d:GO.md`, one (the start when things go wrong, v4.18.4): `git show 79e3f8f:GO.md`, two (the Settings tab, the dials at Skip): `git show 9ec760c:GO.md`, two (v4.18.5, v4.18.6): `git show cbf0bd0:GO.md`, two (v4.18.7, v4.18.8): `git show 86837fb:GO.md`, two (a release arrives whole, `smoke.js` made shorter): `git show 615395a:GO.md`, two (the notes true or outdated, v4.18.9): `git show 0835b34:GO.md`, two (what a question to the Coach costs, the contrast of all text, v4.18.10): `git show 501cfbf:GO.md`, two (the Daily tab day after day, a year of training): `git show 5d55090:GO.md`, two (v4.18.11, v4.19.0): `git show c1b20a2:GO.md`, two (v4.19.1, v4.19.2): `git show d6d4899:GO.md`, two (the phone's Back button, what the test never runs): `git show d294a0e:GO.md`, two (the plates per side v4.20, the Coach by Claude v4.21): `git show c55e444:GO.md`, two (the Coach's way through the PC v4.21.2, the Coach asked for real v4.21.1): `git show 755dca1:GO.md`, two (v4.21.3, v4.21.4): `git show 3556529:GO.md`, two (v4.22.0 as he uses it, v4.22.1 where the dots stand): `git show 1e3429d:GO.md`, one (the rest clock with the clock set back, v4.22.2): `git show 4a67725:GO.md`; what each release changed, and why: `SPEC.md`, under its version.

**Settled by Matthew (do not propose again)**
- The day ends at 00:00, also in the middle of a session (68cc: it won't happen).
- Completed cards stay as they were for the rest of the day; Explain says only what a move is and how to do it (869c, c0c9). A completed
  card shows the dose done, then "next time 3 × 9" (b506).
- Tags show weight × score, strongest first, none for a goal at weight 0 (4396).
- The Gym tab's top: the gauges (five since v4.22, without Energy), the rest behind the dots (1a9a), which end that row (c25a). Not wanted: the other two of the three pictures.
- The Coach's proposal says "3 × 10, now 3 × 14 reps" (6a3e). To-dos live on the Go page, not in Settings (3d67).

- Yes to all six on 12-28 (v4.19): Skip keeps the five warm-up moves out, Harder goes on, the Daily tab changes on rest days, the Coach on GPT-6.2 Sol, Settings with
  few words, the July plan out.

**Decided by a go, with its reason**
- With the foot or shins at Skip the slow calf raises, arch curls and wall tibialis raises stay: care, light, changed only when he asks.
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
- The step for routines of version 1 (`migrateRoutine`) stays: a backup of the first day would still load (v4.18.5).
- Never built of the July plan for v4, and not asked for since: tricks (back tuck, aerial) as goals of their own kind that raise the weights of what they need,
  a strip with the week's impact, flexibility as a goal with a weight. `git show 9ec760c:REDESIGN.md`, sections 2.2 and 5.

- The Coach's server is his Meal Planner's: model and effort (Opus, low) are set there. Should the Coach seem shallow, look there first (v4.21).
- The plates per side: his "weight/2 -45" is read as (weight - 45) / 2, the bar off first (v4.20).

**Dead ends, and what looks like a fault and is none**
- A larger area to tap round the set dots and ticks: the browser helps a finger that lands beside already (a tick takes taps on
  42 x 42 px), and with more a tick is hit by mistake and clears the sets.
- The cool-down's Posture module never comes on a gym day with a jump in it (SPEC v4.4). The superset bias does nothing and stays (SPEC v4.8.5).
- The app on screen right across midnight gives the next tap to the day before: on purpose.
- An install from data version 5 or older has Face pulls on Day A and Leg press on Day B, new ones do not. To change it would change his sessions.
- Left as it was logged: "0 done" sessions on rest days (before v4.12.2), doses never done (before v4.11.1), sessions the Coach cut without a stamp (before v4.13.11).
- No version numbers behind the addresses in `sw.js`: after a push all files turn new within the same 2 s (measured 12-28), and an install with a file missing leaves the old release whole.
- The store after a year is about 1 MB of the 5 MB his apps share, and a session is built in 5 ms on this PC: no need to save there.

**Open, too rare to mend so far**
- Should the Coach not edit Daily moves readily: since v4.18.9 it has only the `..._module_move` tools for them.
- A move renamed in the raw editor is a new move. A module whose id and name the Coach changes in one go loses today's tick.
- A move that takes the name of one done today shows as done for that day, and rolled back the same day such moves may lose a tick; so may one renamed
  and deleted in one go. The steps are right (v4.15.8), but for one case: two moves that swapped names by a third one, both renames rolled back, and that roll back
  rolled back too. Then the one that took the name has the other's step (seen 12-30).
- ▲ on a card not yet done sets the dose of today: a move of a superset with all its sets done, then ▲ before the last round, is logged at the harder dose. So it was before v4.22.4
  too, with the superset finished (seen 2027-01-01).
- A superset with moves of unequal sets, taken apart half way (Auto superset off, fewer moves, a dial), may leave a move with all its dots and no tick. It is logged as done while it stands in the
  session, its tick works, and turned back the superset is whole again: a tick of itself would part it (seen 2027-01-02).
- With every move switched off or deleted the Gym tab says "raise a goal weight in Settings", which does not help then. It is right only with all goals at 0 (seen 2027-01-02).
- Two copies of the app that save within some 20 ms of each other: the later save undoes the earlier (seen 2027-01-01).
- Two names that differ only by a space or a capital count as two moves. A `why` that is an object is drawn as "[object Object]" (raw editor only).
- A half-typed key or routine edit is gone when the phone ends the app. A proposal for today is refused after the clock went back.
- Where the raw editor and a slider changed the same thing, the editor wins.
- Another `progression` typed in the raw editor leaves the number of the step alone, so the dose he is at jumps (v4.22.5 mended it for the Coach only).
- With the phone's clock set back during a rest, a backup chosen for import and then cancelled in that same rest begins the rest anew: `canDraw` draws the backup, and `restSeen`
  then is of its rest (seen 2027-01-01, v4.22.2).
- A step up, tried and taken back on the same day, leaves no trace in the log, so the dot on Harder stays on (v4.17.2). A routine edit undone by hand still counts as unsaved.

**What the checks have looked at** (12-27: the entries above)
- Bugs: the Coach's tools in random batches 12-27 (v4.15.8, v4.15.9), storage and two copies 12-23, the talk with OpenAI 12-23, the generator 12-24, the Coach's tools 12-24, what the Coach is told 12-24, the rest clock 12-26, the Moves tab 12-28 (v4.17.1).
- Bugs: most of `app.js` read through 12-30 (v4.21.3), the Coach's tools, the validator and `sw.js` 2027-01-02 (v4.22.5).
- Bugs: the loads of the main moves against the dials 2027-01-02 (above). The warm-up against the main moves, the steps of Harder, the supersets 2027-01-02 (above).
- Bugs: dots against ticks, random taps 2027-01-02 (v4.22.10, above).
- Bugs: a restart, a backup, a roll back after random taps, and the look ahead again, 2027-01-02 (above).
- Bugs: the keyboard on the PC 2027-01-02 (v4.22.8, above). The Coach asked for real, 26 questions to Claude 12-29 (v4.21.1). What it is told, against v4.22, 2027-01-02 (v4.22.9, above).
- Bugs: the look ahead against the sessions that then came, 1,000 compared, none differs; no mix of dials and intent leaves a session without main moves: 12-28.
- Security: the way through the PC 12-30 (v4.21.2: nothing ran, nothing changed without Apply; that server turns "@" into " at ", so a move with "@" in its name is missed at the first try). And 12-28 (v4.18.2: `store: false`; markup in 255 stored fields, no key in any commit; all apps at this address can read the key, known and left). Simplify: the three block builders 12-27 (v4.15.6), the styles 12-28 (v4.18.3), the migrations (v4.18.5) and `smoke.js` 12-28, how the screens are drawn 2027-01-02 (v4.22.6).
- Design: every screen 2027-01-02 (v4.22.7, above).
- Stranger: the Gym tab, its dots and the look ahead 12-27 (Claude and Codex, five errands each; what they stumbled on is on the Menu). The Moves and Settings tabs 2027-01-02 (above).
- Tests: what the test never runs, measured (v4.19.3) and again 2027-01-02 (above), a start that fails and both buttons for unreadable data 12-28 (v4.18.4); the rules of a session, new day, backups 12-24; what steers a session (`steers`) and 21 mended faults put back, all caught, 12-27. Simplify: the Coach's tools 12-24. Design: the Moves tab 12-25 (in since v4.17), Settings 12-28 (in since v4.19). Free time on the layout at
  412 and 360 px, old data versions, odd values in every stored field, markup in every stored field: 12-24 and 12-25.
- A year of training (no fault but the ladders that ran out, mended in v4.19), ten days on the Daily tab alone, and both tabs in any order (v4.19.1): 12-28.
- Larger text, 130 and 150 % (v4.18.8), and the contrast of all text (v4.18.10): 12-28. The request to OpenAI against its docs: 12-28 (v4.18.7).
- Never tried: a real phone, the real OpenAI, his own data.

**Traps**
- What of the app the test never runs, measured again: in a copy of the folder, `Profiler.startPreciseCoverage` after `Page.enable`, and `takePreciseCoverage` before each reload and after each `test`,
  added up by character: a reload loses what was not taken. The tests in Node count too: `NODE_V8_COVERAGE=folder`. Give each character to the innermost
  function, or an outer one that ran hides an inner one that did not.
- A change that should change nothing: both versions in `vm` contexts of Node, with one fixed clock and a stand-in `document`, the buttons read out of the `innerHTML` and handed to `onClick` /
  `onChange`; 2,000 taps take under a minute and need no browser.
- Random taps in Node with a stand-in page: count what it tapped and the cards it read. The first run found no fault, as it had seen no card.
- Back: the waiting change goes by a `CloseWatcher`, tried with Esc only; that Android's Back reaches it in an installed app is not known.
- `smoke.js` does the same clicks on two runs with one seed: a trace of old and new proves a change that should change nothing.
- Looking for dead lines in the styles: putting a rule back by its own `cssText` loses a `border` with a `var()` in it: write back the text of the file.
- `I:/go/stranger.py` crashed its page on a full PC; a short Playwright script of one's own did the look in seconds.
- The PC full: `smoke.js` may time out, a hidden browser hangs a minute as it closes (print, then `os._exit(0)`), and a script that is done may
  take a minute to end. Two short runs side by side (2 days, 1 day) cover both ways a day turns. A stopped run leaves its browser behind: end that process tree.
- The real Claude for the Coach: `app.js` in Node with `fetch` handing the body of `/ask` to `serve.ask_claude` in a hidden Python; one question is some 72,000 characters of his plan, so a handful, not dozens.
- OpenAI's docs can be read as text: put `.md` behind the address of a page (developers.openai.com/api/docs/...).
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
