import type { Camera, Dir, Furniture, FurnitureKind, GearId, Guard, Laser, Level, Pt, Room } from './types';
import { DIRS, DIR_LIST, add, bfs, eq, key } from './geometry';
import { hashStr, mulberry32, pick, randInt, shuffle, type Rng } from './rng';
import { simulate } from './sim';
import { solveSingle } from './solver';
import { parseKey } from './daily';

export const W = 9;
export const H = 12;

const PLACES = ['Marlin Bay', 'Coral Street', 'Pelican Point', 'Harbor', 'Mangrove', 'Sunset Row', 'Key Largo Lane', 'Flamingo', 'Bayfront', 'Palmetto', 'Tarpon Wharf', 'Driftwood', 'Seagrape', 'Conch Island'];
const KINDS = ['Casino', 'Pawn', 'Customs Office', 'Marina', 'Jewelers', 'Savings & Loan', 'Hotel', 'Auction House', 'Yacht Club', 'Nightclub', 'Records Office', 'Art Gallery'];
const BIG_KINDS = ['Casino', 'Federal Reserve Annex', 'Diamond Exchange', 'Private Bank', 'Yacht Club', 'Art Gallery'];
const DISTRICTS = ['Salt Keys', 'Old Port', 'Neon Strip', 'Mangrove Flats', 'Coral Heights', 'The Docks'];
const ROOM_NAMES = ['LOBBY', 'BAR', 'LOUNGE', 'STAFF', 'STOCK', 'HALL', 'SECURITY', 'KITCHEN', 'ARCHIVE'];
const FURNITURE: Record<string, FurnitureKind[]> = {
  LOBBY: ['sofa', 'plant', 'slots', 'table'], BAR: ['bar', 'table', 'slots', 'plant'], LOUNGE: ['sofa', 'table', 'plant'],
  STAFF: ['table', 'shelf', 'plant'], STOCK: ['shelf', 'boxes', 'pallet'], HALL: ['plant', 'table', 'sofa'],
  SECURITY: ['monitors', 'desk', 'shelf'], KITCHEN: ['counter', 'table', 'shelf'], ARCHIVE: ['shelf', 'boxes'],
  OFFICE: ['desk', 'shelf', 'plant'], LOADING: ['pallet', 'boxes'], VAULT: ['boxes', 'shelf'],
};

/** Mon/Tue easy, Wed/Thu/Sun standard, Fri/Sat Big Score. */
export function tierFor(dateKey: string): 1 | 2 | 3 {
  const d = parseKey(dateKey).getDay();
  return d === 1 || d === 2 ? 1 : d === 5 || d === 6 ? 3 : 2;
}

interface Rect { x0: number; y0: number; x1: number; y1: number }
const rw = (r: Rect) => r.x1 - r.x0 + 1;
const rh = (r: Rect) => r.y1 - r.y0 + 1;
const inRect = (r: Rect, p: Pt) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
const rectTiles = (r: Rect) => { const o: Pt[] = []; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) o.push({ x, y }); return o; };
const OPP: Record<Dir, Dir> = { N: 'S', S: 'N', E: 'W', W: 'E' };

function borderTiles(r: Rect): { tile: Pt; outward: Dir }[] {
  const o: { tile: Pt; outward: Dir }[] = [];
  if (r.x0 === 1) for (let y = r.y0; y <= r.y1; y++) o.push({ tile: { x: 0, y }, outward: 'W' });
  if (r.x1 === W - 2) for (let y = r.y0; y <= r.y1; y++) o.push({ tile: { x: W - 1, y }, outward: 'E' });
  if (r.y0 === 1) for (let x = r.x0; x <= r.x1; x++) o.push({ tile: { x, y: 0 }, outward: 'N' });
  if (r.y1 === H - 2) for (let x = r.x0; x <= r.x1; x++) o.push({ tile: { x, y: H - 1 }, outward: 'S' });
  return o;
}

