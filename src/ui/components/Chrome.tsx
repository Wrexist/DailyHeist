import { useRef } from 'react';
import { useStore, type Screen } from '../../store';
import { haptic, useTilt } from '../motion';
import { IconArchive, IconBack, IconCalendar, IconCrew, IconStats } from './Icons';

export function Btn({ children, onClick, variant = 'primary', disabled, className, icon }: {
  children: React.ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'text'; disabled?: boolean; className?: string; icon?: React.ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      className={`btn btn--${variant} ${className ?? ''}`}
      disabled={disabled}
      onPointerDown={(e) => {
        haptic(8);
        const el = ref.current; if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--px', `${e.clientX - r.left}px`);
        el.style.setProperty('--py', `${e.clientY - r.top}px`);
        el.classList.remove('btn--ripple'); void el.offsetWidth; el.classList.add('btn--ripple');
      }}
      onClick={onClick}
    >
      {icon}<span>{children}</span>
    </button>
  );
}

export function TopBar({ title, right, onBack }: { title?: React.ReactNode; right?: React.ReactNode; onBack?: () => void }) {
  const pop = useStore((s) => s.pop);
  return (
    <div className="topbar">
      <button className="topbar__back" onClick={() => { haptic(6); (onBack ?? pop)(); }} aria-label="Back"><IconBack size={26} /></button>
      <div className="topbar__title">{title}</div>
      <div className="topbar__right">{right}</div>
    </div>
  );
}

const TABS: { id: Screen; label: string; Icon: (p: { size?: number }) => JSX.Element }[] = [
  { id: 'home', label: 'Today', Icon: IconCalendar },
  { id: 'career', label: 'Safehouse', Icon: IconCrew },
  { id: 'archive', label: 'Archive', Icon: IconArchive },
  { id: 'stats', label: 'Stats', Icon: IconStats },
];

export function TabBar() {
  const screen = useStore((s) => s.screen);
  const go = useStore((s) => s.go);
  const idx = TABS.findIndex((t) => t.id === screen);
  return (
    <nav className="tabbar" style={{ ['--tab' as string]: Math.max(0, idx) }}>
      <div className="tabbar__pill" />
      {TABS.map((t) => (
        <button key={t.id} className={`tabbar__item ${screen === t.id ? 'is-active' : ''}`} onClick={() => { haptic(6); if (screen !== t.id) go(t.id, { replace: true }); }}>
          <t.Icon size={24} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** A card that leans toward your finger. */
export function TiltCard({ children, className, onClick, max = 7, style }: { children: React.ReactNode; className?: string; onClick?: () => void; max?: number; style?: React.CSSProperties }) {
  const ref = useTilt<HTMLDivElement>(max);
  return (
    <div ref={ref} className={`card tilt ${className ?? ''}`} onClick={onClick} style={style}>
      <div className="tilt__sheen" />
      {children}
    </div>
  );
}

const STEPS = ['Briefing', 'Crew', 'Plan', 'Run'];
/** Where you are in the job flow. */
export function Steps({ at }: { at: number }) {
  return (
    <div className="steps" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
      {STEPS.map((s, i) => (
        <div key={s} className={`steps__item ${i < at ? 'is-done' : i === at ? 'is-on' : ''}`}>
          <i>{i < at ? '✓' : i + 1}</i><span>{s}</span>
        </div>
      ))}
    </div>
  );
}
