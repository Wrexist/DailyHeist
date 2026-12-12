import { useMemo } from 'react';
import { useStore, draftKey } from '../store';
import { adaptiveLevel, contractLevel, levelFor } from '../game/level';
import { careerKit, extraTurns } from '../game/career';
import { kitOf } from '../game/gear';
import type { Kit, Level } from '../game/types';
import { heistNumber } from '../game/daily';
import type { CrewId } from '../game/types';
import type { Plans } from '../game/sim';
import nix from '../assets/crew/nix.jpg';
import dolores from '../assets/crew/dolores.jpg';
import ray from '../assets/crew/ray.jpg';
import tomas from '../assets/crew/tomas.jpg';
import june from '../assets/crew/june.jpg';
import vic from '../assets/crew/vic.jpg';
import tNix from '../assets/crew/token-nix.jpg';
import tDolores from '../assets/crew/token-dolores.jpg';
import tRay from '../assets/crew/token-ray.jpg';
import tTomas from '../assets/crew/token-tomas.jpg';
import tJune from '../assets/crew/token-june.jpg';
import tVic from '../assets/crew/token-vic.jpg';

export const PORTRAIT: Record<CrewId, string> = { nix, dolores, ray, tomas, june, vic };
export const TOKEN: Record<CrewId, string> = { nix: tNix, dolores: tDolores, ray: tRay, tomas: tTomas, june: tJune, vic: tVic };

/** Level key: a date (YYYY-MM-DD) or a career contract (contract-N-tT). */
export function levelByKey(k: string): Level {
  const m = /^contract-(\d+)-t(\d)$/.exec(k);
  if (m) return contractLevel(Number(m[1]), Number(m[2]) as 1 | 2 | 3);
  const a = /^contract-(\d+)-d(\d+)$/.exec(k);
  if (a) return adaptiveLevel(Number(a[1]), Number(a[2]));
  return levelFor(k, heistNumber(k));
}

export function useLevel(levelKey?: string) {
  const active = useStore((s) => s.contract ?? s.activeDate);
  const k = levelKey ?? active;
  return useMemo(() => levelByKey(k), [k]);
}

/** The kit and extra turns for the job being planned. Daily: the fixed daily kit. Career: your loadout. */
export function useJobKit(level: Level): { kit: Kit; extra: number; career: boolean } {
  const contract = useStore((s) => s.contract);
  const career = useStore((s) => s.career);
  return useMemo(() => (contract ? { kit: careerKit(career), extra: extraTurns(career), career: true } : { kit: kitOf(level.kit, 1), extra: 0, career: false }), [contract, career, level]);
}

const EMPTY: { crew: CrewId[]; plans: Plans } = { crew: [], plans: {} };
export function useDraft() {
  return useStore((s) => s.drafts[draftKey(s)] ?? EMPTY);
}
