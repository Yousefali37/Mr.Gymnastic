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
  if (!ex) return <div className="space-y-4">
    <div className="pt-1"><p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Analytics</p><h1 className="mt-1 !text-[2rem]">Progress</h1></div>
    <div className="card text-sm text-muted">Finish a workout to see your progress here.</div>
  </div>;
  const options = metrics[ex.type];
  const m = options[mi] ?? options[0];
  const data = all.filter(s => !range || s.date > Date.now() - range * 864e5).map(s => ({ date: s.date, value: m.of(s.sets) })).filter(d => d.value !== undefined);
  const selected = all.filter(s => s.date === date);

  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Analytics</p>
      <h1 className="mt-1 !text-[2rem]">Progress</h1>
      <p className="mt-1 text-sm text-muted">Track your strength and consistency over time.</p>
    </div>

    <section className="card space-y-4 p-4">
      <label className="block"><span className="label">Exercise</span>
        <select aria-label="Exercise" className="field" value={ex.id} onChange={e => { setPicked(e.target.value); setMi(0); setDate(0); }}>
          {list.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>

      <div>
        <p className="label">Range</p>
        <div className="grid grid-cols-4 gap-1 rounded-[14px] bg-bg p-1">{ranges.map(([l, d]) => <button key={l} aria-pressed={range === d} className={`min-h-10 rounded-[10px] text-sm font-semibold transition ${range === d ? 'bg-surface text-accent shadow-sm border border-line' : 'text-muted'}`} onClick={() => setRange(d)}>{l}</button>)}</div>
      </div>

      <div>
        <p className="label">Metric</p>
        <div className="flex flex-wrap gap-2">{options.map((o, i) => <button key={o.name} aria-pressed={o === m} className={`min-h-9 rounded-full px-3.5 text-[13px] font-medium transition ${o === m ? 'bg-accent text-onaccent' : 'border border-line bg-surface text-muted'}`} onClick={() => setMi(i)}>{o.name}</button>)}</div>
      </div>
    </section>

    <section className="card p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] text-muted">{m.name}</p>
          <p className="num mt-1 text-[2rem] font-semibold leading-none text-ink">{data.length ? `${data[data.length - 1].value} ${m.unit}` : '—'}</p>
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{data.length} points</p>
      </div>
      {data.length < 2 ? <p className="rounded-[14px] bg-bg px-4 py-8 text-center text-sm text-muted">Log this exercise in at least two sessions to see a chart.</p>
        : <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} onClick={s => s?.activePayload && setDate(s.activePayload[0].payload.date)} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#EFECE4" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="date" tickFormatter={day} stroke="#8A908D" tickLine={false} axisLine={false} minTickGap={24} fontSize={12} />
              <YAxis unit={` ${m.unit}`} width={52} domain={['auto', 'auto']} stroke="#8A908D" tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip labelFormatter={day} contentStyle={{ background: '#FFFFFF', border: '1px solid #E8E5DC', borderRadius: '14px', color: '#252B2B' }} />
              <Line type="monotone" dataKey="value" name={m.name} stroke="#269B91" strokeWidth={2.5} dot={{ r: 3, fill: '#269B91' }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>}
      {data.length >= 2 && <p className="mt-3 text-xs text-muted">Tap a point to see that session.</p>}
    </section>

    {selected.length > 0 && <section className="card p-4">
      <p className="label">Selected session</p>
      {selected.map(s => <div key={s.date} className="mt-2">
        <h2 className="text-[1.2rem]">{day(s.date)}</h2>
        <div className="mt-2 space-y-1.5">
          {s.sets.map(x => <p key={x.id} className="text-sm text-muted">{[x.weightKg !== undefined && `${x.weightKg} kg`, x.reps && `${x.reps} reps`, x.durationSec && `${x.durationSec} s`, x.distanceM && `${x.distanceM / 1000} km`].filter(Boolean).join(' · ')}</p>)}
        </div>
      </div>)}
    </section>}

    <section className="card p-4">
      <p className="label">Personal bests</p>
      <div className="mt-2 space-y-2">
        {options.map(o => {
          const v = o.atFinish ? all.map(s => o.of(s.sets)!).sort((a, b) => b - a)[0] : o.of(all.flatMap(s => s.sets));
          return <div key={o.name} className="flex items-center justify-between rounded-[12px] bg-bg px-3 py-3">
            <span className="text-sm text-muted">{o.name}</span>
            <span className="text-sm font-semibold text-ink">{v === undefined ? '—' : `${v} ${o.unit}`}</span>
          </div>;
        })}
      </div>
    </section>
  </div>;
}
