import type { Action, CrewId, Dir, Frame, GameEvent, Kit, Level, Pt, SimResult, SimState, Outcome } from './types';
import { DIRS, add, camDir, cameraView, chebyshev, clearLine, eq, guardFacing, guardPos, isSolid, key, laserOn, manhattan, visionTiles } from './geometry';
import { gearDef, hackPermanent, kitOf, parseUse, stat } from './gear';
import { crewDef } from './crew';

export const GUARD_RANGE = 3;
export const CAMERA_RANGE = 4;
export const HEAT_LIMIT = 3;
export const HEAT_PENALTY = 10_000;
export const VAULT_TURNS = 3;

export type Plans = Partial<Record<CrewId, Action[]>>;

export function budgetFor(level: Level, crew: CrewId[]) {
  return level.turns + (crew.includes('ray') ? 2 : 0);
}

export const kitFor = (level: Level, kit?: Kit): Kit => kit ?? kitOf(level.kit ?? [], 1);

export function initialState(level: Level, crew: CrewId[], kit?: Kit): SimState {
  const k = kitFor(level, kit);
  return {
    turn: 0,
    crew: crew.map((id) => ({ id, pos: { ...level.entry }, carrying: null })),
    guards: level.guards.map(() => ({ idx: 0, stall: 0 })),
    camerasOff: level.cameras.map(() => false),
    lasersOff: level.lasers.map(() => false),
    camOffUntil: level.cameras.map(() => 0),
    laserOffUntil: level.lasers.map(() => 0),
    smoke: [],
    kit: Object.fromEntries(Object.entries(k).map(([g, v]) => [g, v!.charges])),
    crates: level.crates.map((c) => ({ ...c })),
    vaultProgress: 0,
    vaultOpen: false,
    bagsLeft: level.bags,
    ledgerTaken: false,
    securedBags: 0,
    securedLedger: false,
    heat: 0,
    busted: false,
    stallUsed: false,
  };
}

const clone = (s: SimState): SimState => JSON.parse(JSON.stringify(s));
const safeTile = (level: Level, p: Pt) => eq(p, level.entry) || eq(p, level.exit);

/** Every tile watched this turn, for drawing cones. */
export function smokeTiles(s: SimState): Set<string> {
  const out = new Set<string>();
  for (const c of s.smoke ?? []) if (s.turn < c.until) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.add(`${c.x + dx},${c.y + dy}`);
  return out;
}

export function watchedTiles(level: Level, s: SimState, crew: CrewId[]) {
  const crates = new Set([...s.crates.map(key), ...smokeTiles(s)]);
  const guardRange = GUARD_RANGE - (crew.includes('june') ? 1 : 0);
  const guards = level.guards.map((g, i) => {
    const gs = s.guards[i];
    const pos = guardPos(g, gs.idx);
    const dir = guardFacing(g, gs.idx);
    return { pos, dir, stalled: gs.stall > 0, tiles: gs.stall > 0 ? [] : visionTiles(level, crates, pos, dir, guardRange) };
  });
  const cameras = level.cameras.map((c, i) => {
    const dir = camDir(c, s.turn);
    const hacked = s.turn < (s.camOffUntil?.[i] ?? 0);
    const off = s.camerasOff[i] || hacked;
    return { pos: c.pos, dir, off, hacked, until: s.camOffUntil?.[i] ?? 0, tiles: off ? [] : cameraView(level, crates, c, dir, CAMERA_RANGE) };
  });
  const lasers = level.lasers.map((l, i) => {
    const hacked = s.turn < (s.laserOffUntil?.[i] ?? 0);
    return { on: !s.lasersOff[i] && !hacked && laserOn(l, s.turn), off: s.lasersOff[i] || hacked, hacked };
  });
  return { guards, cameras, lasers };
}

