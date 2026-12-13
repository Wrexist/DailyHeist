import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CrewId, GearId, Kit, Outcome, SimResult } from './game/types';
import { DAILY_D, buy as buyItem, newCareer, refillOffers, settleContract, settleDaily, settleSide, toggleLoadout as toggleKit, type Career, type Purchase, type RunGrade } from './game/career';
import { levelFor, tierFor } from './game/level';
import { judgeSide, streakThrough, type SideResult } from './game/side';
import type { Plans } from './game/sim';
import { dateKeyOf, parseKey, todayKey } from './game/daily';

export interface RunRecord {
  dateKey: string;
  number: number;
  levelName: string;
  crew: CrewId[];
  plans: Plans;
  outcome: Outcome;
  take: number;
  turnsUsed: number;
  budget: number;
  heat: number;
  squares: SimResult['squares'];
  bustedReason: string | null;
  at: number;
  medal?: 'gold' | 'silver' | 'bronze' | null;
  kit?: Kit;
  extra?: number;
}

export interface Settle { paid: number; repGain: number; levelUp: boolean; mode: 'daily' | 'career'; skillFrom: number; skillTo: number; side?: SideResult }

export function gradeOf(r: RunRecord): RunGrade {
  if (r.outcome === 'busted') return 'busted';
  return r.medal ?? 'empty';
}

/** Difficulty of a contract key: `contract-N-dD`, or old `contract-N-tT` saves. */
export function contractD(key: string): number {
  const m = /^contract-\d+-([dt])(\d+)$/.exec(key);
  if (!m) return 0;
  return m[1] === 'd' ? Number(m[2]) : DAILY_D[Number(m[2]) as 1 | 2 | 3];
}

export type Screen = 'welcome' | 'howto' | 'home' | 'briefing' | 'crew' | 'plan' | 'replay' | 'result' | 'archive' | 'stats' | 'roster' | 'career' | 'market';

interface Persisted {
  onboarded: boolean;
  history: Record<string, RunRecord>;
  drafts: Record<string, { crew: CrewId[]; plans: Plans }>;
  career: Career;
  /** One-time coach marks already shown. */
  seen: Record<string, true>;
}

interface Session {
  screen: Screen;
  back: Screen[];
  activeDate: string;
  practice: boolean;
  lastRun: RunRecord | null;
  /** Practice runs live here only; they never touch history. */
  practiceRun: RunRecord | null;
  /** Career contract being played, as its level key (contract-n-tT), or null. */
  contract: string | null;
  lastSettle: Settle | null;
}

interface Actions {
  go: (s: Screen, opts?: { replace?: boolean }) => void;
  pop: () => void;
  finishOnboarding: () => void;
  openDay: (dateKey: string) => void;
  setCrew: (crew: CrewId[]) => void;
  setPlans: (plans: Plans) => void;
  saveRun: (r: RunRecord) => void;
  showRun: (r: RunRecord) => void;
  openContract: (levelKey: string) => void;
  buy: (p: Purchase) => boolean;
  toggleLoadout: (g: GearId) => void;
  markSeen: (id: string) => void;
}

