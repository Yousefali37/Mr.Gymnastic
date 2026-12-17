import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { startRoutine } from './coach';
import { startWorkout } from './logic';
const groups = [['Chest', 'chest'], ['Back', 'lats'], ['Legs', 'quadriceps'], ['Shoulders', 'shoulders'], ['Arms', 'biceps'], ['Core', 'abdominals']];
export default function Home() {
  const workouts = useLiveQuery(() => db.workouts.toArray()) ?? [];
  const settings = useLiveQuery(() => db.settings.get(1));
  const overdue = workouts.some(w => w.finishedAt) && Date.now() - (settings?.lastBackupAt ?? 0) > 14 * 864e5;
  const plan = useLiveQuery(() => db.routines.toArray())?.find(r => r.day === new Date().getDay());
  const today = new Date();
  const nav = useNavigate();
  const active = workouts.some(w => !w.finishedAt);
  const recent = workouts.filter(w => w.finishedAt).sort((a, b) => b.startedAt - a.startedAt);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - ((today.getDay() + 1) % 7) + i); // week starts Saturday
    return d;
  });
  const trained = new Set(workouts.filter(w => w.finishedAt).map(w => new Date(w.startedAt).toDateString()));
  return <>
    <p className="opacity-70">{today.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1>Mr. Gymnastic</h1>
    <p className="num text-2xl text-accent">In da Gym</p>
    {overdue && <Link to="/settings" className="btn mt-3 flex items-center">⚠ Back up your history</Link>}
    <button className="btn-main num mt-4 min-h-24 w-full text-3xl italic" onClick={async () => nav(`/workout/${await startWorkout()}`)}>{active ? 'Resume workout' : 'Start workout'}</button>
    {plan && !active && <button className="btn mt-2 w-full" onClick={async () => nav(`/workout/${await startRoutine(plan)}`)}>Today’s plan: {plan.name}</button>}
    <ul className="my-5 grid grid-cols-7 gap-1">{week.map(d => {
      const done = trained.has(d.toDateString());
      return <li key={d.getDay()} className={`rounded-full py-2 text-center ${done ? 'bg-accent text-onaccent' : 'bg-surface'} ${d.toDateString() === today.toDateString() ? 'ring-2 ring-accent' : ''}`}>
        <span className="block text-xs">{d.toLocaleDateString('en', { weekday: 'narrow' })}</span>
        <span className="num text-xl">{d.getDate()}</span>{done && <span className="block text-xs">✓</span>}
      </li>;
    })}</ul>
    <h2 className="mb-2 text-2xl">Browse by muscle</h2>
    <div className="grid grid-cols-2 gap-2">{groups.map(([label, m]) =>
      <Link key={m} to={`/exercises?muscle=${m}`} className="num flex h-24 items-end rounded-2xl bg-surface p-3 text-3xl">{label}</Link>)}
    </div>
    <Link to="/coach" className="btn mt-3 flex items-center">My programs</Link>
    <h2 className="mb-2 mt-5 text-2xl">History</h2>
    {!recent.length && <p>Your finished workouts appear here.</p>}
    {recent.map(w => <Link key={w.id} to={`/workout/${w.id}`} className="btn mb-2 flex items-center justify-between">
      <span>{new Date(w.startedAt).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><span>Edit</span></Link>)}
  </>;
}
