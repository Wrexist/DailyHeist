import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Test hook: open with ?debug to drive the game from scripts.
if (location.search.includes('debug')) {
  void Promise.all([import('./store'), import('./game/solver'), import('./game/level'), import('./game/daily'), import('./share'), import('./game/sim'), import('./game/gear')]).then(([s, so, l, d, sh, sim, g]) => {
    (window as unknown as Record<string, unknown>).__dh = { store: s.useStore, solveSingle: so.solveSingle, levelFor: l.levelFor, contractLevel: l.contractLevel, adaptiveLevel: l.adaptiveLevel, heistNumber: d.heistNumber, todayKey: d.todayKey, shareImage: sh.shareImage, sim, gear: g };
  });
}
