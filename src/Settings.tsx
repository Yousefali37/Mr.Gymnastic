import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { exportBackup, parseBackup, restore } from './backup';
import { Link } from 'react-router-dom';
import { db, defaults, type Theme } from './db';
const themes: [Theme, string][] = [['dark', 'Dark'], ['light', 'Light'], ['system', 'Follow phone']];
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
  return <>
    <h1 className="text-3xl font-bold">Settings</h1>
    <h2 className="mb-2 mt-6">Theme</h2>
    <div className="grid grid-cols-3 gap-2">
      {themes.map(([t, label]) => <button key={t} aria-pressed={s.theme === t}
        className={s.theme === t ? 'btn-main' : 'btn'} onClick={() => db.settings.put({ ...s, theme: t })}>
        {s.theme === t ? '✓ ' : ''}{label}</button>)}
    </div>
    <label className="mt-6 block">Default rest (seconds)
      <input type="number" inputMode="numeric" min={15} step={15} className="min-h-12 w-full rounded-xl bg-surface px-3" value={s.defaultRestSeconds}
        onChange={e => db.settings.put({ ...s, defaultRestSeconds: +e.target.value })} /></label>
    <h2 className="mb-2 mt-6">Backup</h2>
    <button className="btn w-full" onClick={exportBackup}>Export backup</button>
    <label className="btn mt-2 flex items-center justify-center">Restore from file
      <input type="file" accept=".json,application/json" className="sr-only" onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <button className="btn mt-2 w-full" onClick={images}>Download all images</button>
    <p role="status" className="mt-2">{msg}</p>
    <Link to="/timer-test" className="btn mt-6 flex items-center">Test the rest timer alert</Link>
  </>;
}
