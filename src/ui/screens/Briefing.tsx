import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { fmtMoney, fmtNum } from '../../game/daily';
import { budgetFor, initialState } from '../../game/sim';
import { CREW, CREW_SIZE, crewDef } from '../../game/crew';
import type { CrewId } from '../../game/types';
import { DIRS, add, eq, guardPos } from '../../game/geometry';
import { Board, BoardStage } from '../components/Board';
import { BoardFrame, LegendRow } from '../components/Frame';
import { Btn, Steps, TiltCard, TopBar } from '../components/Chrome';
import { Ico } from '../components/Sprites';
import { describeTile } from '../info';
import { caseStory } from '../../game/medal';
import type { Pt } from '../../game/types';
import { IconCheck, IconClock } from '../components/Icons';
import { haptic, st } from '../motion';
import { PORTRAIT, useDraft, useJobKit, useLevel } from '../useGame';
import { GEAR_TEXT, gearDef } from '../../game/gear';
import { GEAR_ICON } from '../assets';
import type { GearId, Kit } from '../../game/types';

function KitCard({ kit, career, extra }: { kit: Kit; career: boolean; extra: number }) {
  const go = useStore((s) => s.go);
  const ids = Object.keys(kit) as GearId[];
  return (
    <div className="card kitcard">
      <div className="kitcard__head">
        <h3>{career ? 'Your loadout' : "Today's kit"}</h3>
        {career ? <button className="linkbtn" onClick={() => go('market')}>Change ›</button> : <span className="muted small">Same for everyone</span>}
      </div>
      {ids.length === 0 && <p className="muted small">No gear. Buy some at the black market.</p>}
      <div className="kitcard__list">
        {ids.map((g) => (
          <div key={g} className="kititem">
            <div className="kititem__art"><img src={GEAR_ICON[g]} alt="" /><span className="mono">×{kit[g]!.charges}</span></div>
            <div><b>{gearDef(g).name}{kit[g]!.tier > 1 ? ` Mk ${['', 'II', 'III'][kit[g]!.tier - 1]}` : ''}</b><p className="muted small">{GEAR_TEXT[g](kit[g]!.tier)}</p></div>
          </div>
        ))}
      </div>
      {extra > 0 && <p className="small kitcard__extra">Getaway driver: +{extra} turn{extra > 1 ? 's' : ''} on the clock</p>}
    </div>
  );
}

export function Briefing() {
  const level = useLevel();
  const go = useStore((s) => s.go);
  const practice = useStore((s) => s.practice);
  const contract = useStore((s) => s.contract);
  const job = useJobKit(level);
  const state0 = useMemo(() => initialState(level, []), [level]);
  const camRoom = level.cameras[0] ? level.rooms.find((r) => {
    const p = add(level.cameras[0].pos, DIRS[level.cameras[0].dirs[0]]);
    return p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
  }) : null;
  const sweeping = level.cameras.filter((c) => c.dirs.length > 1).length;
  const intel = [
    { icon: <Ico id="o-guard" />, text: `${level.guards.length} guard${level.guards.length > 1 ? 's' : ''} on fixed loops` },
    ...(level.cameras.length ? [{ icon: <Ico id="o-camera" />, text: `${level.cameras.length} camera${level.cameras.length > 1 ? 's' : ''}${camRoom ? `, one in the ${camRoom.label.toLowerCase()}` : ''}${sweeping ? `. ${sweeping} sweep${sweeping > 1 ? '' : 's'}` : ''}` }] : []),
    ...(level.lasers.length ? [{ icon: <Ico id="i-laser" />, text: `${level.lasers.length} laser gate${level.lasers.length > 1 ? 's' : ''} blinking on and off in the doorways` }] : []),
    { icon: <Ico id="i-vault" />, text: `Vault with ${level.bags} bags. 3 turns to crack, 1 with a safecracker` },
    ...(level.crates.length ? [{ icon: <Ico id="o-crate" />, text: `${level.crates.length} crate${level.crates.length > 1 ? 's' : ''} in the way. Only muscle moves them` }] : []),
    { icon: <span className="intel__clock"><IconClock /></span>, text: `${level.turns + job.extra} turns before the van leaves` },
  ];
  const [info, setInfo] = useState<{ icon: string; text: string; p: Pt } | null>(null);
  const inspect = (p: Pt) => { const d = describeTile(level, p); haptic(6); setInfo(d ? { ...d, p } : null); };
  const focusGuard = info ? level.guards.findIndex((g) => eq(guardPos(g, 0), info.p)) : -1;
  const [intelOpen, setIntelOpen] = useState(false);
  const maxLoot = level.bags * level.bagValue + (level.ledger ? level.ledgerValue : 0);
  return (
    <div className="screen briefing">
      <TopBar title={<>Briefing{level.tier === 3 && <span className="badge badge--big">Big score</span>}{practice && <span className="badge">Practice</span>}{contract && <span className="badge">Contract</span>}</>} right={<span className="mono muted">{fmtNum(level.number)}</span>} />
      <Steps at={0} />
      <div className="briefing__board rise" style={st(0)}>
        <BoardFrame>
          {(v) => (
            <BoardStage mode="brief" className={v.zoom > 1 ? 'flat' : ''}>
              <Board level={level} crew={[]} state={state0} mode="brief" pins={!info && v.zoom === 1} onTile={inspect} focus={info?.p ?? null} showCones={v.cones} showPatrols={v.patrols} focusGuard={focusGuard >= 0 ? focusGuard : null} />
            </BoardStage>
          )}
        </BoardFrame>
        {info && <div className="inspect" key={`${info.p.x},${info.p.y}`} onClick={() => setInfo(null)}><Ico id={info.icon} size={40} /><span>{info.text}</span></div>}
      </div>
      <div className="rise" style={st(1)}><LegendRow level={level} /></div>
      <p className="inspect-hint rise" style={st(1)}>Tap anything on the map to see what it is</p>
      <div className="objectives rise" style={st(2)}>
        <div className="card objective"><span className="eyebrow"><Ico id="i-vault" size={18} />Primary objective</span><b>Open the vault</b></div>
        <div className="card objective"><span className="eyebrow"><Ico id="o-bag" size={18} />{level.tier === 3 ? 'Big score' : 'Max take'}</span><b className="mono pink">{fmtMoney(maxLoot)}</b></div>
      </div>
      <div className="rise" style={st(3)}><KitCard kit={job.kit} career={job.career} extra={job.extra} /></div>
      <blockquote className="quote rise" style={st(3)}>“{caseStory(level)}”</blockquote>
      <div className={`card intel collapsible rise ${intelOpen ? 'is-open' : ''}`} style={st(4)}>
        <button className="collapsible__head" onClick={() => { haptic(6); setIntelOpen(!intelOpen); }}>
          <h3>Intel</h3><span className="muted small">{intel.length} notes</span><span className="chev">⌄</span>
        </button>
        <div className="collapsible__body">
          {intel.map((r, i) => <div key={i} className="intel__row"><span className="intel__icon">{r.icon}</span><span>{r.text}</span></div>)}
          {level.ledger && <div className="intel__row"><span className="intel__icon"><Ico id="o-ledger" /></span><span>Bonus: pocket the ledger from the office</span><span className="mono bonus__v">+{fmtMoney(level.ledgerValue)}</span></div>}
        </div>
      </div>
      <div className="screen__cta rise" style={st(5)}><Btn onClick={() => go('crew')}>Continue to crew ›</Btn></div>
    </div>
  );
}

