import { useLayoutEffect, useRef, useState } from 'react';
import type { Level } from '../../game/types';
import { haptic } from '../motion';
import { Ico } from './Sprites';

const ZOOMS = [1, 1.6, 2.3];
const LAYERS = ['All layers', 'Hide patrols', 'Clean map'];

export interface FrameView { zoom: number; cones: boolean; patrols: boolean }

/** Rounded map card with zoom and layer controls. Zoomed maps pan with a finger. */
export function BoardFrame({ children, onZoom, className }: { children: (v: FrameView) => React.ReactNode; onZoom?: (z: number) => void; className?: string }) {
  const [zi, setZi] = useState(0);
  const [layer, setLayer] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const prevZoom = useRef(1);
  const zoom = ZOOMS[zi];
  const [h, setH] = useState<number | null>(null);
  const inner = useRef<HTMLDivElement>(null);
  // Remember the unzoomed height so zooming in pans inside the same box instead of growing the page.
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || zoom > 1) return;
    const ro = new ResizeObserver(() => setH(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoom]);

  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    // keep the same point in the middle when zooming
    const fx = (el.scrollLeft + el.clientWidth / 2) / (el.scrollWidth || 1);
    const fy = (el.scrollTop + el.clientHeight / 2) / (el.scrollHeight || 1);
    requestAnimationFrame(() => {
      el.scrollLeft = fx * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = fy * el.scrollHeight - el.clientHeight / 2;
    });
    prevZoom.current = zoom;
    onZoom?.(zoom);
  }, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (t: string) => { setNote(t); window.setTimeout(() => setNote((n) => (n === t ? null : n)), 1100); };

  return (
    <div className={`frame ${zoom > 1 ? 'is-zoomed' : ''} ${className ?? ''}`}>
      <div className="frame__scroll" ref={scroll} style={zoom > 1 && h ? { height: h } : undefined}>
        <div className="frame__inner" ref={inner} style={{ width: `${zoom * 100}%` }}>
          {children({ zoom, cones: layer < 2, patrols: layer < 1 })}
        </div>
      </div>
      <div className="frame__ctrls" onPointerDown={(e) => e.stopPropagation()}>
        <div className="frame__zoom">
          <button aria-label="Zoom in" disabled={zi === ZOOMS.length - 1} onClick={() => { haptic(6); setZi(zi + 1); }}>+</button>
          <button aria-label="Zoom out" disabled={zi === 0} onClick={() => { haptic(6); setZi(zi - 1); }}>−</button>
        </div>
        <button className="frame__layers" aria-label="Layers" onClick={() => { haptic(6); const n = (layer + 1) % 3; setLayer(n); flash(LAYERS[n]); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" opacity={layer < 2 ? 1 : .35} /></svg>
        </button>
      </div>
      {note && <div className="frame__note" key={note}>{note}</div>}
    </div>
  );
}

export function LegendRow({ level }: { level: Level }) {
  return (
    <div className="legendrow">
      <span><span className="lg-guard"><Ico id="o-guard" size={24} /></span>Guard</span>
      <span><i className="lg-cone" />Vision cone</span>
      <span><i className="lg-patrol" />Patrol route</span>
      <span><i className="lg-search" />Watched</span>
      {level.cameras.length > 0 && <span><Ico id="o-camera" size={22} />Camera</span>}
      {level.lasers.length > 0 && <span><i className="lg-laser" />Laser</span>}
    </div>
  );
}
