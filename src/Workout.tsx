import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, defaults, type ExerciseType, type SetRow, type WorkoutExercise } from './db';
import { advise } from './coach';
import { primeAudio, startRest, pauseRest } from './Rest';
import { beats, history, metrics, newRecords, working } from './records';
import { addExercise, deleteWorkout, finishWorkout, lastSets, removeExercise, summary } from './logic';

type Field = { key: 'weightKg' | 'reps' | 'durationSec' | 'distanceM'; label: string; step: number; scale?: number };
const kg = (label: string): Field => ({ key: 'weightKg', label, step: 2.5 });
const reps: Field = { key: 'reps', label: 'Reps', step: 1 };
const fields: Record<ExerciseType, Field[]> = {
  weighted: [kg('kg'), reps], bodyweight: [kg('+kg'), reps], assisted: [kg('−kg'), reps],
  timed: [{ key: 'durationSec', label: 'Sec', step: 5 }, kg('kg')],
  cardio: [{ key: 'durationSec', label: 'Min', step: 1, scale: 60 }, { key: 'distanceM', label: 'km', step: 0.1, scale: 1000 }],
};
const show = (s: SetRow, f: Field) => s[f.key] === undefined ? '' : String(+(s[f.key]! / (f.scale ?? 1)).toFixed(2));
const fmtPrev = (s: SetRow | undefined, cols: Field[]) => {
  if (!s) return '—';
  const parts = cols.map(f => s[f.key] !== undefined ? show(s, f) : null).filter(Boolean);
  return parts.length ? parts.join('×') : '—';
};

function Thumb({ src, name, size = 'md' }: { src?: string; name: string; size?: 'md' | 'sm' }) {
  const cls = size === 'sm' ? 'h-11 w-11 rounded-[12px]' : 'h-12 w-12 rounded-[14px]';
  return src ? <img src={encodeURI(src)} alt="" loading="lazy" className={`${cls} shrink-0 bg-bg object-cover`} />
    : <span aria-hidden className={`num flex ${cls} shrink-0 items-center justify-center bg-bg text-xl font-semibold text-accent`}>{name[0]}</span>;
}

function Num({ set, f, hint }: { set: SetRow; f: Field; hint: string }) {
  const value = show(set, f);
  const [text, setText] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(value); }, [value]);
  function save(t: string) {
    setText(t);
    const n = parseFloat(t.replace(',', '.'));
    const next = n >= 0 ? n * (f.scale ?? 1) : undefined;
    db.sets.update(set.id!, next === undefined ? { [f.key]: next, completedAt: undefined } : { [f.key]: next });
  }
  return <input aria-label={f.label} inputMode="decimal" className="num min-h-10 w-full min-w-0 rounded-[10px] border border-line bg-[#FCFBF8] px-1 text-center text-[1.35rem] leading-none text-ink outline-none transition focus:border-accent2 focus:bg-surface" value={text} placeholder={hint || '0'}
    onFocus={e => { primeAudio(); focused.current = true; e.target.select(); }} onBlur={() => { focused.current = false; }} onChange={e => save(e.target.value)} />;
}

