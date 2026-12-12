import type { Level, Outcome } from './types';
import { hashStr, mulberry32, pick } from './rng';
import { maxTake } from './sim';

export type Medal = 'gold' | 'silver' | 'bronze' | null;

/**
 * Gold: clean (no heat) with at least 75% of the max take.
 * Silver: got away with at least 45%.
 * Bronze: got away with something.
 */
export function medalFor(r: { outcome: Outcome; take: number; heat: number }, level: Level): Medal {
  if (r.outcome !== 'clean' && r.outcome !== 'hot') return null;
  const share = r.take / maxTake(level);
  if (r.heat === 0 && share >= 0.75) return 'gold';
  if (share >= 0.45) return 'silver';
  return 'bronze';
}

export const MEDAL_NAME: Record<Exclude<Medal, null>, string> = { gold: 'Gold job', silver: 'Silver job', bronze: 'Bronze job' };
export const MEDAL_HINT: Record<Exclude<Medal, null> | 'none', string> = {
  gold: 'Clean, and 75% or more of the max take.',
  silver: 'Gold needs zero heat and 75% of the max take.',
  bronze: 'Silver needs 45% of the max take.',
  none: 'Get one bag to the van for bronze.',
};

const CITY = 'SALT KEYS';

/** Two lines of case file, the same for everyone on a given day. */
export function caseStory(level: Level): string {
  const r = mulberry32(hashStr(`story:${level.dateKey}`));
  const who = pick(r, ['A night manager with debts', 'A bored insurance clerk', 'An ex-employee with a grudge', 'A bartender who hears everything', 'A cleaner with a copied key']);
  const what = level.tier === 3
    ? pick(r, ['says the vault was restocked for a weekend auction.', 'swears the lasers run on a cheap timer.', 'says the big money moves out on Monday.'])
    : pick(r, ['says the guards never change their rounds.', 'left the side door on the latch.', 'says the cameras were installed by the lowest bidder.', 'drew you the floor plan on a napkin.']);
  return `${who} at ${level.name} ${what}`;
}

/** The newspaper's take on how your run went. Deterministic per run. */
export function headline(level: Level, r: { outcome: Outcome; take: number; heat: number; turnsUsed: number; crew: string[] }, medal: Medal): { paper: string; head: string; deck: string } {
  const rng = mulberry32(hashStr(`news:${level.dateKey}:${r.outcome}:${r.take}:${r.turnsUsed}:${r.crew.join('')}`));
  const paper = pick(rng, ['The Salt Keys Courier', 'Neon Strip Evening Post', 'Old Port Ledger', 'Coral Heights Gazette']);
  const place = level.name.toUpperCase();
  const amount = `$${Math.round(r.take / 1000)}K`;
  if (r.outcome === 'busted') {
    return { paper, head: pick(rng, [`BOTCHED JOB AT ${place}`, `ALARM FOILS ${place} RAID`, `${CITY} POLICE NAB CREW AT ${place}`]), deck: r.take ? `Thieves got ${amount} out before sirens.` : 'Crew left empty-handed.' };
  }
  if (r.outcome === 'empty') {
    return { paper, head: pick(rng, [`ODD NIGHT AT ${place}`, `NOTHING MISSING AT ${place}, STAFF SAY`]), deck: 'Footprints everywhere, not a dollar gone.' };
  }
  if (medal === 'gold') {
    return { paper, head: pick(rng, [`${place} CLEANED OUT`, `GHOSTS HIT ${place}`, `${amount} VANISHES FROM ${place}`]), deck: pick(rng, ['Police baffled. No alarm, no witnesses.', 'Cameras show nothing. Guards saw nothing.']) };
  }
  if (r.heat > 0) {
    return { paper, head: pick(rng, [`DARING RAID AT ${place}`, `CAMERAS CATCH ${place} THIEVES ON THE RUN`]), deck: `${amount} taken. Grainy footage released.` };
  }
  return { paper, head: pick(rng, [`QUIET HEIST AT ${place}`, `${amount} MISSING FROM ${place}`]), deck: 'Investigators say the crew knew the rounds.' };
}
