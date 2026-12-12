import type { CrewId, GearId, Kit, Tier } from './types';

export interface GearDef {
  id: GearId;
  name: string;
  short: string;
  verb: string;
  /** Stats per Mk level (index 0 = Mk I). */
  range: [number, number, number];
  power: [number, number, number];
  charges: [number, number, number];
  price: number;           // unlock price; upgrades cost 1.5x and 3x
  target: 'tile' | 'guard' | 'security' | 'self' | 'vault';
  powerLabel: string;
}

export const GEAR: GearDef[] = [
  { id: 'smoke', name: 'Smoke grenade', short: 'Smoke', verb: 'threw smoke', range: [3, 4, 4], power: [3, 4, 5], charges: [1, 2, 2], price: 30_000, target: 'tile', powerLabel: 'turns of cover' },
  { id: 'laptop', name: 'Hacking laptop', short: 'Laptop', verb: 'hacked', range: [3, 4, 5], power: [4, 5, 7], charges: [1, 2, 3], price: 45_000, target: 'security', powerLabel: 'turns offline' },
  { id: 'tranq', name: 'Tranquilizer pistol', short: 'Tranq', verb: 'darted', range: [3, 4, 5], power: [4, 5, 6], charges: [1, 1, 2], price: 60_000, target: 'guard', powerLabel: 'turns asleep' },
  { id: 'drill', name: 'Thermal drill', short: 'Drill', verb: 'drilled the vault', range: [1, 1, 1], power: [2, 2, 3], charges: [1, 1, 2], price: 70_000, target: 'vault', powerLabel: 'vault progress' },
  { id: 'emp', name: 'EMP charge', short: 'EMP', verb: 'set off an EMP', range: [0, 0, 0], power: [2, 2, 3], charges: [1, 1, 1], price: 120_000, target: 'self', powerLabel: 'tile blast radius' },
];

export const gearDef = (id: GearId) => GEAR.find((g) => g.id === id)!;
export const stat = (id: GearId, tier: Tier, k: 'range' | 'power' | 'charges') => gearDef(id)[k][tier - 1];
export const upgradePrice = (id: GearId, toTier: Tier) => Math.round(gearDef(id).price * (toTier === 2 ? 1.5 : 3));

export const GEAR_TEXT: Record<GearId, (t: Tier) => string> = {
  smoke: (t) => `Throw up to ${stat('smoke', t, 'range')} tiles. A 3x3 cloud blocks all sight for ${stat('smoke', t, 'power')} turns.`,
  laptop: (t) => `Take a camera or laser within ${stat('laptop', t, 'range')} tiles offline for ${stat('laptop', t, 'power')} turns. With Nix it stays off.`,
  tranq: (t) => `Dart a guard you can see within ${stat('tranq', t, 'range')} tiles. Asleep and blind for ${stat('tranq', t, 'power')} turns.`,
  drill: (t) => `Stand on or next to the vault: +${stat('drill', t, 'power')} cracking progress in one turn.`,
  emp: (t) => `Kills every camera and laser within ${stat('emp', t, 'power')} tiles, for good.`,
};

export function kitOf(ids: GearId[], tier: Tier = 1): Kit {
  const k: Kit = {};
  for (const id of ids) k[id] = { charges: stat(id, tier, 'charges'), tier };
  return k;
}

export const useAction = (g: GearId, x: number, y: number) => `USE:${g}:${x},${y}` as const;
export function parseUse(a: string): { gear: GearId; x: number; y: number } | null {
  if (!a.startsWith('USE:')) return null;
  const [, gear, xy] = a.split(':');
  const [x, y] = xy.split(',').map(Number);
  return { gear: gear as GearId, x, y };
}
export const hackPermanent = (crew: CrewId) => crew === 'nix';
