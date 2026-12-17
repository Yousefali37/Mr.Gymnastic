import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults, type ExerciseType, type SetRow, type WorkoutExercise } from './db';
import { startRest } from './Rest';
import { beats, history, metrics, newRecords, working } from './records';
import { addExercise, deleteWorkout, finishWorkout, lastSets, removeExercise, summary } from './logic';

type Field = { key: 'weightKg' | 'reps' | 'durationSec' | 'distanceM'; label: string; step: number; scale?: number };
const kg = (label: string): Field => ({ key: 'weightKg', label, step: 2.5 });
const reps: Field = { key: 'reps', label: 'Reps', step: 1 };
const fields: Record<ExerciseType, Field[]> = {
  weighted: [kg('kg'), reps], bodyweight: [kg('Added kg'), reps], assisted: [kg('Assist kg'), reps],
  timed: [{ key: 'durationSec', label: 'Seconds', step: 5 }, kg('kg')],
  cardio: [{ key: 'durationSec', label: 'Minutes', step: 1, scale: 60 }, { key: 'distanceM', label: 'km', step: 0.1, scale: 1000 }],
};
const show = (s: SetRow, f: Field) => s[f.key] === undefined ? '' : String(+(s[f.key]! / (f.scale ?? 1)).toFixed(2));

function Thumb({ src, name }: { src?: string; name: string }) {
  return src ? <img src={encodeURI(src)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
    : <span aria-hidden className="num flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-bg text-3xl text-accent">{name[0]}</span>;
}

function Num({ set, f }: { set: SetRow; f: Field }) {
  const value = show(set, f);
  const [text, setText] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(value); }, [value]);
  function save(t: string) {
    setText(t);
    const n = parseFloat(t.replace(',', '.'));
    const next = n >= 0 ? n * (f.scale ?? 1) : undefined;
    // a ticked set that loses its value is unticked
    db.sets.update(set.id!, next === undefined ? { [f.key]: next, completedAt: undefined } : { [f.key]: next });
  }
  const bump = (d: number) => save(String(+Math.max(0, (parseFloat(text.replace(',', '.')) || 0) + d).toFixed(2)));
  return <div>
    <span className="block text-center text-xs">{f.label}</span>
    <div className="flex">
      <button aria-label={`Less ${f.label}`} className="min-h-12 w-12 shrink-0 text-2xl" onClick={() => bump(-f.step)}>−</button>
      <input aria-label={f.label} inputMode="decimal" className="num min-w-0 flex-1 rounded-lg bg-bg text-center text-2xl" value={text}
        onFocus={e => { focused.current = true; e.target.select(); }} onBlur={() => { focused.current = false; }} onChange={e => save(e.target.value)} />
      <button aria-label={`More ${f.label}`} className="min-h-12 w-12 shrink-0 text-2xl" onClick={() => bump(f.step)}>+</button>
    </div>
  </div>;
}

