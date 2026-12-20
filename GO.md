# GO.md: the /go journal

Written by `/go` sessions (`.claude/skills/go/SKILL.md`). Matthew's own queue is the phone inbox (`python I:/todo-inbox/todo.py`).

## For Matthew

What waits on your eyes or a decision. Delete an entry once answered.

## Menu

Candidate free-time work, one line each.

- ▲ Progress / ▼ Easier tapped on an already completed move rewrites the dose logged for today (`finishSession` logs `effectiveDose` at day rollover, not the dose done). Reproduce, then log the completed dose; what the card shows is a proposal.
- A superset with some rounds filled loses its round dots when the plan regroups it mid-session (dots are keyed by the card's member names).
- `AGENT.md` Verification names a dead path (`h:\Projects\Workout App`), and the smoke test is rewritten from scratch each session: a small committed `smoke.js` would pay for itself.

## Done and dead ends

Newest first: date, item, what came of it.

- **2026-12-19, to-dos 869c + c0c9 (v4.11.0).** Explain no longer asks why a move is in the plan. Completed cards now stay as they were for the rest of the day (`state.doneToday`, SPEC v4.11). Before: one dial or slider change dropped 205 of 780 main moves and re-keyed 90 of 120 superset cards, so their ticks vanished. Proof: with nothing ticked, output is identical to v4.10.1 over 600 random states; 750 random days (5,209 ticks, 23,575 kept-card checks) lost, re-dosed or reshuffled nothing and logged everything done; real clicks in headless Edge agreed. Decided: a card with only some sets filled is still replanned, so "skip" can take a half-done move away.
