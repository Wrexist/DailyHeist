import type { GearId, Kit, Tier } from './types';
import { GEAR, stat, upgradePrice, gearDef } from './gear';

/** A career job offer. `d` is its difficulty on the 0..10 ladder. `tier` is kept for old saves. */
export interface Offer { n: number; d: number; tier?: Tier }
export type OfferKind = 'warmup' | 'level' | 'stretch';
export interface Career {
  cash: number;
  rep: number;
  next: number;                       // next contract number to generate
  offers: Offer[];
  done: number;
  gear: Partial<Record<GearId, Tier>>; // owned items and their Mk level
  loadout: GearId[];
  upgrades: Record<UpgradeId, number>;
  dailyPaid: Record<string, number>;   // dateKey -> cash paid out
  /** Adaptive skill on the 0..10 difficulty ladder. Offers are built around it. */
  skill: number;
  /** Failed attempts per open contract number. */
  fails: Record<number, number>;
  /** Last few results for the "how it's going" line: + up, - down. */
  trend: number[];
  /** Side jobs paid per daily date: which goals were met and the cash. */
  sideDone: Record<string, { ids: string[]; paid: number }>;
}

export type RunGrade = 'gold' | 'silver' | 'bronze' | 'empty' | 'busted';
const PERF: Record<RunGrade, number> = { gold: 1, silver: 0.72, bronze: 0.45, empty: 0.15, busted: 0 };

/**
 * Move the skill rating after a run at difficulty d. Doing well on a job at or above your level
 * pushes you up fast; struggling pulls you down, harder when the job was below your level.
 * `spare` is turns left on the clock; finishing gold with room to spare means it was easy.
 */
export function nextSkill(skill: number, d: number, grade: RunGrade, spare = 0): number {
  const perf = PERF[grade] + (grade === 'gold' && spare >= 2 ? 0.15 : 0);
  const gap = d - skill;
  let delta = 1.1 * (perf - 0.6);
  if (delta > 0) delta *= gap >= 0 ? 1 + 0.35 * gap : Math.max(0.15, 1 + 0.5 * gap);
  else delta *= gap <= 0 ? 1 + 0.35 * -gap : Math.max(0.5, 1 - 0.25 * gap);
  delta = Math.max(-0.9, Math.min(1.1, delta));
  // An easy job can't rocket you past it: wins lift you at most to d + 1.2.
  const raw = delta > 0 ? Math.min(skill + delta, Math.max(skill, d + 1.2)) : skill + delta;
  return Math.round(Math.max(0, Math.min(MAX_SKILL, raw)) * 100) / 100;
}
export const MAX_SKILL = 10;

/** Three offers around the rating: a warm-up, one at your level and a stretch. */
const centre = (skill: number) => Math.max(1, Math.min(MAX_SKILL - 1, Math.round(skill)));
export function offerDiffs(skill: number): number[] {
  const b = centre(skill);
  return [b - 1, b, b + 1];
}
export function offerKind(c: Career, o: Offer): OfferKind {
  const b = centre(c.skill);
  return o.d < b ? 'warmup' : o.d > b ? 'stretch' : 'level';
}
export const KIND_NAME: Record<OfferKind, string> = { warmup: 'Warm-up', level: 'Your level', stretch: 'Stretch' };

/** Skill as a friendly label. */
export function skillName(skill: number) {
  return ['Learning the ropes', 'Getting the hang of it', 'Steady hands', 'Sharp', 'Pro', 'Seasoned pro', 'Expert', 'Elite', 'Master thief', 'Phantom', 'Untouchable'][Math.max(0, Math.min(10, Math.round(skill)))];
}

export type UpgradeId = 'fence' | 'workshop' | 'driver';
export interface UpgradeDef { id: UpgradeId; name: string; text: (lvl: number) => string; prices: number[] }
export const UPGRADES: UpgradeDef[] = [
  { id: 'fence', name: 'Fence', text: (l) => `+${l * 15}% on every career payout`, prices: [60_000, 150_000, 320_000] },
  { id: 'workshop', name: 'Workshop', text: (l) => `${2 + l} gear slots per job`, prices: [80_000, 220_000] },
  { id: 'driver', name: 'Getaway driver', text: (l) => `+${l} turn${l === 1 ? '' : 's'} on the clock in career jobs`, prices: [50_000, 140_000, 300_000] },
];
export const upgradeDef = (id: UpgradeId) => UPGRADES.find((u) => u.id === id)!;