function Block({ link, before, live }: { link: WorkoutExercise; before: number; live: boolean }) {
  const [banner, setBanner] = useState('');
  const ex = useLiveQuery(() => db.exercises.get(link.exerciseId), [link.exerciseId]);
  const sets = useLiveQuery(() => db.sets.where('workoutExerciseId').equals(link.id!).sortBy('order'), [link.id]) ?? [];
  const prev = useLiveQuery(() => lastSets(link.exerciseId, before), [link.exerciseId, before]) ?? [];
  const rest = useLiveQuery(() => db.settings.get(1))?.defaultRestSeconds ?? defaults.defaultRestSeconds;
  if (!ex) return null;
  const cols = fields[ex.type];
  const ready = (s: SetRow) => ex.type === 'timed' ? !!s.durationSec : ex.type === 'cardio' ? !!(s.durationSec || s.distanceM) : !!s.reps;
  async function move(d: -1 | 1) {
    const links = await db.workoutExercises.where('workoutId').equals(link.workoutId).sortBy('order');
    const other = links[links.findIndex(l => l.id === link.id) + d];
    if (!other) return;
    await db.transaction('rw', db.workoutExercises, async () => {
      await db.workoutExercises.update(link.id!, { order: other.order });
      await db.workoutExercises.update(other.id!, { order: link.order });
    });
  }
  async function tick(s: SetRow) {
    if (s.completedAt) { setBanner(''); await db.sets.update(s.id!, { completedAt: undefined }); return; }
    if (live) startRest(ex!.restSeconds ?? rest);
    await db.sets.update(s.id!, { completedAt: Date.now() });
    if (!live || s.isWarmup) return;
    const old = (await history(link.exerciseId, before)).flatMap(o => o.sets);
    if (!old.length) return;
    const done = working(sets.filter(x => x.id !== s.id));
    const hit = metrics[ex!.type].filter(m => !m.atFinish && beats(m, m.of([{ ...s, completedAt: 1 }]), m.of([...old, ...done])));
    if (hit.length) setBanner(`New record. Big moves: ${hit.map(m => m.name).join(', ')}`);
  }
  let n = 0;
  return <section className="mt-4 rounded-2xl bg-surface p-3">
    <div className="flex items-center gap-3"><Thumb src={ex.images[0]} name={ex.name} /><h2 className="text-2xl">{ex.name}</h2></div>
    <details>
      <summary className="min-h-12 py-3">⋮ Options</summary>
      <div className="flex flex-wrap gap-2 pb-3">
        <button className="btn !bg-bg" onClick={() => move(-1)}>Move up</button>
        <button className="btn !bg-bg" onClick={() => move(1)}>Move down</button>
        <button className="btn !bg-bg" onClick={() => confirm(`Remove ${ex.name}?`) && removeExercise(link.id!)}>Remove</button>
        <label>Rest <select className="min-h-12 rounded-lg bg-bg px-2" value={ex.restSeconds ?? rest} onChange={e => db.exercises.update(ex.id, { restSeconds: +e.target.value })}>
          {Array.from({ length: 20 }, (_, i) => (i + 1) * 15).map(s => <option key={s} value={s}>{s} s</option>)}
        </select></label>
      </div>
    </details>
    {banner && <p role="status" className="pop num mb-2 rounded-xl bg-accent p-4 text-2xl italic text-onaccent">★ {banner}</p>}
    {sets.map((s, i) => {
      const p = prev[i];
      const label = s.isWarmup ? 'W' : String(++n);
      return <div key={s.id} className="mb-3 border-t border-bg pt-2">
        <div className="flex items-center gap-2">
          <button aria-label={`Set ${label}, switch warm-up`} className="num h-12 w-12 rounded-full bg-bg text-xl" onClick={() => db.sets.update(s.id!, { isWarmup: !s.isWarmup })}>{label}</button>
          <span className="flex-1 text-sm opacity-70">{p ? `Last: ${cols.map(f => `${show(p, f) || 0} ${f.label}`).join(' × ')}` : 'No previous set'}</span>
          <button aria-label="Delete set" className="h-12 w-12" onClick={() => db.sets.delete(s.id!)}>✕</button>
          <button aria-pressed={!!s.completedAt} aria-label="Set done" disabled={!ready(s)}
            className={`h-12 w-16 rounded-full disabled:opacity-40 ${s.completedAt ? 'bg-accent text-onaccent' : 'bg-bg'}`}
            onClick={() => tick(s)}>{s.completedAt ? '✓' : 'Tick'}</button>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2">{cols.map(f => <Num key={f.key} set={s} f={f} />)}</div>
      </div>;
    })}
    <button className="btn w-full !bg-bg" onClick={() => {
      const l = sets[sets.length - 1];
      db.sets.add({ workoutExerciseId: link.id!, order: l ? l.order + 1 : 0, isWarmup: false, weightKg: l?.weightKg, reps: l?.reps, durationSec: l?.durationSec, distanceM: l?.distanceM });
    }}>+ Add set</button>
  </section>;
}

