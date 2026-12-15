import { memo, useId, useMemo } from 'react';
import type { CrewId, Dir, GearId, Level, Pt, SimState } from '../../game/types';
import { DIRS, eq, guardFacing, guardPos, isSolid, key, manhattan } from '../../game/geometry';
import { guardForecast, watchedTiles } from '../../game/sim';
import { crewDef } from '../../game/crew';
import { TOKEN } from '../useGame';
import { FLOOR, GEAR_ICON, PROP } from '../assets';

export const T = 40;
const K = 12;              // wall slab thickness
const F = (T - K) / 2;     // how far a room's floor reaches into a wall tile
const WH = 6;              // visible wall height (side face)

export type BoardMode = 'mini' | 'brief' | 'plan' | 'replay';

interface Props {
  level: Level;
  crew: CrewId[];
  state: SimState;
  mode: BoardMode;
  selected?: CrewId;
  paths?: Partial<Record<CrewId, Pt[]>>;
  showCones?: boolean;
  showPatrols?: boolean;
  pins?: boolean;
  /** Gear targeting: valid target tiles, and the gear being aimed. */
  targets?: Pt[];
  aim?: GearId | null;
  /** Planned gear uses to mark on the map. */
  gearMarks?: { p: Pt; gear: GearId; from: Pt }[];
  /** Patrol inspect: show this guard's coming route numbered by turn. */
  focusGuard?: number | null;
  /** Replay of a bust: light this guard's cone and dim the rest. */
  spotGuard?: number | null;
  highlight?: Pt | null;
  interactive?: boolean;
  /** Tiles where a drag can start: these block native panning so the finger plans instead. */
  grab?: Set<string>;
  onTile?: (p: Pt) => void;
  tip?: { p: Pt; turn: number; holdKey: number; holding: boolean } | null;
  focus?: Pt | null;
  className?: string;
}

const cx = (p: Pt) => p.x * T + T / 2;
const cy = (p: Pt) => p.y * T + T / 2;
const ROT: Record<Dir, number> = { N: 0, E: 90, S: 180, W: 270 };

export function outward(level: Level, p: Pt): Dir {
  if (p.x === 0) return 'W';
  if (p.x === level.w - 1) return 'E';
  if (p.y === 0) return 'N';
  return 'S';
}

const VAN_LEN = 65;
function margins(level: Level) {
  const m: Record<Dir, number> = { N: 18, E: 18, S: 18, W: 18 };
  m[outward(level, level.exit)] = VAN_LEN + 16;
  m[outward(level, level.entry)] = Math.max(m[outward(level, level.entry)], 26);
  return m;
}

/** Wall slabs: a centre block per wall tile plus arms toward wall neighbours. */
function slabPath(level: Level) {
  const wall = (x: number, y: number) => x >= 0 && y >= 0 && x < level.w && y < level.h && level.walls[y][x];
  let d = '';
  const r = (x: number, y: number, w: number, h: number) => { d += `M${x} ${y}h${w}v${h}h${-w}Z`; };
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
    if (!wall(x, y)) continue;
    const X = x * T, Y = y * T;
    r(X + F, Y + F, K, K);
    if (wall(x, y - 1)) r(X + F, Y, K, F);
    if (wall(x, y + 1)) r(X + F, Y + F + K, K, F);
    if (wall(x - 1, y)) r(X, Y + F, F, K);
    if (wall(x + 1, y)) r(X + F + K, Y + F, F, K);
  }
  return d;
}

const Walls = memo(function Walls({ level }: { level: Level }) {
  const d = useMemo(() => slabPath(level), [level]);
  return (
    <g className="no-hit">
      <path d={d} transform="translate(3 7)" fill="#000" opacity={0.6} filter="url(#fWallShadow)" />
      <path d={d} transform={`translate(0 ${WH})`} fill="#4a4f5b" />
      <path d={d} fill="url(#slabTop)" />
    </g>
  );
});

