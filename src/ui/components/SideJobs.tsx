import { SIDE_ALL_BONUS, SIDE_BASE, sideJobsFor, streakMult } from '../../game/side';
import { fmtMoney } from '../../game/daily';
import { IconCheck } from './Icons';
import { st } from '../motion';

/** Today's three side goals. `done` is null before the run is played. */
export function SideJobs({ dateKey, done, streak, paid, className = '' }: { dateKey: string; done: string[] | null; streak: number; paid?: number; className?: string }) {
  const jobs = sideJobsFor(dateKey);
  const mult = streakMult(Math.max(1, streak));
  const played = done !== null;
  const all = played && done.length === jobs.length;
  return (
    <section className={`side card ${all ? 'side--all' : ''} ${className}`} aria-label="Side jobs">
      <header className="side__head">
        <p className="eyebrow">SIDE JOBS</p>
        <span className="side__mult mono" title="Streak bonus on side job pay">x{mult.toFixed(1)}</span>
      </header>
      <ul className="side__list">
        {jobs.map((j, i) => {
          const ok = played && done.includes(j.id);
          return (
            <li key={j.id} className={`side__row ${ok ? 'is-done' : played ? 'is-missed' : ''}`} style={st(i)}>
              <span className="side__tick" aria-hidden>{ok ? <IconCheck size={14} /> : null}</span>
              <span className="side__txt"><b>{j.name}</b><span className="muted small">{j.text}</span></span>
              <span className="mono small side__pay">{fmtMoney(Math.round(SIDE_BASE * mult / 500) * 500)}</span>
            </li>
          );
        })}
      </ul>
      <p className="small muted side__foot">
        {played
          ? paid ? <>Side jobs paid <b className="pink mono">{fmtMoney(paid)}</b>{all ? ' with the clean-sweep bonus' : ''}.</> : 'No side jobs this time.'
          : <>All three adds {fmtMoney(Math.round(SIDE_ALL_BONUS * mult / 500) * 500)}. Keep your streak to raise the multiplier.</>}
      </p>
    </section>
  );
}
