# Daily development run

The routine a scheduled session follows every day, with no input from Isac. One session ships one jury-chosen improvement.

1. **Start.** Read CLAUDE.md, TASK.md, LEARNINGS.md, IDEAS.md, and everything in `jury/` (JURY.md first). Run `npm ci`, `npm test` and `npm run typecheck`. If anything is red, fixing it is today's work: no new features until main is green.
2. **Jury session.** Follow the protocol in `jury/JURY.md` steps 1 to 7: learn (web), review yesterday, brainstorm 20 or more ideas, score with all 12 jurors, tally with `python3 jury/tally.py`, combine, decide.
3. **Build.** Implement the winner completely, in the house style. Engine changes get tests. New security or objects get a sprite, a legend entry, inspect text and solver support.
4. **Verify.** `npm test`, `npm run typecheck`, `npm run build:single`, then a Playwright pass at 390x844 that uses the new feature. Look at the screenshots. Fix what looks wrong.
5. **Ship.** Republish the playable artifact (`Daily Heist`, slug in `jury/artifact.json`) from `dist-single/index.html`. Commit with a message that names the jury decision, then push.
6. **Record.** Write `jury/sessions/YYYY-MM-DD.md`, update TASK.md (Done / Now), LEARNINGS.md and `jury/knowledge.md`. Send Isac a short summary: what shipped, why the jury picked it, and one screenshot.

Guardrails:
- Never change the daily seed format or the generator's acceptance rules in a way that alters past days' levels without a test that pins at least 3 past dates.
- Never break a saved player's history (localStorage key `daily-heist-v1`). Migrate instead.
- If a change needs Isac's decision (money, accounts, domains, store listings, anything public), stop at a written proposal in TASK.md under "Needs Isac".
