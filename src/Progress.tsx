import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from './db';
import { history, metrics } from './records';
const ranges = [['1M', 31], ['3M', 92], ['1Y', 366], ['All', 0]] as const;
const day = (t: number) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short' });
export default function Progress() {
  const [picked, setPicked] = useState('');
  const [range, setRange] = useState(92);
  const [mi, setMi] = useState(0);
  const [date, setDate] = useState(0);
  const list = useLiveQuery(async () => {
    const ids = [...new Set((await db.workoutExercises.toArray()).map(l => l.exerciseId))];
    return (await db.exercises.bulkGet(ids)).filter(e => !!e).map(e => e!);
  }) ?? [];
  const ex = list.find(e => e.id === picked) ?? list[0];
  const all = useLiveQuery(async () => ex ? history(ex.id) : [], [ex?.id]) ?? [];
  if (!ex) return <><h1>Progress</h1><p className="mt-3">Finish a workout to see your progress.</p></>;
  const options = metrics[ex.type];
  const m = options[mi] ?? options[0];
  const data = all.filter(s => !range || s.date > Date.now() - range * 864e5).map(s => ({ date: s.date, value: m.of(s.sets) })).filter(d => d.value !== undefined);
  const chip = (on: boolean, label: string, click: () => void) => <button key={label} aria-pressed={on} className={on ? 'btn-main' : 'btn'} onClick={click}>{on ? '✓ ' : ''}{label}</button>;
  return <>
    <h1>Progress</h1>
    <select aria-label="Exercise" className="my-3 min-h-12 w-full rounded-xl bg-surface px-3" value={ex.id} onChange={e => { setPicked(e.target.value); setMi(0); setDate(0); }}>
      {list.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
    <div className="flex flex-wrap gap-2">{ranges.map(([l, d]) => chip(range === d, l, () => setRange(d)))}</div>
    <div className="my-2 flex flex-wrap gap-2">{options.map((o, i) => chip(o === m, o.name, () => setMi(i)))}</div>
    {data.length < 2 ? <p className="my-6">Log this exercise in at least two sessions in this range to see a chart.</p>
      : <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} onClick={s => s?.activePayload && setDate(s.activePayload[0].payload.date)}>
          <CartesianGrid strokeOpacity={0.15} vertical={false} />
          <XAxis dataKey="date" tickFormatter={day} stroke="var(--text)" /><YAxis unit={` ${m.unit}`} width={64} domain={['auto', 'auto']} stroke="var(--text)" />
          <Tooltip labelFormatter={day} contentStyle={{ background: 'var(--surface)' }} />
          <Line dataKey="value" name={m.name} stroke="var(--accent)" strokeWidth={3} dot={{ r: 5 }} />
        </LineChart></ResponsiveContainer>}
    {all.filter(s => s.date === date).map(s => <div key={s.date} className="rounded-2xl bg-surface p-3"><h2 className="text-xl">{day(s.date)}</h2>
      {s.sets.map(x => <p key={x.id}>{[x.weightKg !== undefined && `${x.weightKg} kg`, x.reps && `${x.reps} reps`, x.durationSec && `${x.durationSec} s`, x.distanceM && `${x.distanceM / 1000} km`].filter(Boolean).join(', ')}</p>)}</div>)}
    <h2 className="mb-1 mt-4 text-2xl">Records</h2>
    {options.map(o => { const v = o.atFinish ? all.map(s => o.of(s.sets)!).sort((a, b) => b - a)[0] : o.of(all.flatMap(s => s.sets));
      return <p key={o.name}>{o.name}: {v === undefined ? 'none yet' : `${v} ${o.unit}`}</p>; })}
  </>;
}
