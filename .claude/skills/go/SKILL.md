---
name: go
description: Continuous autonomous work on Tumble Trainer, the workout app (i:\Workout App). Use when Matthew types /go, or a bare "go" with no other task. Works the next line of todo.txt; when todo.txt is empty it picks one useful piece of work that needs no human eyes. Either way it finishes it, logs it in GO.md and queues anything that needs Matthew.
---

# Go

Matthew is not watching. Anything after `/go` (`$ARGUMENTS`) is his direction for this
session; with nothing there, the work comes from `todo.txt`, and from your own judgement
once that is empty. One piece of work per session, finished properly, logged.

## What this project is

A single-user vanilla-JS PWA workout coach, served to Matthew's phone by GitHub Pages from
a **public** repo. `AGENT.md` is the guide (file map, the two version numbers, the release
checklist, how to verify); read it first.

## Start

1. Read `todo.txt` and `GO.md` and `AGENT.md`. `todo.txt` is Matthew's queue: one line an item,
   top first, he edits it. `GO.md` is your journal: **For Matthew** (what waits on him),
   **Menu** (candidate work), **Done and dead ends** (what not to repeat).
2. **`todo.txt` has lines:** take the top one you can finish and prove in this session
   without Matthew. A line that needs his eyes or a decision is skipped: put the question
   under **For Matthew** and take the next. A few small related lines may go together.
3. **`todo.txt` is empty, or every line waits on him:** free time. Take one item from the
   Menu or find one. Favour, in order: a bug you can reproduce; a test or check that proves
   something only assumed; tightening code on the main path; deleting what is dead; a note a
   future session needs; research; an idea written down. Vary the kind of work between
   sessions. Add other candidates you noticed to the Menu, one line each.
4. Say in one line what you picked and why, then do it.

## While working

- `AGENT.md` rules apply in full, the release checklist above all.
- A push is a release to his phone. Free-time work that reaches the app must be invisible
  to him (a fix for a bug you reproduced, dead code out); anything he would notice is a
  proposal.
- **Prove it by running**, not by reading: follow `AGENT.md`'s Verification section (serve the folder, open
  it in the browser pane, exercise the change, check the console).
- **Never ask, queue.** What needs Matthew goes under **For Matthew** in `GO.md` as one
  entry: the exact command or steps, the one thing to judge, how long it takes.
- **Free-time work does not change what Matthew gets** (a feature, a look, a tuned number,
  his data): write it up as a proposal under **For Matthew** instead. A `todo.txt` line is
  his ask and may change anything it says.
- `todo.txt` is his: delete the lines you finish, never add, tick or annotate.
- Do not grow the project for its own sake; delete what a change makes dead. Stop before the
  work gets speculative: a half-built thing is worse than a logged plan.
- **Never commit** his training data, a backup export or an OpenAI key. The repo is public.

## Finish

1. Delete the finished line(s) from `todo.txt`.
2. Log it in `GO.md` under **Done and dead ends**: the date, the item, what came of it (the
   proof, the commit), where it leads. A dead end is logged as plainly as a win, with why it
   is dead. Move the item off the Menu.
3. For a shipped change follow `AGENT.md`'s release checklist (bump the `sw.js` CACHE, a
   `SPEC.md` section). Commit by pathspec (only the files you changed; an uncommitted edit of Matthew's
   stays his) and `git push`.
4. Last line of the reply: one sentence on what was done and what waits **For Matthew**.

Continuous work: `/loop /go` runs this again and again until stopped (`/loop 2h /go` every
two hours).