function loopRoute(r: Rect): Pt[] {
  const o: Pt[] = [];
  for (let x = r.x0; x <= r.x1; x++) o.push({ x, y: r.y0 });
  for (let y = r.y0 + 1; y <= r.y1; y++) o.push({ x: r.x1, y });
  for (let x = r.x1 - 1; x >= r.x0; x--) o.push({ x, y: r.y1 });
  for (let y = r.y1 - 1; y > r.y0; y--) o.push({ x: r.x0, y });
  return o;
}

function lineRoute(a: Pt, b: Pt): Pt[] {
  const fwd: Pt[] = [];
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  for (let p = { ...a }; ; p = { x: p.x + dx, y: p.y + dy }) { fwd.push(p); if (eq(p, b)) break; }
  return [...fwd, ...fwd.slice(1, -1).reverse()];
}

/** Difficulty profile for adaptive career jobs (d = 0 very easy ... 10 brutal). Dailies don't use it. */
export interface Spec {
  d: number;
  guards: [number, number];
  cams: [number, number];
  sweep: number;
  lasers: [number, number];
  slack: number;
  parMax: number;
  bag: number;
}
export const MAX_D = 10;
const LADDER: Omit<Spec, 'd'>[] = [
  { guards: [1, 1], cams: [0, 0], sweep: 0, lasers: [0, 0], slack: 5, parMax: 14, bag: 20_000 },
  { guards: [1, 1], cams: [1, 1], sweep: 0, lasers: [0, 0], slack: 4, parMax: 15, bag: 25_000 },
  { guards: [1, 2], cams: [1, 1], sweep: 0.2, lasers: [0, 0], slack: 3, parMax: 16, bag: 30_000 },
  { guards: [2, 2], cams: [1, 1], sweep: 0.4, lasers: [0, 0], slack: 3, parMax: 17, bag: 35_000 },
  { guards: [2, 2], cams: [1, 2], sweep: 0.6, lasers: [0, 0], slack: 2, parMax: 17, bag: 40_000 },
  { guards: [2, 2], cams: [2, 2], sweep: 0.7, lasers: [0, 0], slack: 2, parMax: 17, bag: 45_000 },
  { guards: [2, 3], cams: [2, 2], sweep: 0.8, lasers: [1, 1], slack: 2, parMax: 17, bag: 50_000 },
  { guards: [3, 3], cams: [2, 2], sweep: 0.8, lasers: [1, 1], slack: 2, parMax: 17, bag: 55_000 },
  { guards: [3, 3], cams: [2, 2], sweep: 0.9, lasers: [1, 2], slack: 1, parMax: 17, bag: 60_000 },
  { guards: [3, 3], cams: [2, 2], sweep: 1, lasers: [2, 2], slack: 1, parMax: 17, bag: 70_000 },
  { guards: [3, 3], cams: [2, 2], sweep: 1, lasers: [2, 2], slack: 0, parMax: 17, bag: 80_000 },
];
export function specFor(d: number): Spec {
  const i = Math.max(0, Math.min(MAX_D, Math.round(d)));
  return { d: i, ...LADDER[i] };
}
export const tierOfD = (d: number): 1 | 2 | 3 => (d < 3 ? 1 : d < 6 ? 2 : 3);

export const REJECT: Record<string, number> = {};
const rej = (r: string) => { REJECT[r] = (REJECT[r] ?? 0) + 1; return null; };