export function CrewSelect() {
  const level = useLevel();
  const draft = useDraft();
  const setCrew = useStore((s) => s.setCrew);
  const go = useStore((s) => s.go);
  const job = useJobKit(level);
  const [sel, setSel] = useState<CrewId[]>(draft.crew);
  const [shake, setShake] = useState<CrewId | null>(null);
  const toggle = (id: CrewId) => {
    haptic(10);
    if (sel.includes(id)) setSel(sel.filter((x) => x !== id));
    else if (sel.length < CREW_SIZE) setSel([...sel, id]);
    else { setShake(id); setTimeout(() => setShake(null), 450); }
  };
  const lock = () => {
    const same = sel.length === draft.crew.length && sel.every((x) => draft.crew.includes(x));
    if (!same) setCrew(sel);
    go('plan');
  };
  return (
    <div className="screen crewsel">
      <TopBar title="Pick your crew" right={<span className="mono counter"><b key={sel.length} className="pop">{sel.length}</b> / {CREW_SIZE}</span>} />
      <Steps at={1} />
      <div className="crewgrid">
        {CREW.map((c, i) => {
          const on = sel.includes(c.id);
          return (
            <TiltCard key={c.id} className={`crewcard rise ${on ? 'is-on' : sel.length >= CREW_SIZE ? 'is-dim' : ''} ${shake === c.id ? 'shake' : ''}`} style={st(i)} onClick={() => toggle(c.id)} max={10}>
              <div className="crewcard__art"><img src={PORTRAIT[c.id]} alt="" draggable={false} /></div>
              <div className="crewcard__check"><IconCheck size={16} /></div>
              <div className="crewcard__text">
                <b>{c.name}</b>
                <span className="eyebrow">{c.role}</span>
                <span className="crewcard__skill">{c.skill}</span>
              </div>
            </TiltCard>
          );
        })}
      </div>
      <p className="muted crewsel__note">{sel.length ? sel.map((id) => crewDef(id).name).join(', ') : 'Tap three specialists.'}{sel.includes('ray') ? ` · ${budgetFor(level, sel) + job.extra} turns` : ''}</p>
      <div className="kitstrip">{(Object.keys(job.kit) as GearId[]).map((g) => <span key={g} className="kitstrip__i"><img src={GEAR_ICON[g]} alt="" /><b className="mono">×{job.kit[g]!.charges}</b></span>)}{sel.includes('nix') && job.kit.laptop && <span className="small muted">Nix: hacks stay off</span>}</div>
      <div className="screen__cta"><Btn onClick={lock} disabled={sel.length !== CREW_SIZE}>Lock in crew</Btn></div>
    </div>
  );
}
