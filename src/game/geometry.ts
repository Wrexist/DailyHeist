import type { Camera, Dir, Pt, Level, Guard, Laser } from './types';

export const DIRS: Record<Dir, Pt> = { N: { x: 0, y: -1 }, E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, W: { x: -1, y: 0 } };
export const DIR_LIST: Dir[] = ['N', 'E', 'S', 'W'];

export const key = (p: Pt) => `${p.x},${p.y}`;
export const eq = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const manhattan = (a: Pt, b: Pt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const chebyshev = (a: Pt, b: Pt) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function dirBetween(a: Pt, b: Pt): Dir {
  if (b.x > a.x) return 'E';
  if (b.x < a.x) return 'W';
  if (b.y > a.y) return 'S';
  return 'N';
}

export function inBounds(level: Pick<Level, 'w' | 'h'>, p: Pt) {
  return p.x >= 0 && p.y >= 0 && p.x < level.w && p.y < level.h;
}

export function isWall(level: Pick<Level, 'w' | 'h' | 'walls'>, p: Pt) {
  return !inBounds(level, p) || level.walls[p.y][p.x];
}

/** Walls plus furniture and camera mounts: nothing walks or sees through these. */
export function isSolid(level: Pick<Level, 'w' | 'h' | 'solid'>, p: Pt) {
  return !inBounds(level, p) || level.solid[p.y][p.x];
}

export const CAMERA_PERIOD = 2;
/** A camera hangs on the wall above its tile: it sees its cone but not straight down. */
export function cameraView(level: Level, blocked: Set<string>, c: Camera, dir: Dir, range: number): Pt[] {
  return visionTiles(level, blocked, c.pos, dir, range).filter((p) => !(p.x === c.pos.x && p.y === c.pos.y));
}
/** Nothing solid (or blocked) strictly between a and b. */
export function clearLine(level: Level, blocked: Set<string>, a: Pt, b: Pt) {
  return between(a, b).every((q) => !isSolid(level, q) && !blocked.has(key(q)));
}
export const camDir = (c: Camera, turn: number): Dir => c.dirs[Math.floor(turn / CAMERA_PERIOD) % c.dirs.length];
export const laserOn = (l: Laser, turn: number) => ((turn + l.phase) % (l.on + l.off)) < l.on;

/** Tiles strictly between a and b (Bresenham), used for line of sight. */
function between(a: Pt, b: Pt): Pt[] {
  const out: Pt[] = [];
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - a.x), dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (x0 === b.x && y0 === b.y) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    if (x0 === b.x && y0 === b.y) break;
    out.push({ x: x0, y: y0 });
  }
  return out;
}

/**
 * Vision cone: `range` tiles forward, widening by one tile each side every two steps.
 * Walls and crates block sight. The origin tile counts when it is floor (a guard sees its own tile).
 */
export function visionTiles(level: Level, crates: Set<string>, from: Pt, dir: Dir, range: number): Pt[] {
  const f = DIRS[dir];
  const side = { x: -f.y, y: f.x };
  const out: Pt[] = [];
  if (!isSolid(level, from)) out.push(from);
  for (let d = 1; d <= range; d++) {
    const spread = Math.floor(d / 2);
    for (let l = -spread; l <= spread; l++) {
      const p = { x: from.x + f.x * d + side.x * l, y: from.y + f.y * d + side.y * l };
      if (isSolid(level, p) || crates.has(key(p))) continue;
      const blocked = between(from, p).some((q) => isSolid(level, q) || crates.has(key(q)));
      if (!blocked) out.push(p);
    }
  }
  return out;
}

export function guardPos(g: Guard, idx: number): Pt {
  return g.route[((idx % g.route.length) + g.route.length) % g.route.length];
}

export function guardFacing(g: Guard, idx: number): Dir {
  const n = g.route.length;
  return dirBetween(guardPos(g, (idx - 1 + n) % n), guardPos(g, idx));
}

/** BFS distances over floor, treating `blocked` tiles as walls. */
export function bfs(level: Level, start: Pt, blocked: Set<string> = new Set()): Map<string, number> {
  const dist = new Map<string, number>([[key(start), 0]]);
  const q: Pt[] = [start];
  while (q.length) {
    const p = q.shift()!;
    for (const d of DIR_LIST) {
      const n = add(p, DIRS[d]);
      const k = key(n);
      if (isSolid(level, n) || blocked.has(k) || dist.has(k)) continue;
      dist.set(k, dist.get(key(p))! + 1);
      q.push(n);
    }
  }
  return dist;
}

/** Shortest list of moves from a to b, or null. */
export function pathMoves(level: Level, a: Pt, b: Pt, blocked: Set<string> = new Set()): Dir[] | null {
  if (eq(a, b)) return [];
  const prev = new Map<string, { p: Pt; d: Dir }>();
  const seen = new Set([key(a)]);
  const q: Pt[] = [a];
  while (q.length) {
    const p = q.shift()!;
    for (const d of DIR_LIST) {
      const n = add(p, DIRS[d]);
      const k = key(n);
      if (isSolid(level, n) || blocked.has(k) || seen.has(k)) continue;
      seen.add(k);
      prev.set(k, { p, d });
      if (eq(n, b)) {
        const moves: Dir[] = [];
        let cur = n;
        while (!eq(cur, a)) { const s = prev.get(key(cur))!; moves.unshift(s.d); cur = s.p; }
        return moves;
      }
      q.push(n);
    }
  }
  return null;
}
