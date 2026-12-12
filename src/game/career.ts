import type { GearId, Kit, Tier } from './types';
import { GEAR, stat, upgradePrice, gearDef } from './gear';

export interface Offer { n: number; tier: Tier }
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
  const c: Career = { cash: 25_000, rep: 0, next: 1, offers: [], done: 0, gear: { smoke: 1 }, loadout: ['smoke'], upgrades: { fence: 0, workshop: 0, driver: 0 }, dailyPaid: {} };
  return refillOffers(c);
}

export function refillOffers(c: Career): Career {
  const tiers = offerTiers(c.rep);
  const offers = c.offers.slice();
  let next = c.next;
  while (offers.length < 3) {
    offers.push({ n: next, tier: tiers[offers.length] ?? 1 });
    next += 1;
  }
  return { ...c, offers: offers.sort((a, b) => a.tier - b.tier), next };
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

/** Apply a finished contract. Busted or empty runs pay nothing and keep the offer. */
export function settleContract(c: Career, n: number, take: number, success: boolean, gold: boolean) {
  if (!success) return { career: c, paid: 0, repGain: 0, levelUp: false };
  const paid = payout(c, take);
  const repGain = 1 + (gold ? 1 : 0);
  const before = repLevel(c.rep).lvl;
  const next: Career = { ...c, cash: c.cash + paid, rep: c.rep + repGain, done: c.done + 1, offers: c.offers.filter((o) => o.n !== n) };
  return { career: refillOffers(next), paid, repGain, levelUp: repLevel(next.rep).lvl > before };
}

/** Half of a daily take goes into the career wallet, once per day. */
export function settleDaily(c: Career, dateKey: string, take: number, success: boolean) {
  if (c.dailyPaid[dateKey] !== undefined) return { career: c, paid: 0, repGain: 0, levelUp: false };
  const paid = Math.round(take * 0.5);
  const repGain = success ? 1 : 0;
  const before = repLevel(c.rep).lvl;
  const next = { ...c, cash: c.cash + paid, rep: c.rep + repGain, dailyPaid: { ...c.dailyPaid, [dateKey]: paid } };
  return { career: refillOffers(next), paid, repGain, levelUp: repLevel(next.rep).lvl > before };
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
