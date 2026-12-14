import type { Dir, Level } from './types';
import { camDir, laserOn } from './geometry';

export interface TurnSecurity {
  turn: number;
  /** One flag per laser: is the beam live on this turn (before gear). */
  lasers: boolean[];
  /** One facing per camera on this turn. */
  cams: Dir[];
  /** True when any camera swings to a new facing on this turn. */
  swing: boolean;
}

/** The fixed security schedule for turns 1..n. Pure and deterministic: lasers and cameras never depend on the crew. */
export function securityTimeline(level: Level, n: number): TurnSecurity[] {
  return Array.from({ length: n }, (_, i) => {
    const turn = i + 1;
    const cams = level.cameras.map((c) => camDir(c, turn));
    const prev = level.cameras.map((c) => camDir(c, turn - 1));
    return {
      turn,
      lasers: level.lasers.map((l) => laserOn(l, turn)),
      cams,
      swing: cams.some((d, k) => d !== prev[k]),
    };
  });
}

/** Plain text for screen readers. */
export function describeSecurity(t: TurnSecurity): string {
  const parts: string[] = [];
  if (t.lasers.length) parts.push(t.lasers.map((on, i) => `laser ${i + 1} ${on ? 'live' : 'off'}`).join(', '));
  if (t.cams.length) parts.push(t.cams.map((d, i) => `camera ${i + 1} faces ${d}`).join(', '));
  return `Turn ${t.turn}: ${parts.join('; ') || 'no timed security'}`;
}
