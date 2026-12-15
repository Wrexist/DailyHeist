# TASK

## Done (v0.1, Dec 11 2026)
- Engine: daily generator, solver, simulator, 7 tests passing (120 consecutive days generate and solve).
- Screens: welcome, how it works, home, briefing, crew select, planning board, replay, result (clean / hot / empty / busted), share card, archive with practice runs, stats, crew roster.
- Motion and depth: 3D board slab with tilt per screen, raised walls with contact shadows, spring screen transitions, staggered entrances, pointer tilt on cards, shimmer CTA, count-up take, vault door swing, alarm shake.
- Verified with a scripted Playwright run at 390x844: full clean run and a busted practice run, no console errors.

## Done (v0.2 + jury session 1, Dec 11 2026)
- Security v2: furniture (blocks movement and sight), 1 to 3 guards, corner cameras that sweep, laser gates on Fri/Sat Big Score jobs (60k bags). Job tiers by weekday.
- 3D sprite set for every object, plus portrait crew tokens.
- Drag-to-plan: drag a crew member, hold still to wait (progress ring), drag back to rewind, guards move live with the drag tip, Watch preview, legend, tap-to-inspect, step indicator.
- Jury system (`jury/`) and the daily routine (`DAILY.md`). Session 1 shipped Medals + noir headline.
- 12 tests passing; Playwright drag test passes.

## Done (v0.3, Dec 12 2026)
- Realistic board: rendered 3D props, floor textures per room, wall lamps, LED vault, van outside, soft cones, zoom and layers, mockup-style briefing. See jury/sessions/2026-12-12.md.

## Done (v0.4 "Heist economy", Dec 12 2026)
- Cameras mount on the wall in the room corner and angle into the room, tilting with their sweep.
- Gear: smoke grenade, hacking laptop (permanent with Nix), tranquilizer pistol, EMP, thermal drill. Each has Mk I to III stats. Gear tray in Plan with tap-to-aim: only targets that will work light up. Smoke clouds, sleeping guards, hacked cameras and lasers all render on the board and in the replay.
- Daily kit: 3 items per day, same for everyone (laser days always include a laptop or EMP).
- Career: Safehouse tab with wallet, reputation (Rookie to Legend), 3 open contracts that scale with rep, unlimited retries. Black market to buy and upgrade gear, loadout slots. Safehouse upgrades: Fence (+15% payout per level), Workshop (+1 slot), Getaway driver (+1 turn per level). Daily jobs pay half their take into the wallet once per day.
- 24 tests passing, including a check that every target the UI offers is accepted by the simulator. Playwright career flow passes with no console errors.

## Done (v0.5 "Read the guards", Dec 12 2026)
- Guard next-step arrows, tap-a-guard route with turn numbers, first-time plan coach. 25 tests passing; Playwright pass clean.

## Done (v0.6 "Adaptive jobs", Dec 12 2026, Isac's request)
- Difficulty ladder 0 to 10 in the generator (`Spec`, `specFor`, `adaptiveLevel`): guards, cameras, sweep chance, lasers, spare turns and bag value per step. Step 0 is one guard, no cameras, 5 spare turns.
- Skill rating in the career (`nextSkill`): gold with turns to spare lifts it most, busts drop it, harder jobs move it more. Dailies count half. Offers are always warm-up / your level / stretch around the rating, and a job failed twice is swapped out.
- New players see a warm-up job card on Home. Safehouse shows the skill meter and trend; results say whether the next jobs get harder or easier.
- Dailies stay the same for everyone (weekday tiers). A pinned test checks 4 past dates never change. Old saves migrate (rating starts from contracts done).
- 31 tests passing; Playwright run covers migration, the warm-up job and the new offers.

## Done (v0.7 "Side jobs", Dec 13 2026, daily run)
- Three daily side goals (3 of Ghost, Quick hands, Greedy, Light crew, same for everyone per date) pay safehouse cash with the first daily run. Streak multiplier x1.0 to x2.0 (+0.1 per day), clean-sweep bonus. Side jobs card on Home and Result. `src/game/side.ts`; saves migrate (`career.sideDone`).
- 36 tests passing; Playwright at 390x844 checked Home before/after and Result.

## Done (v0.8 "Timing pips", Dec 14 2026, daily run)
- Each turn slot in Plan shows live laser bars and a camera-swing mark on laser/camera days. `src/game/timing.ts`; test checks it against the simulator. 37 tests passing; Playwright at 390x844 on a Friday.

## Done (v0.9 "Bust focus", Dec 15 2026, daily run)
- `bustReport` explains a bust (guard N, laser or alarm, turn) and finds a one-wait fix. Replay card plus lit guard cone; Result shows it too. 39 tests passing; Playwright at 390x844.

## Needs Isac
- Nothing right now. Repo is Wrexist/dailyheist; the daily scheduled run starts 2026-12-13 at 03:23 Stockholm on Sonnet 5.5.

## Jury queue
1. Rivals (challenge link with friend's medal)
2. K9 night (daily twist system)
3. First night (easy first job + tutorial)
4. Balance pass on career prices and payouts once Isac has played a few contracts

## Now: week 1, ship the probe
1. Play 5 or more dailies yourself on a phone. Note anything confusing in LEARNINGS.md.
2. Pick the real domain, then replace `SHARE_URL` in `src/share.ts` and set `EPOCH` in `src/game/daily.ts` to launch day.
3. Deploy `dist/` to a static host (Vercel or Netlify). Add a service worker for offline play.
4. Share with 10 to 20 people. Count how many share a result card without being asked.

## Next: only if people share (week 2)
- Tiny backend for daily scores (Supabase): submit take + turns per date, return percentile. This turns on the "Better than X% of crews" line and the leaderboard on Stats.
- Daily difficulty curve (easier Mondays, harder weekends).
- Tutorial heist #0 with guided taps.

## Later
- Board themes (designs exist, screen 13). Park until there is a reason to sell anything.
- Capacitor wrap for the App Store only if the web version holds a daily audience.
