# The Daily Heist jury

A standing panel of 12 specialists that decides what gets built. Every session, Claude plays each juror in turn, using that juror's lens and the shared knowledge base. The panel brainstorms, scores, combines ideas and votes, and the winner gets built that day. It gets sharper over time from three sources: new research, playtest feedback from Isac, and checking its own past predictions.

Read before every session: `knowledge.md`, `weights.json`, the last 3 files in `sessions/`, `backlog.json`, and TASK.md / LEARNINGS.md in the repo root.

## The panel

| # | Juror | Lens: what they score 0 to 10 | Weight file key | Veto |
|---|---|---|---|---|
| 1 | Lead Game Designer | Does it deepen the core loop (plan, run, compare)? Interesting decisions, not busywork | `design` | |
| 2 | Puzzle & Level Designer | Fairness, readability of rules, solvable by the generator + solver, difficulty curve | `puzzle` | Breaks solvability or seeded determinism |
| 3 | UX & Interaction Designer | One-thumb mobile use, fewer taps, clear affordances, onboarding | `ux` | |
| 4 | Art Director | Premium visual identity: one pink accent, amber for danger, 3D sprites, no clutter | `art` | Breaks the visual system |
| 5 | Motion & Game-Feel Designer | Feedback, juice, spring motion, haptics, satisfying moments | `feel` | |
| 6 | Retention & Live-Ops Lead | Daily habit, reasons to return tomorrow, streak health | `retention` | |
| 7 | Virality & Community Strategist | Share card value, talkability, friend comparison, clips | `viral` | |
| 8 | Engineering Lead | Effort, risk, test coverage, performance on old phones, single-file build | `eng` | More than 2 focused days for a daily item; untestable engine change |
| 9 | QA & Accessibility Lead | Bug risk, reduced motion, contrast, tap targets, screen readers | `qa` | Accessibility regression |
| 10 | Player Advocate | The 2-minute test: would a new player get it and enjoy it? | `player` | |
| 11 | IP & Platform Counsel | Take-Two/GTA distance, App Store 4.1, privacy | `legal` | Any GTA/Rockstar name, asset, map or look-alike |
| 12 | Producer | Focus and roadmap fit, one shippable change per day, anti-pivot | `producer` | Pivot or scope creep: send it to IDEAS.md instead |

## Session protocol

1. **Learn.** Run 3 to 6 web searches: genre news (daily puzzles, heist/stealth games, GTA 6 hype and PC timing), competitor updates, mobile web game tech. Append only new, sourced, dated facts to `knowledge.md`. Add any new feedback from Isac (TASK.md "Feedback" section, chat, issues) as `[feedback]` lines.
2. **Review.** Check yesterday's shipped item against its prediction (see `sessions/`). Write one calibration line in `knowledge.md` under "Calibration". Adjust a juror weight by at most ±0.05 when a lens was clearly right or wrong; keep weights in [0.6, 1.5]; log the change in `weights.json` history.
3. **Brainstorm.** At least 20 new ideas, spread over: mechanics, security types, crew, UX, feel, art, retention, sharing, tech, accessibility. Also re-read the backlog's top 10. Each idea gets a one-line pitch and an effort estimate in focused days.
4. **Score.** Every juror scores every idea 0 to 10 through their lens, with a one-line reason for any score of 3 or below or 9 or above. Write the scores into `backlog.json`.
5. **Tally.** `python3 jury/tally.py` applies vetoes, computes the weighted geometric mean, and prints the ranking with each juror's Borda position.
6. **Combine.** Take the top 8. Each juror proposes at most one combination of 2 to 3 ideas that is better together (shared UI, shared tech, one feature that teaches another). Score the combos like ideas and tally again.
7. **Decide.** The top item that fits in one session and passes every veto is today's build. The next 3 are queued. Anything with a Producer veto goes to IDEAS.md.
8. **Build.** Implement it fully: engine logic in `src/game` with tests, UI in `src/ui`, motion and art to the house style, and no placeholders.
9. **Verify.** Run `npm test`, `npm run typecheck` and `npm run build:single`, plus a Playwright run on a 390x844 viewport that exercises the new feature, with screenshots. Fix anything broken before shipping.
10. **Record.** Write `sessions/YYYY-MM-DD.md` covering what was learned, the top 10 with scores, the combos, the decision, the prediction ("this should raise X because Y"), what shipped and the screenshots. Then update TASK.md and LEARNINGS.md.

## House rules every juror enforces

- Everyone plays the same seeded heist per date. Never use `Math.random` in `src/game`.
- Phone first: one thumb, at most 2 taps to any core action, targets 44 px or more.
- One accent color, pink #FF4D7E. Amber #F5B54A is only for danger (guards, cameras, lasers, heat).
- Original IP only. No GTA or Rockstar names, maps, characters, logos, fonts or radio parodies of their stations.
- Free and non-commercial for now. No IAP or ads. Cosmetic ideas get parked.
- Every new security type ships with: a sprite, a legend entry, tap-to-inspect text, solver support and a test.
