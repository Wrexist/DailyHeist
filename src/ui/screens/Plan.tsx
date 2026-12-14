import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import type { Action, CrewId, GearId, Pt } from '../../game/types';
import { budgetFor, gearTargets, planLength, simulate, type Plans } from '../../game/sim';
import { GEAR_TEXT, gearDef, hackPermanent, parseUse, useAction } from '../../game/gear';
import { GEAR_ICON } from '../assets';
import { dirBetween, eq, guardPos, isSolid, key, manhattan, pathMoves } from '../../game/geometry';
import { crewDef } from '../../game/crew';
import { Board, BoardStage, dirArrow } from '../components/Board';
import { BoardFrame } from '../components/Frame';
import { Btn, Steps, TopBar } from '../components/Chrome';
import { IconPause, IconPlay, IconTrash, IconUndo, IconWait } from '../components/Icons';
import { Ico } from '../components/Sprites';
import { haptic, st } from '../motion';
import { TOKEN, useDraft, useJobKit, useLevel } from '../useGame';
import { legendFor } from '../info';
import { medalFor } from '../../game/medal';
import { describeSecurity, securityTimeline } from '../../game/timing';

const HOLD_MS = 650;

interface Drag { id: CrewId; last: Pt; pointerId: number }

const COACH = [
  { t: 'Read the guards', b: 'The amber arrow next to each guard shows where it steps next turn. Scrub the timeline and they move with it.' },
  { t: 'Tap a guard', b: 'You get its whole route, numbered by the turn it gets to each tile. Time your crew around those numbers.' },
  { t: 'Use your gear', b: 'Tap a gear icon, then a glowing target. Using gear takes one turn in that crew member\'s timeline.' },
];

