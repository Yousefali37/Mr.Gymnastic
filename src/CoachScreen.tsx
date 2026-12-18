import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults, type Checkin, type Settings } from './db';
import { makePlan, startRoutine, today, type Kit } from './coach';

const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Coach() {
  const nav = useNavigate();
  const s = useLiveQuery(() => db.settings.get(1)) ?? defaults;
  const routines = useLiveQuery(() => db.routines.toArray()) ?? [];
  const c = useLiveQuery(() => db.checkins.get(today())) ?? { date: today() };
  const weights = useLiveQuery(() => db.checkins.orderBy('date').filter(x => !!x.weight).reverse().limit(5).toArray()) ?? [];
  const muscles = useLiveQuery(async () => {
    const count: Record<string, number> = { chest: 0, lats: 0, shoulders: 0, quadriceps: 0, hamstrings: 0, biceps: 0, triceps: 0, abdominals: 0 };
    for (const w of await db.workouts.where('startedAt').above(Date.now() - 7 * 864e5).toArray())
      for (const l of await db.workoutExercises.where('workoutId').equals(w.id!).toArray()) {
        const n = await db.sets.where('workoutExerciseId').equals(l.id!).filter(x => !!x.completedAt && !x.isWarmup).count();
        for (const m of (await db.exercises.get(l.exerciseId))?.muscles ?? []) count[m] = (count[m] ?? 0) + n;
      }
    return count;
  }) ?? {};
  const [days, setDays] = useState(3);
  const [kit, setKit] = useState<Kit>('gym');
  const save = (p: Partial<Settings>) => db.settings.put({ ...s, ...p });
  const check = (p: Partial<Checkin>) => db.checkins.put({ ...c, ...p });
  const num = (v: string) => v ? Number(v) : undefined;
  const max = Math.max(1, ...Object.values(muscles));

  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Coach</p>
      <h1 className="mt-1 !text-[2rem]">Programs</h1>
      <p className="mt-1 text-sm text-muted">Plan your training and keep it balanced.</p>
    </div>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Your setup</p>
        <h2 className="text-[1.2rem]">Training profile</h2>
      </div>
      <label className="block"><span className="label">Goal</span><select className="field" value={s.goal ?? 'muscle'} onChange={e => save({ goal: e.target.value as Settings['goal'] })}>
        <option value="strength">Strength</option><option value="muscle">Build muscle</option><option value="fitness">General fitness</option></select></label>
      <label className="block"><span className="label">Level</span><select className="field" value={s.level ?? 'beginner'} onChange={e => save({ level: e.target.value as Settings['level'] })}>
        <option value="beginner">Beginner</option><option value="experienced">Experienced</option></select></label>
    </section>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Weekly plan</p>
        <h2 className="text-[1.2rem]">Build a routine</h2>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">Days</span><select aria-label="Days per week" className="field" value={days} onChange={e => setDays(+e.target.value)}>{[2, 3, 4].map(d => <option key={d} value={d}>{d} days</option>)}</select></label>
        <label className="block"><span className="label">Equipment</span><select aria-label="Equipment" className="field" value={kit} onChange={e => setKit(e.target.value as Kit)}><option value="gym">Full gym</option><option value="dumbbells">Dumbbells + bench</option><option value="bodyweight">Bodyweight + bar</option></select></label>
      </div>
      <button className="btn-main min-h-12 w-full" onClick={() => (!routines.length || confirm('Replace your routines?')) && makePlan(days, kit)}>Make my plan</button>
      <button className="btn w-full" onClick={async () => nav(`/program/${await db.routines.add({ name: 'New program', exerciseIds: [], items: [] })}`)}>+ Create custom program</button>
    </section>

    <section className="space-y-2.5">
      <div>
        <p className="label">Your routines</p>
        <h2 className="text-[1.2rem]">Saved programs</h2>
      </div>
      {!routines.length && <div className="card text-sm text-muted">No programs yet. Make a plan or create your own.</div>}
      {routines.map(r => <div key={r.id} className="card space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{r.name}</p>
            <p className="mt-1 text-xs text-muted">{r.day === undefined ? 'Any day' : week[r.day]} · {(r.items?.length ?? r.exerciseIds.length)} exercises</p>
          </div>
          <button className="btn-main !min-h-10 !px-4 text-sm" onClick={async () => nav(`/workout/${await startRoutine(r)}`)}>Start</button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Link className="btn !min-h-10 !px-2 text-sm" to={`/program/${r.id}`}>Edit</Link>
          <button aria-label={`Copy ${r.name}`} className="btn !min-h-10 !px-2 text-sm" onClick={() => db.routines.add({ ...r, id: undefined, day: undefined, name: `${r.name} copy` })}>Copy</button>
          <button aria-label={`Delete ${r.name}`} className="btn !min-h-10 !px-2 text-sm text-danger" onClick={() => confirm(`Delete ${r.name}?`) && db.routines.delete(r.id!)}>Delete</button>
        </div>
      </div>)}
    </section>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Check-in</p>
        <h2 className="text-[1.2rem]">Today</h2>
      </div>
      <label className="block"><span className="label">Sleep (hours)</span><input aria-label="Hours of sleep" placeholder="e.g. 7.5" type="number" inputMode="decimal" className="field" value={c.sleep ?? ''} onChange={e => check({ sleep: num(e.target.value) })} /></label>
      <label className="block"><span className="label">Soreness</span><select aria-label="Soreness" className="field" value={c.soreness ?? ''} onChange={e => check({ soreness: e.target.value as Checkin['soreness'] })}>
        <option value="">Select soreness</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label className="block"><span className="label">Body weight (kg)</span><input aria-label="Body weight in kg" placeholder="e.g. 82" type="number" inputMode="decimal" className="field" value={c.weight ?? ''} onChange={e => check({ weight: num(e.target.value) })} /></label>
      {weights.length > 0 && <div className="rounded-[14px] bg-bg p-3">
        <p className="label">Recent weight</p>
        <div className="space-y-1.5">{weights.map(w => <p key={w.date} className="flex justify-between text-sm"><span className="text-muted">{w.date}</span><span className="font-medium text-ink">{w.weight} kg</span></p>)}</div>
      </div>}
    </section>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Last 7 days</p>
        <h2 className="text-[1.2rem]">Muscle balance</h2>
      </div>
      <div className="space-y-2.5">
        {Object.entries(muscles).sort((a, b) => b[1] - a[1]).map(([m, n]) => <div key={m}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="capitalize text-ink">{m}</span>
            <span className={n === 0 ? 'text-muted' : 'font-medium text-ink'}>{n}{n === 0 ? ' · not trained' : ''}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#EFECE6]"><div className="h-full rounded-full bg-accent2" style={{ width: `${(n / max) * 100}%` }} /></div>
        </div>)}
      </div>
    </section>
  </div>;
}
