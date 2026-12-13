import { useMemo } from 'react';
import { streakOf, statsOf, useStore } from '../../store';
import { fmtCountdown, fmtDay, fmtK, fmtMoney, fmtNum, msToMidnight, todayKey } from '../../game/daily';
import { initialState, maxTake } from '../../game/sim';
import { Board, BoardStage } from '../components/Board';
import { Btn, TabBar, TiltCard } from '../components/Chrome';
import { IconBars, IconFlame, IconLoot, IconMoves } from '../components/Icons';
import { haptic, st, useNow } from '../motion';
import { Ico } from '../components/Sprites';
import { useDraft, useLevel } from '../useGame';
import { CashChip } from './Career';
import { SideJobs } from '../components/SideJobs';
import { streakThrough } from '../../game/side';

export function Home() {
  const k = todayKey();
  const level = useLevel(k);
  const history = useStore((s) => s.history);
  const career = useStore((s) => s.career);
  const go = useStore((s) => s.go);
  const openDay = useStore((s) => s.openDay);
  const showRun = useStore((s) => s.showRun);
  const draft = useDraft();
  const now = useNow();
  const streak = streakOf(history);
  const stats = statsOf(history);
  const today = history[k];
  const state0 = useMemo(() => initialState(level, []), [level]);

  const cta = today ? 'See today\'s result' : draft.crew.length ? 'Continue planning' : 'Plan the job';
  const onCta = () => {
    openDay(k);
    if (today) { showRun(today); go('result'); }
    else go(draft.crew.length ? 'plan' : 'briefing');
  };

  const fresh = Object.keys(history).length === 0 && career.done === 0;
  const warm = [...career.offers].sort((a, b) => a.d - b.d)[0];
  return (
    <div className="screen home has-tabs">
      <header className="home__head rise" style={st(0)}>
        <div>
          <h1 className="h-xl">Heist {fmtNum(level.number)}</h1>
          <p className="muted">{fmtDay(k)}</p>
        </div>
        <div className="home__chips">
          <div className={`chip ${streak ? 'chip--hot' : ''}`}><IconFlame size={18} /><span>{streak} day streak</span></div>
          <button onClick={() => go('career')} aria-label="Open the safehouse"><CashChip /></button>
        </div>
      </header>

      {fresh && warm && (
        <TiltCard className="warmup rise" style={st(1)} max={6} onClick={() => { haptic(10); useStore.getState().openContract(`contract-${warm.n}-d${warm.d}`); go('briefing'); }}>
          <div className="warmup__badge">1</div>
          <div className="warmup__body">
            <p className="eyebrow">NEW HERE?</p>
            <b>Start with a warm-up job</b>
            <p className="muted small">One guard, plenty of time. Jobs get harder as you get better.</p>
          </div>
          <span className="chev">›</span>
        </TiltCard>
      )}

      <TiltCard className="casefile rise" style={st(1)} max={6}>
        <div className="casefile__diorama">
          <BoardStage mode="mini">
            <Board level={level} crew={[]} state={state0} mode="mini" showPatrols={false} />
          </BoardStage>
        </div>
        <div className="casefile__body">
          <div className="casefile__tags"><p className="eyebrow">TARGET</p>{level.tier === 3 ? <span className="badge badge--big"><Ico id="i-laser" size={18} />Big score</span> : level.tier === 1 ? <span className="badge badge--easy">Easy job</span> : null}</div>
          <h2 className="h-lg">{level.name}</h2>
          <p className="muted">{level.district} · Vault job</p>
          <div className="facts">
            <div className="fact"><span className="fact__label"><IconBars size={16} />Difficulty</span>
              <span className="diff">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= level.difficulty ? 'on' : ''} style={st(i)} />)}</span></div>
            <div className="fact"><span className="fact__label"><IconLoot size={16} />Loot</span><span className="mono fact__v">{fmtMoney(maxTake(level))}</span></div>
            <div className="fact"><span className="fact__label"><IconMoves size={16} />Turns</span><span className="mono fact__v">{level.turns}</span></div>
          </div>
        </div>
      </TiltCard>

      <div className="rise" style={st(2)}><Btn onClick={onCta}>{cta}</Btn></div>
      <SideJobs className="rise" dateKey={k} done={today ? (career.sideDone?.[k]?.ids ?? []) : null} streak={today ? streak : streakThrough(Object.keys(history), k)} paid={career.sideDone?.[k]?.paid} />
      <p className="countdown rise" style={st(3)}>Next job in <span className="mono">{fmtCountdown(msToMidnight(now))}</span></p>

      <div className="statrow rise" style={st(4)}>
        <div><b>{stats.cleared}</b><span>cleared</span></div>
        <div><b>{stats.busted}</b><span>busted</span></div>
        <div><b>{stats.best ? fmtK(stats.best) : '–'}</b><span>best take</span></div>
      </div>
      <TabBar />
    </div>
  );
}
