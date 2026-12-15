import { useMemo, useState } from 'react';
import { streakOf, useStore } from '../../store';
import { fmtCountdown, fmtMoney, fmtNum, msToMidnight } from '../../game/daily';
import { maxTake, simulate } from '../../game/sim';
import { bustReport } from '../../game/bust';
import { crewDef } from '../../game/crew';
import { Board, BoardStage } from '../components/Board';
import { Btn } from '../components/Chrome';
import { IconCheck, IconEye, IconFlame, IconShare } from '../components/Icons';
import { st, useCountUp, useNow } from '../motion';
import { useLevel } from '../useGame';
import { headline, shareRun } from '../../share';
import { MEDAL_HINT, MEDAL_NAME, headline as newsFor, medalFor } from '../../game/medal';
import { Ico } from '../components/Sprites';
import { TiltCard } from '../components/Chrome';
import { repLevel, skillName } from '../../game/career';
import { PROP } from '../assets';
import { SideJobs } from '../components/SideJobs';
import { streakThrough } from '../../game/side';

export function Result() {
  const run = useStore((s) => s.lastRun);
  const history = useStore((s) => s.history);
  const go = useStore((s) => s.go);
  const practice = useStore((s) => s.practice);
  const settle = useStore((s) => s.lastSettle);
  const career = useStore((s) => s.career);
  const contract = useStore((s) => s.contract);
  const isContract = !!run?.dateKey.startsWith('contract-');
  const paid = useCountUp(settle?.paid ?? 0, 1400, 600);
  const level = useLevel(run?.dateKey);
  const now = useNow();
  const [note, setNote] = useState<string | null>(null);
  const take = useCountUp(run?.take ?? 0);
  const sim = useMemo(() => (run ? simulate(level, run.crew, run.plans, { kit: run.kit, extraTurns: run.extra }) : null), [level, run]);
  const report = useMemo(() => (run ? bustReport(level, run.crew, run.plans, { kit: run.kit, extraTurns: run.extra }) : null), [level, run]);
  if (!run || !sim) return null;
  const busted = run.outcome === 'busted';
  const last = sim.frames[sim.frames.length - 1];
  const spot = last.events.find((e) => e.type === 'spotted')?.at ?? null;
  const ok = run.outcome === 'clean' || run.outcome === 'hot';

  const share = async () => {
    const r = await shareRun(run, level);
    setNote(r === 'copied' ? 'Result copied' : r === 'downloaded' ? 'Image saved, text copied' : null);
    if (r !== 'shared') setTimeout(() => setNote(null), 2200);
  };

  return (
    <div className={`screen result result--${run.outcome}`}>
      {ok && <div className="confetti" aria-hidden>{Array.from({ length: 22 }, (_, i) => <i key={i} style={st(i)} />)}</div>}
      <div className="result__head">
        <p className="eyebrow rise" style={st(0)}>HEIST {fmtNum(run.number)} · {run.levelName.toUpperCase()}</p>
        {practice && <span className="badge rise" style={st(0)}>Practice</span>}
        <h1 className="result__title slam">{headline(run.outcome).replace('.', '')}<span className={busted ? 'dot-amber' : ''}>.</span></h1>
        {busted || run.outcome === 'empty'
          ? <p className="result__sub rise" style={st(2)}>{run.take > 0 ? <>You got <b className="mono">{fmtMoney(take)}</b> out{busted ? ' before the alarm.' : '.'}</> : busted ? 'Nothing got out before the alarm.' : 'Nobody carried a bag to the van.'}</p>
          : <div className="result__take rise" style={st(2)}><span className="mono">{fmtMoney(take)}</span><i className="underline" /></div>}
      </div>

      {(() => {
        const medal = run.medal !== undefined ? run.medal : medalFor(run, level);
        const news = newsFor(level, run, medal);
        return (
          <>
            <div className={`medal-row rise ${medal ? `medal-row--${medal}` : 'medal-row--none'}`} style={st(3)}>
              {medal ? <div className="medal"><Ico id={`m-${medal}`} size={84} /></div> : <div className="medal medal--empty" />}
              <div><b>{medal ? MEDAL_NAME[medal] : 'No medal'}</b><p className="muted">{MEDAL_HINT[medal ?? 'none']}</p></div>
            </div>
            <TiltCard className="paper rise" style={st(4)} max={8}>
              <p className="paper__name">{news.paper}</p>
              <h2 className="paper__head">{news.head}</h2>
              <p className="paper__deck">{news.deck}</p>
            </TiltCard>
          </>
        );
      })()}

      {settle && (settle.paid > 0 || settle.repGain > 0) && (
        <TiltCard className={`payout rise ${settle.levelUp ? 'payout--up' : ''}`} style={st(4)} max={8} onClick={() => go('career')}>
          <img src={PROP.cash} alt="" className="payout__cash" />
          <div>
            <p className="eyebrow">{settle.mode === 'career' ? 'PAID OUT' : 'CUT TO THE SAFEHOUSE'}</p>
            <b className="mono payout__v">+{fmtMoney(paid)}</b>
            <p className="small muted">{settle.repGain ? `+${settle.repGain} rep · ` : ''}{settle.levelUp ? <span className="pink">New rank: {repLevel(career.rep).name}</span> : `Wallet ${fmtMoney(career.cash)}`}</p>
          </div>
          <span className="chev">›</span>
        </TiltCard>
      )}

      {settle?.side && <SideJobs className="rise" dateKey={run.dateKey} done={settle.side.done} streak={streakThrough(Object.keys(history), run.dateKey)} paid={settle.side.paid} />}

      {settle && Math.round(settle.skillTo * 10) !== Math.round(settle.skillFrom * 10) && (
        <div className={`adapt rise ${settle.skillTo > settle.skillFrom ? 'adapt--up' : 'adapt--down'}`} style={st(5)}>
          <span className="adapt__arrow">{settle.skillTo > settle.skillFrom ? '▲' : '▼'}</span>
          <span>{settle.skillTo > settle.skillFrom
            ? Math.floor(settle.skillTo) > Math.floor(settle.skillFrom) ? `You're now ${skillName(settle.skillTo).toLowerCase()}. New jobs get harder and pay more.` : 'Nice. Your next jobs get a little tougher.'
            : 'Tough one. Your next jobs ease off a little.'}</span>
        </div>
      )}

      {ok && (
        <>
          <div className="card trio rise" style={st(5)}>
            <div><b className="mono">{run.turnsUsed} / {run.budget}</b><span>turns</span></div>
            <div><b className={`mono ${run.heat ? 'amber' : ''}`}>{run.heat}</b><span>heat</span></div>
            <div><b className={`check ${sim.securedLedger ? 'on' : ''}`}><IconCheck size={20} /></b><span>ledger</span></div>
          </div>
          <div className="card meter rise" style={st(6)}>
            <p>{Math.round((run.take / maxTake(level)) * 100)}% of the max take</p>
            <div className="bar"><i style={{ ['--w' as string]: `${(run.take / maxTake(level)) * 100}%` }} /></div>
            <p className="muted small">{sim.securedBags} of {level.bags} bags{level.ledger ? `, ledger ${sim.securedLedger ? 'taken' : 'left behind'}` : ''}. Max is {fmtMoney(maxTake(level))}.</p>
          </div>
        </>
      )}

      {busted && (
        <div className="card wrong rise" style={st(3)}>
          <h3>What went wrong</h3>
          <div className="wrong__row"><IconEye className="amber" /><span>{report?.headline ?? run.bustedReason}</span></div>
          {report?.fix && <p className="wrong__fix">{report.fix}</p>}
          <div className="wrong__board">
            <BoardStage mode="mini" className="flat"><Board level={level} crew={run.crew} state={last.state} mode="replay" highlight={spot} spotGuard={report?.kind === 'guard' ? report.guard : null} showPatrols /></BoardStage>
          </div>
        </div>
      )}

      <div className="card crewline rise" style={st(5)}>
        <div className="crewline__tokens">{run.crew.map((id) => <span key={id}>{crewDef(id).initial}</span>)}</div>
        <span className="muted">{run.crew.map((id) => crewDef(id).name).join(', ')}</span>
      </div>

      {!practice && !isContract && (
        <div className="card streakline rise" style={st(6)}>
          <IconFlame className="amber" /><span>{busted ? 'Streak safe. You showed up.' : 'Streak'}</span><b className="mono">{streakOf(history)} day{streakOf(history) === 1 ? '' : 's'}</b>
        </div>
      )}
      {!isContract && <p className="countdown rise" style={st(7)}>Next job in <span className="mono">{fmtCountdown(msToMidnight(now))}</span></p>}

      <div className="screen__cta rise" style={st(8)}>
        {note && <div className="toast toast--good inline">{note}</div>}
        {isContract ? (
          ok ? <Btn onClick={() => go('career', { replace: true })}>Back to the safehouse</Btn>
            : <Btn onClick={() => { if (!contract) useStore.getState().openContract(run.dateKey); go('plan', { replace: true }); }}>Try the contract again</Btn>
        ) : (
          <>
            {!practice && <Btn onClick={share} icon={<IconShare size={20} />}>{busted ? 'Share anyway' : 'Share result'}</Btn>}
            {practice && <Btn onClick={() => go('plan', { replace: true })}>Plan it again</Btn>}
          </>
        )}
        <div className="row2">
          <Btn variant="text" onClick={() => go('replay')}>Watch replay</Btn>
          <Btn variant="text" onClick={() => go(isContract ? 'career' : practice ? 'archive' : 'home', { replace: true })}>{isContract ? 'Safehouse' : practice ? 'Archive' : 'Home'}</Btn>
        </div>
      </div>
    </div>
  );
}
