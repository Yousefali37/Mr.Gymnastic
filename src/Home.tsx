import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { startRoutine } from './coach';
import { startWorkout } from './logic';

const groups = [
  ['Chest', 'chest'],
  ['Back', 'lats'],
  ['Legs', 'quadriceps'],
  ['Shoulders', 'shoulders'],
  ['Arms', 'biceps'],
  ['Core', 'abdominals'],
] as const;

export default function Home() {
  const workouts = useLiveQuery(() => db.workouts.toArray()) ?? [];
  const settings = useLiveQuery(() => db.settings.get(1));
  const overdue = workouts.some(w => w.finishedAt) && Date.now() - (settings?.lastBackupAt ?? 0) > 14 * 864e5;
  const plan = useLiveQuery(() => db.routines.toArray())?.find(r => r.day === new Date().getDay());
  const today = new Date();
  const nav = useNavigate();
  const active = workouts.some(w => !w.finishedAt);
  const recent = workouts.filter(w => w.finishedAt).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - ((today.getDay() + 1) % 7) + i); // week starts Saturday
    return d;
  });
  const trained = new Set(workouts.filter(w => w.finishedAt).map(w => new Date(w.startedAt).toDateString()));
  const weekCount = week.filter(d => trained.has(d.toDateString())).length;
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const total = workouts.filter(w => w.finishedAt).length;

  return <div className="space-y-5">
    <section className="pt-1">
      <p className="text-[13px] text-muted">{greeting}</p>
      <h1 className="mt-1 !text-[2rem]">Mr. Gymnastic</h1>
      <p className="mt-1 text-sm text-muted">{today.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </section>

    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Weekly progress</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num text-[2.2rem] font-semibold leading-none text-ink">{weekCount}</span>
            <span className="text-sm text-muted">/ 7 days</span>
          </div>
        </div>
        <div className="rounded-full bg-[#EEF7F5] px-3 py-1 text-[12px] font-semibold text-accent">
          {total} workouts
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
        {week.map(d => {
          const done = trained.has(d.toDateString());
          const isToday = d.toDateString() === today.toDateString();
          return <div key={d.toISOString()} className="min-w-0 text-center">
            <span className={`block text-[10px] font-medium ${isToday ? 'text-accent2' : 'text-muted'}`}>{d.toLocaleDateString('en', { weekday: 'narrow' })}</span>
            <div className={`mx-auto mt-1.5 flex aspect-square w-full max-w-9 items-center justify-center rounded-full text-[12px] font-semibold ${done ? 'bg-accent text-onaccent' : 'bg-bg text-muted border border-line'} ${isToday && !done ? 'border-accent2/50 text-accent' : ''}`}>
              {d.getDate()}
            </div>
          </div>;
        })}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button className="btn-main min-h-[48px]" onClick={async () => nav(`/workout/${await startWorkout()}`)}>
          {active ? 'Resume workout' : 'Start workout'}
        </button>
        <Link to="/progress" className="btn min-h-[48px]">View progress</Link>
      </div>
      {plan && !active && <button className="mt-3 flex w-full items-center justify-between rounded-[14px] border border-line bg-bg px-4 py-3 text-left" onClick={async () => nav(`/workout/${await startRoutine(plan)}`)}>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Today’s plan</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">{plan.name}</p>
        </div>
        <span className="text-sm text-accent2">Start</span>
      </button>}
      {overdue && <Link to="/settings" className="mt-3 flex items-center gap-2 rounded-[14px] bg-[#FBF6EA] px-3 py-2.5 text-sm text-[#8A6424]">
        <span aria-hidden className="h-2 w-2 rounded-full bg-warn" />Back up your history
      </Link>}
    </section>

    <section className="grid grid-cols-3 gap-2.5">
      <div className="card p-3.5">
        <p className="text-[11px] font-medium text-muted">Workouts</p>
        <p className="num mt-1 text-[1.35rem] font-semibold leading-none text-ink">{total}</p>
      </div>
      <div className="card p-3.5">
        <p className="text-[11px] font-medium text-muted">This week</p>
        <p className="num mt-1 text-[1.35rem] font-semibold leading-none text-ink">{weekCount}</p>
      </div>
      <div className="card p-3.5">
        <p className="text-[11px] font-medium text-muted">Status</p>
        <p className="mt-1 text-sm font-semibold leading-tight text-ink">{active ? 'Active' : 'Ready'}</p>
      </div>
    </section>

    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[1.2rem]">Quick actions</h2>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <Link to="/exercises" className="card flex flex-col items-start gap-2 p-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A7D6C9]/30 text-accent">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          </span>
          <span className="text-[12px] font-semibold text-ink">Library</span>
        </Link>
        <Link to="/coach" className="card flex flex-col items-start gap-2 p-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A7D6C9]/30 text-accent">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
          </span>
          <span className="text-[12px] font-semibold text-ink">Programs</span>
        </Link>
        <Link to="/settings" className="card flex flex-col items-start gap-2 p-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A7D6C9]/30 text-accent">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1 1 0 0 0 .2 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1 1 0 0 0-1.8.2 1 1 0 0 0-.2.6V21a2 2 0 0 1-4 0v-.1a1 1 0 0 0-1.8-.2 1 1 0 0 0-1.8-.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1 1 0 0 0-.2-1.8 1 1 0 0 0-.6-.2H3a2 2 0 0 1 0-4h.1a1 1 0 0 0 .2-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1 1 0 0 0 1.8-.2 1 1 0 0 0 .2-.6V3a2 2 0 0 1 4 0v.1a1 1 0 0 0 1.8.2 1 1 0 0 0 1.8.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1 1 0 0 0 .2 1.8 1 1 0 0 0 .6.2H21a2 2 0 0 1 0 4h-.1a1 1 0 0 0-.5.2z"></path></svg>
          </span>
          <span className="text-[12px] font-semibold text-ink">Settings</span>
        </Link>
      </div>
    </section>

    <section>
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="label">Browse</p>
          <h2 className="text-[1.2rem]">Muscle groups</h2>
        </div>
        <Link to="/exercises" className="text-sm font-medium text-accent2">See all</Link>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {groups.map(([label, m]) =>
          <Link key={m} to={`/exercises?muscle=${m}`} className="flex items-center justify-between rounded-[16px] border border-line bg-surface px-4 py-3.5 active:scale-[0.99]">
            <span className="text-sm font-semibold text-ink">{label}</span>
            <span className="text-muted">›</span>
          </Link>)}
      </div>
    </section>

    <section>
      <div className="mb-3">
        <p className="label">History</p>
        <h2 className="text-[1.2rem]">Recent workouts</h2>
      </div>
      {!recent.length && <div className="card text-sm text-muted">Your finished workouts will appear here.</div>}
      <div className="space-y-2">
        {recent.map(w => <Link key={w.id} to={`/workout/${w.id}`} className="flex items-center justify-between rounded-[16px] border border-line bg-surface px-4 py-3.5 active:scale-[0.99]">
          <div>
            <p className="text-sm font-semibold text-ink">{new Date(w.startedAt).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
            <p className="mt-0.5 text-xs text-muted">{new Date(w.startedAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</p>
          </div>
          <span className="text-[13px] text-muted">View</span>
        </Link>)}
      </div>
    </section>
  </div>;
}