/** Floors, lights and decor that never change during a run. */
const Interior = memo(function Interior({ level, detail }: { level: Level; detail: boolean }) {
  const doorSet = new Set(level.doors.map(key));
  const camSet = new Set(level.cameras.map((c) => key(c.pos)));
  const lamps: Pt[] = [];
  if (detail) {
    for (const r of level.rooms) {
      for (let x = r.x0 + 1; x <= r.x1 - 1; x += 3) {
        const above = { x, y: r.y0 - 1 };
        if (!level.walls[above.y]?.[above.x] || doorSet.has(key(above)) || camSet.has(key({ x, y: r.y0 }))) continue;
        lamps.push({ x, y: r.y0 });
      }
    }
  }
  const vaultRoom = level.rooms.find((r) => r.label === 'VAULT');
  const exitOut = outward(level, level.exit);
  const o = DIRS[exitOut];
  const drive = {
    x: Math.min(level.exit.x * T, level.exit.x * T + o.x * (VAN_LEN + 16)),
    y: Math.min(level.exit.y * T, level.exit.y * T + o.y * (VAN_LEN + 16)),
    w: o.x ? T + VAN_LEN + 16 : T,
    h: o.y ? T + VAN_LEN + 16 : T,
  };
  return (
    <g className="no-hit">
      <rect x={F} y={F} width={level.w * T - 2 * F} height={level.h * T - 2 * F} fill="url(#tex-concrete)" />
      {level.rooms.map((r) => (
        <rect key={`fl${r.x0},${r.y0}`} x={r.x0 * T - F} y={r.y0 * T - F} width={(r.x1 - r.x0 + 1) * T + 2 * F} height={(r.y1 - r.y0 + 1) * T + 2 * F}
          fill={`url(#tex-${FLOOR[r.label] ?? 'concrete'})`} />
      ))}
      {detail && level.rooms.map((r) => {
        const rw = r.x1 - r.x0 + 1, rh = r.y1 - r.y0 + 1;
        const kind = r.label === 'LOUNGE' || r.label === 'OFFICE' ? 'rugPersian' : r.label === 'LOBBY' || r.label === 'HALL' || r.label === 'BAR' ? 'rugModern' : null;
        if (!kind || rw < 3 || rh < 3) return null;
        const w = Math.min(3, rw - 1) * T, h = Math.min(2, rh - 1) * T * 0.9;
        return <image key={`rug${r.x0},${r.y0}`} href={PROP[kind]} x={r.x0 * T + (rw * T - w) / 2} y={r.y0 * T + (rh * T - h) / 2} width={w} height={h} preserveAspectRatio="none" opacity={0.92} />;
      })}
      {level.doors.map((d) => <rect key={`dr${key(d)}`} x={d.x * T} y={d.y * T} width={T} height={T} fill="url(#tex-steel)" />)}
      <rect {...{ x: drive.x, y: drive.y, width: drive.w, height: drive.h }} fill="url(#tex-concrete)" opacity={0.9} />
      <rect x={level.exit.x * T} y={level.exit.y * T} width={T} height={T} fill="url(#tex-steel)" />
      <rect x={level.entry.x * T} y={level.entry.y * T} width={T} height={T} fill="url(#tex-steel)" />
      {/* hazard stripes on the loading door */}
      <g transform={`translate(${cx(level.exit)} ${cy(level.exit)}) rotate(${ROT[exitOut]})`}>
        <rect x={-T / 2 + 3} y={-T / 2 + 2} width={T - 6} height={7} fill="#F5B54A" opacity={0.85} />
        {[-14, -6, 2, 10].map((x) => <path key={x} d={`M${x} ${-T / 2 + 9}l5 -7h4l-5 7z`} fill="#16171b" />)}
      </g>
      {/* entry mat with a pink light strip */}
      <g transform={`translate(${cx(level.entry)} ${cy(level.entry)}) rotate(${ROT[outward(level, level.entry)]})`}>
        <rect x={-13} y={-9} width={26} height={18} rx={2} fill="#1b1d23" stroke="#2c2f37" />
        <rect x={-T / 2 + 4} y={-T / 2 + 1} width={T - 8} height={2.5} rx={1} fill="#FF4D7E" className="strip" />
      </g>

      {/* light: ceiling pools, wall lamps */}
      {detail && level.rooms.map((r) => {
        const w = (r.x1 - r.x0 + 1) * T, h = (r.y1 - r.y0 + 1) * T;
        return <ellipse key={`cp${r.x0},${r.y0}`} cx={r.x0 * T + w / 2} cy={r.y0 * T + h / 2} rx={w * 0.55} ry={h * 0.55} fill="url(#ceilPool)" className="light" />;
      })}
      {lamps.map((p) => (
        <g key={`lp${key(p)}`}>
          <ellipse cx={cx(p)} cy={p.y * T + 20} rx={34} ry={40} fill="url(#lampPool)" className="light lamp" />
        </g>
      ))}
      {vaultRoom && (
        <rect x={vaultRoom.x0 * T - F + 4} y={vaultRoom.y0 * T - F + 4} width={(vaultRoom.x1 - vaultRoom.x0 + 1) * T + 2 * F - 8} height={(vaultRoom.y1 - vaultRoom.y0 + 1) * T + 2 * F - 8}
          rx={3} className="vault-led" />
      )}
      <rect x={0} y={0} width={level.w * T} height={level.h * T} fill="url(#vignette)" />
    </g>
  );
});

