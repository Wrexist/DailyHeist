# LEARNINGS

- A 9x12 map with the vault in the farthest room gave 28 to 35 turn solutions. Putting the vault about 8 steps from the entry and the exit 2 to 5 steps past the vault gives par 10 to 17, which fits a phone timeline.
- Rejecting levels where the guard-blind route is already safe keeps every day a real puzzle. About 30% of candidates fail that check.
- A CSS animation on an SVG `<g>` that has a `transform` attribute throws away the attribute and draws the element at 0,0. Animate an inner group instead.
- The planning preview runs the simulator with detection off, so it never leaks whether a plan gets spotted. Players read the guard cones themselves.
- Crew portraits were cropped from the GPT crew screen and remapped to a single duotone LUT so selected and dimmed cards match.
- Pointer drag on a CSS 3D-tilted SVG: `document.elementFromPoint` on invisible `data-tile` rects maps the finger to the right tile through the transform, so no matrix math is needed.
- Solver and simulator must agree on every pickup rule. The ledger first filled the crew's hands and broke a solver-validated route; it is now a pocket item.
- Laser emitters must sit on wall tiles that frame the doorway. Check both perpendicular neighbours, or a beam can end on a floor tile.
- A long target name on the share card collided with the domain. Fit text to the space you have with measureText.
- Realistic props are cheapest as offline renders: a heightfield per prop, normals from the gradient, Blinn-Phong plus blurred-height AO and a soft offset shadow. Bump noise must be blurred or high-specular materials look grainy.
- An SVG pattern defined in one global hidden <svg> works for every board, so textures load once.
- A zoomable map needs a fixed box: measure the unzoomed height and keep it while zoomed, or the page grows.

## Dec 12 2026 (v0.4)
- Gear targeting must come from the simulator's own rules. `gearTargets` in sim.ts mirrors `useGear`, and a test fires every offered target to prove none fizzle. Change one, change both.
- Targets are computed from the state before the gear turn (guards stand where they were before stepping). That is the frame at the crew member's plan length.
- Contract levels use the key `contract-N-tT` everywhere (level.dateKey, store.contract, draft key `c:` prefix), so useLevel can rebuild them from the key alone.
- Leaving to a main tab clears `contract` in `go()`, so Home never shows a contract level by mistake.

## Dec 12 2026 (v0.6)
- Adaptive difficulty only touches career jobs. The daily is the shared puzzle, so it stays the same for everyone; a player's daily result still nudges their rating (half weight).
- The generator's spec path is opt-in: with no spec it makes exactly the same rng calls as before. `past dailies are pinned` proves it with hashes of 4 dates.
- Offer difficulties centre on round(skill) clamped to 1..9 so there are always three distinct steps.

## Dec 13 2026 (v0.7)
- Side jobs are judged only from the saved run (outcome, take, turns, crew, plans) plus the level, so they can be re-judged later and never touch the generator or past levels.
- Pay once per date by gating on `dailyPaid[date]` being unset when the daily is saved; practice runs never reach that branch.
- Artifact publish is refused until the live version has been read; compare it with a build of HEAD to confirm nothing else was merged in.

## Dec 14 2026 (v0.8)
- Extra rows in the plan sheet push Run off a 844 px screen (only ~27 px spare). Put new per-turn info inside the existing slots instead of adding a row.
- Timing is a pure function of level and turn (lasers, cameras ignore the crew), so the UI helper can be tested against watchedTiles.

## Dec 15 2026 (v0.9)
- To explain a bust, re-simulate: the busting frame's state gives the guard (watchedTiles on that frame), and inserting one WAIT at each index finds the smallest plan change that survives that turn.
- A card that adds height to Replay pushes the controls off an 844 px screen; reuse the toast zone instead of adding a row.
- In dev, `await import('/src/store.ts')` inside page.evaluate lets Playwright set app state directly (for example a busted lastRun) without scripting drags.
