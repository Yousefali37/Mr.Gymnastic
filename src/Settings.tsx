import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { exportBackup, parseBackup, restore } from './backup';
import { Link } from 'react-router-dom';
import { db, defaults, type Theme } from './db';

const themes: [Theme, string, string][] = [['light', 'Light', 'Warm and clean'], ['dark', 'Dark', 'Low-light comfort'], ['system', 'System', 'Follow your device']];
export default function Settings() {
  const s = useLiveQuery(() => db.settings.get(1)) ?? defaults;
  const [msg, setMsg] = useState('');
  async function load(file?: File) {
    if (!file) return;
    try {
      const data = parseBackup(await file.text());
      if (!confirm('Replace all current data with this backup?')) return;
      await restore(data); setMsg('Backup restored.');
    } catch { setMsg('Could not restore. Choose a backup file exported by this app.'); }
  }
  async function images() {
    try {
      const cache = await caches.open('exercise-images');
      const urls = (await db.exercises.toArray()).flatMap(e => e.images).map(u => encodeURI(u));
      for (let i = 0; i < urls.length; i += 10) {
        await Promise.all(urls.slice(i, i + 10).map(async u => (await cache.match(u)) || cache.add(u)));
        setMsg(`Downloaded ${Math.min(i + 10, urls.length)} of ${urls.length} images`);
      }
    } catch { setMsg('Download stopped. Check your connection and tap again.'); }
  }
  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Settings</p>
      <h1 className="mt-1 !text-[2rem]">Preferences</h1>
      <p className="mt-1 text-sm text-muted">Make the app feel right for you.</p>
    </div>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Appearance</p>
        <h2 className="text-[1.2rem]">Theme</h2>
      </div>
      <div className="space-y-2">
        {themes.map(([t, label, note]) => <button key={t} aria-pressed={s.theme === t}
          className={`flex min-h-12 w-full items-center justify-between rounded-[14px] border px-4 text-left transition ${s.theme === t ? 'border-accent2/30 bg-[#F3F8F7]' : 'border-line bg-surface'}`}
          onClick={() => db.settings.put({ ...s, theme: t })}>
          <span>
            <span className="block text-sm font-semibold text-ink">{label}</span>
            <span className="block text-xs text-muted">{note}</span>
          </span>
          <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${s.theme === t ? 'border-accent bg-accent text-onaccent' : 'border-[#CFCBC2] bg-white'}`}>
            {s.theme === t && <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
          </span>
        </button>)}
      </div>
    </section>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Workout</p>
        <h2 className="text-[1.2rem]">Rest timer</h2>
      </div>
      <label className="block">
        <span className="label">Default rest (seconds)</span>
        <input type="number" inputMode="numeric" min={15} step={15} className="field" value={s.defaultRestSeconds}
          onChange={e => db.settings.put({ ...s, defaultRestSeconds: +e.target.value })} />
      </label>
    </section>

    <section className="card space-y-3 p-4">
      <div>
        <p className="label">Data</p>
        <h2 className="text-[1.2rem]">Backup</h2>
        <p className="mt-1 text-sm text-muted">Keep your training history safe.</p>
      </div>
      <button className="btn w-full" onClick={exportBackup}>Export backup</button>
      <label className="btn w-full cursor-pointer">Restore from file
        <input type="file" accept=".json,application/json" className="sr-only" onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <button className="btn w-full" onClick={images}>Download all images</button>
      {msg && <p role="status" className="rounded-[12px] bg-bg px-3 py-2.5 text-sm text-muted">{msg}</p>}
    </section>

    <Link to="/timer-test" className="btn w-full">Test the rest timer alert</Link>
  </div>;
}
