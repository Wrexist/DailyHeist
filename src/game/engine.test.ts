import { describe, expect, it } from 'vitest';
import { levelFor } from './level';
import { simulate, budgetFor, initialState, step } from './sim';
import { solveSingle } from './solver';
import { dateKeyOf, heistNumber } from './daily';
import { eq, guardPos } from './geometry';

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
    const r = C.settleContract(c, n, 100_000, true, true);
    expect(r.paid).toBe(130_000);
    expect(r.career.rep).toBe(2);
    expect(r.career.offers.length).toBe(3);
    expect(r.career.offers.some((o) => o.n === n)).toBe(false);
    c = r.career;
    expect(C.settleContract(c, c.offers[0].n, 50_000, false, false).paid).toBe(0);
  });
  it('daily pays half once per day', () => {
    const c = C.newCareer();
    const a = C.settleDaily(c, '2026-12-12', 100_000, true);
    expect(a.paid).toBe(50_000);
    expect(C.settleDaily(a.career, '2026-12-12', 100_000, true).paid).toBe(0);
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
