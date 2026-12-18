import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Item } from './db';
import { itemsOf } from './coach';
import { Picker } from './Workout';

export default function Program() {
  const id = Number(useParams().id);
  const r = useLiveQuery(() => db.routines.get(id), [id]);
  const names = useLiveQuery(async () => Object.fromEntries((await db.exercises.toArray()).map(e => [e.id, e.name]))) ?? {};
  const [picking, setPicking] = useState(false);
  if (!r) return <p className="text-muted">Loading… <Link to="/coach" className="text-accent underline">Back to programs</Link></p>;
  const items = itemsOf(r);
  const save = (next: Item[]) => db.routines.update(id, { items: next, exerciseIds: next.map(i => i.exerciseId) });
  const edit = (n: number, p: Partial<Item>) => save(items.map((x, i) => i === n ? { ...x, ...p } : x));
  const move = (n: number, d: number) => { const a = [...items]; [a[n], a[n + d]] = [a[n + d], a[n]]; save(a); };
  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Program</p>
      <h1 className="mt-1 !text-[2rem]">Edit plan</h1>
    </div>

    <div className="card space-y-3 p-4">
      <label className="block"><span className="label">Program name</span><input aria-label="Program name" className="field" defaultValue={r.name} onChange={e => db.routines.update(id, { name: e.target.value })} /></label>
      <label className="block"><span className="label">Description</span><input aria-label="Description" placeholder="Optional notes" className="field" defaultValue={r.description} onChange={e => db.routines.update(id, { description: e.target.value })} /></label>
    </div>

    <div className="space-y-2.5">
      {items.map((x, n) => <div key={`${n}-${x.exerciseId}`} className="card space-y-3 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Exercise {n + 1}</p>
            <p className="mt-1 text-sm font-semibold text-ink">{names[x.exerciseId] ?? 'Exercise'}</p>
          </div>
          <button aria-label="Move up" className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-muted" disabled={!n} onClick={() => move(n, -1)}>↑</button>
          <button aria-label="Move down" className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-muted" disabled={n === items.length - 1} onClick={() => move(n, 1)}>↓</button>
          <button aria-label="Remove" className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-surface text-danger" onClick={() => save(items.filter((_, i) => i !== n))}>✕</button>
        </div>
        <div className="grid grid-cols-3 gap-2">{([['sets', 'Sets'], ['weight', 'kg'], ['reps', 'Reps']] as const).map(([k, label]) =>
          <label key={k} className="block"><span className="label">{label}</span><input type="number" inputMode="decimal" min={0} placeholder="—" className="field num !px-2 text-center text-xl"
            defaultValue={x[k]} onChange={e => edit(n, { [k]: k === 'sets' ? Math.min(20, Math.max(1, Math.round(+e.target.value) || 1)) : e.target.value ? +e.target.value : undefined })} /></label>)}</div>
      </div>)}
    </div>

    {picking ? <div className="card p-3"><Picker onPick={e => { setPicking(false); save([...items, { exerciseId: e, sets: 3 }]); }} /></div>
      : <button className="btn w-full" onClick={() => setPicking(true)}>+ Add exercise</button>}

    <Link to="/coach" className="btn-main flex min-h-12 w-full items-center justify-center">Done</Link>
  </div>;
}
