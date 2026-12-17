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
  if (!r) return <p>Loading… <Link to="/coach" className="underline">Back to programs</Link></p>;
  const items = itemsOf(r);
  const save = (next: Item[]) => db.routines.update(id, { items: next, exerciseIds: next.map(i => i.exerciseId) });
  const edit = (n: number, p: Partial<Item>) => save(items.map((x, i) => i === n ? { ...x, ...p } : x));
  const move = (n: number, d: number) => { const a = [...items]; [a[n], a[n + d]] = [a[n + d], a[n]]; save(a); };
  const box = 'min-h-12 w-full rounded-xl bg-surface px-3';
  return <div className="space-y-3">
    <input aria-label="Program name" className={box} defaultValue={r.name} onChange={e => db.routines.update(id, { name: e.target.value })} />
    <input aria-label="Description" placeholder="Description (optional)" className={box} defaultValue={r.description} onChange={e => db.routines.update(id, { description: e.target.value })} />
    {items.map((x, n) => <div key={`${n}-${x.exerciseId}`} className="rounded-2xl bg-surface p-3">
      <div className="flex items-center"><b className="flex-1">{names[x.exerciseId]}</b>
        <button aria-label="Move up" className="h-12 w-10" disabled={!n} onClick={() => move(n, -1)}>↑</button>
        <button aria-label="Move down" className="h-12 w-10" disabled={n === items.length - 1} onClick={() => move(n, 1)}>↓</button>
        <button aria-label="Remove" className="h-12 w-10" onClick={() => save(items.filter((_, i) => i !== n))}>✕</button></div>
      <div className="grid grid-cols-3 gap-2">{([['sets', 'Sets'], ['weight', 'kg'], ['reps', 'Reps']] as const).map(([k, label]) =>
        <label key={k} className="text-xs">{label}<input type="number" inputMode="decimal" min={0} placeholder={label} className="num min-h-12 w-full rounded-lg bg-bg text-center text-2xl"
          defaultValue={x[k]} onChange={e => edit(n, { [k]: k === 'sets' ? Math.min(20, Math.max(1, Math.round(+e.target.value) || 1)) : e.target.value ? +e.target.value : undefined })} /></label>)}</div>
    </div>)}
    {picking ? <Picker onPick={e => { setPicking(false); save([...items, { exerciseId: e, sets: 3 }]); }} />
      : <button className="btn w-full" onClick={() => setPicking(true)}>+ Exercise</button>}
    <Link to="/coach" className="btn-main flex items-center justify-center">Done</Link>
  </div>;
}