export function step(level: Level, crew: CrewId[], prev: SimState, actions: Action[], noDetect = false, kit?: Kit): { state: SimState; events: GameEvent[]; hot: boolean } {
  const s = clone(prev);
  s.turn += 1;
  const ev: GameEvent[] = [];
  const name = (id: CrewId) => crewDef(id).name;

  const K = kitFor(level, kit);
  // 1. Crew act, in roster order: move, wait or use gear.
  s.crew.forEach((c, i) => {
    const a = actions[i] ?? 'WAIT';
    if (a === 'WAIT') return;
    const use = parseUse(a);
    if (use) { useGear(level, s, K, c, use, ev); return; }
    const dir = a as Dir;
    const target = add(c.pos, DIRS[dir]);
    if (isSolid(level, target)) { ev.push({ type: 'blocked', crew: c.id, text: `${name(c.id)} hit a wall`, at: c.pos }); return; }
    const ci = s.crates.findIndex((k) => eq(k, target));
    if (ci >= 0) {
      const beyond = add(target, DIRS[dir]);
      const free = !isSolid(level, beyond) && !s.crates.some((k) => eq(k, beyond)) && !safeTile(level, beyond);
      if (c.id === 'tomas' && free) {
        s.crates[ci] = beyond;
        c.pos = target;
        ev.push({ type: 'push', crew: c.id, text: 'Tomas shoved a crate', at: target });
      } else {
        ev.push({ type: 'blocked', crew: c.id, text: `${name(c.id)} can't move the crate`, at: c.pos });
      }
      return;
    }
    c.pos = target;
  });

  // 2. Guards walk their loops. Stalled or sleeping guards stay put.
  s.guards.forEach((g) => { if (g.stall > 0) { g.stall -= 1; if (g.stall === 0) g.asleep = false; } else g.idx += 1; });

  // 3. Interactions.
  for (const c of s.crew) {
    if (c.id === 'nix') {
      level.cameras.forEach((cam, i) => {
        if (!s.camerasOff[i] && chebyshev(cam.pos, c.pos) <= 1) {
          s.camerasOff[i] = true;
          ev.push({ type: 'cameraKilled', crew: c.id, text: 'Nix killed a camera', at: cam.pos });
        }
      });
      level.lasers.forEach((l, i) => {
        if (!s.lasersOff[i] && [l.a, l.b, ...l.tiles].some((t) => chebyshev(t, c.pos) <= 1)) {
          s.lasersOff[i] = true;
          ev.push({ type: 'laserKilled', crew: c.id, text: 'Nix cut a laser grid', at: c.pos });
        }
      });
    }
    if (c.id === 'vic' && !s.stallUsed) {
      const gi = level.guards.findIndex((g, i) => s.guards[i].stall === 0 && manhattan(guardPos(g, s.guards[i].idx), c.pos) === 1);
      if (gi >= 0) {
        s.guards[gi].stall = 2;
        s.stallUsed = true;
        ev.push({ type: 'stall', crew: c.id, text: 'Vic is chatting up a guard', at: c.pos });
      }
    }
    if (eq(c.pos, level.vault)) {
      if (!s.vaultOpen) {
        s.vaultProgress = Math.min(VAULT_TURNS, s.vaultProgress + (c.id === 'dolores' ? VAULT_TURNS : 1));
        if (s.vaultProgress >= VAULT_TURNS) { s.vaultOpen = true; ev.push({ type: 'vaultOpen', crew: c.id, text: 'Vault open', at: c.pos }); }
        else ev.push({ type: 'vaultProgress', crew: c.id, text: `Vault ${s.vaultProgress}/${VAULT_TURNS}`, at: c.pos });
      }
      if (s.vaultOpen && !c.carrying && s.bagsLeft > 0) {
        s.bagsLeft -= 1;
        c.carrying = 'bag';
        ev.push({ type: 'grab', crew: c.id, text: `${name(c.id)} grabbed a bag`, at: c.pos });
      }
    }
    if (level.ledger && eq(c.pos, level.ledger) && !s.ledgerTaken) {
      s.ledgerTaken = true;
      c.ledger = true;
      ev.push({ type: 'grab', crew: c.id, text: `${name(c.id)} pocketed the ledger`, at: c.pos });
    }
    if (eq(c.pos, level.exit) && (c.carrying || c.ledger)) {
      const what = [c.carrying ? 'a bag' : '', c.ledger ? 'the ledger' : ''].filter(Boolean).join(' and ');
      if (c.carrying) s.securedBags += 1;
      if (c.ledger) s.securedLedger = true;
      ev.push({ type: 'secure', crew: c.id, text: `${name(c.id)} loaded ${what} into the van`, at: c.pos });
      c.carrying = null;
      c.ledger = false;
    }
  }

  // 4. Detection.
  let hot = false;
  if (noDetect) return { state: s, events: ev, hot };
  const w = watchedTiles(level, s, crew);
  for (const c of s.crew) {
    if (safeTile(level, c.pos)) continue;
    const li = level.lasers.findIndex((l, i) => w.lasers[i].on && l.tiles.some((t) => eq(t, c.pos)));
    if (li >= 0) {
      s.busted = true;
      ev.push({ type: 'laser', crew: c.id, text: `${name(c.id)} tripped a laser`, at: c.pos });
      break;
    }
    if (w.guards.some((g) => g.tiles.some((t) => eq(t, c.pos)))) {
      s.busted = true;
      ev.push({ type: 'spotted', crew: c.id, text: `${name(c.id)} walked into a guard's view`, at: c.pos });
      break;
    }
  }
  if (!s.busted) {
    w.cameras.forEach((cam) => {
      const seen = s.crew.find((c) => !safeTile(level, c.pos) && cam.tiles.some((t) => eq(t, c.pos)));
      if (seen) {
        s.heat += 1;
        hot = true;
        ev.push({ type: 'camera', crew: seen.id, text: `Camera caught ${name(seen.id)}. Heat ${s.heat}`, at: seen.pos });
      }
    });
    if (s.heat >= HEAT_LIMIT) {
      s.busted = true;
      ev.push({ type: 'alarm', text: 'Too much heat. Alarm' });
    }
  }
  if (s.busted) hot = true;
  return { state: s, events: ev, hot };
}

