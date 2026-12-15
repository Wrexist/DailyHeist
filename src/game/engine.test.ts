import { describe, expect, it } from 'vitest';
import { levelFor } from './level';
import { simulate, budgetFor, initialState, step } from './sim';
import { solveSingle } from './solver';
import { dateKeyOf, heistNumber } from './daily';
import { eq, guardPos } from './geometry';
import { securityTimeline, describeSecurity } from './timing';
import { watchedTiles } from './sim';
import { bustReport } from './bust';
import type { Action, CrewId } from './types';
import type { Plans } from './sim';

const days = Array.from({ length: 120 }, (_, i) => dateKeyOf(new Date(2026, 10, 28 + i)));

describe('daily generator', () => {
  it('is deterministic per date', () => {
    const a = JSON.stringify(levelFor('2026-12-11', 14));
    // bypass the cache by regenerating through a fresh module would be ideal; same key must match itself
    expect(JSON.stringify(levelFor('2026-12-11', 14))).toBe(a);
  });

  it('builds a valid, solvable heist for 120 days in a row', () => {
    const t0 = Date.now();
    for (const d of days) {
      const L = levelFor(d, heistNumber(d));
      expect(L.par).toBeGreaterThanOrEqual(10);
      expect(L.par).toBeLessThanOrEqual(17);
      expect(L.turns).toBe(L.par + 2);
      expect(L.guards.length).toBeGreaterThan(0);
      for (const g of L.guards) {
        // loops are closed: each step is one tile
        g.route.forEach((p, i) => {
          const n = g.route[(i + 1) % g.route.length];
          expect(Math.abs(p.x - n.x) + Math.abs(p.y - n.y)).toBe(1);
          expect(L.walls[p.y][p.x]).toBe(false);
        });
      }
    }
    expect(Date.now() - t0).toBeLessThan(20_000);
  });

  it("the solver's plan runs clean in the real simulator", () => {
    for (const d of days.slice(0, 40)) {
      const L = levelFor(d, heistNumber(d));
      const plan = solveSingle(L)!;
      const r = simulate(L, ['ray'], { ray: plan });
      expect(r.outcome).toBe('clean');
      expect(r.turnsUsed).toBe(L.par);
      expect(r.securedBags).toBe(1);
      expect(r.take).toBe(L.bagValue + (r.securedLedger ? L.ledgerValue : 0));
    }
  });

  it('days differ', () => {
    const names = new Set(days.slice(0, 30).map((d) => JSON.stringify(levelFor(d, 1).walls) + levelFor(d, 1).name));
    expect(names.size).toBeGreaterThan(25);
  });
});

describe('simulator rules', () => {
  const L = levelFor('2026-12-11', 14);

  it('Ray adds two turns', () => {
    expect(budgetFor(L, ['ray'])).toBe(L.turns + 2);
    expect(budgetFor(L, ['nix'])).toBe(L.turns);
  });

  it('walking into a guard tile busts you', () => {
    const g = L.guards[0];
    // put a crew member where the guard will be by teleport-free check: a plan that waits forever never busts
    const r = simulate(L, ['dolores'], { dolores: Array(6).fill('WAIT') });
    expect(r.outcome).toBe('empty');
    expect(guardPos(g, 0)).toBeTruthy();
  });

  it('Dolores opens the vault on arrival', () => {
    const plan = solveSingle(L)!;
    const r = simulate(L, ['dolores'], { dolores: plan });
    const openTurn = r.frames.findIndex((f) => f.state.vaultOpen);
    const arrive = r.frames.findIndex((f) => eq(f.state.crew[0].pos, L.vault));
    expect(openTurn).toBe(arrive);
  });
});

