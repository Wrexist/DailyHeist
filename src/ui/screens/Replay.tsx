import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store';
import { simulate } from '../../game/sim';
import { bustReport } from '../../game/bust';
import type { GameEvent } from '../../game/types';
import { Board, BoardStage } from '../components/Board';
import { BoardFrame } from '../components/Frame';
import { Btn, TopBar } from '../components/Chrome';
import { IconNext, IconPause, IconPlay, IconPrev } from '../components/Icons';
import { haptic } from '../motion';
import { useLevel } from '../useGame';
import { GEAR_ICON } from '../assets';

const IMPORTANT: GameEvent['type'][] = ['spotted', 'alarm', 'camera', 'gear', 'fizzle', 'vaultOpen', 'secure', 'grab', 'cameraKilled', 'stall', 'push', 'vaultProgress'];

export function Replay() {
  const run = useStore((s) => s.lastRun);
  const go = useStore((s) => s.go);
  const level = useLevel(run?.dateKey);
  const sim = useMemo(() => (run ? simulate(level, run.crew, run.plans, { kit: run.kit, extraTurns: run.extra }) : null), [level, run]);
  const report = useMemo(() => (run ? bustReport(level, run.crew, run.plans, { kit: run.kit, extraTurns: run.extra }) : null), [level, run]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);
  const last = sim ? sim.frames.length - 1 : 0;

  useEffect(() => {
    if (!playing || !sim) return;
    if (i >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setI((x) => x + 1), fast ? 380 : 760);
    return () => clearTimeout(t);
  }, [i, playing, fast, last, sim]);

  const frame = sim?.frames[i];
  const ev = frame?.events.slice().sort((a, b) => IMPORTANT.indexOf(a.type) - IMPORTANT.indexOf(b.type))[0];
  const bad = ev && (ev.type === 'spotted' || ev.type === 'alarm' || ev.type === 'camera' || ev.type === 'fizzle');
  useEffect(() => { if (bad) haptic(ev?.type === 'camera' ? 20 : 60); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!run || !sim || !frame) return null;
  const busted = frame.state.busted;
  const spot = busted ? frame.events.find((e) => e.type === 'spotted')?.at ?? null : null;

  return (
    <div className={`screen replay ${busted ? 'is-busted' : ''}`}>
      <TopBar title={<span className="mono">Turn {i} / {last}</span>} onBack={() => go('result', { replace: true })} />
      <div className="progress"><i style={{ transform: `scaleX(${last ? i / last : 1})` }} /></div>
      <div className="replay__toastzone">
        {busted && report ? (
          <div className="card bustcard rise" role="status">
            <b>{report.headline}</b>
            {report.fix && <span>{report.fix}</span>}
          </div>
        ) : ev && IMPORTANT.includes(ev.type) && (
          <div key={`${i}-${ev.type}`} className={`toast ${bad ? 'toast--bad' : 'toast--good'} ${ev.gear ? 'toast--gear' : ''}`}>{ev.gear ? <img src={GEAR_ICON[ev.gear]} alt="" /> : <i />}{ev.text}</div>
        )}
      </div>
      <div className="replay__board">
        <BoardFrame>
          {(v) => (
            <BoardStage mode="replay" className={`${busted ? 'shake-hard' : ''} ${v.zoom > 1 ? 'flat' : ''}`}>
              <Board level={level} crew={run.crew} state={frame.state} mode="replay" showPatrols={v.patrols} showCones={v.cones} highlight={spot} spotGuard={busted && report?.kind === 'guard' ? report.guard : null} />
            </BoardStage>
          )}
        </BoardFrame>
        {busted && <div className="flash" />}
      </div>
      <div className="card controls">
        <input type="range" min={0} max={last} value={i} onChange={(e) => { setPlaying(false); setI(+e.target.value); }} className="scrub" style={{ ['--p' as string]: `${last ? (i / last) * 100 : 100}%` }} />
        <div className="controls__row">
          <button className="ctl" onClick={() => { setPlaying(false); setI(Math.max(0, i - 1)); }} aria-label="Back one turn"><IconPrev /></button>
          <button className="ctl ctl--main" onClick={() => { if (i >= last) setI(0); setPlaying(!playing || i >= last); haptic(8); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <IconPause /> : <IconPlay />}</button>
          <button className="ctl" onClick={() => { setPlaying(false); setI(Math.min(last, i + 1)); }} aria-label="Forward one turn"><IconNext /></button>
          <button className={`ctl ctl--speed ${fast ? 'is-on' : ''}`} onClick={() => setFast(!fast)}>2x</button>
        </div>
      </div>
      {i >= last && <div className="screen__cta rise"><Btn onClick={() => go('result', { replace: true })}>See result</Btn></div>}
    </div>
  );
}
