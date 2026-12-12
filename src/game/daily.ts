/** Heist #1 is this local date. Move it to launch day before shipping. */
export const EPOCH = '2026-11-28';

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKeyOf(new Date());

export function parseKey(k: string) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }

export function heistNumber(dateKey: string) {
  const ms = parseKey(dateKey).getTime() - parseKey(EPOCH).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

export const fmtNum = (n: number) => `#${String(n).padStart(3, '0')}`;
export const fmtMoney = (n: number) => `$${n.toLocaleString('en-US')}`;
export const fmtK = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);

export function msToMidnight(now = new Date()) {
  const m = new Date(now); m.setHours(24, 0, 0, 0);
  return m.getTime() - now.getTime();
}
export function fmtCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
export function fmtDay(dateKey: string) {
  return parseKey(dateKey).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
