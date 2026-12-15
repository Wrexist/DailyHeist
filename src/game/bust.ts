import type { Action, CrewId, Level, Pt, Kit } from './types';
import { simulate, watchedTiles, type Plans } from './sim';
import { crewDef } from './crew';
import { eq } from './geometry';

export type BustKind = 'guard' | 'laser' | 'alarm';

export interface BustReport {
  kind: BustKind;
  turn: number;
  crew: CrewId | null;
  at: Pt | null;
  /** Index of the guard whose cone caught the crew member (guard busts only). */
  guard: number | null;
  /** Short line for the replay: who saw whom, when. */
  headline: string;
  /** Plain advice, or null when one extra wait would not have saved the run. */
  fix: string | null;
  /** The plan with one wait inserted that survives the same turn, when there is one. */
  fixedPlans: Plans | null;
}

type Opts = { kit?: Kit; extraTurns?: number };

/** Explains a busted run: which guard, laser or alarm, and whether one extra wait would have saved it. Pure. */
export function bustReport(level: Level, crew: CrewId[], plans: Plans, opts: Opts = {}): BustReport | null {
  const sim = simulate(level, crew, plans, opts);
  if (sim.outcome !== 'busted' || sim.bustedTurn == null) return null;
  const turn = sim.bustedTurn;
  const frame = sim.frames[turn];
  const ev = frame.events.find((e) => e.type === 'spotted' || e.type === 'laser' || e.type === 'alarm');
  const who = ev?.crew ?? null;
  const at = ev?.at ?? null;
  const name = who ? crewDef(who).name : 'The crew';

  let kind: BustKind = 'alarm';
  let guard: number | null = null;
  let headline = `Turn ${turn}: too much heat from the cameras. The alarm went off.`;
  if (ev?.type === 'spotted' && at) {
    kind = 'guard';
    const w = watchedTiles(level, frame.state, crew);
    const gi = w.guards.findIndex((g) => g.tiles.some((t) => eq(t, at)));
    guard = gi >= 0 ? gi : null;
    const label = level.guards.length > 1 && guard != null ? `Guard ${guard + 1}` : 'The guard';
    headline = `Turn ${turn}: ${label} spotted ${name}.`;
  } else if (ev?.type === 'laser') {
    kind = 'laser';
    headline = `Turn ${turn}: ${name} tripped a laser while it was on.`;
  }

  let fix: string | null = null;
  let fixedPlans: Plans | null = null;
  if (who && kind !== 'alarm') {
    const mine = plans[who] ?? [];
    // Latest wait first: the smallest change to the plan that gets past this turn.
    for (let k = Math.min(turn, mine.length); k >= 0 && !fixedPlans; k--) {
      const tryPlan: Action[] = [...mine.slice(0, k), 'WAIT', ...mine.slice(k)];
      const next: Plans = { ...plans, [who]: tryPlan };
      const r = simulate(level, crew, next, opts);
      if (r.bustedTurn == null || r.bustedTurn > turn) {
        fixedPlans = next;
        fix = `Holding ${name} for one turn at turn ${k + 1} would have got past this.`;
      }
    }
    if (!fix) fix = 'One extra wait would not save this one. Try another route, or use gear.';
  }
  return { kind, turn, crew: who, at, guard, headline, fix, fixedPlans };
}