function tryBuild(rng: Rng, dateKey: string, number: number, tier: 1 | 2 | 3, spec?: Spec): Level | null {
  const walls: boolean[][] = Array.from({ length: H }, () => Array(W).fill(true));
  const solid: boolean[][] = walls; // same grid until furniture goes in
  const leaves: Rect[] = [];
  const doors: Pt[] = [];
  const base = { w: W, h: H, walls, solid } as unknown as Level;

  const split = (r: Rect, depth: number): boolean => {
    const canV = rw(r) >= 7, canH = rh(r) >= 7;
    if (depth >= 3 || (!canV && !canH) || (depth >= 2 && rng() < 0.3)) {
      for (const p of rectTiles(r)) walls[p.y][p.x] = false;
      leaves.push(r);
      return true;
    }
    const vertical = canV && (!canH || rw(r) > rh(r) || (rw(r) === rh(r) && rng() < 0.5));
    if (vertical) {
      const p = randInt(rng, r.x0 + 3, r.x1 - 3);
      if (!split({ ...r, x1: p - 1 }, depth + 1) || !split({ ...r, x0: p + 1 }, depth + 1)) return false;
      const ok = shuffle(rng, rectTiles({ x0: p, x1: p, y0: r.y0, y1: r.y1 })).filter((d) => !walls[d.y][d.x - 1] && !walls[d.y][d.x + 1]);
      if (!ok.length) return false;
      const n = rng() < 0.35 && ok.length > 2 ? 2 : 1;
      for (const d of ok.slice(0, n)) { walls[d.y][d.x] = false; doors.push(d); }
    } else {
      const p = randInt(rng, r.y0 + 3, r.y1 - 3);
      if (!split({ ...r, y1: p - 1 }, depth + 1) || !split({ ...r, y0: p + 1 }, depth + 1)) return false;
      const ok = shuffle(rng, rectTiles({ x0: r.x0, x1: r.x1, y0: p, y1: p })).filter((d) => !walls[d.y - 1][d.x] && !walls[d.y + 1][d.x]);
      if (!ok.length) return false;
      const n = rng() < 0.35 && ok.length > 2 ? 2 : 1;
      for (const d of ok.slice(0, n)) { walls[d.y][d.x] = false; doors.push(d); }
    }
    return true;
  };
  if (!split({ x0: 1, y0: 1, x1: W - 2, y1: H - 2 }, 0)) return rej('split');
  if (leaves.length < 3) return rej('rooms');

  const roomOf = (p: Pt) => leaves.findIndex((r) => inRect(r, p));
  const entryRoomIdx = randInt(rng, 0, leaves.length - 1);
  const entryOpts = borderTiles(leaves[entryRoomIdx]);
  if (!entryOpts.length) return rej('entry');
  const entryPick = pick(rng, entryOpts);
  const entry = entryPick.tile;
  walls[entry.y][entry.x] = false;
  const entryInside = add(entry, DIRS[OPP[entryPick.outward]]);

  // Vault about 8 steps in; the getaway van waits a few steps past it.
  const dist = bfs(base, entry);
  const target = randInt(rng, 7, 9);
  const vaultOpts = leaves.flatMap((r, i) => (i === entryRoomIdx ? [] : rectTiles(r)))
    .filter((p) => Math.abs((dist.get(key(p)) ?? 99) - target) <= 1);
  if (!vaultOpts.length) return rej('vaultpos');
  const vault = pick(rng, vaultOpts);
  const vaultRoomIdx = roomOf(vault);
  const vDist = bfs(base, vault);
  const exitOpts = leaves.flatMap((r, i) => (i === entryRoomIdx ? [] : borderTiles(r).map((b) => ({ ...b, room: i }))))
    .filter((b) => {
      const d = vDist.get(key(add(b.tile, DIRS[OPP[b.outward]]))) ?? 99;
      return d >= 2 && d <= 5 && Math.abs(b.tile.x - entry.x) + Math.abs(b.tile.y - entry.y) > 4;
    });
  if (!exitOpts.length) return rej('exit');
  const exitPick = pick(rng, exitOpts);
  const exit = exitPick.tile;
  const exitRoomIdx = exitPick.room;
  walls[exit.y][exit.x] = false;
  const exitInside = add(exit, DIRS[OPP[exitPick.outward]]);

  const ledgerRooms = leaves.map((_, i) => i).filter((i) => i !== vaultRoomIdx && i !== entryRoomIdx);
  const ledgerRoomIdx = ledgerRooms.length ? pick(rng, ledgerRooms) : -1;
  const doorSet = new Set(doors.map(key));
  const nearDoor = (p: Pt) => doorSet.has(key(p)) || DIR_LIST.some((d) => doorSet.has(key(add(p, DIRS[d]))));

  // Labels first: furniture depends on what the room is.
  const names = shuffle(rng, ROOM_NAMES);
  const rooms: Room[] = leaves.map((r, i) => ({
    ...r,
    label: i === vaultRoomIdx ? 'VAULT' : i === ledgerRoomIdx ? 'OFFICE' : i === exitRoomIdx ? 'LOADING' : names.pop()!,
  }));

  // Guards patrol inside rooms other than the entry room.
  const guards: Guard[] = [];
  const guardRooms = shuffle(rng, leaves.map((_, i) => i).filter((i) => i !== entryRoomIdx));
  const want = spec ? randInt(rng, spec.guards[0], spec.guards[1]) : tier === 1 ? 1 + (rng() < 0.5 ? 1 : 0) : tier === 2 ? 2 : 2 + (rng() < 0.6 ? 1 : 0);
  const nGuards = Math.min(guardRooms.length, want);
  for (let gi = 0; gi < nGuards; gi++) {
    const r = leaves[guardRooms[gi]];
    let route: Pt[];
    if (rw(r) >= 3 && rh(r) >= 3 && rng() < 0.55) {
      const inset = rw(r) >= 5 && rh(r) >= 5 && rng() < 0.5 ? 1 : 0;
      route = loopRoute({ x0: r.x0 + inset, y0: r.y0 + inset, x1: r.x1 - inset, y1: r.y1 - inset });
    } else if (rh(r) >= rw(r)) {
      const x = randInt(rng, r.x0, r.x1);
      route = lineRoute({ x, y: r.y0 }, { x, y: r.y1 });
    } else {
      const y = randInt(rng, r.y0, r.y1);
      route = lineRoute({ x: r.x0, y }, { x: r.x1, y });
    }
    if (rng() < 0.5) route = route.reverse();
    const off = randInt(rng, 0, route.length - 1);
    route = [...route.slice(off), ...route.slice(0, off)];
    if (route.some((p) => eq(p, vault))) return rej('guardvault');
    guards.push({ id: `g${gi}`, route });
  }
  const guardTiles = new Set(guards.flatMap((g) => g.route.map(key)));

  let ledger: Pt | null = null;
  if (ledgerRoomIdx >= 0) {
    const opts = rectTiles(leaves[ledgerRoomIdx]).filter((p) => !guardTiles.has(key(p)) && !nearDoor(p));
    if (opts.length) ledger = pick(rng, opts);
  }

  const reserved = new Set([entry, exit, vault, entryInside, exitInside, ...(ledger ? [ledger] : [])].map(key));
  const specials = [entry, exit, vault, ...(ledger ? [ledger] : [])];
  const solidGrid = walls.map((row) => row.slice());
  const blockedNow = () => { const s = new Set<string>(); solidGrid.forEach((row, y) => row.forEach((b, x) => { if (b && !walls[y][x]) s.add(`${x},${y}`); })); return s; };
  const connected = (extra: Set<string>) => {
    const d = bfs(base, entry, new Set([...blockedNow(), ...extra]));
    return specials.every((p) => d.has(key(p)));
  };
  const free = (p: Pt) => !walls[p.y][p.x] && !solidGrid[p.y][p.x] && !guardTiles.has(key(p)) && !reserved.has(key(p)) && !nearDoor(p);

  // Cameras sit in a room corner and look into the room. From tier 2 they sweep.
  const cameras: Camera[] = [];
  const nCams = spec ? randInt(rng, spec.cams[0], spec.cams[1]) : tier === 1 ? (rng() < 0.5 ? 1 : 0) : tier === 2 ? 1 + (rng() < 0.5 ? 1 : 0) : 2;
  for (const ri of shuffle(rng, leaves.map((_, i) => i).filter((i) => i !== entryRoomIdx))) {
    if (cameras.length >= nCams) break;
    const r = leaves[ri];
    if (rw(r) < 3 || rh(r) < 3) continue;
    const corners: { p: Pt; dirs: Dir[] }[] = [
      { p: { x: r.x0, y: r.y0 }, dirs: ['S', 'E'] }, { p: { x: r.x1, y: r.y0 }, dirs: ['S', 'W'] },
      { p: { x: r.x0, y: r.y1 }, dirs: ['N', 'E'] }, { p: { x: r.x1, y: r.y1 }, dirs: ['N', 'W'] },
    ];
    const c = shuffle(rng, corners).find((k) => free(k.p) && !cameras.some((x) => eq(x.pos, k.p)));
    if (!c) continue;
    // Wall-mounted: the floor under it stays walkable, so keep furniture off it.
    reserved.add(key(c.p));
    const sweep = spec ? spec.sweep > 0 && rng() < spec.sweep : tier >= 2 && rng() < 0.7;
    cameras.push({ id: `c${cameras.length}`, pos: c.p, inward: c.dirs as [Dir, Dir], dirs: sweep ? (rng() < 0.5 ? c.dirs : [c.dirs[1], c.dirs[0]]) : [pick(rng, c.dirs)] });
  }

  // Furniture: cover to hide behind, obstacles to route around.
  const furniture: Furniture[] = [];
  const nFurn = randInt(rng, 7, 11);
  const perRoom = new Map<number, number>();
  for (let tries = 0; tries < 160 && furniture.length < nFurn; tries++) {
    // fill rooms evenly: prefer the room with the least furniture so far
    const order = leaves.map((_, i) => i).sort((a, b) => (perRoom.get(a) ?? 0) - (perRoom.get(b) ?? 0) || rng() - 0.5);
    const ri = tries % 3 === 0 ? randInt(rng, 0, leaves.length - 1) : order[0];
    const r = leaves[ri];
    const p = pick(rng, rectTiles(r));
    if (!free(p)) continue;
    if (!connected(new Set([key(p)]))) continue;
    solidGrid[p.y][p.x] = true;
    furniture.push({ pos: p, kind: pick(rng, FURNITURE[rooms[ri].label] ?? ['table']), rot: pick(rng, DIR_LIST) });
    perRoom.set(ri, (perRoom.get(ri) ?? 0) + 1);
  }

  // Crates: sometimes one blocks a redundant door (a shortcut for Tomas), sometimes one sits as cover.
  const crates: Pt[] = [];
  for (const d of shuffle(rng, doors)) {
    if (rng() < 0.55 && !guardTiles.has(key(d)) && connected(new Set([key(d)]))) { crates.push(d); break; }
  }
  if (rng() < 0.5) {
    const opts = leaves.flatMap(rectTiles).filter(free);
    const c = opts.length ? pick(rng, opts) : null;
    if (c && connected(new Set([...crates.map(key), key(c)]))) crates.push(c);
  }
  if (!connected(new Set(crates.map(key)))) return rej('conn');

  // Laser gates across doorways on Big Score days.
  const lasers: Laser[] = [];
  const wantLasers = spec ? spec.lasers[1] > 0 : tier === 3;
  if (wantLasers) {
    const nL = spec ? randInt(rng, spec.lasers[0], spec.lasers[1]) : 1 + (rng() < 0.55 ? 1 : 0);
    for (const d of shuffle(rng, doors)) {
      if (lasers.length >= nL) break;
      if (crates.some((c) => eq(c, d))) continue;
      // The beam runs between the two wall tiles that frame the doorway.
      const wallAt = (x: number, y: number) => walls[y]?.[x] === true;
      const upDown = wallAt(d.x, d.y - 1) && wallAt(d.x, d.y + 1) && !wallAt(d.x - 1, d.y) && !wallAt(d.x + 1, d.y);
      const leftRight = wallAt(d.x - 1, d.y) && wallAt(d.x + 1, d.y) && !wallAt(d.x, d.y - 1) && !wallAt(d.x, d.y + 1);
      if (!upDown && !leftRight) continue;
      const a = upDown ? { x: d.x, y: d.y - 1 } : { x: d.x - 1, y: d.y };
      const b = upDown ? { x: d.x, y: d.y + 1 } : { x: d.x + 1, y: d.y };
      const on = randInt(rng, 2, 3), off = randInt(rng, 2, 3);
      lasers.push({ id: `l${lasers.length}`, a, b, tiles: [d], on, off, phase: randInt(rng, 0, on + off - 1) });
    }
  }

  const draft: Level = {
    number, dateKey, tier,
    name: `${pick(rng, PLACES)} ${pick(rng, tier === 3 ? BIG_KINDS : KINDS)}`,
    district: pick(rng, DISTRICTS),
    w: W, h: H, walls, solid: solidGrid, rooms, doors, entry, exit, vault, ledger, crates, guards, cameras, lasers, furniture,
    bags: 3,
    bagValue: spec ? spec.bag : tier === 1 ? 30_000 : tier === 2 ? 40_000 : 60_000,
    ledgerValue: spec ? spec.bag / 2 : tier === 1 ? 15_000 : tier === 2 ? 20_000 : 30_000,
    turns: 0, par: 0, difficulty: 1,
    kit: dailyKit(rng, tier, lasers.length > 0, cameras.length > 0),
  };

  // Must be solvable unseen by one plain crew member, and the naive route must fail (security matters).
  const sol = solveSingle(draft, 26);
  if (!sol) return rej('unsolvable');
  if (sol.length < 10) return rej('short');
  if (sol.length > (spec ? spec.parMax : 17)) return rej('long');
  if (spec && spec.lasers[0] > lasers.length) return rej('lasers');
  if (spec && spec.cams[0] > cameras.length) return rej('cams');
  const naive = solveSingle(draft, 26, true);
  if (!naive) return rej('naive');
  draft.turns = sol.length + (spec ? spec.slack : 2);
  if (simulate(draft, ['ray'], { ray: naive }).outcome === 'clean') return rej('trivial');
  draft.par = sol.length;
  const detour = sol.length - naive.length;
  draft.difficulty = spec ? Math.max(1, Math.min(5, Math.ceil((spec.d + 1) / 2.2))) : Math.max(1, Math.min(5, tier + (guards.length >= 3 ? 1 : 0) + (detour >= 3 ? 1 : 0) - 1 + (tier === 3 ? 1 : 0)));
  return draft;
}