function Block({ link, before, live, paused, onTickRef }: { link: WorkoutExercise; before: number; live: boolean; paused?: boolean; onTickRef?: (fn: () => void) => void }) {
  const [banner, setBanner] = useState('');
  const ex = useLiveQuery(() => db.exercises.get(link.exerciseId), [link.exerciseId]);
  const sets = useLiveQuery(() => db.sets.where('workoutExerciseId').equals(link.id!).sortBy('order'), [link.id]) ?? [];
  const prev = useLiveQuery(() => lastSets(link.exerciseId, before), [link.exerciseId, before]) ?? [];
  const rest = useLiveQuery(() => db.settings.get(1))?.defaultRestSeconds ?? defaults.defaultRestSeconds;
  const tip = useLiveQuery(() => advise(link.exerciseId, before), [link.exerciseId, before]);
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
    const fresh = await db.transaction('rw', db.sets, async () => {
      const row = await db.sets.get(s.id!);
      if (!row || row.completedAt) return false;
      await db.sets.update(s.id!, { completedAt: Date.now() });
      return true;
    });
    if (!fresh) return;
    navigator.vibrate?.(20);
    if (live) startRest(ex!.restSeconds ?? rest);
    if (!live || s.isWarmup) return;
    const old = (await history(link.exerciseId, before)).flatMap(o => o.sets);
    if (!old.length) return;
    const done = working(sets.filter(x => x.id !== s.id));
    const hit = metrics[ex!.type].filter(m => !m.atFinish && beats(m, m.of([{ ...s, completedAt: 1 }]), m.of([...old, ...done])));
    if (hit.length) setBanner(`New record: ${hit.map(m => m.name).join(', ')}`);
  }
  // expose "complete next" for the bottom action
  const nextSet = sets.find(s => !s.completedAt && ready(s) && (cols[0].key !== 'weightKg' || s.weightKg !== undefined));
  onTickRef?.(() => { if (nextSet) { primeAudio(); void tick(nextSet); } });

  let n = 0;
  const doneSets = sets.filter(s => s.completedAt && !s.isWarmup).length;
  const workSets = sets.filter(s => !s.isWarmup).length;
  return <section className="card overflow-hidden p-0">
    <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted">{ex.muscles.slice(0, 2).join(' · ') || ex.equipment}</p>
        <h2 className="mt-1 text-[1.6rem] leading-tight">{ex.name}</h2>
      </div>
      <div className="shrink-0 text-right">
        <p className="num text-xl font-semibold text-ink">{doneSets}<span className="text-muted">/{workSets}</span></p>
        <p className="text-[11px] text-muted">sets</p>
      </div>
    </div>

    <div className="px-4 pb-3">
      <div className="h-1.5 overflow-hidden rounded-full bg-[#EFECE6]"><div className="h-full rounded-full bg-accent2 transition-all" style={{ width: `${workSets ? (doneSets / workSets) * 100 : 0}%` }} /></div>
    </div>

    <details className="border-t border-line px-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between py-2 text-[13px] font-medium text-muted">
        <span>Exercise options</span>
        <span aria-hidden className="text-xs">▾</span>
      </summary>
      <div className="grid grid-cols-2 gap-2 pb-3">
        <button className="btn !min-h-10 text-sm" onClick={() => move(-1)}>Move up</button>
        <button className="btn !min-h-10 text-sm" onClick={() => move(1)}>Move down</button>
        <label className="col-span-2 text-sm text-muted">Rest timer
          <select className="field mt-1" value={ex.restSeconds ?? rest} onChange={e => db.exercises.update(ex.id, { restSeconds: +e.target.value })}>
            {Array.from({ length: 20 }, (_, i) => (i + 1) * 15).map(s => <option key={s} value={s}>{s} seconds</option>)}
          </select>
        </label>
        <button className="btn col-span-2 !min-h-10 text-sm text-danger" onClick={() => confirm(`Remove ${ex.name}?`) && removeExercise(link.id!)}>Remove exercise</button>
      </div>
    </details>

    {live && tip && <p className="mx-4 mt-2 rounded-[12px] bg-[#F3F8F7] px-3 py-2.5 text-sm text-muted"><span className="font-semibold text-accent">Coach:</span> {tip}</p>}
    {banner && <p role="status" className="mx-4 mt-2 rounded-[12px] bg-[#EEF7F5] px-3 py-2.5 text-sm font-semibold text-accent">★ {banner}</p>}

    <div className="mt-3 border-t border-line">
      <div className="grid grid-cols-[2rem_minmax(0,2.5rem)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-1.5 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
        <span className="text-center">Set</span>
        <span className="text-center">Prev</span>
        <span className="text-center">{cols[0].label}</span>
        <span className="text-center">{cols[1]?.label ?? ''}</span>
        <span className="text-center">Done</span>
      </div>

      {sets.map((s) => {
        const i = sets.indexOf(s);
        const p = prev[i];
        const label = s.isWarmup ? 'W' : String(++n);
        const isDone = !!s.completedAt;
        const canLog = ready(s) && (cols[0].key !== 'weightKg' || s.weightKg !== undefined);
        return <div key={s.id} className={`border-t border-[#F0EDE8] px-3 py-2 ${isDone ? 'bg-[#F7FAF9]' : ''}`}>
          <div className="grid grid-cols-[2rem_minmax(0,2.5rem)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-1.5">
            <button aria-label={`Set ${label}, switch warm-up`} className={`num flex h-9 w-8 items-center justify-center justify-self-center rounded-[10px] text-[15px] font-semibold ${s.isWarmup ? 'border border-line bg-surface text-muted' : isDone ? 'bg-accent text-onaccent' : 'bg-[#F3F1EC] text-ink'}`} onClick={() => db.sets.update(s.id!, { isWarmup: !s.isWarmup })}>{label}</button>

            <button className="min-w-0 text-center active:opacity-70" aria-label="Use previous values" onClick={() => {
              if (!p) return;
              const patch: Partial<SetRow> = {};
              for (const f of cols) { const v = p[f.key]; if (v !== undefined) (patch as any)[f.key] = v; }
              if (Object.keys(patch).length) db.sets.update(s.id!, patch);
            }}>
              <p className="truncate text-[13px] text-muted">{fmtPrev(p, cols)}</p>
            </button>

            <Num set={s} f={cols[0]} hint={p?.[cols[0].key] !== undefined ? show(p, cols[0]) : cols[0].key === 'weightKg' ? String(link.targetWeight ?? '') : cols[0].key === 'reps' ? String(link.targetReps ?? '') : ''} />
            {cols[1] ? <Num set={s} f={cols[1]} hint={p?.[cols[1].key] !== undefined ? show(p, cols[1]) : cols[1].key === 'reps' ? String(link.targetReps ?? '') : ''} />
              : <div />}

            <button aria-label={isDone ? 'Undo log' : 'Log set'} disabled={!isDone && (!canLog || !!paused)}
              className={`flex h-10 w-10 items-center justify-center justify-self-center rounded-full border transition active:scale-[0.97] ${isDone ? 'border-accent bg-accent text-onaccent' : canLog ? 'border-accent2/35 bg-white text-accent2' : 'border-[#DDD9D1] bg-white text-[#C5C9C7]'}`}
              onClick={() => { primeAudio(); if (isDone) db.sets.update(s.id!, { completedAt: undefined }); else void tick(s); }}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            </button>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 pl-[2.4rem]">
            <div className="flex min-w-0 items-center gap-1.5">
              {isDone && !s.isWarmup && (['easy', 'right', 'hard'] as const).map(e =>
                <button key={e} aria-pressed={s.effort === e} className={`min-h-7 rounded-[8px] px-2 text-[11px] font-medium capitalize ${s.effort === e ? 'bg-[#EAF5F2] text-accent' : 'text-muted'}`} onClick={() => db.sets.update(s.id!, { effort: e })}>{e}</button>)}
              {!isDone && <span className="text-[11px] text-muted">{s.isWarmup ? 'Warm-up' : p ? 'Tap previous to copy' : '\u00A0'}</span>}
            </div>
            <button aria-label="Delete set" className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#B7BCBA] active:bg-bg" onClick={() => db.sets.delete(s.id!)}>✕</button>
          </div>
        </div>;
      })}
    </div>

    <div className="border-t border-line p-3">
      <button className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D3CEC2] text-sm font-medium text-accent hover:bg-bg transition-colors" onClick={() => {
        const l = sets[sets.length - 1];
        db.sets.add({ workoutExerciseId: link.id!, order: l ? l.order + 1 : 0, isWarmup: false });
      }}>
        <span aria-hidden>+</span> Add Set
      </button>
    </div>
  </section>;
}