function Picker({ onPick }: { onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const all = useLiveQuery(() => db.exercises.orderBy('name').toArray()) ?? [];
  const found = all.filter(e => e.name.toLowerCase().includes(q.toLowerCase())
    && (!muscle || e.muscles.includes(muscle)) && (!equipment || e.equipment === equipment));
  const pick = (label: string, value: string, set: (v: string) => void, options: string[]) =>
    <select aria-label={label} className="min-h-12 rounded-xl bg-surface px-2" value={value} onChange={e => set(e.target.value)}>
      <option value="">{label}</option>{[...new Set(options)].sort().map(o => <option key={o}>{o}</option>)}
    </select>;
  return <div className="mt-4">
    <input autoFocus type="search" aria-label="Search exercises" placeholder="Search exercises" className="min-h-12 w-full rounded-xl bg-surface px-3" value={q} onChange={e => setQ(e.target.value)} />
    <div className="my-2 grid grid-cols-2 gap-2">{pick('All muscles', muscle, setMuscle, all.flatMap(e => e.muscles))}{pick('All equipment', equipment, setEquipment, all.map(e => e.equipment))}</div>
    {found.slice(0, 30).map(e => <button key={e.id} className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-surface p-2 text-left" onClick={() => onPick(e.id)}><Thumb src={e.images[0]} name={e.name} /><span className="font-semibold">{e.name}</span></button>)}
  </div>;
}

export function WorkoutScreen() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const links = useLiveQuery(() => db.workoutExercises.where('workoutId').equals(id).sortBy('order'), [id]) ?? [];
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const live = !!w && !w.finishedAt;
  useEffect(() => {
    if (!live) return;
    let lock: WakeLockSentinel | undefined, gone = false;
    const hold = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then(l => { if (gone) l.release(); else lock = l; }).catch(() => {});
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { gone = true; lock?.release(); document.removeEventListener('visibilitychange', hold); };
  }, [live]);
  if (w === undefined) return <p>Loading…</p>;
  if (!w) return <p>Workout not found. <Link to="/" className="underline">Go to Workout</Link></p>;
  const sec = Math.floor((now - w.startedAt) / 1000);
  async function finish() {
    if (await finishWorkout(id)) nav(w!.finishedAt ? '/' : `/summary/${id}`, { replace: true });
    else if (confirm('No sets are ticked. Delete this workout?')) remove();
  }
  async function remove() { nav('/', { replace: true }); await deleteWorkout(id); }
  return <>
    <header className="flex items-center justify-between">
      <h1>{w.finishedAt ? new Date(w.startedAt).toLocaleDateString('en', { day: 'numeric', month: 'short' }) : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`}</h1>
      <button className="btn-main" onClick={finish}>{w.finishedAt ? 'Done' : 'Finish'}</button>
    </header>
    {links.map(l => <Block key={l.id} link={l} before={w.startedAt} live={!w.finishedAt} />)}
    {picking ? <Picker onPick={async e => { setPicking(false); await addExercise(id, e); }} />
      : <button className="btn-main mt-4 w-full" onClick={() => setPicking(true)}>+ Add exercise</button>}
    <button className="btn mt-4 w-full" onClick={() => confirm('Delete this workout?') && remove()}>Delete workout</button>
  </>;
}

export function Summary() {
  const id = Number(useParams().id);
  const data = useLiveQuery(async () => ({ w: await db.workouts.get(id), ...await summary(id), records: await newRecords(id) }), [id]);
  if (!data?.w?.finishedAt) return <p>Loading…</p>;
  const rows = [['Duration', `${Math.round((data.w.finishedAt - data.w.startedAt) / 60000)} min`], ['Working sets', data.sets], ['Volume', `${data.volume} kg`]];
  return <>
    <h1>Let’s get it</h1>
    {rows.map(([k, v]) => <p key={k} className="mt-3 flex items-end justify-between rounded-2xl bg-surface p-4"><span>{k}</span><span className="num text-4xl">{v}</span></p>)}
    {data.records.map(r => <p key={r} className="pop num mt-3 rounded-2xl bg-accent p-4 text-2xl italic text-onaccent">★ {r}</p>)}
    <Link to="/" className="btn-main mt-5 flex items-center justify-center">Done</Link>
  </>;
}
