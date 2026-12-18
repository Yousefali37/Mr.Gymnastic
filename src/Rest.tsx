import { useEffect, useState } from 'react';
const KEY = 'rest';
type State = { end?: number; left?: number; total: number; byWorkout?: boolean };
let audio: AudioContext | undefined;
const read = (): State | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
function store(s: State | null) { localStorage.setItem(KEY, JSON.stringify(s)); dispatchEvent(new Event(KEY)); }
/** Call from a tap or focus, so the browser allows the beep later. */
export function primeAudio() { audio ??= new AudioContext(); audio.resume(); }
export function startRest(seconds: number) { store({ end: Date.now() + seconds * 1000, total: seconds * 1000 }); }
/** Workout pause and resume. A rest the user paused stays paused. */
export function pauseRest(pause: boolean) {
  const s = read();
  if (!s) return;
  if (pause && s.end) store({ total: s.total, left: s.end - Date.now(), byWorkout: true });
  if (!pause && s.byWorkout) store({ total: s.total, end: Date.now() + s.left! });
}
export default function RestBar() {
  const [s, setS] = useState(read);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const f = () => { setS(read()); setNow(Date.now()); }; addEventListener(KEY, f); return () => removeEventListener(KEY, f); }, []);
  useEffect(() => {
    if (!s?.end) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() < s.end!) return;
      navigator.vibrate?.([400, 200, 400]);
      if (audio) { const o = audio.createOscillator(); o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.8); }
      store(null);
    }, 250);
    return () => clearInterval(id);
  }, [s]);
  if (!s) return null;
  const ms = Math.max(0, s.end ? s.end - now : s.left ?? 0), sec = Math.ceil(ms / 1000);
  const shift = (d: number) => store(s.end ? { ...s, end: s.end + d } : { ...s, left: Math.max(0, ms + d) });
  const pct = Math.max(0, Math.min(100, (ms / Math.max(1, s.total)) * 100));
  const b = (label: string, name: string, f: () => void, primary = false) =>
    <button aria-label={name} className={`min-h-10 min-w-10 rounded-[12px] px-2 text-sm font-semibold transition active:scale-[0.98] ${primary ? 'bg-accent text-onaccent' : 'border border-line bg-surface text-ink'}`} onClick={f}>{label}</button>;
  return <div className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 px-3">
    <div className="mx-auto max-w-md overflow-hidden rounded-[18px] border border-line bg-surface/98 shadow-soft backdrop-blur">
      <div className="h-1 bg-[#EFECE6]"><div className="h-full bg-accent2 transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Rest timer</p>
          <p className="num text-2xl leading-none text-ink">{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</p>
        </div>
        {b('−15', 'Less rest', () => shift(-15000))}
        {b('+15', 'More rest', () => shift(15000))}
        {s.end ? b('❚❚', 'Pause rest', () => store({ total: s.total, left: ms }), true) : b('▶', 'Resume rest', () => store({ total: s.total, end: Date.now() + ms }), true)}
        {b('✕', 'Skip rest', () => store(null))}
      </div>
    </div>
  </div>;
}