export type Store = Persisted & Session & Actions;

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      onboarded: false,
      history: {},
      drafts: {},
      career: newCareer(),
      seen: {},
      contract: null,
      lastSettle: null,
      screen: 'welcome',
      back: [],
      activeDate: todayKey(),
      practice: false,
      lastRun: null,
      practiceRun: null,

      go: (screen, opts) => set((s) => ({ screen, back: opts?.replace ? s.back : [...s.back, s.screen].slice(-12), ...(screen === 'home' || screen === 'archive' || screen === 'stats' || screen === 'career' ? { contract: null } : {}) })),
      pop: () => set((s) => (s.back.length ? { screen: s.back[s.back.length - 1], back: s.back.slice(0, -1) } : { screen: 'home' })),
      finishOnboarding: () => set({ onboarded: true, screen: 'home', back: [] }),
      openDay: (dateKey) => {
        const practice = dateKey !== todayKey();
        set({ activeDate: dateKey, practice, contract: null });
      },
      openContract: (levelKey) => set({ contract: levelKey, practice: false }),
      buy: (p) => {
        const next = buyItem(get().career, p);
        if (!next) return false;
        set({ career: next });
        return true;
      },
      toggleLoadout: (g) => set((s) => ({ career: toggleKit(s.career, g) })),
      markSeen: (id) => set((s) => ({ seen: { ...s.seen, [id]: true } })),
      setCrew: (crew) => set((s) => ({ drafts: { ...s.drafts, [draftKey(s)]: { crew, plans: {} } } })),
      setPlans: (plans) => set((s) => {
        const k = draftKey(s);
        return { drafts: { ...s.drafts, [k]: { crew: s.drafts[k]?.crew ?? [], plans } } };
      }),
      saveRun: (r) => {
        const st = get();
        const grade = gradeOf(r);
        const spare = Math.max(0, r.budget - r.turnsUsed);
        if (st.contract) {
          const n = Number(st.contract.split('-')[1]);
          const res = settleContract(st.career, n, contractD(st.contract), r.take, grade, spare);
          set({ career: res.career, lastRun: r, practiceRun: null, lastSettle: { paid: res.paid, repGain: res.repGain, levelUp: res.levelUp, mode: 'career', skillFrom: res.skillFrom, skillTo: res.skillTo } });
        } else if (st.practice) set({ practiceRun: r, lastRun: r, lastSettle: null });
        else {
          const res = settleDaily(st.career, r.dateKey, r.take, grade, tierFor(r.dateKey), spare);
          // Side jobs pay once per date, with the first daily run only.
          const first = st.career.dailyPaid[r.dateKey] === undefined;
          const side = first ? judgeSide(r.dateKey, r, levelFor(r.dateKey, r.number), streakThrough(Object.keys(st.history), r.dateKey)) : undefined;
          const career = side ? settleSide(res.career, r.dateKey, side) : res.career;
          set((s) => ({ history: { ...s.history, [r.dateKey]: r }, lastRun: r, career, lastSettle: { paid: res.paid, repGain: res.repGain, levelUp: res.levelUp, mode: 'daily', skillFrom: res.skillFrom, skillTo: res.skillTo, side } }));
        }
      },
      showRun: (r) => set({ lastRun: r, lastSettle: null }),
    }),
    {
      name: 'daily-heist-v1',
      partialize: (s) => ({ onboarded: s.onboarded, history: s.history, drafts: s.drafts, career: s.career, seen: s.seen }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Persisted>;
        const old = p.career;
        const base = { ...newCareer(), ...(old ?? {}) };
        // Saves from before adaptive jobs: start the rating from what they've done, rebuild offers.
        if (old && typeof old.skill !== 'number') {
          base.skill = Math.min(3, (old.done ?? 0) * 0.5);
          base.fails = {};
          base.trend = [];
          base.offers = [];
        }
        return { ...current, ...p, career: refillOffers(base), seen: p.seen ?? {} };
      },
      onRehydrateStorage: () => (s) => { if (s) { s.screen = s.onboarded ? 'home' : 'welcome'; s.activeDate = todayKey(); s.contract = null; } },
    },
  ),
);

export const draftKey = (s: { activeDate: string; practice: boolean; contract?: string | null }) => (s.contract ? `c:${s.contract}` : `${s.practice ? 'p:' : ''}${s.activeDate}`);

export function streakOf(history: Record<string, RunRecord>) {
  const d = new Date();
  if (!history[dateKeyOf(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (history[dateKeyOf(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function statsOf(history: Record<string, RunRecord>) {
  const runs = Object.values(history);
  const cleared = runs.filter((r) => r.outcome === 'clean' || r.outcome === 'hot').length;
  const busted = runs.filter((r) => r.outcome === 'busted').length;
  const best = Math.max(0, ...runs.map((r) => r.take));
  const avg = runs.length ? Math.round(runs.reduce((a, r) => a + r.take, 0) / runs.length) : 0;
  const crewUse: Record<string, number> = {};
  runs.forEach((r) => r.crew.forEach((c) => { crewUse[c] = (crewUse[c] ?? 0) + 1; }));
  return { played: runs.length, cleared, busted, best, avg, clearRate: runs.length ? Math.round((cleared / runs.length) * 100) : 0, crewUse };
}

export const isPast = (k: string) => parseKey(k).getTime() < parseKey(todayKey()).getTime();
