import type { Action, Dir, Level, Pt } from './types';
import { DIRS, DIR_LIST, add, camDir, cameraView, eq, guardFacing, guardPos, isSolid, key, laserOn, visionTiles } from './geometry';
import { CAMERA_RANGE, GUARD_RANGE, VAULT_TURNS } from './sim';

/**
 * Fewest turns for ONE plain crew member (no perks) to crack the vault, grab a bag and reach the exit
 * without being seen by any guard or camera. Crates count as walls. Returns the plan or null.
 */
export function solveSingle(level: Level, maxTurns = 22, ignoreWatchers = false): Action[] | null {
  const crates = new Set(level.crates.map(key));
  const seenAt: Set<string>[] = [];
  for (let t = 0; t <= maxTurns; t++) {
    const s = new Set<string>();
    if (!ignoreWatchers) {
      for (const g of level.guards) for (const p of visionTiles(level, crates, guardPos(g, t), guardFacing(g, t), GUARD_RANGE)) s.add(key(p));
      for (const c of level.cameras) for (const p of cameraView(level, crates, c, camDir(c, t), CAMERA_RANGE)) s.add(key(p));
      for (const l of level.lasers) if (laserOn(l, t)) for (const p of l.tiles) s.add(key(p));
    }
    seenAt.push(s);
  }
  type Node = { p: Pt; t: number; prog: number; carry: boolean; prev: Node | null; a: Action | null };
  const start: Node = { p: level.entry, t: 0, prog: 0, carry: false, prev: null, a: null };
  const visited = new Set<string>();
  let frontier: Node[] = [start];
  const safe = (p: Pt) => eq(p, level.entry) || eq(p, level.exit);
  for (let t = 1; t <= maxTurns; t++) {
    const next: Node[] = [];
    for (const n of frontier) {
      for (const a of [...DIR_LIST, 'WAIT'] as Action[]) {
        let p = n.p;
        if (a !== 'WAIT') {
          const q = add(p, DIRS[a as Dir]);
          if (isSolid(level, q) || crates.has(key(q))) continue;
          p = q;
        }
        let prog = n.prog;
        let carry = n.carry;
        if (eq(p, level.vault)) {
          if (prog < VAULT_TURNS) prog += 1;
          if (prog >= VAULT_TURNS && !carry) carry = true;
        }
        if (!safe(p) && seenAt[t].has(key(p))) continue;
        const node: Node = { p, t, prog, carry, prev: n, a };
        if (carry && eq(p, level.exit)) {
          const out: Action[] = [];
          for (let c: Node | null = node; c && c.a; c = c.prev) out.unshift(c.a);
          return out;
        }
        const k = `${key(p)}|${t}|${prog}|${carry ? 1 : 0}`;
        if (visited.has(k)) continue;
        visited.add(k);
        next.push(node);
      }
    }
    frontier = next;
  }
  return null;
}