function Coach({ onDone, hasKit }: { onDone: () => void; hasKit: boolean }) {
  const steps = hasKit ? COACH : COACH.slice(0, 2);
  const [i, setI] = useState(0);
  const s = steps[i];
  return (
    <div className="coach" role="dialog" aria-label="How to read the board">
      <div className="coach__card" key={i}>
        <div className="coach__dots">{steps.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <h3>{s.t}</h3>
        <p>{s.b}</p>
        <div className="coach__row">
          <button className="linkbtn" onClick={onDone}>Skip</button>
          <button className="coach__next" onClick={() => (i + 1 < steps.length ? setI(i + 1) : onDone())}>{i + 1 < steps.length ? 'Next' : 'Got it'}</button>
        </div>
      </div>
    </div>
  );
}

export function Plan() {
  const level = useLevel();
  const draft = useDraft();
  const setPlans = useStore((s) => s.setPlans);
  const saveRun = useStore((s) => s.saveRun);
  const go = useStore((s) => s.go);
  const practice = useStore((s) => s.practice);
  const contract = useStore((s) => s.contract);
  const { kit, extra } = useJobKit(level);
  const [aim, setAim] = useState<GearId | null>(null);
  const [focusGuard, setFocusGuard] = useState<number | null>(null);
  const coachSeen = useStore((s) => !!s.seen.planCoach);
  const markSeen = useStore((s) => s.markSeen);
  const crew = draft.crew;
  const plans = draft.plans;
  const [sel, setSel] = useState<CrewId>(crew[0]);
  const [view, setView] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [legend, setLegend] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tip, setTip] = useState<{ p: Pt; turn: number; holdKey: number; holding: boolean } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const budget = budgetFor(level, crew) + extra;
  const total = planLength(plans, crew);
  const len = plans[sel]?.length ?? 0;
  const viewTurn = view ?? len;

  const plansRef = useRef(plans);
  plansRef.current = plans;
  const drag = useRef<Drag | null>(null);
  const down = useRef<{ x: number; y: number; p: Pt | null; moved: boolean } | null>(null);
  const hold = useRef<number | undefined>(undefined);
  const holdKey = useRef(0);

  useEffect(() => { if (!crew.length) go('crew', { replace: true }); }, [crew.length, go]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1700); return () => clearTimeout(t); }, [toast]);
  useEffect(() => () => window.clearTimeout(hold.current), []);

  // Watch the plan play out on the board (no detection shown: you read the cones yourself).
  useEffect(() => {
    if (!previewing) return;
    if ((view ?? 0) >= total) { setPreviewing(false); setTimeout(() => setView(null), 500); return; }
    const t = setTimeout(() => setView((v) => (v ?? 0) + 1), 430);
    return () => clearTimeout(t);
  }, [previewing, view, total]);

  const preview = useMemo(
    () => simulate(level, crew, plans, { noDetect: true, untilTurn: Math.max(total, viewTurn, 1), kit, extraTurns: extra }),
    [level, crew, plans, total, viewTurn, kit, extra],
  );

  const pathOf = useCallback((id: CrewId, ps: Plans) => {
    const n = ps[id]?.length ?? 0;
    const r = simulate(level, crew, ps, { noDetect: true, untilTurn: Math.max(n, planLength(ps, crew)), kit, extraTurns: extra });
    return { pts: r.frames.slice(0, n + 1).map((f) => f.state.crew.find((c) => c.id === id)!.pos), crates: r.frames[Math.min(n, r.frames.length - 1)].state.crates };
  }, [level, crew, kit, extra]);

  const paths = useMemo(() => {
    const o: Partial<Record<CrewId, Pt[]>> = {};
    crew.forEach((id) => {
      const n = plans[id]?.length ?? 0;
      o[id] = preview.frames.slice(0, n + 1).map((f) => f.state.crew.find((c) => c.id === id)!.pos);
    });
    return o;
  }, [preview, crew, plans]);

  const frame = preview.frames[Math.min(viewTurn, preview.frames.length - 1)];
  const grab = useMemo(() => new Set(crew.map((id) => key(paths[id]?.[paths[id]!.length - 1] ?? level.entry))), [crew, paths, level]);

  const secure = useMemo(() => securityTimeline(level, budget), [level, budget]);
  const hasTimed = level.lasers.length + level.cameras.length > 0;

  const gearIds = Object.keys(kit) as GearId[];
  const usedOf = (g: GearId) => crew.reduce((n, id) => n + (plans[id] ?? []).filter((a) => parseUse(a)?.gear === g).length, 0);
  const leftOf = (g: GearId) => (kit[g]?.charges ?? 0) - usedOf(g);
  const aimState = preview.frames[Math.min(len, preview.frames.length - 1)].state;
  const targets = useMemo(() => (aim ? gearTargets(level, aimState, kit, sel, aim) : []), [aim, level, aimState, kit, sel]);
  const gearMarks = useMemo(() => {
    const out: { p: Pt; gear: GearId; from: Pt }[] = [];
    crew.forEach((id) => (plans[id] ?? []).forEach((a, i) => {
      const u = parseUse(a);
      if (u) out.push({ p: { x: u.x, y: u.y }, gear: u.gear, from: paths[id]?.[i] ?? level.entry });
    }));
    return out;
  }, [crew, plans, paths, level]);

  const commit = useCallback((id: CrewId, next: Action[], tipAt?: Pt) => {
    const np = { ...plansRef.current, [id]: next };
    plansRef.current = np;
    setPlans(np);
    setView(null);
    if (drag.current && tipAt) setTip({ p: tipAt, turn: next.length, holdKey: ++holdKey.current, holding: true });
  }, [setPlans]);

  const armHold = useCallback(() => {
    window.clearTimeout(hold.current);
    hold.current = window.setTimeout(function tick() {
      const d = drag.current;
      if (!d) return;
      const cur = plansRef.current[d.id] ?? [];
      if (cur.length >= budget) { setToast('Out of turns'); return; }
      haptic(14);
      const { pts } = pathOf(d.id, plansRef.current);
      commit(d.id, [...cur, 'WAIT'], pts[pts.length - 1]);
      hold.current = window.setTimeout(tick, HOLD_MS);
    }, HOLD_MS);
  }, [budget, commit, pathOf]);

  /** Grow, step or rewind the dragged crew member's route toward tile p. */
  const extendTo = useCallback((p: Pt) => {
    const d = drag.current;
    if (!d) return;
    const plan = plansRef.current[d.id] ?? [];
    const { pts, crates } = pathOf(d.id, plansRef.current);
    const end = pts[pts.length - 1];
    if (eq(p, end)) return;
    for (let i = pts.length - 2; i >= 0; i--) {
      if (eq(pts[i], p)) { haptic(6); commit(d.id, plan.slice(0, i), p); armHold(); return; }
    }
    let moves: Action[] | null = null;
    const crate = crates.some((c) => eq(c, p));
    if (manhattan(end, p) === 1) {
      if (crate) { if (d.id === 'tomas') moves = [dirBetween(end, p)]; else { setToast('Only Tomas can move crates'); return; } }
      else if (isSolid(level, p)) return;
      else moves = [dirBetween(end, p)];
    } else {
      moves = pathMoves(level, end, p, new Set(crates.map(key)));
    }
    if (!moves || !moves.length) return;
    const room = budget - plan.length;
    if (room <= 0) { setToast('Out of turns'); return; }
    haptic(7);
    const next = [...plan, ...moves.slice(0, room)];
    const after = pathOf(d.id, { ...plansRef.current, [d.id]: next }).pts;
    commit(d.id, next, after[after.length - 1]);
    armHold();
  }, [armHold, budget, commit, level, pathOf]);

  const tileAt = (x: number, y: number): Pt | null => {
    const el = document.elementFromPoint(x, y);
    const t = el?.getAttribute?.('data-tile');
    if (!t) return null;
    const [a, b] = t.split(',').map(Number);
    return { x: a, y: b };
  };

  const onDown = (e: React.PointerEvent) => {
    setPreviewing(false);
    const p = tileAt(e.clientX, e.clientY);
    down.current = { x: e.clientX, y: e.clientY, p, moved: false };
    if (!p || aim) return;
    const ends = crew.map((id) => ({ id, end: paths[id]?.[paths[id]!.length - 1] ?? level.entry }));
    const who = ends.find((o) => o.id === sel && eq(o.end, p)) ?? ends.find((o) => eq(o.end, p));
    if (!who) return;
    if (who.id !== sel) setSel(who.id);
    drag.current = { id: who.id, last: p, pointerId: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    haptic(10);
    setView(null);
    setTip({ p, turn: plansRef.current[who.id]?.length ?? 0, holdKey: ++holdKey.current, holding: true });
    armHold();
  };

  const onMove = (e: React.PointerEvent) => {
    const dn = down.current;
    if (dn && !dn.moved && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8) dn.moved = true;
    const d = drag.current;
    if (!d) return;
    const p = tileAt(e.clientX, e.clientY);
    if (!p || eq(p, d.last)) return;
    d.last = p;
    extendTo(p);
  };

  const onUp = () => {
    const dn = down.current;
    window.clearTimeout(hold.current);
    if (drag.current) { drag.current = null; setTip(null); down.current = null; return; }
    if (dn && !dn.moved && dn.p) tapTile(dn.p);
    down.current = null;
  };

  /** Tap fallback: walk the selected crew member to a tile. */
  const tapTile = (p: Pt) => {
    const plan = plansRef.current[sel] ?? [];
    if (aim) {
      if (targets.some((t) => eq(t, p))) fireGear(aim, p);
      else { setAim(null); setToast('Aim cancelled'); }
      return;
    }
    const gi = level.guards.findIndex((g, i) => eq(guardPos(g, frame.state.guards[i].idx), p));
    if (gi >= 0) {
      haptic(6);
      setFocusGuard((f) => (f === gi ? null : gi));
      if (focusGuard !== gi) setToast('Guard route: numbers are the turns it gets there');
      return;
    }
    if (focusGuard != null) setFocusGuard(null);
    const { pts, crates } = pathOf(sel, plansRef.current);
    const end = pts[pts.length - 1];
    if (crates.some((c) => eq(c, p))) {
      if (sel === 'tomas' && manhattan(end, p) === 1) commit(sel, [...plan, dirBetween(end, p)]);
      else setToast(sel === 'tomas' ? 'Stand next to the crate first' : 'Only Tomas can move crates');
      return;
    }
    const moves = pathMoves(level, end, p, new Set(crates.map(key)));
    if (!moves || !moves.length) return;
    const room = budget - plan.length;
    if (room <= 0) { setToast('Out of turns'); return; }
    haptic(8);
    commit(sel, [...plan, ...moves.slice(0, room)]);
  };

  if (!crew.length) return null;

  const fireGear = (g: GearId, p: Pt) => {
    const plan = plansRef.current[sel] ?? [];
    if (plan.length >= budget) { setToast('Out of turns'); setAim(null); return; }
    haptic([8, 40, 14]);
    commit(sel, [...plan, useAction(g, p.x, p.y)]);
    setAim(null);
    setToast(`${gearDef(g).short} planned for turn ${plan.length + 1}`);
  };

  const pickGear = (g: GearId) => {
    setPreviewing(false);
    if (aim === g) { setAim(null); return; }
    if (leftOf(g) <= 0) { haptic([20, 30, 20]); setToast(`No ${gearDef(g).short.toLowerCase()} left`); return; }
    const t = gearTargets(level, aimState, kit, sel, g);
    if (!t.length) {
      haptic([20, 30, 20]);
      setToast(g === 'drill' ? 'Walk next to the vault first' : g === 'tranq' ? 'No guard in a clear line of fire' : g === 'laptop' ? 'No camera or laser in range' : 'Nothing in range');
      return;
    }
    haptic(10);
    setView(null);
    if (g === 'emp' || g === 'drill') { fireGear(g, t[0]); return; }
    setAim(g);
  };

  const addWait = () => { if (len >= budget) { setToast('Out of turns'); return; } haptic(8); commit(sel, [...(plans[sel] ?? []), 'WAIT']); };
  const undo = () => { if (!len) return; haptic(6); commit(sel, (plans[sel] ?? []).slice(0, -1)); };
  const clear = () => { if (!len) return; haptic(12); commit(sel, []); };

  const run = () => {
    const r = simulate(level, crew, plans, { kit, extraTurns: extra });
    saveRun({ kit, extra,
      dateKey: level.dateKey, number: level.number, levelName: level.name, crew, plans,
      outcome: r.outcome, take: r.take, turnsUsed: r.turnsUsed, budget: r.budget, heat: r.heat,
      squares: r.squares, bustedReason: r.bustedReason, at: Date.now(), medal: medalFor(r, level),
    });
    setConfirm(false);
    go('replay', { replace: true });
  };

  const selPlan = plans[sel] ?? [];
  const dragging = !!tip;

  return (
    <div className="screen plan">
      {!coachSeen && <Coach hasKit={gearIds.length > 0} onDone={() => { haptic(8); markSeen('planCoach'); }} />}
      <TopBar title={level.name} right={<button className="legend-btn" onClick={() => setLegend(true)} aria-label="What's on the map">?</button>} />
      <Steps at={2} />

      <div className={`plan__board ${dragging ? 'is-dragging' : ''} ${zoom > 1 ? 'is-zoomed' : ''} ${aim ? 'is-aiming' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <BoardFrame onZoom={setZoom}>
          {(v) => (
            <BoardStage mode="plan" className={v.zoom > 1 ? 'flat' : ''}>
              <Board level={level} crew={crew} state={frame.state} mode="plan" selected={sel} paths={paths} interactive grab={aim ? undefined : grab} tip={tip} showCones={v.cones} showPatrols={v.patrols} targets={targets} aim={aim} gearMarks={gearMarks} focusGuard={focusGuard} />
            </BoardStage>
          )}
        </BoardFrame>
        {toast && <div className="toast toast--plan" key={toast}>{toast}</div>}
        <div className="plan__hud">
          <span className="mono"><b key={total} className="pop">{total}</b> / {budget} turns</span>
          {view !== null && !previewing && <button className="hud__live" onClick={() => setView(null)}>Turn {viewTurn} · live</button>}
          {previewing && <span className="hud__live">Turn {viewTurn}</span>}
        </div>
      </div>

      <div className="sheet">
        <div className="chips">
          {crew.map((id) => (
            <button key={id} className={`chipbtn ${id === sel ? 'is-on' : ''}`} onClick={() => { haptic(6); setSel(id); setView(null); }}>
              <img src={TOKEN[id]} alt="" className="chipbtn__face" />
              <span>{crewDef(id).name}</span>
              <span className="chipbtn__n mono">{plans[id]?.length ?? 0}</span>
            </button>
          ))}
        </div>
        {gearIds.length > 0 && (
          <div className="geartray">
            {gearIds.map((g) => {
              const left = leftOf(g);
              const tier = kit[g]!.tier;
              return (
                <button key={g} className={`gearchip ${aim === g ? 'is-aim' : ''} ${left <= 0 ? 'is-empty' : ''}`} onClick={() => pickGear(g)} aria-label={`Use ${gearDef(g).name}`}>
                  <img src={GEAR_ICON[g]} alt="" />
                  <span className="gearchip__n mono">×{left}</span>
                  {tier > 1 && <span className="gearchip__mk">{['', 'II', 'III'][tier - 1]}</span>}
                </button>
              );
            })}
          </div>
        )}
        <div className={`timeline ${hasTimed ? 'has-sec' : ''}`} style={{ ['--n' as string]: budget }}>
          {Array.from({ length: budget }, (_, i) => {
            const a = selPlan[i];
            return (
              <button key={i} className={`slot ${a ? 'is-filled' : ''} ${a === 'WAIT' ? 'is-wait' : ''} ${a && parseUse(a) ? 'is-gear' : ''} ${viewTurn === i + 1 ? 'is-view' : ''}`} style={st(i)}
                onClick={() => { haptic(4); setPreviewing(false); setView(i + 1 === viewTurn && view !== null ? null : i + 1); }}>
                <span className="slot__n">{i + 1}</span>
                {hasTimed && (
                  <span className="slot__sec" aria-label={describeSecurity(secure[i])}>
                    {secure[i].lasers.map((on, k) => <i key={k} className={on ? 'on' : ''} />)}
                    {secure[i].swing && <b>↻</b>}
                  </span>
                )}
                <span className="slot__a">{a ? (parseUse(a) ? <img src={GEAR_ICON[parseUse(a)!.gear]} alt="" /> : a === 'WAIT' ? '⏸' : dirArrow[a]) : ''}</span>
              </button>
            );
          })}
        </div>
        <p className="hint">{aim ? `${gearDef(aim).name}: tap a glowing target. ${GEAR_TEXT[aim](kit[aim]!.tier)}${aim === 'laptop' && hackPermanent(sel) ? ' Nix makes it permanent.' : ''}` : dragging ? 'Keep dragging. Hold still to wait a turn. Drag back along the line to rewind.' : `Drag ${crewDef(sel).name} across the map. Hold still to wait. Guards move with you.`}</p>
        <div className="sheet__actions">
          <button className="iconbtn" onClick={() => { haptic(6); setView(previewing ? null : 0); setPreviewing(!previewing); }} disabled={!total} aria-label="Preview the plan">{previewing ? <IconPause /> : <IconPlay />}<span>Watch</span></button>
          <button className="iconbtn" onClick={addWait} aria-label="Wait one turn"><IconWait /><span>Wait</span></button>
          <button className="iconbtn" onClick={undo} disabled={!len} aria-label="Undo"><IconUndo /><span>Undo</span></button>
          <button className="iconbtn" onClick={clear} disabled={!len} aria-label="Clear"><IconTrash /><span>Clear</span></button>
          <Btn onClick={() => setConfirm(true)} disabled={!total} className="sheet__run">Run</Btn>
        </div>
      </div>

      {legend && (
        <div className="modal" onClick={() => setLegend(false)}>
          <div className="modal__card legend" onClick={(e) => e.stopPropagation()}>
            <h3>On the map</h3>
            <div className="legend__list">
              {legendFor(level).map((it, i) => (
                <div key={it.title} className="legend__row rise" style={st(i)}>
                  <Ico id={it.icon} size={44} />
                  <div><b>{it.title}</b><p>{it.text}</p></div>
                </div>
              ))}
            </div>
            <Btn variant="ghost" onClick={() => setLegend(false)}>Back to the plan</Btn>
          </div>
        </div>
      )}

      {confirm && (
        <div className="modal" onClick={() => setConfirm(false)}>
          <div className="modal__card" onClick={(e) => e.stopPropagation()}>
            <h3>{contract ? 'Contract' : practice ? 'Practice run' : 'One attempt'}</h3>
            <p className="muted">{contract ? 'Get loot to the van to get paid. Fail and the contract stays open for another try.' : practice ? 'This run won\'t count. Go wild.' : 'Today\'s run is final once you hit go. Your crew moves at the same time, turn by turn.'}</p>
            <div className="modal__row"><span className="mono">{total} turns</span><span className="modal__faces">{crew.map((c) => <img key={c} src={TOKEN[c]} alt="" />)}</span></div>
            <Btn onClick={run}>Run it</Btn>
            <Btn variant="text" onClick={() => setConfirm(false)}>Keep planning</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
