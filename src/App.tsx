import { useEffect, useRef } from 'react';
import { useStore, type Screen } from './store';
import { Welcome, HowTo } from './ui/screens/Intro';
import { Home } from './ui/screens/Home';
import { Briefing, CrewSelect } from './ui/screens/Briefing';
import { Plan } from './ui/screens/Plan';
import { Replay } from './ui/screens/Replay';
import { Result } from './ui/screens/Result';
import { Archive, Roster, Stats } from './ui/screens/Tabs';
import { CareerHome, Market } from './ui/screens/Career';
import { todayKey } from './game/daily';
import { Sprites } from './ui/components/Sprites';

const SCREENS: Record<Screen, () => JSX.Element | null> = {
  welcome: Welcome, howto: HowTo, home: Home, briefing: Briefing, crew: CrewSelect,
  plan: Plan, replay: Replay, result: Result, archive: Archive, stats: Stats, roster: Roster, career: CareerHome, market: Market,
};
const TABS: Screen[] = ['home', 'career', 'archive', 'stats'];

function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Gentle parallax: the grid and the sunset drift against the pointer.
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      el.style.setProperty('--mx', `${(e.clientX / innerWidth - 0.5).toFixed(3)}`);
      el.style.setProperty('--my', `${(e.clientY / innerHeight - 0.5).toFixed(3)}`);
    };
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);
  return (
    <div className="backdrop" ref={ref} aria-hidden>
      <div className="backdrop__sun" />
      <div className="backdrop__grid" />
      <div className="backdrop__dust">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
      <div className="backdrop__vignette" />
    </div>
  );
}

export function App() {
  const screen = useStore((s) => s.screen);
  const back = useStore((s) => s.back);
  const prev = useRef<Screen>(screen);
  const dir = useRef<'fwd' | 'back' | 'tab'>('fwd');
  if (prev.current !== screen) {
    dir.current = TABS.includes(screen) && TABS.includes(prev.current) ? 'tab' : back[back.length - 1] === prev.current ? 'fwd' : 'back';
    prev.current = screen;
  }
  // A new day while the app sits open: go back to Today.
  useEffect(() => {
    let day = todayKey();
    const id = setInterval(() => {
      if (todayKey() !== day) { day = todayKey(); useStore.setState({ activeDate: day, practice: false }); }
    }, 30_000);
    return () => clearInterval(id);
  }, []);
  const View = SCREENS[screen];
  return (
    <div className="app">
      <Sprites />
      <Backdrop />
      <main className={`viewport nav-${dir.current}`} key={screen}>
        <View />
      </main>
    </div>
  );
}
