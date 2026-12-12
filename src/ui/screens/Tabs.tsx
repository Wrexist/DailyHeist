import { useMemo, useState } from 'react';
import { statsOf, streakOf, useStore } from '../../store';
import { EPOCH, dateKeyOf, fmtK, fmtMoney, fmtNum, heistNumber, parseKey, todayKey } from '../../game/daily';
import { levelFor } from '../../game/level';
import { CREW } from '../../game/crew';
import { Board } from '../components/Board';
import { Ico } from '../components/Sprites';
import { TabBar, TiltCard } from '../components/Chrome';
import { IconBack } from '../components/Icons';
import { haptic, st } from '../motion';
import { PORTRAIT } from '../useGame';
import { initialState } from '../../game/sim';

export function Archive() {
  const history = useStore((s) => s.history);
  const go = useStore((s) => s.go);
  const openDay = useStore((s) => s.openDay);
  const showRun = useStore((s) => s.showRun);
  const t = parseKey(todayKey());
  const [month, setMonth] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const first = new Date(month.y, month.m, 1);
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const epoch = parseKey(EPOCH);
  const recent = Object.values(history).sort((a, b) => b.dateKey.localeCompare(a.dateKey)).slice(0, 4);

  const tap = (k: string) => {
    haptic(8);
    if (k === todayKey()) { go('home', { replace: true }); return; }
    const r = history[k];
    openDay(k);
    if (r) { showRun(r); go('result'); } else go('briefing');
  };
  const shift = (d: number) => { haptic(6); const n = new Date(month.y, month.m + d, 1); setMonth({ y: n.getFullYear(), m: n.getMonth() }); };
  const canPrev = new Date(month.y, month.m, 1) > epoch;
  const canNext = new Date(month.y, month.m + 1, 1) <= t;

  return (
    <div className="screen archive has-tabs">
      <h1 className="h-xl rise" style={st(0)}>Archive</h1>
      <div className="card cal rise" style={st(1)}>
        <div className="cal__head">
          <button onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month"><IconBack /></button>
          <h3 key={`${month.y}-${month.m}`} className="pop">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3>
          <button onClick={() => shift(1)} disabled={!canNext} className="flip" aria-label="Next month"><IconBack /></button>
        </div>
        <div className="cal__grid">
          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d) => <span key={d} className="cal__dow">{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} className="cal__day is-blank" />)}
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(month.y, month.m, i + 1);
            const k = dateKeyOf(d);
            const r = history[k];
            const before = d < epoch;
            const future = d > t;
            const cls = r ? (r.outcome === 'busted' ? 'is-busted' : 'is-cleared') : k === todayKey() ? 'is-today' : future || before ? 'is-future' : 'is-missed';
            return (
              <button key={k} className={`cal__day ${cls}`} style={st(i + lead)} disabled={future || before} onClick={() => tap(k)}>
                {i + 1}{k === todayKey() && <i />}
              </button>
            );
          })}
        </div>
        <div className="cal__legend"><span><i className="is-cleared" />Cleared</span><span><i className="is-busted" />Busted</span><span><i className="is-missed" />Missed</span></div>
      </div>
      {recent.length > 0 && (
        <div className="card list rise" style={st(2)}>
          {recent.map((r) => (
            <button key={r.dateKey} className="list__row" onClick={() => tap(r.dateKey)}>
              <MiniPlan dateKey={r.dateKey} />
              <span className="list__text"><span className="mono muted">{fmtNum(r.number)}</span><b>{r.levelName}</b></span>
              <span className={`mono list__v ${r.outcome === 'busted' ? 'amber' : ''}`}>{r.medal && <Ico id={`m-${r.medal}`} size={26} />}{r.outcome === 'busted' ? 'Busted' : fmtMoney(r.take)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="muted center small rise" style={st(3)}>Replay any past job. Practice runs don't count.</p>
      <TabBar />
    </div>
  );
}

function MiniPlan({ dateKey }: { dateKey: string }) {
  const level = useMemo(() => levelFor(dateKey, heistNumber(dateKey)), [dateKey]);
  const s = useMemo(() => initialState(level, []), [level]);
  return <span className="list__thumb"><Board level={level} crew={[]} state={s} mode="mini" showCones={false} showPatrols={false} /></span>;
}

export function Stats() {
  const history = useStore((s) => s.history);
  const s = statsOf(history);
  const streak = streakOf(history);
  const runs = Object.values(history);
  const clean = runs.filter((r) => r.outcome === 'clean').length;
  const hot = runs.filter((r) => r.outcome === 'hot').length;
  const total = Math.max(1, runs.length);
  return (
    <div className="screen stats has-tabs">
      <h1 className="h-xl rise" style={st(0)}>Stats</h1>
      <div className="statgrid">
        {[[`${streak}`, 'day streak'], [`${s.clearRate}%`, 'clear rate'], [s.avg ? fmtK(s.avg) : '–', 'avg take'], [`${s.played}`, 'jobs run'], [s.best ? fmtK(s.best) : '–', 'best take'], [`${s.busted}`, 'busted']].map(([v, l], i) => (
          <TiltCard key={l} className="statcard rise" style={st(i + 1)} max={12}><b className="mono">{v}</b><span>{l}</span></TiltCard>
        ))}
      </div>
      <div className="card dist rise" style={st(7)}>
        <h3>How your jobs ended</h3>
        <div className="dist__bar">
          <i className="c" style={{ ['--w' as string]: `${(clean / total) * 100}%` }} />
          <i className="h" style={{ ['--w' as string]: `${(hot / total) * 100}%` }} />
          <i className="b" style={{ ['--w' as string]: `${(s.busted / total) * 100}%` }} />
        </div>
        <div className="cal__legend"><span><i className="is-cleared" />Clean {clean}</span><span><i className="is-hot" />Hot {hot}</span><span><i className="is-busted" />Busted {s.busted}</span></div>
      </div>
      <div className="card soon rise" style={st(8)}>
        <h3>Daily leaderboards</h3>
        <p className="muted">Compare your take with every crew that ran the same job. Coming soon.</p>
      </div>
      <TabBar />
    </div>
  );
}

export function Roster() {
  const history = useStore((s) => s.history);
  const use = statsOf(history).crewUse;
  return (
    <div className="screen roster has-tabs">
      <h1 className="h-xl rise" style={st(0)}>Crew</h1>
      <p className="muted rise" style={st(1)}>Six specialists. You take three on every job.</p>
      <div className="rosterlist">
        {CREW.map((c, i) => (
          <TiltCard key={c.id} className="rostercard rise" style={st(i + 2)} max={6}>
            <img src={PORTRAIT[c.id]} alt="" draggable={false} />
            <div>
              <b>{c.name}</b><span className="eyebrow">{c.role}</span>
              <p>{c.detail}</p>
              <span className="mono muted small">{use[c.id] ?? 0} jobs</span>
            </div>
          </TiltCard>
        ))}
      </div>
      <TabBar />
    </div>
  );
}