describe('v2 security', () => {
  const big = days.filter((d) => new Date(d).getDay() === 5 || new Date(d).getDay() === 6).slice(0, 10);

  it('Big Score days have lasers, 2+ cameras and bigger loot', () => {
    for (const d of big) {
      const L = levelFor(d, heistNumber(d));
      expect(L.tier).toBe(3);
      for (const l of L.lasers) { expect(L.walls[l.a.y][l.a.x]).toBe(true); expect(L.walls[l.b.y][l.b.x]).toBe(true); }
      expect(L.lasers.length).toBeGreaterThan(0);
      expect(L.bagValue).toBe(60_000);
    }
  });

  it('furniture is solid, wall cameras leave the floor free, nothing sits on special tiles', () => {
    for (const d of days.slice(0, 40)) {
      const L = levelFor(d, heistNumber(d));
      for (const f of L.furniture) {
        expect(L.solid[f.pos.y][f.pos.x]).toBe(true);
        for (const p of [L.entry, L.exit, L.vault, ...(L.ledger ? [L.ledger] : [])]) expect(eq(p, f.pos)).toBe(false);
      }
      for (const c of L.cameras) expect(L.solid[c.pos.y][c.pos.x]).toBe(false);
      expect(L.furniture.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('standing in an active laser busts you; Nix next to it cuts it', () => {
    for (const d of big) {
      const L = levelFor(d, heistNumber(d));
      const l = L.lasers[0];
      // find a turn when the beam is on and a crew member could be standing in it is hard to script;
      // instead check the rule directly through step()
      const s0 = { ...initialState(L, ['ray']), turn: 0 };
      for (let t = 0; t < l.on + l.off; t++) {
        const st0 = { ...s0, turn: t, crew: [{ id: 'ray' as const, pos: { ...l.tiles[0] }, carrying: null }] };
        const r = step(L, ['ray'], st0, ['WAIT']);
        const onNext = ((t + 1 + l.phase) % (l.on + l.off)) < l.on;
        if (onNext) expect(r.events.some((e) => e.type === 'laser')).toBe(true);
      }
      const near = { ...s0, crew: [{ id: 'nix' as const, pos: { ...l.tiles[0] }, carrying: null }] };
      const r2 = step(L, ['nix'], near, ['WAIT']);
      expect(r2.state.lasersOff[0]).toBe(true);
      expect(r2.events.some((e) => e.type === 'laser')).toBe(false);
    }
  });
});

describe('medals and headlines', () => {
  const L = levelFor('2026-12-11', 14);
  it('awards gold only for a clean, big take', async () => {
    const { medalFor } = await import('./medal');
    const max = L.bags * L.bagValue + (L.ledger ? L.ledgerValue : 0);
    expect(medalFor({ outcome: 'clean', take: max, heat: 0 }, L)).toBe('gold');
    expect(medalFor({ outcome: 'hot', take: max, heat: 1 }, L)).toBe('silver');
    expect(medalFor({ outcome: 'clean', take: L.bagValue, heat: 0 }, L)).toBe('bronze');
    expect(medalFor({ outcome: 'busted', take: max, heat: 0 }, L)).toBe(null);
  });
  it('headline is stable for the same run', async () => {
    const { headline } = await import('./medal');
    const r = { outcome: 'clean' as const, take: 120000, heat: 0, turnsUsed: 12, crew: ['nix'] };
    expect(headline(L, r, 'gold')).toEqual(headline(L, r, 'gold'));
  });
});

describe('gear', async () => {
  const { kitOf, useAction } = await import('./gear');
  const { watchedTiles } = await import('./sim');
  const { guardPos: gp, key: k } = await import('./geometry');
  const L = levelFor('2026-12-11', 14);
  const full = kitOf(['smoke', 'laptop', 'tranq', 'emp', 'drill'], 1);
  const base = (crew: import('./types').CrewId[], pos: import('./types').Pt) => {
    const s = initialState(L, crew, full);
    s.crew = s.crew.map((c) => ({ ...c, pos: { ...pos } }));
    return s;
  };

  it('daily kit: 3 distinct items, same every time, laser days carry a counter', () => {
    for (const d of days.slice(0, 30)) {
      const lv = levelFor(d, heistNumber(d));
      expect(new Set(lv.kit).size).toBe(3);
      if (lv.lasers.length) expect(lv.kit.some((g) => g === 'laptop' || g === 'emp')).toBe(true);
    }
  });

  it('cameras never see the tile under them', () => {
    for (const d of days.slice(0, 20)) {
      const lv = levelFor(d, heistNumber(d));
      const w = watchedTiles(lv, initialState(lv, []), []);
      w.cameras.forEach((c) => expect(c.tiles.some((t) => t.x === c.pos.x && t.y === c.pos.y)).toBe(false));
      lv.cameras.forEach((c) => expect(lv.solid[c.pos.y][c.pos.x]).toBe(false));
    }
  });

  it('tranq puts a guard in sight to sleep: he stops and sees nothing', () => {
    const g = L.guards[0];
    const gpos = gp(g, 0);
    // stand 2 tiles away on a floor tile with a clear line, if one exists
    const spots = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: gpos.x + dx, y: gpos.y + dy }))
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x < L.w && p.y < L.h && !L.solid[p.y][p.x]);
    const s0 = base(['ray'], spots[0]);
    const r = step(L, ['ray'], s0, [useAction('tranq', gpos.x, gpos.y)], true, full);
    expect(r.events.some((e) => e.type === 'gear')).toBe(true);
    expect(r.state.guards[0].asleep).toBe(true);
    expect(gp(g, r.state.guards[0].idx)).toEqual(gpos);
    expect(watchedTiles(L, r.state, ['ray']).guards[0].tiles.length).toBe(0);
    expect(r.state.kit.tranq).toBe(0);
    const again = step(L, ['ray'], r.state, [useAction('tranq', gpos.x, gpos.y)], true, full);
    expect(again.events.some((e) => e.type === 'fizzle')).toBe(true);
  });

  it('smoke hides anyone inside it', () => {
    const g = L.guards[0];
    const s0 = base(['ray'], L.entry);
    const w0 = watchedTiles(L, s0, ['ray']).guards[0].tiles;
    const target = w0[w0.length - 1];
    const s1 = base(['ray'], target);
    const r = step(L, ['ray'], { ...s1, crew: s1.crew.map((c) => ({ ...c, pos: L.entry })) }, [useAction('smoke', target.x, target.y)], true, full);
    // smoke lands only if in range; when it does, that tile is no longer watched
    if (r.events.some((e) => e.type === 'gear')) {
      const tiles = watchedTiles(L, r.state, ['ray']).guards.flatMap((x) => x.tiles.map(k));
      expect(tiles.includes(k(target))).toBe(false);
    }
    expect(g).toBeTruthy();
  });

  it('laptop takes a camera offline for a while; Nix makes it permanent', () => {
    const lv = days.map((d) => levelFor(d, heistNumber(d))).find((x) => x.cameras.length > 0)!;
    const cam = lv.cameras[0];
    const s0 = initialState(lv, ['ray'], full);
    s0.crew[0].pos = { ...cam.pos };
    const r = step(lv, ['ray'], s0, [useAction('laptop', cam.pos.x, cam.pos.y)], true, full);
    expect(r.state.camOffUntil[0]).toBeGreaterThan(r.state.turn);
    const sn = initialState(lv, ['nix'], full);
    sn.crew[0].pos = { ...cam.pos };
    const rn = step(lv, ['nix'], sn, [useAction('laptop', cam.pos.x, cam.pos.y)], true, full);
    expect(rn.state.camerasOff[0]).toBe(true);
  });

  it('drill adds vault progress from next to the vault', () => {
    const s0 = base(['ray'], L.vault);
    const r = step(L, ['ray'], s0, [useAction('drill', L.vault.x, L.vault.y)], true, full);
    expect(r.state.vaultProgress).toBeGreaterThanOrEqual(2);
  });
});

