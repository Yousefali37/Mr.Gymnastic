import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Exercise, type ExerciseType } from './db';

const types: ExerciseType[] = ['weighted', 'bodyweight', 'assisted', 'timed', 'cardio'];

export async function seed() {
  if (await db.exercises.filter(e => !e.isCustom).count()) return;
  const res = await fetch('/exercises.json');
  if (res.ok) await db.exercises.bulkPut(await res.json());
}

function Pick({ label, value, options, set }: { label: string; value: string; options: string[]; set: (v: string) => void }) {
  return <select aria-label={label} className="field" value={value} onChange={e => set(e.target.value)}>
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
  if (!all) return <p className="text-muted">Loading exercises…</p>;
  const words = q.toLowerCase().split(' ');
  const found = all.filter(e => words.every(w => e.name.toLowerCase().includes(w))
    && (!muscle || e.muscles.includes(muscle)) && (!equipment || e.equipment === equipment));
  return <div className="space-y-4">
    <header className="pt-1 flex items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Exercise library</p>
        <h1 className="mt-1 !text-[2rem]">Exercises</h1>
        <p className="mt-1 text-sm text-muted">Find movements and build your workout.</p>
      </div>
      <Link to="/exercises/new" className="btn !min-h-10 !px-3 text-sm shrink-0">+ New</Link>
    </header>

    <div className="card space-y-3 p-4">
      <input type="search" aria-label="Search exercises" placeholder="Search exercises" className="field" value={q} onChange={e => setQ(e.target.value)} />
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
        {['', ...unique(all.flatMap(e => e.muscles))].map(m => <button key={m} aria-pressed={muscle === m}
          className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold capitalize transition ${muscle === m ? 'bg-accent text-onaccent' : 'bg-bg text-muted border border-line'}`} onClick={() => setMuscle(m)}>
          {m || 'All'}
        </button>)}
      </div>
      <Pick label="All equipment" value={equipment} options={unique(all.map(e => e.equipment))} set={setEquipment} />
      <p className="text-[13px] text-muted">{found.length} exercise{found.length === 1 ? '' : 's'}</p>
    </div>

    <ul className="space-y-2">{found.slice(0, limit).map(e => <li key={e.id}>
      <Link to={`/exercises/${encodeURIComponent(e.id)}`} className="flex items-center gap-3 rounded-[16px] border border-line bg-surface p-3 active:scale-[0.99]">
        {e.images[0] ? <img src={encodeURI(e.images[0])} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-[14px] bg-bg object-cover" />
          : <span aria-hidden className="num flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] bg-bg text-2xl font-semibold text-accent">{e.name[0]}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-tight text-ink">{e.name}</span>
          <span className="mt-1 block text-[12px] capitalize text-muted">{[...e.muscles.slice(0, 2), e.equipment].join(' · ')}</span>
        </span>
        <span aria-hidden className="text-muted">›</span>
      </Link></li>)}</ul>
    {found.length > limit && <button className="btn w-full" onClick={() => setLimit(limit + 50)}>Show more</button>}
  </div>;
}

export function ExerciseDetail() {
  const { id = '' } = useParams();
  const e = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const logged = useLiveQuery(async () => {
    const ids = await db.workoutExercises.where('exerciseId').equals(id).primaryKeys();
    return db.sets.where('workoutExerciseId').anyOf(ids).filter(s => !!s.completedAt).count();
  }, [id]);
  if (e === undefined) return <p className="text-muted">Loading…</p>;
  if (!e) return <p>Exercise not found. <Link to="/exercises" className="text-accent underline">Back to exercises</Link></p>;
  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Exercise</p>
      <h1 className="mt-1 !text-[2rem]">{e.name}</h1>
      <div className="mt-3 flex flex-wrap gap-2">
        {e.muscles.map(m => <span key={m} className="rounded-full bg-[#EEF7F5] px-2.5 py-1 text-[12px] font-medium capitalize text-accent">{m}</span>)}
        <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-medium capitalize text-muted">{e.equipment}</span>
      </div>
    </div>

    <div className="card space-y-3 p-4">
      <label className="block">
        <span className="label">Tracking type</span>
        <select className="field" value={e.type} disabled={logged !== 0} onChange={v => db.exercises.update(id, { type: v.target.value as ExerciseType })}>
          {types.map(t => <option key={t}>{t}</option>)}
        </select>
      </label>
      {!!logged && <p className="text-sm text-muted">Type is locked because this exercise already has logged sets.</p>}
    </div>

    {e.images.length > 0 && <div className="grid gap-3">
      {e.images.map((src, i) => <img key={src} src={encodeURI(src)} alt={`${e.name}, position ${i + 1}`} className="w-full rounded-[20px] border border-line bg-surface object-cover" loading="lazy" />)}
    </div>}

    {e.instructions.length > 0 && <div className="card p-5">
      <h2 className="text-[1.2rem]">How to do it</h2>
      <ol className="mt-4 space-y-3">{e.instructions.map((t, i) => <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EEF7F5] text-[11px] font-semibold text-accent">{i + 1}</span>
        <span className="pt-0.5">{t}</span>
      </li>)}</ol>
    </div>}
  </div>;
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
  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Custom exercise</p>
      <h1 className="mt-1 !text-[2rem]">New exercise</h1>
    </div>
    <div className="card space-y-3 p-4">
      <label className="block"><span className="label">Name</span><input aria-label="Name" placeholder="e.g. Cable row" className="field" value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="block"><span className="label">Muscle</span><Pick label="Choose muscle" value={muscle} options={unique(all.flatMap(e => e.muscles))} set={setMuscle} /></label>
      <label className="block"><span className="label">Equipment</span><Pick label="Choose equipment" value={equipment} options={unique(all.map(e => e.equipment))} set={setEquipment} /></label>
      <label className="block"><span className="label">Tracking type</span><Pick label="Tracking type" value={type} options={types} set={v => setType(v || 'weighted')} /></label>
      <button className="btn-main min-h-12 w-full disabled:opacity-40" disabled={!name.trim()} onClick={save}>Save exercise</button>
    </div>
  </div>;
}