/** Lamps sit on the wall, so they draw after the slabs. */
function LampHeads({ level }: { level: Level }) {
  const doorSet = new Set(level.doors.map(key));
  const camSet = new Set(level.cameras.map((c) => key(c.pos)));
  const out: JSX.Element[] = [];
  for (const r of level.rooms) for (let x = r.x0 + 1; x <= r.x1 - 1; x += 3) {
    const above = { x, y: r.y0 - 1 };
    if (!level.walls[above.y]?.[above.x] || doorSet.has(key(above)) || camSet.has(key({ x, y: r.y0 }))) continue;
    out.push(
      <g key={key(above)} transform={`translate(${x * T + T / 2} ${r.y0 * T - F + 1})`}>
        <rect x={-6} y={-3.5} width={12} height={5} rx={2} fill="#2b2e36" />
        <rect x={-4.5} y={-1} width={9} height={3} rx={1.5} fill="#ffe1ad" className="lamp-bulb" />
      </g>,
    );
  }
  return <g className="no-hit">{out}</g>;
}

function Img({ href, p, w = T, h = T, rot = 0, scale = 1, dx = 0, dy = 0, className }: { href: string; p: Pt; w?: number; h?: number; rot?: number; scale?: number; dx?: number; dy?: number; className?: string }) {
  const X = cx(p) + dx, Y = cy(p) + dy;
  return (
    <g transform={`translate(${X} ${Y}) rotate(${rot}) scale(${scale})`} className={className}>
      <image href={href} x={-w / 2} y={-h / 2} width={w} height={h} />
    </g>
  );
}