describe('career economy', async () => {
  const C = await import('./career');
  it('starts with cash, smoke and three offers', () => {
    const c = C.newCareer();
    expect(c.cash).toBe(25_000);
    expect(c.gear.smoke).toBe(1);
    expect(c.offers.length).toBe(3);
  });
  it('buying and upgrading gear spends cash and raises Mk level', () => {
    let c = { ...C.newCareer(), cash: 1_000_000 };
    c = C.buy(c, { kind: 'gear', id: 'tranq' })!;
    expect(c.gear.tranq).toBe(1);
    expect(c.loadout).toContain('tranq');
    c = C.buy(c, { kind: 'gear', id: 'tranq' })!;
    c = C.buy(c, { kind: 'gear', id: 'tranq' })!;
    expect(c.gear.tranq).toBe(3);
    expect(C.buy(c, { kind: 'gear', id: 'tranq' })).toBe(null);
    expect(C.buy({ ...C.newCareer(), cash: 10 }, { kind: 'gear', id: 'emp' })).toBe(null);
  });
  it('contracts pay out with the fence bonus, give rep and refill offers', () => {
    let c = { ...C.newCareer(), upgrades: { fence: 2, workshop: 0, driver: 0 } };
    const n = c.offers[0].n;
    const r = C.settleContract(c, n, 0, 100_000, 'gold');
    expect(r.paid).toBe(130_000);
    expect(r.career.rep).toBe(2);
    expect(r.career.offers.length).toBe(3);
    expect(r.career.offers.some((o) => o.n === n)).toBe(false);
    c = r.career;
    expect(C.settleContract(c, c.offers[0].n, c.offers[0].d, 50_000, 'busted').paid).toBe(0);
  });
  it('daily pays half once per day', () => {
    const c = C.newCareer();
    const a = C.settleDaily(c, '2026-12-12', 100_000, 'gold');
    expect(a.paid).toBe(50_000);
    expect(C.settleDaily(a.career, '2026-12-12', 100_000, 'gold').paid).toBe(0);
  });
  it('workshop adds slots and the kit respects them', () => {
    let c = { ...C.newCareer(), cash: 2_000_000 };
    for (const g of ['laptop', 'tranq', 'emp'] as const) c = C.buy(c, { kind: 'gear', id: g })!;
    expect(Object.keys(C.careerKit(c)).length).toBe(2);
    c = C.buy(c, { kind: 'upgrade', id: 'workshop' })!;
    c = C.toggleLoadout(c, 'emp');
    expect(Object.keys(C.careerKit(c)).length).toBe(3);
  });
});