export const REP_LEVELS = [0, 2, 5, 9, 14, 20, 28, 38, 50, 65];
export const REP_NAMES = ['Rookie', 'Pickpocket', 'Burglar', 'Safecracker', 'Crew boss', 'Fixer', 'Mastermind', 'Kingpin', 'Ghost', 'Legend'];

export function repLevel(rep: number) {
  let lvl = 0;
  for (let i = 0; i < REP_LEVELS.length; i++) if (rep >= REP_LEVELS[i]) lvl = i;
  const cur = REP_LEVELS[lvl], nxt = REP_LEVELS[lvl + 1] ?? cur;
  return { lvl, name: REP_NAMES[lvl], progress: nxt > cur ? (rep - cur) / (nxt - cur) : 1, toNext: Math.max(0, nxt - rep), max: lvl === REP_LEVELS.length - 1 };
}

/** Harder, richer contracts as reputation grows. */
export function offerTiers(rep: number): Tier[] {
  const l = repLevel(rep).lvl;
  if (l <= 1) return [1, 1, 2];
  if (l <= 3) return [1, 2, 2];
  if (l <= 5) return [2, 2, 3];
  return [2, 3, 3];
}

export function newCareer(): Career {
  const c: Career = { cash: 25_000, rep: 0, next: 1, offers: [], done: 0, gear: { smoke: 1 }, loadout: ['smoke'], upgrades: { fence: 0, workshop: 0, driver: 0 }, dailyPaid: {}, skill: 0, fails: {}, trend: [], sideDone: {} };
  return refillOffers(c);
}

/**
 * Keep three offers that match the current rating. Offers that drifted more than one step away
 * from the rating (because the player got better or struggled) are swapped for fresh ones.
 */
export function refillOffers(c: Career): Career {
  const want = offerDiffs(c.skill);
  const keep = c.offers.filter((o) => typeof o.d === 'number' && want.includes(o.d));
  const offers: Offer[] = [];
  let next = c.next;
  for (const d of want) {
    const k = keep.findIndex((o) => o.d === d);
    if (k >= 0) offers.push(keep.splice(k, 1)[0]);
    else { offers.push({ n: next, d }); next += 1; }
  }
  const open = new Set(offers.map((o) => o.n));
  const fails = Object.fromEntries(Object.entries(c.fails ?? {}).filter(([n]) => open.has(Number(n))));
  return { ...c, offers, next, fails };
}

export const slots = (c: Career) => 2 + c.upgrades.workshop;
export const extraTurns = (c: Career) => c.upgrades.driver;

export function careerKit(c: Career): Kit {
  const k: Kit = {};
  for (const g of c.loadout.slice(0, slots(c))) {
    const t = c.gear[g];
    if (t) k[g] = { charges: stat(g, t, 'charges'), tier: t };
  }
  return k;
}

export function payout(c: Career, take: number) {
  return Math.round(take * (1 + 0.15 * c.upgrades.fence));
}

export interface Settled { career: Career; paid: number; repGain: number; levelUp: boolean; skillFrom: number; skillTo: number }

/**
 * Apply a finished contract at difficulty d. Busted or empty runs pay nothing; the offer stays open
 * until the second failure, then it is swapped for an easier one.
 */