/** Three items, the same for every player on that day. Security on the map shapes the pick. */
function dailyKit(rng: Rng, tier: 1 | 2 | 3, lasers: boolean, cams: boolean): GearId[] {
  const pool: GearId[] = ['smoke', 'tranq', 'drill', ...(cams || lasers ? (['laptop'] as GearId[]) : []), ...(tier === 3 ? (['emp'] as GearId[]) : [])];
  const must: GearId[] = lasers ? [rng() < 0.5 ? 'laptop' : 'emp'] : [];
  const rest = shuffle(rng, pool.filter((g) => !must.includes(g)));
  return [...must, ...rest].slice(0, 3);
}

const cache = new Map<string, Level>();

/** Any seeded job: daily (seed = date) or a career contract (seed = contract id). */
export function buildLevel(seedKey: string, number: number, tier: 1 | 2 | 3, dateKey: string, spec?: Spec): Level {
  const hit = cache.get(seedKey);
  if (hit) return hit;
  for (let attempt = 0; attempt < 4000; attempt++) {
    const lvl = tryBuild(mulberry32(hashStr(`daily-heist:v4:${seedKey}:${attempt}`)), dateKey, number, tier, spec);
    if (lvl) { cache.set(seedKey, lvl); return lvl; }
  }
  throw new Error(`No valid heist for ${seedKey}`);
}

export function levelFor(dateKey: string, number: number): Level {
  return buildLevel(dateKey, number, tierFor(dateKey), dateKey);
}

/** Career contract n: its own seed, tier from the player's reputation. */
export function contractLevel(n: number, tier: 1 | 2 | 3): Level {
  return buildLevel(`contract:${n}:t${tier}`, n, tier, `contract-${n}-t${tier}`);
}

/** Adaptive career job n at difficulty d (0..10). Key `contract-N-dD`. */
export function adaptiveLevel(n: number, d: number): Level {
  const spec = specFor(d);
  return buildLevel(`contract:${n}:d${spec.d}`, n, tierOfD(spec.d), `contract-${n}-d${spec.d}`, spec);
}
