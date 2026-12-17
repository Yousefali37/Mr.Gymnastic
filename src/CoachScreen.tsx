import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults, type Checkin, type Settings } from './db';
import { makePlan, startRoutine, today, type Kit } from './coach';
const box = 'min-h-12 w-full rounded-xl bg-surface px-3';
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
  return <div className="space-y-3">
    <h1>Coach</h1>
    <label className="block">Goal<select className={box} value={s.goal ?? 'muscle'} onChange={e => save({ goal: e.target.value as Settings['goal'] })}>
      <option value="strength">Strength</option><option value="muscle">Build muscle</option><option value="fitness">General fitness</option></select></label>
    <label className="block">Level<select className={box} value={s.level ?? 'beginner'} onChange={e => save({ level: e.target.value as Settings['level'] })}>
      <option value="beginner">Beginner</option><option value="experienced">Experienced</option></select></label>
    <h2 className="text-2xl">Weekly plan</h2>
    <div className="grid grid-cols-2 gap-2">
      <select aria-label="Days per week" className={box} value={days} onChange={e => setDays(+e.target.value)}>{[2, 3, 4].map(d => <option key={d} value={d}>{d} days</option>)}</select>
      <select aria-label="Equipment" className={box} value={kit} onChange={e => setKit(e.target.value as Kit)}><option value="gym">Full gym</option><option value="dumbbells">Dumbbells + bench</option><option value="bodyweight">Bodyweight + bar</option></select>
    </div>
    <button className="btn-main w-full" onClick={() => (!routines.length || confirm('Replace your routines?')) && makePlan(days, kit)}>Make my plan</button>
    <button className="btn w-full" onClick={async () => nav(`/program/${await db.routines.add({ name: 'New program', exerciseIds: [], items: [] })}`)}>+ New program</button>
    {routines.map(r => <div key={r.id} className="flex items-center gap-2 rounded-2xl bg-surface p-3">
      <span className="flex-1"><b>{r.name}</b><span className="block text-sm">{r.day === undefined ? 'Any day' : week[r.day]}</span></span>
      <button className="btn-main" onClick={async () => nav(`/workout/${await startRoutine(r)}`)}>Start</button>
      <Link className="flex h-12 items-center px-2 underline" to={`/program/${r.id}`}>Edit</Link>
      <button aria-label={`Copy ${r.name}`} className="h-12 w-10" onClick={() => db.routines.add({ ...r, id: undefined, day: undefined, name: `${r.name} copy` })}>⧉</button>
      <button aria-label={`Delete ${r.name}`} className="h-12 w-12" onClick={() => confirm(`Delete ${r.name}?`) && db.routines.delete(r.id!)}>✕</button>
    </div>)}
    <h2 className="text-2xl">Today’s check-in</h2>
    <input aria-label="Hours of sleep" placeholder="Hours of sleep" type="number" inputMode="decimal" className={box} value={c.sleep ?? ''} onChange={e => check({ sleep: num(e.target.value) })} />
    <select aria-label="Soreness" className={box} value={c.soreness ?? ''} onChange={e => check({ soreness: e.target.value as Checkin['soreness'] })}>
      <option value="">Soreness</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
    <input aria-label="Body weight in kg" placeholder="Body weight (kg)" type="number" inputMode="decimal" className={box} value={c.weight ?? ''} onChange={e => check({ weight: num(e.target.value) })} />
    {weights.map(w => <p key={w.date} className="text-sm">{w.date}: {w.weight} kg</p>)}
    <h2 className="text-2xl">Sets in the last 7 days</h2>
    {Object.entries(muscles).sort((a, b) => a[1] - b[1]).map(([m, n]) => <p key={m} className="flex justify-between capitalize"><span>{m}</span><span>{n}{n === 0 ? ' · not trained' : ''}</span></p>)}
  </div>;
}
