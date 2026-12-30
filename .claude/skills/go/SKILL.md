---
name: go
description: Continuous autonomous work on Tumble Trainer, the workout app (i:\Workout App). Use when Matthew types /go, or a bare "go" with no other task. Works the top to-do of Matthew's queue (the phone inbox, I:/todo-inbox/todo.py); when the queue is empty it picks one useful piece of work that needs no human eyes. Either way it finishes it, logs it in GO.md and queues anything that needs Matthew.
---

# Go

Matthew is not watching. Anything after `/go` (`$ARGUMENTS`) is his direction for this
session; with nothing there, the work comes from his queue (the to-dos he types on his
phone), and from your own judgement once that is empty. One piece of work per session, finished properly, logged.

## What this project is

A single-user vanilla-JS PWA workout coach, served to Matthew's phone by GitHub Pages from
a **public** repo. `AGENT.md` is the guide (file map, the two version numbers, the release
checklist, how to verify); read it first.

## Start

1. Run `python I:/todo-inbox/todo.py` and read `GO.md` and `AGENT.md`. The command prints Matthew's queue: the
   to-dos he types on the Go page, top first, each with an id, and under one
   what a session asked him and what he answered. (No `I:/todo-inbox` on this machine: no
   queue here, it is free time.) `GO.md` is your journal: **For Matthew** (what waits on him),
   **Menu** (candidate work), **Done and dead ends** (what not to repeat).
2. **The queue has to-dos:** take the top one you can finish and prove in this session
   without Matthew. One that needs his eyes or a decision is asked on his phone,
   `python I:/todo-inbox/todo.py ask ID "the one question"`, and skipped; so is one the list
   marks WAITS ON MATTHEW. Take the next. A few small related ones may go together.
   **One too big to finish and prove in one session is a project:** build its first step now, the way
   `I:/go/PROJECTS.md` says. So is one that `GO.md` has under **Projects**: its next step.
3. **The queue is empty, or every to-do waits on him:** free time. Take one item from the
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
- **Never ask in the reply.** A question on one of his to-dos is `ask` (Start, 2): he
  answers on his phone and the answer comes back with the to-do. Anything else that needs
  Matthew goes under **For Matthew** in `GO.md` as one entry: the exact command or steps, the one thing to judge, how long it takes.
- **Free-time work does not change what Matthew gets** (a feature, a look, a tuned number,
  his data): write it up as a proposal under **For Matthew** instead. A to-do of his queue is
  his ask and may change anything it says.
- The queue is his: `done` what you finish, `ask` what needs him; never add a to-do or
  reword one.
- Do not grow the project for its own sake; delete what a change makes dead. Stop before the
  work gets speculative: a half-built thing is worse than a logged plan.
- **Never commit** his training data, a backup export or an OpenAI key. The repo is public.

## Finish

1. `python I:/todo-inbox/todo.py done ID "what came of it"` for each to-do finished: it leaves
   the queue. Make that line one
   plain sentence of what changed for him.
2. Log it in `GO.md` under **Done and dead ends**: the date, the item, what came of it (the
   proof, the commit), where it leads. A dead end is logged as plainly as a win, with why it
   is dead. Move the item off the Menu.
3. For a shipped change follow `AGENT.md`'s release checklist (bump the `sw.js` CACHE, a
   `SPEC.md` section). Commit by pathspec (only the files you changed; an uncommitted edit of Matthew's
   stays his) and `git push`.
   **Between the commit and the push**, whenever `app.js` changed: `python I:/go/review.py .` (one to five minutes). ChatGPT's
   Codex reads the commit and tells what it finds; try each find before you mend it, once, no second review. "No review": go on without it.
4. **Say what the next `/go` is worth here** (the Go app picks which app runs next by it):
   `python I:/go/go.py report tumble N "why, in a few words"`. N from 0 to 10: 0 nothing worth the tokens, 2 polish, 4 a good
   item left on the Menu, 7 a bug he would notice, 9 something he relies on is broken. Judge what is left, not what you
   just did; queued to-dos are counted without you. (No `I:/go` on this machine: skip.)
5. **Tell the log what this go did**, the last command of every go, also when nothing came of it:
   `python I:/go/go.py log tumble --head "3 to 8 words: what you chose" "2 to 4 short sentences"`. What is different for Matthew now,
   how you know it works, what is left or waits on him; everyday words, no file or function names, no `$`, backtick or
   double quote inside. The Go app started you: its run ID in place of `tumble`. (No `I:/go` on this machine: skip.)
6. Last line of the reply: one sentence on what was done and what waits **For Matthew**.

Continuous work: `/loop /go` runs this again and again until stopped (`/loop 2h /go` every
two hours).
