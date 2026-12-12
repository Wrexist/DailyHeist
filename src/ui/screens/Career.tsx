import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { KIND_NAME, UPGRADES, offerKind, priceOf, repLevel, skillName, slots, type Offer, type Purchase } from '../../game/career';
import { GEAR, GEAR_TEXT, stat } from '../../game/gear';
import type { GearId, Tier } from '../../game/types';
import { adaptiveLevel } from '../../game/level';
import { initialState, maxTake } from '../../game/sim';
import { fmtK, fmtMoney } from '../../game/daily';
import { Board, BoardStage } from '../components/Board';
import { Btn, TabBar, TiltCard, TopBar } from '../components/Chrome';
import { haptic, st, useCountUp } from '../motion';
import { GEAR_ICON } from '../assets';
import { PROP } from '../assets';

export function CashChip({ big }: { big?: boolean }) {
  const cash = useStore((s) => s.career.cash);
  const v = useCountUp(cash, 900, 0);
  return <span className={`cashchip ${big ? 'cashchip--big' : ''}`}><img src={PROP.cash} alt="" /><b className="mono">{fmtMoney(v)}</b></span>;
}

function RepCard() {
  const rep = useStore((s) => s.career.rep);
  const done = useStore((s) => s.career.done);
  const skill = useStore((s) => s.career.skill);
  const trend = useStore((s) => s.career.trend);
  const r = repLevel(rep);
  const last = trend[trend.length - 1] ?? 0;
  return (
    <TiltCard className="repcard rise" style={st(1)} max={6}>
      <div className="repcard__top">
        <div className="repcard__badge"><span>{r.lvl + 1}</span></div>
        <div>
          <p className="eyebrow">REPUTATION</p>
          <h2 className="h-lg">{r.name}</h2>
          <p className="muted small">{r.max ? 'Top of the underworld.' : `${r.toNext} more rep to the next level`} · {done} contract{done === 1 ? '' : 's'} done</p>
        </div>
      </div>
      <div className="bar"><i style={{ ['--w' as string]: `${Math.round(r.progress * 100)}%` }} /></div>
      <div className="skillrow">
        <div className="skillrow__meter" aria-label={`Skill ${skill.toFixed(1)} of 10`}>{Array.from({ length: 10 }, (_, k) => <i key={k} className={k < Math.floor(skill) ? 'on' : k < skill ? 'half' : ''} />)}</div>
        <span className="small"><b>{skillName(skill)}</b>{last > 0 ? <em className="up"> ▲</em> : last < 0 ? <em className="down"> ▼</em> : null}</span>
      </div>
      <p className="muted small skillrow__note">Jobs adapt to how you play. Ace them and they get harder. Struggle and the next ones ease off.</p>
    </TiltCard>
  );
}

function ContractCard({ o, i }: { o: Offer; i: number }) {
  const career = useStore((s) => s.career);
  const { n, d } = o;
  const level = useMemo(() => adaptiveLevel(n, d), [n, d]);
  const kind = offerKind(career, o);
  const tier = level.tier;
  const fails = career.fails[n] ?? 0;
  const state0 = useMemo(() => initialState(level, []), [level]);
  const go = useStore((s) => s.go);
  const open = useStore((s) => s.openContract);
  return (
    <TiltCard className={`contract rise tier-${tier}`} style={st(i + 2)} onClick={() => { haptic(10); open(level.dateKey); go('briefing'); }} max={8}>
      <div className="contract__map"><BoardStage mode="mini"><Board level={level} crew={[]} state={state0} mode="mini" showPatrols={false} /></BoardStage></div>
      <div className="contract__body">
        <span className="contract__tags">
          <span className={`badge ${kind === 'stretch' ? 'badge--big' : kind === 'warmup' ? 'badge--easy' : ''}`}>{KIND_NAME[kind]}</span>
          <span className="dpips" aria-label={`Difficulty ${d} of 10`}>{Array.from({ length: 10 }, (_, k) => <i key={k} className={k <= d - 1 ? 'on' : ''} />)}</span>
        </span>
        <b>{level.name}</b>
        <span className="muted small">{level.guards.length} guard{level.guards.length > 1 ? 's' : ''} · {level.cameras.length} cam{level.cameras.length === 1 ? '' : 's'}{level.lasers.length ? ` · ${level.lasers.length} laser` : ''} · {level.turns} turns{fails ? ' · 1 try left' : ''}</span>
        <span className="contract__pay mono">{fmtK(maxTake(level))}</span>
      </div>
    </TiltCard>
  );
}

