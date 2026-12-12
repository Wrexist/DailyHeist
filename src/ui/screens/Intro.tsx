import hero from '../../assets/hero.jpg';
import { useStore } from '../../store';
import { Btn } from '../components/Chrome';
import { st, useTilt } from '../motion';

export function Welcome() {
  const go = useStore((s) => s.go);
  const tilt = useTilt<HTMLDivElement>(10);
  const title = 'DAILY HEIST';
  return (
    <div className="screen welcome">
      <div className="welcome__hero" ref={tilt}>
        <div className="welcome__sun" />
        <img src={hero} alt="" className="welcome__img" draggable={false} />
        <svg className="welcome__route" viewBox="0 0 1024 610" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <path d="M232 556 H688 V304 H730" />
        </svg>
        <div className="welcome__fade" />
      </div>
      <div className="welcome__copy">
        <h1 className="welcome__title" aria-label={title}>
          {title.split('').map((ch, i) => <span key={i} style={st(i)}>{ch === ' ' ? ' ' : ch}</span>)}
        </h1>
        <p className="welcome__tag rise" style={st(8)}>One job a day. Everyone gets the same one.</p>
      </div>
      <div className="welcome__cta rise" style={st(10)}>
        <Btn onClick={() => go('howto')}>Start</Btn>
      </div>
    </div>
  );
}

export function HowTo() {
  const done = useStore((s) => s.finishOnboarding);
  const cards = [
    { t: 'Pick your crew', b: 'Three specialists. Each one bends a rule.', art: <CrewArt /> },
    { t: 'Plan every move', b: 'Guards walk the same loop every time. Learn it.', art: <PlanArt /> },
    { t: 'Run it once', b: 'One attempt. Then everyone compares.', art: <RunArt /> },
  ];
  return (
    <div className="screen howto">
      <p className="eyebrow howto__eyebrow rise" style={st(0)}>HOW IT WORKS</p>
      <div className="howto__cards">
        {cards.map((c, i) => (
          <div key={c.t} className="card howto__card rise" style={st(i + 1)}>
            <div className="howto__art">{c.art}</div>
            <div className="howto__text"><h3>{c.t}</h3><p>{c.b}</p></div>
          </div>
        ))}
      </div>
      <div className="howto__rules card rise" style={st(4)}>
        <p>All crew start at the entry and move at the same time. Guards spot anyone in their cone. Cameras add heat, and three heat sets off the alarm. Get bags from the vault to the exit.</p>
      </div>
      <div className="screen__cta rise" style={st(5)}>
        <Btn onClick={done}>Got it</Btn>
        <div className="dots"><i /><i /><i className="on" /></div>
      </div>
    </div>
  );
}

const CrewArt = () => (
  <svg viewBox="0 0 160 90" className="art art--crew">
    {[{ x: 40, l: 'TM' }, { x: 120, l: 'RD' }, { x: 80, l: 'HK', on: true }].map((c) => (
      <g key={c.l} transform={`translate(${c.x} 45)`}><g className={c.on ? 'art__pop' : ''}>
        <circle r={c.on ? 32 : 27} fill="#0f1117" stroke={c.on ? '#FF4D7E' : '#EDE6DC'} strokeWidth={c.on ? 3 : 1.6} />
        <circle cy={-8} r={9} fill="none" stroke={c.on ? '#FF4D7E' : '#EDE6DC'} strokeWidth={1.6} />
        <path d="M-15 16c2-9 8-13 15-13s13 4 15 13" fill="none" stroke={c.on ? '#FF4D7E' : '#EDE6DC'} strokeWidth={1.6} />
        <text y={c.on ? 26 : 22} textAnchor="middle" fill={c.on ? '#FF4D7E' : '#EDE6DC'} fontSize="11" fontWeight="700">{c.l}</text>
      </g></g>
    ))}
  </svg>
);

const PlanArt = () => (
  <svg viewBox="0 0 160 90" className="art">
    <path d="M6 6H150V84H6Z M60 6V30M60 50V84M110 40H150" fill="none" stroke="#EDE6DC" strokeWidth={1.6} />
    <path d="M40 20 L95 5 L95 40Z" fill="#F5B54A" className="art__cone" />
    <circle cx={40} cy={20} r={6} fill="#2a2d36" stroke="#EDE6DC" strokeWidth={1.4} />
    <path d="M18 70 H45 V45 H85 V58 H120" fill="none" stroke="#FF4D7E" strokeWidth={2.4} strokeDasharray="6 5" className="art__dash" />
    <circle cx={18} cy={70} r={5} fill="#FF4D7E" />
    <circle cx={132} cy={62} r={11} fill="none" stroke="#EDE6DC" strokeWidth={1.4} />
  </svg>
);

const RunArt = () => (
  <svg viewBox="0 0 160 90" className="art">
    <path d="M6 6H150V84H6Z M60 6V30M60 50V84M110 40H150" fill="none" stroke="#EDE6DC" strokeWidth={1.6} opacity={0.6} />
    <g className="art__pulse"><circle cx={80} cy={45} r={22} fill="none" stroke="#FF4D7E" strokeWidth={2.4} /></g>
    <path d="M74 34v22l17-11z" fill="#FF4D7E" />
  </svg>
);
