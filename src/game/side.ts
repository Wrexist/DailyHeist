import type { CrewId, Level } from './types';
import type { Plans } from './sim';
import { maxTake } from './sim';
import { dateKeyOf, parseKey } from './daily';
import { hashStr, mulberry32 } from './rng';

export type SideId = 'ghost' | 'fast' | 'greedy' | 'duo';

/** The slice of a finished run that side jobs are judged on. */
export interface SideRun {
  outcome: 'clean' | 'hot' | 'empty' | 'busted';
  take: number;
  turnsUsed: number;
  budget: number;
  crew: CrewId[];
  plans: Plans;
}

export interface SideDef { id: SideId; name: string; text: string; check: (r: SideRun, level: Level) => boolean }

const got = (r: SideRun) => r.outcome === 'clean' || r.outcome === 'hot';

export const SIDE_POOL: SideDef[] = [
  { id: 'ghost', name: 'Ghost', text: 'Get out with zero heat.', check: (r) => r.outcome === 'clean' },
  { id: 'fast', name: 'Quick hands', text: 'Finish with 2 or more turns to spare.', check: (r) => got(r) && r.budget - r.turnsUsed >= 2 },
  { id: 'greedy', name: 'Greedy', text: 'Bring out 60% or more of the loot.', check: (r, l) => got(r) && r.take >= 0.6 * maxTake(l) },
  { id: 'duo', name: 'Light crew', text: 'Only two of the crew leave the van.', check: (r) => got(r) && r.crew.filter((c) => (r.plans[c]?.length ?? 0) > 0).length <= 2 },
];

export const SIDE_BASE = 6_000;
export const SIDE_ALL_BONUS = 8_000;

/** Three of the four goals, the same for everyone on a given date. */
export function sideJobsFor(dateKey: string): SideDef[] {
  const skip = Math.floor(mulberry32(hashStr(`side:${dateKey}`))() * SIDE_POOL.length);
  return SIDE_POOL.filter((_, i) => i !== skip);
}

/** Consecutive played days ending on dateKey, counting dateKey itself as played. */
export function streakThrough(playedKeys: Iterable<string>, dateKey: string): number {
  const have = new Set(playedKeys);
  have.add(dateKey);
  const d = parseKey(dateKey);
  let n = 0;
  while (have.has(dateKeyOf(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Side job pay multiplier from the streak: x1.0 on day 1, +0.1 per day, capped at x2.0. */
export const streakMult = (streak: number) => Math.min(2, 1 + 0.1 * Math.max(0, streak - 1));

export interface SideResult { done: SideId[]; paid: number; mult: number; all: boolean }

export function judgeSide(dateKey: string, run: SideRun, level: Level, streak: number): SideResult {
  const done = sideJobsFor(dateKey).filter((s) => s.check(run, level)).map((s) => s.id);
  const all = done.length === 3;
  const mult = streakMult(streak);
  const paid = Math.round((done.length * SIDE_BASE + (all ? SIDE_ALL_BONUS : 0)) * mult / 500) * 500;
  return { done, paid, mult, all };
}