export function Picker({ onPick }: { onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const all = useLiveQuery(() => db.exercises.orderBy('name').toArray()) ?? [];
  const found = all.filter(e => e.name.toLowerCase().includes(q.toLowerCase())
    && (!muscle || e.muscles.includes(muscle)) && (!equipment || e.equipment === equipment));
  const pick = (label: string, value: string, set: (v: string) => void, options: string[]) =>
    <select aria-label={label} className="field" value={value} onChange={e => set(e.target.value)}>
      <option value="">{label}</option>{[...new Set(options)].sort().map(o => <option key={o}>{o}</option>)}
    </select>;
  return <div className="space-y-3">
    <input autoFocus type="search" aria-label="Search exercises" placeholder="Search by name" className="field" value={q} onChange={e => setQ(e.target.value)} />
    <div className="grid grid-cols-2 gap-2">{pick('All muscles', muscle, setMuscle, all.flatMap(e => e.muscles))}{pick('All equipment', equipment, setEquipment, all.map(e => e.equipment))}</div>
    <p className="text-sm text-muted">{found.length} result{found.length === 1 ? '' : 's'}</p>
    <div className="space-y-2 pb-4">
      {found.slice(0, 40).map(e => <button key={e.id} className="flex w-full items-center gap-3 rounded-[16px] border border-line bg-surface p-3 text-left active:scale-[0.99]" onClick={() => onPick(e.id)}>
        <Thumb src={e.images[0]} name={e.name} size="sm" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold leading-tight text-ink">{e.name}</span>
          <span className="block text-xs capitalize text-muted">{e.muscles.slice(0, 2).join(', ') || e.equipment}</span>
        </span>
      </button>)}
      {!found.length && <p className="py-8 text-center text-sm text-muted">No exercises match that filter.</p>}
    </div>
  </div>;
}

function Name({ id }: { id: string }) { return <span className="min-w-0 truncate">{useLiveQuery(() => db.exercises.get(id), [id])?.name}</span>; }

export function WorkoutScreen() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const links = useLiveQuery(() => db.workoutExercises.where('workoutId').equals(id).sortBy('order'), [id]) ?? [];
  const [picking, setPicking] = useState(false);
  const [panel, setPanel] = useState(false);
  const allSets = useLiveQuery(async () => db.sets.where('workoutExerciseId').anyOf((await db.workoutExercises.where('workoutId').equals(id).toArray()).map(l => l.id!)).toArray(), [id]) ?? [];
  const [now, setNow] = useState(Date.now());
  const completeNextRef = useRef<() => void>(() => {});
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
  if (w === undefined) return <p className="text-muted">Loading…</p>;
  if (!w) return <p>Workout not found. <Link to="/" className="text-accent underline">Go to Workout</Link></p>;
  const paused = !!w.pausedAt;
  const sec = Math.max(0, Math.floor(((w.pausedAt ?? now) - w.startedAt - (w.pausedMs ?? 0)) / 1000));
  const found = links.findIndex(l => l.id === w.current), at = Math.max(0, found), cur = links[at];
  const go = (i: number) => { if (links[i]) db.workouts.update(id, { current: links[i].id }); setPanel(false); };
  const done = (l: WorkoutExercise) => { const x = allSets.filter(s => s.workoutExerciseId === l.id); return x.length > 0 && x.every(s => s.completedAt); };
  const doneCount = links.filter(done).length;
  function pause() {
    pauseRest(!paused);
    db.workouts.update(id, paused ? { pausedAt: undefined, pausedMs: (w!.pausedMs ?? 0) + Date.now() - w!.pausedAt! } : { pausedAt: Date.now() });
  }
  async function finish() {
    if (await finishWorkout(id)) nav(w!.finishedAt ? '/' : `/summary/${id}`, { replace: true });
    else if (confirm('No sets are ticked. Delete this workout?')) remove();
  }
  async function remove() { nav('/', { replace: true }); await deleteWorkout(id); }
  return <div className="space-y-4">
    <header className="pb-4 border-b border-line">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">{w.finishedAt ? 'Workout log' : 'Active session'}</p>
          <h1 className="mt-1 !text-[1.8rem] !leading-tight">{w.finishedAt ? new Date(w.startedAt).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }) : (w.name || 'Workout')}</h1>
          <p className="mt-1 text-sm text-muted">{links.length ? `${doneCount} of ${links.length} exercises done` : 'Add an exercise to begin'}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {live && <button type="button" onClick={pause} className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-ink tabular-nums" aria-label={paused ? 'Resume workout timer' : 'Pause workout timer'}>
            <span className={`h-2 w-2 rounded-full ${paused ? 'bg-warn' : 'bg-accent2'}`} />
            {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
          </button>}
          <button type="button" onClick={finish} className="h-9 rounded-full bg-[#EAF2F1] px-3.5 text-[13px] font-semibold text-accent">
            {w.finishedAt ? 'Done' : 'Finish'}
          </button>
        </div>
      </div>
    </header>

    {!live ? links.map(l => <Block key={l.id} link={l} before={w.startedAt} live={false} />) : <>
      {links.length > 0 && <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setPanel(!panel)} className="inline-flex items-center gap-2 rounded-full bg-[#EEF7F5] px-3 py-1.5 text-[12px] font-semibold text-accent">
          <span>{cur ? <Name id={cur.exerciseId} /> : 'Exercises'}</span>
          <span className="text-accent2">▾</span>
        </button>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink disabled:opacity-40" aria-label="Previous exercise">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <span className="px-1 text-[12px] font-semibold text-muted tabular-nums">{links.length ? `${at + 1} / ${links.length}` : '0 / 0'}</span>
          <button type="button" onClick={() => go(at + 1)} disabled={at >= links.length - 1} className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink disabled:opacity-40" aria-label="Next exercise">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
      </div>}

      {panel && <div className="card space-y-1.5 p-3">
        <p className="label">Exercise list</p>
        {links.map((l, i) => <button key={l.id} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left ${i === at ? 'bg-[#F3F8F7] border border-accent2/20' : 'hover:bg-bg'}`} onClick={() => go(i)}>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink"><Name id={l.exerciseId} /></p>
            <p className="text-xs text-muted">{i === at ? 'Current' : done(l) ? 'Done' : l.skipped ? 'Skipped' : 'Upcoming'}</p>
          </div>
          <span className={`text-xs font-semibold ${done(l) ? 'text-success' : 'text-muted'}`}>{done(l) ? '✓' : i + 1}</span>
        </button>)}
        {!links.length && <p className="text-sm text-muted">No exercises yet.</p>}
      </div>}

      {cur && <fieldset disabled={paused} className={paused ? 'opacity-60' : ''}>
        <Block key={cur.id} link={cur} before={w.startedAt} live paused={paused} onTickRef={fn => { completeNextRef.current = fn; }} />
      </fieldset>}

      {cur && <div className="grid grid-cols-[1fr_2fr] gap-2.5 pt-1">
        <button type="button" onClick={() => { db.workoutExercises.update(cur.id!, { skipped: true }); go(at + 1); }} disabled={paused} className="btn min-h-[52px] text-[15px]">Skip</button>
        <button type="button" onClick={() => completeNextRef.current()} disabled={paused} className="btn-main min-h-[52px] text-[15px] gap-2">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
          Complete Set
        </button>
      </div>}
    </>}

    {picking && <div className="fixed inset-0 z-50 bg-[#252B2B]/20 backdrop-blur-[2px]">
      <div className="mx-auto flex h-full max-w-md flex-col px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="label">Add to workout</p>
            <h2 className="text-[1.35rem]">Choose exercise</h2>
          </div>
          <button className="btn !min-h-10 !px-3" onClick={() => setPicking(false)}>Close</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-[20px] border border-line bg-bg p-3">
          <Picker onPick={async e => { setPicking(false); await addExercise(id, e); }} />
        </div>
      </div>
    </div>}

    <button className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D3CEC2] text-sm font-medium text-accent" onClick={() => setPicking(true)}>
      <span aria-hidden>+</span> Add Exercise
    </button>

    <button className="mx-auto block min-h-10 px-4 text-sm text-muted underline decoration-line underline-offset-4" onClick={() => confirm('Delete this workout?') && remove()}>Delete workout</button>
  </div>;
}

export function Summary() {
  const id = Number(useParams().id);
  const data = useLiveQuery(async () => ({ w: await db.workouts.get(id), ...await summary(id), ex: await Promise.all((await db.workoutExercises.where('workoutId').equals(id).toArray()).map(async l => (await db.exercises.get(l.exerciseId))?.name)), reps: (await db.sets.where('workoutExerciseId').anyOf((await db.workoutExercises.where('workoutId').equals(id).toArray()).map(l => l.id!)).filter(x => !!x.completedAt).toArray()).reduce((t, x) => t + (x.reps ?? 0), 0), records: await newRecords(id) }), [id]);
  if (!data?.w?.finishedAt) return <p className="text-muted">Loading…</p>;
  const rows = [['Duration', `${Math.round((data.w.finishedAt - data.w.startedAt - (data.w.pausedMs ?? 0)) / 60000)} min`], ['Sets', data.sets], ['Volume', `${data.volume} kg`], ['Reps', data.reps], ['Exercises', data.ex.length]];
  return <div className="space-y-4">
    <section className="card p-5">
      <p className="label">Workout complete</p>
      <h1 className="mt-1">Well done</h1>
      <p className="mt-2 text-sm text-muted">{data.w.name || 'Workout'} · {new Date(data.w.startedAt).toLocaleString('en')}</p>
      <p className="mt-2 text-sm text-muted">{data.ex.filter(Boolean).join(', ')}</p>
      <Link to={`/workout/${id}`} className="mt-4 inline-flex min-h-10 items-center rounded-[12px] border border-line px-4 text-sm font-medium text-ink">Review workout</Link>
    </section>
    <div className="grid grid-cols-2 gap-2.5">
      {rows.map(([k, v]) => <div key={k} className="card p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{k}</p>
        <p className="num mt-2 text-3xl font-semibold leading-none text-ink">{v}</p>
      </div>)}
    </div>
    {data.records.length > 0 && <div className="space-y-2">
      <p className="label">New records</p>
      {data.records.map(r => <p key={r} className="rounded-[16px] bg-[#EEF7F5] px-4 py-3 text-sm font-semibold text-accent">★ {r}</p>)}
    </div>}
    <button className="btn w-full" onClick={async e => {
      const button = e.currentTarget; button.disabled = true;
      const l = await db.workoutExercises.where('workoutId').equals(id).sortBy('order');
      await db.routines.add({ name: `Routine ${new Date().toLocaleDateString('en', { day: 'numeric', month: 'short' })}`, exerciseIds: l.map(x => x.exerciseId) });
      button.textContent = 'Saved to Coach';
    }}>Save as routine</button>
    <Link to="/" className="btn-main flex min-h-12 w-full items-center justify-center">Done</Link>
  </div>;
}
