import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise, type ExerciseType } from './db';

const types: ExerciseType[] = ['weighted', 'bodyweight', 'assisted', 'timed', 'cardio'];
const field = 'min-h-12 w-full rounded-xl bg-surface px-3';

export async function seed() {
  if (await db.exercises.filter(e => !e.isCustom).count()) return;
  const res = await fetch('/exercises.json');
  if (res.ok) await db.exercises.bulkPut(await res.json());
}

function Pick({ label, value, options, set }: { label: string; value: string; options: string[]; set: (v: string) => void }) {
  return <select aria-label={label} className={field} value={value} onChange={e => set(e.target.value)}>
    <option value="">{label}</option>{options.map(o => <option key={o}>{o}</option>)}
  </select>;
}
const unique = (a: string[]) => [...new Set(a)].sort();

export function ExerciseList() {
  const all = useLiveQuery(() => db.exercises.orderBy('name').toArray());
  const [q, setQ] = useState('');
  const [params, setParams] = useSearchParams();
  const muscle = params.get('muscle') ?? '';
  const setMuscle = (v: string) => setParams(v ? { muscle: v } : {}, { replace: true });
  const [equipment, setEquipment] = useState('');
  const [limit, setLimit] = useState(50);
  if (!all) return <p>Loading exercises…</p>;
  const words = q.toLowerCase().split(' ');
  const found = all.filter(e => words.every(w => e.name.toLowerCase().includes(w))
    && (!muscle || e.muscles.includes(muscle)) && (!equipment || e.equipment === equipment));
  return <>
    <h1 className="text-3xl font-bold">Exercises</h1>
    <input type="search" aria-label="Search exercises" placeholder="Search exercises" className={`${field} mt-4`} value={q} onChange={e => setQ(e.target.value)} />
    <div className="-mx-4 my-2 flex gap-2 overflow-x-auto px-4">
      {['', ...unique(all.flatMap(e => e.muscles))].map(m => <button key={m} aria-pressed={muscle === m}
        className={`${muscle === m ? 'btn-main' : 'btn'} shrink-0 capitalize`} onClick={() => setMuscle(m)}>{muscle === m ? '✓ ' : ''}{m || 'All'}</button>)}
    </div>
    <div className="mb-2"><Pick label="All equipment" value={equipment} options={unique(all.map(e => e.equipment))} set={setEquipment} /></div>
    <Link to="/exercises/new" className="btn flex items-center">+ Add custom exercise</Link>
    <p className="my-3 text-sm">{found.length} exercises</p>
    <ul className="space-y-2">{found.slice(0, limit).map(e => <li key={e.id}>
      <Link to={`/exercises/${encodeURIComponent(e.id)}`} className="flex items-center gap-3 rounded-2xl bg-surface p-2">
        {e.images[0] ? <img src={encodeURI(e.images[0])} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          : <span aria-hidden className="num flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-bg text-3xl text-accent">{e.name[0]}</span>}
        <span>
        <span className="font-semibold">{e.name}</span><span className="block text-sm capitalize opacity-70">{[...e.muscles, e.equipment].join(', ')}</span></span>
      </Link></li>)}</ul>
    {found.length > limit && <button className="btn mt-3 w-full" onClick={() => setLimit(limit + 50)}>Show more</button>}
  </>;
}

export function ExerciseDetail() {
  const { id = '' } = useParams();
  const e = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const logged = useLiveQuery(async () => {
    const ids = await db.workoutExercises.where('exerciseId').equals(id).primaryKeys();
    return db.sets.where('workoutExerciseId').anyOf(ids).filter(s => !!s.completedAt).count();
  }, [id]);
  if (e === undefined) return <p>Loading…</p>;
  if (!e) return <p>Exercise not found. Open the Exercises tab to search again.</p>;
  return <>
    <h1 className="text-3xl font-bold">{e.name}</h1>
    <p className="mb-4 mt-1">{[...e.muscles, e.equipment].join(', ')}</p>
    <label>Tracking type
      <select className={field} value={e.type} disabled={logged !== 0} onChange={v => db.exercises.update(id, { type: v.target.value as ExerciseType })}>
        {types.map(t => <option key={t}>{t}</option>)}
      </select></label>
    {!!logged && <p className="text-sm">The type is locked because this exercise has logged sets.</p>}
    {e.images.map((src, i) => <img key={src} src={encodeURI(src)} alt={`${e.name}, position ${i + 1}`} className="mt-4 w-full rounded-xl" />)}
    <ol className="mt-4 list-decimal space-y-2 pl-5">{e.instructions.map((t, i) => <li key={i}>{t}</li>)}</ol>
  </>;
}

export function NewExercise() {
  const nav = useNavigate();
  const all = useLiveQuery(() => db.exercises.toArray()) ?? [];
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [type, setType] = useState('weighted');
  async function save() {
    const e: Exercise = { id: `custom-${Date.now()}`, name: name.trim(), type: type as ExerciseType,
      muscles: muscle ? [muscle] : [], equipment: equipment || 'other', instructions: [], images: [], isCustom: true };
    await db.exercises.add(e);
    nav(`/exercises/${e.id}`, { replace: true });
  }
  return <div className="space-y-3">
    <h1 className="text-3xl font-bold">New exercise</h1>
    <input aria-label="Name" placeholder="Name" className={field} value={name} onChange={e => setName(e.target.value)} />
    <Pick label="Choose muscle" value={muscle} options={unique(all.flatMap(e => e.muscles))} set={setMuscle} />
    <Pick label="Choose equipment" value={equipment} options={unique(all.map(e => e.equipment))} set={setEquipment} />
    <Pick label="Tracking type" value={type} options={types} set={v => setType(v || 'weighted')} />
    <button className="btn-main w-full disabled:opacity-50" disabled={!name.trim()} onClick={save}>Save exercise</button>
  </div>;
}