export function planLength(plans: Plans, crew: CrewId[]) {
  return Math.max(0, ...crew.map((id) => plans[id]?.length ?? 0));
}

export function simulate(level: Level, crew: CrewId[], plans: Plans, opts: { untilTurn?: number; noDetect?: boolean; kit?: Kit; extraTurns?: number } = {}): SimResult {
  const { untilTurn, noDetect = false } = opts;
  const budget = budgetFor(level, crew) + (opts.extraTurns ?? 0);
  const T = Math.min(budget, untilTurn ?? Math.max(1, planLength(plans, crew)));
  let state = initialState(level, crew, opts.kit);
  const frames: Frame[] = [{ turn: 0, state, events: [], hot: false }];
  let bustedTurn: number | null = null;
  let bustedReason: string | null = null;
  for (let t = 1; t <= T; t++) {
    const actions = crew.map((id) => plans[id]?.[t - 1] ?? 'WAIT');
    const r = step(level, crew, state, actions, noDetect, opts.kit);
    state = r.state;
    frames.push({ turn: t, state, events: r.events, hot: r.hot });
    if (state.busted) {
      bustedTurn = t;
      const e = r.events.find((x) => x.type === 'spotted' || x.type === 'alarm' || x.type === 'laser');
      bustedReason = e ? `Turn ${t}: ${e.text}` : `Turn ${t}`;
      break;
    }
  }
  const secured = state.securedBags * level.bagValue + (state.securedLedger ? level.ledgerValue : 0);
  let outcome: Outcome;
  let take: number;
  if (state.busted) { outcome = 'busted'; take = secured; }
  else if (secured === 0) { outcome = 'empty'; take = 0; }
  else { take = Math.max(0, secured - state.heat * HEAT_PENALTY); outcome = state.heat > 0 ? 'hot' : 'clean'; }
  const used = frames.length - 1;
  const squares = Array.from({ length: budget }, (_, i) =>
    i < used ? (frames[i + 1].hot ? 'hot' : 'used') : 'empty') as SimResult['squares'];
  return {
    frames, outcome, take, turnsUsed: used, budget, heat: state.heat,
    securedBags: state.securedBags, securedLedger: state.securedLedger, bustedTurn, bustedReason, squares,
  };
}

export const maxTake = (level: Level) => level.bags * level.bagValue + (level.ledger ? level.ledgerValue : 0);