function routePath(points: Pt[], close: boolean) {
  if (!points.length) return '';
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${cx(p)} ${cy(p)}`).join('');
  return close ? `${d}Z` : d;
}

function CrewToken({ id, pos, sel, off, scale, carrying, ledger, ghost }: { id: CrewId; pos: Pt; sel: boolean; off: number; scale: number; carrying: boolean; ledger: boolean; ghost?: boolean }) {
  const d = crewDef(id);
  return (
    <g className={`token crew ${sel ? 'crew--sel' : ''} ${ghost ? 'crew--ghost' : ''}`} style={{ transform: `translate(${cx(pos) + off}px, ${cy(pos)}px) scale(${scale})` }}>
      <ellipse cx={3} cy={13} rx={15} ry={6} className="token__shadow" />
      <g className="token__lift">
        {sel && <circle r={25} fill="url(#gPinkGlow)" className="crew__glow" />}
        <circle cy={3} r={15} fill="#07080b" />
        <circle r={15} className="crew__ring" />
        <image href={TOKEN[id]} x={-12.5} y={-12.5} width={25} height={25} clipPath="url(#clipToken)" preserveAspectRatio="xMidYMid slice" />
        <circle r={12.5} fill="url(#tokenShade)" />
        <path d="M-9 -7a12 12 0 0 1 10 -6" stroke="#fff" strokeOpacity=".55" strokeWidth={1.6} strokeLinecap="round" fill="none" />
        <g transform="translate(10.5 10.5)">
          <circle r={6} className="crew__badge" />
          <text y={2.6} textAnchor="middle" className="crew__initial">{d.initial}</text>
        </g>
        {carrying && <g transform="translate(5 -27)"><g className="pop-in"><use href="#o-bag" width={20} height={20} /></g></g>}
        {ledger && <g transform="translate(-24 -26)"><g className="pop-in"><use href="#o-ledger" width={17} height={17} /></g></g>}
      </g>
    </g>
  );
}

function BoardImpl(props: Props) {
  const { level, crew, state, mode, selected, paths, showCones = true, showPatrols = true, pins, highlight, interactive, grab, onTile, tip, focus, className, targets, aim, gearMarks, focusGuard, spotGuard } = props;
  const uid = useId().replace(/:/g, '');
  const watched = useMemo(() => watchedTiles(level, state, crew), [level, state, crew]);
  const vbW = level.w * T, vbH = level.h * T;
  const detail = mode !== 'mini';
  const m = useMemo(() => margins(level), [level]);

  const byTile = new Map<string, CrewId[]>();
  state.crew.forEach((c) => { const k = key(c.pos); byTile.set(k, [...(byTile.get(k) ?? []), c.id]); });

  const floorTiles: Pt[] = [];
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) if (!level.walls[y][x]) floorTiles.push({ x, y });
  const vanDir = outward(level, level.exit);
  const vo = DIRS[vanDir];
  const vanDist = T / 2 + 8 + VAN_LEN / 2;

  const cone = (tiles: Pt[], from: Pt, range: number, grad: string, id: string, tint: number, state?: 'lit' | 'dim') => (
    <g key={id} className={state ? `cone--${state}` : undefined}>
      <clipPath id={id}>{tiles.map((t) => <rect key={key(t)} x={t.x * T - 0.5} y={t.y * T - 0.5} width={T + 1} height={T + 1} />)}</clipPath>
      <g clipPath={`url(#${id})`} className="cone-soft"><circle cx={cx(from)} cy={cy(from)} r={(range + 0.7) * T} fill={`url(#${grad})`} /></g>
      {state === 'lit' && tiles.map((t) => <rect key={`l${key(t)}`} x={t.x * T + 1.5} y={t.y * T + 1.5} width={T - 3} height={T - 3} rx={6} className="cone-hit" />)}
      {detail && tiles.map((t) => <rect key={`s${key(t)}`} x={t.x * T + 3} y={t.y * T + 3} width={T - 6} height={T - 6} rx={5} className="search" style={{ opacity: tint }} />)}
    </g>
  );

  return (
    <svg viewBox={`${-m.W} ${-m.N} ${vbW + m.W + m.E} ${vbH + m.N + m.S}`} className={`board board--${mode} ${className ?? ''}`} role="img" aria-label={`Floor plan of ${level.name}`}>
      <rect x={-m.W} y={-m.N} width={vbW + m.W + m.E} height={vbH + m.N + m.S} fill="url(#tex-asphalt)" />
      <Interior level={level} detail={detail} />

      {showCones && watched.cameras.map((c, i) => c.tiles.length > 0 && cone(c.tiles, c.pos, 4, 'camGrad', `${uid}c${i}`, 0.6))}
      {showCones && watched.guards.map((g, i) => g.tiles.length > 0 && cone(g.tiles, g.pos, 3, 'coneGrad', `${uid}g${i}`, 1, spotGuard == null ? undefined : spotGuard === i ? 'lit' : 'dim'))}

      {showPatrols && detail && level.guards.map((g) => (
        <path key={g.id} d={routePath(g.route, g.route.length > 2 && manhattan(g.route[0], g.route[g.route.length - 1]) === 1 && new Set(g.route.map(key)).size === g.route.length)} className="patrol" />
      ))}

      {detail && level.rooms.map((r) => (
        <text key={r.label + r.x0} x={((r.x0 + r.x1 + 1) / 2) * T} y={r.y0 * T + 4} className="room-label" textAnchor="middle">{r.label}</text>
      ))}

      {/* furniture and objects */}
      {level.furniture.map((f, i) => <Img key={`f${i}`} href={PROP[f.kind]} p={f.pos} w={T * 1.02} h={T * 1.02} />)}
      {level.ledger && !state.ledgerTaken && <g className="bob"><use href="#o-ledger" x={level.ledger.x * T + 7} y={level.ledger.y * T + 5} width={26} height={26} /></g>}
      <Img href={PROP.van} p={level.exit} w={40} h={VAN_LEN} rot={ROT[vanDir]} dx={vo.x * vanDist} dy={vo.y * vanDist} className="van" />
      <g transform={`translate(${cx(level.exit) + vo.x * (vanDist - VAN_LEN / 2 - 2)} ${cy(level.exit) + vo.y * (vanDist - VAN_LEN / 2 - 2)})`} className="no-hit">
        <ellipse rx={vo.x ? 10 : 22} ry={vo.y ? 10 : 22} fill="url(#lampPool)" className="light" />
      </g>

      {state.crates.map((c, i) => (
        <g key={i} className="token" style={{ transform: `translate(${c.x * T}px, ${c.y * T}px)` }}>
          <image href={PROP.crate} x={0} y={0} width={T} height={T} />
        </g>
      ))}

      <g className={`vault ${state.vaultOpen ? 'vault--open' : ''}`}>
        <circle cx={cx(level.vault)} cy={cy(level.vault)} r={T * 0.85} fill="url(#gPinkGlow)" className="vault__glow no-hit" />
        <g transform={`translate(${cx(level.vault)} ${cy(level.vault)})`}>
          <g className="vault__img"><image href={PROP.vault} x={-24} y={-24} width={48} height={48} /></g>
        </g>
        {state.vaultProgress > 0 && !state.vaultOpen && (
          <circle cx={cx(level.vault)} cy={cy(level.vault)} r={20} fill="none" stroke="#FF4D7E" strokeWidth={3} strokeLinecap="round"
            strokeDasharray={`${(2 * Math.PI * 20 * state.vaultProgress) / 3} 200`} transform={`rotate(-90 ${cx(level.vault)} ${cy(level.vault)})`} className="vault__prog" />
        )}
        {detail && state.bagsLeft > 0 && (
          <g transform={`translate(${cx(level.vault) + 14} ${cy(level.vault) + 14})`} className="no-hit">
            <circle r={8} fill="#0A0B0F" stroke="#FF4D7E" strokeWidth={1.4} /><text y={3.2} textAnchor="middle" className="badge-t">{state.bagsLeft}</text>
          </g>
        )}
      </g>

      <Walls level={level} />
      {detail && <LampHeads level={level} />}

      {/* cameras sit on the wall where two walls meet, angled into the room */}
      {level.cameras.map((c, i) => {
        const w = watched.cameras[i];
        const [a, b] = c.inward;
        const ia = DIRS[a], ib = DIRS[b];
        const ox = -(ia.x + ib.x), oy = -(ia.y + ib.y);
        const mx = cx(c.pos) + ox * (T / 2 + F - 9), my = cy(c.pos) + oy * (T / 2 + F - 9);
        const d = DIRS[w.dir];
        const vx = -ox + d.x * 0.9, vy = -oy + d.y * 0.9;
        const ang = (Math.atan2(vx, -vy) * 180) / Math.PI;
        const left = w.hacked ? w.until - state.turn : 0;
        return (
          <g key={c.id} className={`cam ${w.off ? 'cam--off' : ''} ${w.hacked ? 'cam--hacked' : ''}`}>
            <g transform={`translate(${mx} ${my})`}>
              <circle r={7} fill="#1d2027" stroke="#4a4f5a" strokeWidth={1.2} />
              <g style={{ transform: `rotate(${ang}deg)` }} className="spr"><image href={PROP.camera} x={-18} y={-21} width={36} height={36} /></g>
              <circle cx={ox * -2 + 5} cy={oy * -2 - 5} r={2} className="rec" fill="#ff3d5e" />
              {w.hacked && (
                <g className="hackbadge" transform={`translate(${-ox * 16} ${-oy * 16})`}>
                  <circle r={8.5} /><text y={3.4} textAnchor="middle">{left}</text>
                </g>
              )}
              {w.off && !w.hacked && <path d="M-7 -7l14 14m0 -14l-14 14" stroke="#FF4D7E" strokeWidth={2.6} strokeLinecap="round" />}
            </g>
          </g>
        );
      })}

      {level.lasers.map((l, i) => {
        const w = watched.lasers[i];
        return (
          <g key={l.id} className={`laser ${w.on ? 'is-on' : w.off ? 'is-cut' : 'is-idle'} ${w.hacked ? 'is-hacked' : ''}`}>
            <line x1={cx(l.a)} y1={cy(l.a)} x2={cx(l.b)} y2={cy(l.b)} className="laser__glow" />
            <line x1={cx(l.a)} y1={cy(l.a)} x2={cx(l.b)} y2={cy(l.b)} className="laser__beam" />
            <line x1={cx(l.a)} y1={cy(l.a)} x2={cx(l.b)} y2={cy(l.b)} className="laser__core" />
            {[l.a, l.b].map((p, k) => (
              <g key={k} transform={`translate(${cx(p)} ${cy(p)})`}>
                <rect x={-8} y={-8} width={16} height={16} rx={3} fill="#2b2e36" stroke="#9aa0ab" strokeWidth={1} />
                <circle r={4} fill="url(#gAmberGlow)" className="laser__eye" />
              </g>
            ))}
          </g>
        );
      })}

      {paths && crew.map((id) => {
        const pts = paths[id];
        if (!pts || pts.length < 2) return null;
        const sel = id === selected;
        const d = routePath(pts, false);
        if (!sel) return <path key={id} d={d} className="plan__other" />;
        const waits: { p: Pt; n: number }[] = [];
        for (let i = 1; i < pts.length; i++) {
          if (eq(pts[i], pts[i - 1])) {
            const last = waits[waits.length - 1];
            if (last && eq(last.p, pts[i])) last.n += 1; else waits.push({ p: pts[i], n: 1 });
          }
        }
        return (
          <g key={id} className="plan no-hit">
            <path d={d} className="plan__glow" />
            <path d={d} className="plan__line" />
            <path d={d} className="plan__flow" />
            {pts.slice(1).map((p, i) => !eq(p, pts[i]) && <circle key={i} cx={cx(p)} cy={cy(p)} r={3.3} className="plan__pip" />)}
            {waits.map((w, i) => (
              <g key={`w${i}`} transform={`translate(${cx(w.p) - 13} ${cy(w.p) - 15})`}>
                <rect x={-11} y={-7} width={22} height={14} rx={7} className="plan__wait" />
                <text y={3.5} textAnchor="middle" className="plan__wait-t">+{w.n}</text>
              </g>
            ))}
          </g>
        );
      })}

      {showPatrols && mode !== 'mini' && level.guards.map((g, i) => {
        const gs = state.guards[i];
        if (gs.stall > 0 || focusGuard === i) return null;
        const now = guardPos(g, gs.idx);
        const nx = guardForecast(level, state, i, 1)[0];
        if (eq(now, nx.p)) return null;
        return (
          <g key={`ns${g.id}`} className="nextstep no-hit" transform={`translate(${cx(nx.p)} ${cy(nx.p)})`}>
            <g style={{ transform: `rotate(${ROT[nx.dir]}deg)` }}>
              <g className="nextstep__in"><circle r={9} className="nextstep__disc" /><path d="M-5 2.5 0 -3.5 5 2.5" className="nextstep__chev" /></g>
            </g>
          </g>
        );
      })}

      {focusGuard != null && level.guards[focusGuard] && (() => {
        const g = level.guards[focusGuard];
        const steps = guardForecast(level, state, focusGuard, Math.min(Math.max(g.route.length, 6), 14));
        const seen = new Map<string, number[]>();
        steps.forEach((st) => { const k = key(st.p); seen.set(k, [...(seen.get(k) ?? []), st.turn]); });
        const start = guardPos(g, state.guards[focusGuard].idx);
        const d = [start, ...steps.map((x) => x.p)].map((p, k) => `${k ? 'L' : 'M'}${cx(p)} ${cy(p)}`).join(' ');
        return (
          <g className="gfocus no-hit">
            <path d={d} className="gfocus__line" />
            {[...seen.entries()].map(([k, turns], j) => {
              const [x, y] = k.split(',').map(Number);
              return (
                <g key={k} transform={`translate(${x * T + T / 2} ${y * T + T / 2})`}>
                  <g className="gfocus__pip" style={{ animationDelay: `${j * 40}ms` }}>
                    <rect x={turns.length > 1 ? -15 : -10} y={-8} width={turns.length > 1 ? 30 : 20} height={16} rx={8} />
                    <text y={3.6} textAnchor="middle">{turns.length > 1 ? `${turns[0]}·${turns[1]}` : turns[0]}</text>
                  </g>
                </g>
              );
            })}
          </g>
        );
      })()}

      {state.smoke.filter((sm) => state.turn < sm.until).map((sm, i) => (
        <g key={`sm${sm.x},${sm.y},${sm.until}`} transform={`translate(${sm.x * T + T / 2} ${sm.y * T + T / 2})`} className="smoke no-hit">
          {[[-22, -18, 26], [18, -20, 24], [-20, 16, 25], [20, 18, 27], [0, 0, 32], [0, -30, 20], [0, 30, 20], [-32, 0, 20], [32, 0, 20]].map(([x, y, r], k) => (
            <circle key={k} cx={x} cy={y} r={r} className="smoke__puff" style={{ animationDelay: `${-k * 0.7 - i}s` }} />
          ))}
          <g transform="translate(0 -46)" className="smoke__tag"><rect x={-17} y={-9} width={34} height={18} rx={9} /><text y={4} textAnchor="middle">{sm.until - state.turn}</text></g>
        </g>
      ))}

      {level.guards.map((g, i) => {
        const gs = state.guards[i];
        const p = guardPos(g, gs.idx);
        const dir = guardFacing(g, gs.idx);
        return (
          <g key={g.id} className={`token guard ${gs.stall ? 'guard--stalled' : ''} ${gs.asleep ? 'guard--asleep' : ''} ${focusGuard === i ? 'guard--focus' : ''}`} style={{ transform: `translate(${p.x * T}px, ${p.y * T - 3}px)` }}>
            <circle cx={20} cy={20} r={17} className="guard__ring" />
            <g style={{ transform: `rotate(${ROT[dir]}deg)`, transformOrigin: '20px 20px' }} className="guard__body"><image href={PROP.guard} x={-1} y={-1} width={T + 2} height={T + 2} /></g>
            {gs.asleep && <g transform="translate(30 -4)" className="zz"><text className="zz__a">z</text><text className="zz__b" x={7} y={-8}>z</text><text className="zz__c" x={14} y={-17}>Z</text></g>}
            {gs.stall > 0 && !gs.asleep && <g transform="translate(20 -6)"><rect x={-13} y={-8} width={26} height={14} rx={7} fill="#EDE6DC" /><text y={3} textAnchor="middle" className="guard__chat">chat</text></g>}
          </g>
        );
      })}

      {paths && mode === 'plan' && crew.map((id) => {
        if (id === selected) return null;
        const pts = paths[id];
        const end = pts?.[pts.length - 1];
        const now = state.crew.find((c) => c.id === id)?.pos;
        if (!end || !now || eq(end, now)) return null;
        return <CrewToken key={`ghost-${id}`} id={id} pos={end} sel={false} off={0} scale={0.72} carrying={false} ledger={false} ghost />;
      })}

      {state.crew.map((c) => {
        const ids = byTile.get(key(c.pos)) ?? [c.id];
        const n = ids.length;
        const off = (ids.indexOf(c.id) - (n - 1) / 2) * (n > 1 ? 15 : 0);
        return <CrewToken key={c.id} id={c.id} pos={c.pos} sel={c.id === selected} off={off} scale={n > 1 ? 0.78 : 1} carrying={c.carrying === 'bag'} ledger={!!c.ledger} />;
      })}

      {gearMarks && gearMarks.map((m, i) => (
        <g key={`gm${i}`} className="no-hit gearmark">
          {!eq(m.p, m.from) && <line x1={cx(m.from)} y1={cy(m.from)} x2={cx(m.p)} y2={cy(m.p)} className="gearmark__line" />}
          <g transform={`translate(${cx(m.p)} ${cy(m.p)})`}>
            <circle r={13} className="gearmark__disc" />
            <image href={GEAR_ICON[m.gear]} x={-11} y={-11} width={22} height={22} />
          </g>
        </g>
      ))}

      {targets && aim && (
        <g className="no-hit aimset">
          {aim === 'smoke'
            ? targets.map((t) => <rect key={key(t)} x={t.x * T + 4} y={t.y * T + 4} width={T - 8} height={T - 8} rx={8} className="aim__tile" />)
            : targets.map((t, i) => (
              <g key={key(t)} transform={`translate(${cx(t)} ${cy(t)})`}>
                <g className="aim__ring" style={{ animationDelay: `${i * 0.12}s` }}><circle r={17} /><path d="M0 -24v8M0 24v-8M-24 0h8M24 0h-8" /></g>
              </g>
            ))}
        </g>
      )}

      {tip && (
        <g transform={`translate(${cx(tip.p)} ${cy(tip.p)})`} className="no-hit">
          {tip.holding && <circle key={tip.holdKey} r={21} className="hold-ring" />}
          <g transform="translate(0 -33)" className="tip">
            <rect x={-19} y={-10} width={38} height={20} rx={10} />
            <text y={4.5} textAnchor="middle">T{tip.turn}</text>
          </g>
        </g>
      )}

      {focus && <g transform={`translate(${cx(focus)} ${cy(focus)})`} className="no-hit"><rect x={-T / 2 + 1} y={-T / 2 + 1} width={T - 2} height={T - 2} rx={8} className="focus-ring" /></g>}

      {highlight && (
        <g transform={`translate(${cx(highlight)} ${cy(highlight)})`} className="no-hit">
          <circle r={26} fill="url(#gAmberGlow)" opacity={0.6} />
          <g className="alert-ring"><circle r={19} fill="none" stroke="#F5B54A" strokeWidth={2.5} /></g>
        </g>
      )}

      {pins && (
        <g className="no-hit">
          <Pin p={level.entry} label="Entry" dy={level.entry.y === 0 ? 30 : -28} />
          <Pin p={level.vault} label="Vault" />
          <Pin p={{ x: level.exit.x + vo.x * 1.6, y: level.exit.y + vo.y * 1.6 }} label="Van" dy={-22} />
        </g>
      )}

      {(interactive || onTile) && [...floorTiles, ...(targets ?? []).filter((t) => isSolid(level, t))].map((p) => (
        <rect key={`hit${key(p)}`} data-tile={`${p.x},${p.y}`} x={p.x * T} y={p.y * T} width={T} height={T} fill="transparent" className="hit"
          style={grab?.has(key(p)) ? { touchAction: 'none' } : undefined} onClick={onTile ? () => onTile(p) : undefined} />
      ))}
    </svg>
  );
}

function Pin({ p, label, dy = -28 }: { p: Pt; label: string; dy?: number }) {
  const w = label.length * 7.4 + 22;
  return (
    <g transform={`translate(${cx(p)} ${cy(p)})`}>
      <g className="pin">
        <line x1={0} y1={0} x2={0} y2={dy + (dy < 0 ? 9 : -9)} stroke="#FF4D7E" strokeWidth={2} />
        <circle r={3.5} fill="#FF4D7E" />
        <g transform={`translate(0 ${dy})`}>
          <rect x={-w / 2} y={-11} width={w} height={22} rx={11} fill="url(#gPinkBall)" />
          <text y={4.2} textAnchor="middle" className="pin__text">{label}</text>
        </g>
      </g>
    </g>
  );
}

export const Board = memo(BoardImpl);

export function BoardStage({ mode, children, className }: { mode: BoardMode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`stage stage--${mode} ${className ?? ''}`}>
      <div className="stage__plane">
        {children}
        <div className="stage__edge" />
      </div>
      <div className="stage__shadow" />
    </div>
  );
}

export const dirArrow: Record<string, string> = { N: '↑', E: '→', S: '↓', W: '←', WAIT: '·' };
