# Daily Heist

One heist puzzle a day. Everyone gets the same one. Pick 3 of 6 crew, plan every move on a top-down blueprint, run it once, share a Wordle-style card. Free, no IAP (Isac is not shipping paid products right now).

## Stack
React 18 + TypeScript + Vite 5 + Zustand 4 (persist to localStorage). No UI or animation libraries: all motion is CSS.

## Commands
- `npm run dev`: local dev server
- `npm test`: engine tests (vitest)
- `npm run typecheck`
- `npm run build`: normal PWA build in `dist/`
- `npm run build:single`: one self-contained HTML in `dist-single/` (used for the shareable preview link)

## Layout
- `src/game/`: pure game logic, no React. Keep it that way.
  - `level.ts`: seeded daily generator (BSP rooms, entry/exit on the outer wall, vault ~8 steps in, guards, camera, crates). Rejects any level the solver can't beat unseen, or where the naive route is already safe.
  - `solver.ts`: BFS for one plain crew member. Sets `par` and the turn budget (`par + 2`).
  - `sim.ts`: the turn rules. Order per turn: crew move, guards step, interactions (Nix cameras, Vic stall, vault, ledger, exit), detection.
  - `crew.ts`, `daily.ts` (date keys, heist numbers, countdown), `geometry.ts` (vision cones, BFS, paths).
- `src/store.ts`: Zustand store. History, drafts and onboarding persist; navigation is session-only.
- `src/ui/`: screens and components. `Board.tsx` draws the SVG floor plan from the sprite sheet in `Sprites.tsx`; `BoardStage` is the 3D slab. `Plan.tsx` holds drag-to-plan (pointer + `elementFromPoint` on `data-tile` targets, hold-to-wait timer, drag-back rewind).
- `src/game/medal.ts`: medals, the daily case story and the newspaper headline.
- `src/share.ts`: share text and the 1080x1080 canvas share card.
- `src/assets/`: crew portraits and the welcome hero, cropped from the GPT design images.

## Rules that must not drift
- Same date → same level on every device (seeded by date key). Never use `Math.random` in `src/game`.
- Entry and exit tiles are safe: nobody is detected there.
- Never animate CSS `transform` on an SVG element that also has a `transform` attribute. Wrap it in an inner `<g>`. The CSS animation replaces the position.
- One accent (pink #FF4D7E). Amber #F5B54A only for guards, cameras, heat and failure.

## Jury and daily runs
- `jury/JURY.md`: the 12-juror panel that decides what gets built. `jury/tally.py` ranks `jury/backlog.json`.
- `DAILY.md`: the routine a scheduled session follows every day (jury session, build one winner, verify, ship, record).
- Every new security type ships with a sprite (`src/ui/components/Sprites.tsx`), a legend entry and inspect text (`src/ui/info.ts`), solver support and a test.

## Anti-patterns
- No backend until people actually share (see TASK.md). No leaderboards faked with local data.
- New ideas go in IDEAS.md, not into the current task.