function useGear(level: Level, s: SimState, K: Kit, c: SimState['crew'][number], use: { gear: import('./types').GearId; x: number; y: number }, ev: GameEvent[]) {
  const def = gearDef(use.gear);
  const name = crewDef(c.id).name;
  const tier = K[use.gear]?.tier ?? 1;
  const left = s.kit[use.gear] ?? 0;
  const fizzle = (why: string) => ev.push({ type: 'fizzle', crew: c.id, text: `${name}: ${why}`, at: c.pos, gear: use.gear });
  if (left <= 0) return fizzle(`no ${def.short.toLowerCase()} left`);
  const t = { x: use.x, y: use.y };
  const range = stat(use.gear, tier, 'range');
  const power = stat(use.gear, tier, 'power');
  const dist = chebyshev(c.pos, t);
  const blocked = new Set(s.crates.map(key));
  let ok = false;
  let text = '';
  if (use.gear === 'smoke') {
    if (dist <= range && !isSolid(level, t)) { s.smoke.push({ x: t.x, y: t.y, until: s.turn + power }); ok = true; text = `${name} threw smoke`; }
  } else if (use.gear === 'laptop') {
    const ci = level.cameras.findIndex((k) => eq(k.pos, t));
    const li = level.lasers.findIndex((l) => [l.a, l.b, ...l.tiles].some((p) => eq(p, t)));
    if (dist <= range && ci >= 0) {
      if (hackPermanent(c.id)) s.camerasOff[ci] = true; else s.camOffUntil[ci] = s.turn + power;
      ok = true; text = `${name} hacked a camera`;
    } else if (dist <= range && li >= 0) {
      if (hackPermanent(c.id)) s.lasersOff[li] = true; else s.laserOffUntil[li] = s.turn + power;
      ok = true; text = `${name} hacked a laser grid`;
    }
  } else if (use.gear === 'tranq') {
    const gi = level.guards.findIndex((g, i) => eq(guardPos(g, s.guards[i].idx), t));
    if (gi >= 0 && dist <= range && clearLine(level, blocked, c.pos, t)) {
      s.guards[gi].stall = power + 1; // +1: the guard's own step this turn is skipped too
      s.guards[gi].asleep = true;
      ok = true; text = `${name} darted a guard`;
    }
  } else if (use.gear === 'emp') {
    level.cameras.forEach((k, i) => { if (chebyshev(k.pos, c.pos) <= power) s.camerasOff[i] = true; });
    level.lasers.forEach((l, i) => { if ([l.a, l.b, ...l.tiles].some((p) => chebyshev(p, c.pos) <= power)) s.lasersOff[i] = true; });
    ok = true; text = `${name} set off an EMP`;
  } else if (use.gear === 'drill') {
    if (chebyshev(c.pos, level.vault) <= 1 && !s.vaultOpen) {
      s.vaultProgress = Math.min(VAULT_TURNS, s.vaultProgress + power);
      if (s.vaultProgress >= VAULT_TURNS) s.vaultOpen = true;
      ok = true; text = s.vaultOpen ? `${name} drilled the vault open` : `${name} drilled the vault`;
    }
  }
  if (!ok) return fizzle(`${def.short.toLowerCase()} had no target`);
  s.kit[use.gear] = left - 1;
  ev.push({ type: 'gear', crew: c.id, text, at: t, gear: use.gear });
}

/**
 * Tiles where `gear` would hit something if crew member `id` used it as their next action,
 * given the state before that turn. Mirrors the checks in useGear, so the plan UI only offers
 * targets that will work (guards are checked where they stand before they step).
 */
export function gearTargets(level: Level, s: SimState, kit: Kit, id: CrewId, gear: import('./types').GearId): Pt[] {
  const c = s.crew.find((x) => x.id === id);
  if (!c || !kit[gear]) return [];
  const tier = kit[gear]!.tier;
  const range = stat(gear, tier, 'range');
  const blocked = new Set(s.crates.map(key));
  const inRange = (t: Pt) => chebyshev(c.pos, t) <= range;
  if (gear === 'emp') return [c.pos];
  if (gear === 'drill') return !s.vaultOpen && chebyshev(c.pos, level.vault) <= 1 ? [level.vault] : [];
  if (gear === 'laptop') {
    const out: Pt[] = [];
    level.cameras.forEach((k, i) => { if (!s.camerasOff[i] && inRange(k.pos)) out.push(k.pos); });
    level.lasers.forEach((l, i) => {
      if (s.lasersOff[i]) return;
      const hit = [...l.tiles, l.a, l.b].find(inRange);
      if (hit) out.push(hit);
    });
    return out;
  }
  if (gear === 'tranq') {
    const out: Pt[] = [];
    level.guards.forEach((g, i) => {
      const p = guardPos(g, s.guards[i].idx);
      if (!s.guards[i].asleep && inRange(p) && clearLine(level, blocked, c.pos, p)) out.push(p);
    });
    return out;
  }
  // smoke: any open floor tile in range
  const out: Pt[] = [];
  for (let y = c.pos.y - range; y <= c.pos.y + range; y++) for (let x = c.pos.x - range; x <= c.pos.x + range; x++) {
    const t = { x, y };
    if (x < 0 || y < 0 || x >= level.w || y >= level.h || isSolid(level, t) || blocked.has(key(t))) continue;
    out.push(t);
  }
  return out;
}

/** Where guard `i` will be over the next `n` turns from state `s` (stalls and sleep counted). */
export function guardForecast(level: Level, s: SimState, i: number, n: number): { p: Pt; turn: number; dir: Dir }[] {
  const g = level.guards[i];
  let idx = s.guards[i].idx;
  let stall = s.guards[i].stall;
  const out: { p: Pt; turn: number; dir: Dir }[] = [];
  for (let k = 1; k <= n; k++) {
    if (stall > 0) stall -= 1; else idx += 1;
    out.push({ p: guardPos(g, idx), turn: s.turn + k, dir: guardFacing(g, idx) });
  }
  return out;
}