export function CareerHome() {
  const career = useStore((s) => s.career);
  const go = useStore((s) => s.go);
  const buy = useStore((s) => s.buy);
  const [flash, setFlash] = useState<string | null>(null);
  const purchase = (p: Purchase, label: string) => {
    if (buy(p)) { haptic([10, 30, 10]); setFlash(label); setTimeout(() => setFlash(null), 1400); } else haptic([30, 30, 30]);
  };
  return (
    <div className="screen career has-tabs">
      <header className="career__head rise" style={st(0)}>
        <div><h1 className="h-xl">Safehouse</h1><p className="muted">Take contracts. Gear up. Get rich.</p></div>
        <CashChip />
      </header>
      <RepCard />
      <h3 className="section-title rise" style={st(2)}>Contracts</h3>
      <div className="contracts">{career.offers.map((o, i) => <ContractCard key={o.n} o={o} i={i} />)}</div>
      <TiltCard className="marketcta rise" style={st(6)} onClick={() => { haptic(10); go('market'); }} max={6}>
        <div className="marketcta__icons">{GEAR.slice(0, 4).map((g) => <img key={g.id} src={GEAR_ICON[g.id]} alt="" />)}</div>
        <div><b>Black market</b><p className="muted small">Buy gear and upgrade it to Mk III. {Object.keys(career.gear).length}/{GEAR.length} owned.</p></div>
        <span className="chev">›</span>
      </TiltCard>
      <h3 className="section-title rise" style={st(7)}>Safehouse upgrades</h3>
      <div className="upgrades">
        {UPGRADES.map((u, i) => {
          const lvl = career.upgrades[u.id];
          const price = priceOf(career, { kind: 'upgrade', id: u.id });
          const afford = price !== null && career.cash >= price;
          return (
            <div key={u.id} className={`card upgrade rise ${flash === u.id ? 'is-bought' : ''}`} style={st(i + 8)}>
              <div className="upgrade__icon">{u.id === 'fence' ? <img src={PROP.cash} alt="" /> : u.id === 'workshop' ? <img src={PROP.drill} alt="" /> : <img src={PROP.van} alt="" className="upgrade__van" />}</div>
              <div className="upgrade__text">
                <b>{u.name} <span className="pips">{u.prices.map((_, k) => <i key={k} className={k < lvl ? 'on' : ''} />)}</span></b>
                <p className="muted small">{lvl ? u.text(lvl) : u.text(1).replace(/^\+?/, 'Next: +').replace('Next: +2', 'Next: 3').replace('Next: +3', 'Next: 3')}</p>
              </div>
              {price === null ? <span className="maxed">MAX</span> : (
                <button className={`buybtn ${afford ? '' : 'is-poor'}`} onClick={() => purchase({ kind: 'upgrade', id: u.id }, u.id)}>{fmtK(price)}</button>
              )}
            </div>
          );
        })}
      </div>
      <p className="muted small center rise" style={st(12)}>Daily jobs pay half their take into this wallet.</p>
      <TabBar />
    </div>
  );
}

export function Market() {
  const career = useStore((s) => s.career);
  const buy = useStore((s) => s.buy);
  const toggle = useStore((s) => s.toggleLoadout);
  const [bought, setBought] = useState<GearId | null>(null);
  const purchase = (g: GearId) => {
    if (buy({ kind: 'gear', id: g })) { haptic([10, 30, 10]); setBought(g); setTimeout(() => setBought(null), 1500); } else haptic([30, 30, 30]);
  };
  const nSlots = slots(career);
  return (
    <div className="screen market">
      <TopBar title="Black market" right={<CashChip />} />
      <div className="card loadout rise" style={st(0)}>
        <div className="loadout__head"><h3>Loadout</h3><span className="muted small">{career.loadout.length}/{nSlots} slots · taken on career jobs</span></div>
        <div className="loadout__slots">
          {Array.from({ length: nSlots }, (_, i) => {
            const g = career.loadout[i];
            return (
              <button key={i} className={`slotcard ${g ? 'is-full' : ''}`} onClick={() => g && toggle(g)}>
                {g ? <><img src={GEAR_ICON[g]} alt="" /><span>{GEAR.find((x) => x.id === g)!.short}</span><small>Mk {['I', 'II', 'III'][(career.gear[g] ?? 1) - 1]}</small></> : <span className="muted">Empty</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="gearlist">
        {GEAR.map((g, i) => {
          const tier = career.gear[g.id];
          const price = priceOf(career, { kind: 'gear', id: g.id });
          const afford = price !== null && career.cash >= price;
          const shown = (tier ?? 1) as Tier;
          const next = tier && tier < 3 ? ((tier + 1) as Tier) : null;
          const equipped = career.loadout.includes(g.id);
          return (
            <TiltCard key={g.id} className={`gearcard rise ${tier ? 'is-owned' : ''} ${bought === g.id ? 'is-bought' : ''}`} style={st(i + 1)} max={7}>
              <div className="gearcard__art"><img src={GEAR_ICON[g.id]} alt="" /></div>
              <div className="gearcard__body">
                <div className="gearcard__title"><b>{g.name}</b>{tier && <span className="mk">Mk {['I', 'II', 'III'][tier - 1]}</span>}</div>
                <p className="small">{GEAR_TEXT[g.id](shown)}</p>
                <div className="gearcard__stats mono small">
                  {g.range[0] > 0 && <span>Range {stat(g.id, shown, 'range')}{next && <em> → {stat(g.id, next, 'range')}</em>}</span>}
                  <span>{stat(g.id, shown, 'power')} {g.powerLabel}{next && <em> → {stat(g.id, next, 'power')}</em>}</span>
                  <span>×{stat(g.id, shown, 'charges')}{next && <em> → ×{stat(g.id, next, 'charges')}</em>}</span>
                </div>
                <div className="gearcard__actions">
                  {price === null ? <span className="maxed">MAXED</span> : (
                    <button className={`buybtn ${afford ? '' : 'is-poor'}`} onClick={() => purchase(g.id)}>{tier ? `Upgrade ${fmtK(price)}` : `Buy ${fmtK(price)}`}</button>
                  )}
                  {tier && <button className={`equip ${equipped ? 'is-on' : ''}`} onClick={() => { haptic(8); toggle(g.id); }}>{equipped ? 'Equipped' : 'Equip'}</button>}
                </div>
              </div>
            </TiltCard>
          );
        })}
      </div>
      <div className="screen__cta"><Btn variant="ghost" onClick={() => useStore.getState().pop()}>Back</Btn></div>
    </div>
  );
}