export function settleContract(c: Career, n: number, d: number, take: number, grade: RunGrade, spare = 0): Settled {
  const success = grade === 'gold' || grade === 'silver' || grade === 'bronze';
  const skillTo = nextSkill(c.skill, d, grade, spare);
  const trend = [...(c.trend ?? []), skillTo > c.skill ? 1 : skillTo < c.skill ? -1 : 0].slice(-6);
  if (!success) {
    const f = (c.fails?.[n] ?? 0) + 1;
    let next: Career = { ...c, skill: skillTo, trend, fails: { ...c.fails, [n]: f } };
    if (f >= 2) next = { ...next, offers: next.offers.filter((o) => o.n !== n) };
    return { career: refillOffers(next), paid: 0, repGain: 0, levelUp: false, skillFrom: c.skill, skillTo };
  }
  const paid = payout(c, take);
  const repGain = 1 + (grade === 'gold' ? 1 : 0) + (d >= 6 ? 1 : 0);
  const before = repLevel(c.rep).lvl;
  const next: Career = { ...c, skill: skillTo, trend, cash: c.cash + paid, rep: c.rep + repGain, done: c.done + 1, offers: c.offers.filter((o) => o.n !== n) };
  return { career: refillOffers(next), paid, repGain, levelUp: repLevel(next.rep).lvl > before, skillFrom: c.skill, skillTo };
}

/** Where a daily sits on the ladder, so a daily result can inform the rating. */
export const DAILY_D: Record<1 | 2 | 3, number> = { 1: 2, 2: 4, 3: 6 };

/** Half of a daily take goes into the career wallet, once per day. */
export function settleDaily(c: Career, dateKey: string, take: number, grade: RunGrade, tier: 1 | 2 | 3 = 2, spare = 0): Settled {
  if (c.dailyPaid[dateKey] !== undefined) return { career: c, paid: 0, repGain: 0, levelUp: false, skillFrom: c.skill, skillTo: c.skill };
  const success = grade === 'gold' || grade === 'silver' || grade === 'bronze';
  const paid = Math.round(take * 0.5);
  const repGain = success ? 1 : 0;
  const before = repLevel(c.rep).lvl;
  // A daily counts half as much as a contract toward the rating.
  const full = nextSkill(c.skill, DAILY_D[tier], grade, spare);
  const skillTo = Math.round((c.skill + (full - c.skill) * 0.5) * 100) / 100;
  const next = { ...c, skill: skillTo, cash: c.cash + paid, rep: c.rep + repGain, dailyPaid: { ...c.dailyPaid, [dateKey]: paid } };
  return { career: refillOffers(next), paid, repGain, levelUp: repLevel(next.rep).lvl > before, skillFrom: c.skill, skillTo };
}

export type Purchase = { kind: 'gear'; id: GearId } | { kind: 'upgrade'; id: UpgradeId };

export function priceOf(c: Career, p: Purchase): number | null {
  if (p.kind === 'gear') {
    const t = c.gear[p.id];
    if (!t) return gearDef(p.id).price;
    if (t >= 3) return null;
    return upgradePrice(p.id, (t + 1) as Tier);
  }
  const lvl = c.upgrades[p.id];
  return upgradeDef(p.id).prices[lvl] ?? null;
}

export function buy(c: Career, p: Purchase): Career | null {
  const price = priceOf(c, p);
  if (price === null || c.cash < price) return null;
  if (p.kind === 'gear') {
    const t = c.gear[p.id];
    const gear = { ...c.gear, [p.id]: (t ? t + 1 : 1) as Tier };
    const loadout = !t && c.loadout.length < slots(c) ? [...c.loadout, p.id] : c.loadout;
    return { ...c, cash: c.cash - price, gear, loadout };
  }
  return { ...c, cash: c.cash - price, upgrades: { ...c.upgrades, [p.id]: c.upgrades[p.id] + 1 } };
}

export function toggleLoadout(c: Career, g: GearId): Career {
  if (!c.gear[g]) return c;
  if (c.loadout.includes(g)) return { ...c, loadout: c.loadout.filter((x) => x !== g) };
  if (c.loadout.length >= slots(c)) return { ...c, loadout: [...c.loadout.slice(1), g] };
  return { ...c, loadout: [...c.loadout, g] };
}

export const ALL_GEAR = GEAR.map((g) => g.id);

/** Pay the day's side jobs into the wallet, once per date. */
export function settleSide(c: Career, dateKey: string, side: { done: string[]; paid: number }): Career {
  if (c.sideDone?.[dateKey]) return c;
  return { ...c, cash: c.cash + side.paid, sideDone: { ...(c.sideDone ?? {}), [dateKey]: { ids: side.done, paid: side.paid } } };
}
