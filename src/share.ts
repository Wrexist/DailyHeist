import type { RunRecord } from './store';
import { fmtMoney, fmtNum } from './game/daily';
import { crewDef } from './game/crew';
import type { Level } from './game/types';

export const SHARE_URL = 'dailyheist.app'; // placeholder until the real domain exists

export const headline = (o: RunRecord['outcome']) =>
  o === 'clean' ? 'Clean job.' : o === 'hot' ? 'Got away hot.' : o === 'empty' ? 'Came out empty.' : 'Busted.';

export const MEDAL_EMOJI = { gold: '🥇', silver: '🥈', bronze: '🥉' } as const;

export function shareText(r: RunRecord) {
  const m = r.medal ? ` ${MEDAL_EMOJI[r.medal]}` : '';
  const sq = r.squares.map((s) => (s === 'used' ? '🟥' : s === 'hot' ? '🟧' : '⬜')).join('');
  return `DAILY HEIST ${fmtNum(r.number)} · ${headline(r.outcome)}${m}\n${sq}\n${fmtMoney(r.take)} · ${r.turnsUsed} turns · ${r.heat} heat\n${SHARE_URL}`;
}

/** 1080x1080 share card, drawn to match the in-app design. */
export async function shareImage(r: RunRecord, level: Level): Promise<Blob> {
  const S = 1080;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  await document.fonts?.ready;
  const sans = '"Outfit", -apple-system, system-ui, sans-serif';
  const mono = '"JetBrains Mono", ui-monospace, "SF Mono", monospace';
  g.fillStyle = '#0A0B0F'; g.fillRect(0, 0, S, S);
  const glow = g.createRadialGradient(S * 0.8, S * 0.15, 0, S * 0.8, S * 0.15, S * 0.7);
  glow.addColorStop(0, 'rgba(255,77,126,0.18)'); glow.addColorStop(1, 'rgba(255,77,126,0)');
  g.fillStyle = glow; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(237,230,220,0.05)'; g.lineWidth = 1;
  for (let i = 0; i <= S; i += 54) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
  g.strokeStyle = '#EDE6DC'; g.lineWidth = 3; g.strokeRect(32, 32, S - 64, S - 64);

  g.fillStyle = '#EDE6DC'; g.textBaseline = 'alphabetic';
  g.font = `700 40px ${sans}`;
  g.letterSpacing = '14px';
  g.fillText('DAILY HEIST', 90, 140);
  g.letterSpacing = '0px';
  g.font = `600 48px ${mono}`; g.textAlign = 'right'; g.fillText(fmtNum(r.number), S - 90, 140); g.textAlign = 'left';
  g.fillRect(90, 175, S - 180, 3);

  g.font = `800 150px ${sans}`; g.textAlign = 'center';
  g.fillStyle = r.outcome === 'busted' ? '#F5B54A' : '#F3EEE7';
  g.fillText(headline(r.outcome), S / 2, 370);

  const n = r.squares.length;
  const gap = 10, w = Math.min(72, (S - 180 - gap * (n - 1)) / n), total = n * w + (n - 1) * gap;
  let x = (S - total) / 2;
  g.font = `500 ${Math.round(w * 0.42)}px ${mono}`; g.fillStyle = '#EDE6DC';
  r.squares.forEach((s, i) => {
    g.fillStyle = '#EDE6DC'; g.fillText(String(i + 1), x + w / 2, 445);
    g.beginPath(); g.roundRect(x, 465, w, w, 10);
    if (s === 'empty') { g.strokeStyle = '#EDE6DC'; g.lineWidth = 2.5; g.stroke(); }
    else { g.fillStyle = s === 'hot' ? '#F5B54A' : '#FF4D7E'; g.fill(); }
    x += w + gap;
  });

  g.fillStyle = '#F3EEE7'; g.font = `600 58px ${mono}`;
  g.fillText(`${fmtMoney(r.take)} · ${r.turnsUsed} turns · ${r.heat} heat`, S / 2, 465 + w + 110);

  const cy = 465 + w + 230;
  r.crew.forEach((id, i) => {
    const cx = S / 2 + (i - 1) * 140 - (r.medal ? 90 : 0);
    g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.strokeStyle = '#EDE6DC'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#EDE6DC'; g.font = `700 52px ${sans}`; g.fillText(crewDef(id).initial, cx, cy + 18);
  });

  if (r.medal) {
    const col = { gold: ['#fff0b3', '#f2c25a', '#9c6a1a'], silver: ['#ffffff', '#c3c9d4', '#6c7482'], bronze: ['#ffd9b8', '#d08a52', '#7a4524'] }[r.medal];
    const mx = S / 2 + 230, my = cy;
    const gr = g.createLinearGradient(mx - 50, my - 50, mx + 50, my + 50);
    gr.addColorStop(0, col[0]); gr.addColorStop(0.5, col[1]); gr.addColorStop(1, col[2]);
    g.fillStyle = '#FF4D7E'; g.beginPath(); g.moveTo(mx - 34, my - 110); g.lineTo(mx - 12, my - 40); g.lineTo(mx + 12, my - 40); g.lineTo(mx + 34, my - 110); g.closePath(); g.fill();
    g.fillStyle = col[2]; g.beginPath(); g.arc(mx, my + 6, 52, 0, Math.PI * 2); g.fill();
    g.fillStyle = gr; g.beginPath(); g.arc(mx, my, 52, 0, Math.PI * 2); g.fill();
    g.fillStyle = col[2]; g.font = `800 28px ${sans}`; g.textAlign = 'center'; g.fillText(r.medal.toUpperCase(), mx, my + 10);
  }
  g.setLineDash([18, 14]); g.strokeStyle = '#EDE6DC'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(70, S - 170); g.lineTo(S - 70, S - 170); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#8e919b';
  g.font = `500 38px ${sans}`; g.textAlign = 'right'; g.fillText(SHARE_URL, S - 90, S - 95);
  const room = S - 180 - g.measureText(SHARE_URL).width - 40;
  let fs = 38;
  const label = `${level.name} · ${level.district}`;
  do { g.font = `500 ${fs}px ${sans}`; fs -= 2; } while (g.measureText(label).width > room && fs > 20);
  let text = label;
  while (g.measureText(text).width > room && text.length > 4) text = `${text.slice(0, -2)}…`;
  g.textAlign = 'left'; g.fillText(text, 90, S - 95);
  return await new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

export async function shareRun(r: RunRecord, level: Level): Promise<'shared' | 'copied' | 'downloaded' | 'cancelled'> {
  const text = shareText(r);
  try {
    const blob = await shareImage(r, level);
    const file = new File([blob], `daily-heist-${String(r.number).padStart(3, '0')}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
    if (navigator.share) { await navigator.share({ text }); return 'shared'; }
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    return 'downloaded';
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'cancelled';
    try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'cancelled'; }
  }
}