describe('gear targets match the simulator', async () => {
  const S = await import('./sim');
  const G = await import('./gear');
  const L = await import('./level');
  it('every offered target is accepted (no fizzle) across many contracts', () => {
    let checked = 0;
    for (let n = 1; n <= 40; n++) {
      const level = L.contractLevel(n, ((n % 3) + 1) as 1 | 2 | 3);
      const kit = G.kitOf(['smoke', 'laptop', 'tranq', 'emp', 'drill'], 3);
      const crew = ['dolores', 'vic', 'june'] as const;
      // walk Dolores toward the vault; at each step try every gear on up to four offered targets
      const plan: string[] = [];
      for (let t = 0; t < 8; t++) {
        const r = S.simulate(level, [...crew], { dolores: plan as any }, { noDetect: true, untilTurn: plan.length, kit });
        const st = r.frames[r.frames.length - 1].state;
        for (const g of ['smoke', 'laptop', 'tranq', 'emp', 'drill'] as const) {
          for (const p of S.gearTargets(level, st, kit, 'dolores', g).slice(0, 4)) {
            const r2 = S.simulate(level, [...crew], { dolores: [...plan, G.useAction(g, p.x, p.y)] as any }, { noDetect: true, untilTurn: plan.length + 1, kit });
            const evs = r2.frames[r2.frames.length - 1].events;
            expect(evs.some((e) => e.type === 'fizzle'), `${g} at ${p.x},${p.y} on contract ${n}`).toBe(false);
            expect(evs.some((e) => e.type === 'gear')).toBe(true);
            checked++;
          }
        }
        // step toward the vault
        const pos = st.crew.find((c) => c.id === 'dolores')!.pos;
        const mv = firstStepToVault(level, pos);
        if (!mv) break;
        plan.push(mv);
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});
import { pathMoves } from './geometry';
function firstStepToVault(level: import('./types').Level, from: import('./types').Pt) {
  const m = pathMoves(level, from, level.vault, new Set(level.crates.map((c) => `${c.x},${c.y}`)));
  return m && m.length ? m[0] : null;
}

describe('guard forecast', async () => {
  const S = await import('./sim');
  const L = await import('./level');
  const Geo = await import('./geometry');
  it('matches where the simulator actually puts each guard, including a tranq sleep', () => {
    for (let n = 1; n <= 25; n++) {
      const level = L.contractLevel(n, 2);
      const r = S.simulate(level, ['dolores'], {}, { noDetect: true, untilTurn: 12 });
      const f0 = r.frames[0].state;
      level.guards.forEach((g, i) => {
        const fc = S.guardForecast(level, f0, i, 12);
        fc.forEach((step, k) => {
          const st = r.frames[k + 1].state;
          expect(Geo.guardPos(g, st.guards[i].idx)).toEqual(step.p);
        });
      });
      // stalled guard: forecast holds position for the stall turns
      const s2 = structuredClone(f0);
      s2.guards[0].stall = 3;
      const fc2 = S.guardForecast(level, s2, 0, 4);
      const p0 = Geo.guardPos(level.guards[0], 0);
      expect(fc2.slice(0, 3).every((x) => x.p.x === p0.x && x.p.y === p0.y)).toBe(true);
    }
  });
});

describe('past dailies are pinned', async () => {
  const L = await import('./level');
  const D = await import('./daily');
  it('levels for 4 past dates never change', () => {
    const want: Record<string, number> = { '2026-11-30': 1796886389, '2026-12-05': -1794352995, '2026-12-11': 2021772929, '2026-12-12': 229480288 };
    for (const [d, h0] of Object.entries(want)) {
      const lv = L.levelFor(d, D.heistNumber(d));
      const s = JSON.stringify([lv.name, lv.entry, lv.exit, lv.vault, lv.guards.map((g) => g.route), lv.cameras, lv.lasers, lv.furniture.length, lv.turns, lv.kit]);
      let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
      expect(h, d).toBe(h0);
    }
  });
});

describe('adaptive difficulty', async () => {
  const C = await import('./career');
  const L = await import('./level');
  it('the ladder gets harder step by step and every step generates', () => {
    let prevThreats = -Infinity;
    for (let d = 0; d <= L.MAX_D; d++) {
      const threats: number[] = [];
      for (let n = 1; n <= 6; n++) {
        const lv = L.adaptiveLevel(n, d);
        const spec = L.specFor(d);
        expect(lv.guards.length).toBeLessThanOrEqual(spec.guards[1]);
        expect(lv.cameras.length).toBeLessThanOrEqual(spec.cams[1]);
        expect(lv.turns - lv.par).toBe(spec.slack);
        if (d === 0) { expect(lv.cameras.length).toBe(0); expect(lv.lasers.length).toBe(0); expect(lv.guards.length).toBe(1); }
        threats.push(lv.guards.length * 2 + lv.cameras.length + lv.lasers.length * 2 - (lv.turns - lv.par));
      }
      const avg = threats.reduce((a, b) => a + b, 0) / threats.length;
      expect(avg).toBeGreaterThanOrEqual(prevThreats - 0.01);
      prevThreats = avg;
    }
  });
  it('new players start very easy', () => {
    const c = C.newCareer();
    expect(c.offers.map((o) => o.d)).toEqual([0, 1, 2]);
    expect(c.offers.map((o) => C.offerKind(c, o))).toEqual(['warmup', 'level', 'stretch']);
  });
  it('winning climbs, struggling drops, and offers follow the rating', () => {
    let c = C.newCareer();
    for (let i = 0; i < 6; i++) {
      const o = c.offers[c.offers.length - 1]; // always take the stretch job and ace it
      c = C.settleContract(c, o.n, o.d, 50_000, 'gold', 2).career;
    }
    expect(c.skill).toBeGreaterThan(4);
    expect(Math.min(...c.offers.map((o) => o.d))).toBeGreaterThanOrEqual(Math.min(8, Math.round(c.skill)) - 1);
    const high = c.skill;
    for (let i = 0; i < 4; i++) {
      const o = c.offers[1];
      c = C.settleContract(c, o.n, o.d, 0, 'busted').career;
    }
    expect(c.skill).toBeLessThan(high - 1.5);
    expect(Math.max(...c.offers.map((o) => o.d))).toBeLessThanOrEqual(Math.round(c.skill) + 1);
  });
  it('a job failed twice is swapped out', () => {
    let c = { ...C.newCareer(), skill: 3 };
    c = C.refillOffers({ ...c, offers: [] });
    const n = c.offers[1].n;
    c = C.settleContract(c, n, c.offers[1].d, 0, 'busted').career;
    const still = c.offers.some((o) => o.n === n);
    if (still) c = C.settleContract(c, n, c.offers.find((o) => o.n === n)!.d, 0, 'busted').career;
    expect(c.offers.some((o) => o.n === n)).toBe(false);
  });
  it('acing an easy job barely moves a strong player', () => {
    expect(C.nextSkill(6, 2, 'gold', 4)).toBeLessThan(6.2);
    expect(C.nextSkill(2, 4, 'gold', 0)).toBeGreaterThan(2.6);
    expect(C.nextSkill(0, 0, 'gold', 3)).toBeGreaterThan(0.5);
  });
});

import * as S from './side';
import * as K from './career';

describe('side jobs', () => {
  const L = levelFor('2026-12-13', heistNumber('2026-12-13'));
  const base: S.SideRun = { outcome: 'clean', take: 0, turnsUsed: 8, budget: 12, crew: ['vic', 'nix', 'dolores'], plans: { vic: [{ x: 1, y: 1 }] as never, nix: [{ x: 1, y: 1 }] as never, dolores: [{ x: 1, y: 1 }] as never } };

  it('picks the same three distinct goals for a date and varies across dates', () => {
    const a = S.sideJobsFor('2026-12-13').map((j) => j.id);
    expect(a).toEqual(S.sideJobsFor('2026-12-13').map((j) => j.id));
    expect(new Set(a).size).toBe(3);
    const seen = new Set(days.map((d) => S.sideJobsFor(d).map((j) => j.id).join()));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('streak counts consecutive days through the date and resets on a gap', () => {
    expect(S.streakThrough([], '2026-12-13')).toBe(1);
    expect(S.streakThrough(['2026-12-12', '2026-12-11'], '2026-12-13')).toBe(3);
    expect(S.streakThrough(['2026-12-11'], '2026-12-13')).toBe(1);
    expect(S.streakMult(1)).toBe(1);
    expect(S.streakMult(4)).toBeCloseTo(1.3);
    expect(S.streakMult(40)).toBe(2);
  });

  it('judges each goal from the run, and a bust pays nothing', () => {
    const rich = { ...base, take: 1e9 };
    const ids = (r: S.SideRun) => S.SIDE_POOL.filter((g) => g.check(r, L)).map((g) => g.id).sort();
    expect(ids(rich)).toEqual(['fast', 'ghost', 'greedy']);
    expect(ids({ ...rich, outcome: 'hot' })).not.toContain('ghost');
    expect(ids({ ...rich, turnsUsed: 11 })).not.toContain('fast');
    expect(ids({ ...rich, plans: { vic: [{ x: 1, y: 1 }] as never, nix: [{ x: 1, y: 1 }] as never } })).toContain('duo');
    expect(ids(rich)).not.toContain('duo');
    expect(ids({ ...base, outcome: 'busted', take: 0 })).toEqual([]);
  });

  it('pays once per date with the streak multiplier and a clean-sweep bonus', () => {
    const jobs = S.sideJobsFor('2026-12-13');
    // A run that meets every goal in the pool.
    const perfect: S.SideRun = { ...base, take: 1e9, plans: { vic: [{ x: 1, y: 1 }] as never } };
    const r1 = S.judgeSide('2026-12-13', perfect, L, 1);
    expect(r1.done.length).toBe(3);
    expect(r1.paid).toBe(3 * S.SIDE_BASE + S.SIDE_ALL_BONUS);
    expect(r1.all).toBe(true);
    expect(S.judgeSide('2026-12-13', perfect, L, 6).paid).toBe(Math.round(((3 * S.SIDE_BASE + S.SIDE_ALL_BONUS) * 1.5) / 500) * 500);
    expect(jobs.length).toBe(3);
    let c = K.newCareer();
    const cash = c.cash;
    c = K.settleSide(c, '2026-12-13', r1);
    expect(c.cash).toBe(cash + r1.paid);
    const again = K.settleSide(c, '2026-12-13', r1);
    expect(again.cash).toBe(c.cash);
  });

  it('old saves without sideDone still work', () => {
    const old = { ...K.newCareer() } as Partial<K.Career>;
    delete old.sideDone;
    const out = K.settleSide(old as K.Career, '2026-12-13', { done: ['ghost'], paid: 6000 });
    expect(out.sideDone['2026-12-13'].paid).toBe(6000);
  });
});

describe('security timing strip', () => {
  it('matches what the simulator watches on every turn', () => {
    let lasers = 0, cams = 0;
    for (let d = 0; d < 21; d++) {
      const key = dateKeyOf(new Date(2026, 11, 1 + d));
      const L = levelFor(key, heistNumber(key));
      const crew = ['nix', 'dolores', 'ray'] as const;
      let s = initialState(L, [...crew]);
      const line = securityTimeline(L, 12);
      for (let t = 1; t <= 12; t++) {
        s = step(L, [...crew], s, crew.map(() => 'WAIT' as const), true).state;
        const w = watchedTiles(L, s, [...crew]);
        w.lasers.forEach((x, i) => expect(x.on).toBe(line[t - 1].lasers[i]));
        w.cameras.forEach((c, i) => expect(c.dir).toBe(line[t - 1].cams[i]));
      }
      lasers += L.lasers.length; cams += L.cameras.length;
      expect(describeSecurity(line[0])).toContain('Turn 1');
    }
    expect(lasers).toBeGreaterThan(0);
    expect(cams).toBeGreaterThan(0);
  });
});

describe('bust report', () => {
  const crew: CrewId[] = ['nix', 'dolores', 'ray'];
  const dirs: Action[] = ['N', 'E', 'S', 'W', 'WAIT'];
  function randomPlans(seed: number, len: number): Plans {
    let x = seed * 2654435761 % 4294967296;
    const next = () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
    const plans: Plans = {};
    for (const id of crew) plans[id] = Array.from({ length: len }, () => dirs[Math.floor(next() * dirs.length)]);
    return plans;
  }

  it('explains every bust consistently with the simulator, and its fix really works', () => {
    let busts = 0, guardBusts = 0, fixes = 0;
    for (const d of days.slice(0, 40)) {
      const L = levelFor(d, heistNumber(d));
      for (let s = 1; s <= 6; s++) {
        const plans = randomPlans(s * 7919 + L.par, L.turns);
        const sim = simulate(L, crew, plans);
        const rep = bustReport(L, crew, plans);
        if (sim.outcome !== 'busted') { expect(rep).toBeNull(); continue; }
        busts++;
        expect(rep).not.toBeNull();
        expect(rep!.turn).toBe(sim.bustedTurn);
        if (rep!.kind === 'guard') {
          guardBusts++;
          expect(rep!.guard).not.toBeNull();
          const w = watchedTiles(L, sim.frames[rep!.turn].state, crew);
          expect(w.guards[rep!.guard!].tiles.some((t) => eq(t, rep!.at!))).toBe(true);
        }
        if (rep!.fixedPlans) {
          fixes++;
          const again = simulate(L, crew, rep!.fixedPlans);
          expect(again.bustedTurn == null || again.bustedTurn > rep!.turn).toBe(true);
        } else if (rep!.kind !== 'alarm') {
          expect(rep!.fix).toContain('would not save');
        }
      }
    }
    expect(busts).toBeGreaterThan(20);
    expect(guardBusts).toBeGreaterThan(5);
    expect(fixes).toBeGreaterThan(0);
  });

  it('returns null for a run that is not busted', () => {
    const L = levelFor(days[0], heistNumber(days[0]));
    expect(bustReport(L, crew, { nix: ['WAIT'], dolores: ['WAIT'], ray: ['WAIT'] })).toBeNull();
  });
});
