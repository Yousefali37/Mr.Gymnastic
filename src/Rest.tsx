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
  const b = (label: string, name: string, f: () => void) => <button aria-label={name} className="min-h-12 min-w-11 rounded-full bg-bg px-2" onClick={f}>{label}</button>;
  return <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] mx-auto flex max-w-md items-center gap-1 rounded-2xl bg-surface p-2 shadow-lg">
    <span className="num flex-1 text-3xl">{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</span>
    {b('−15', 'Less rest', () => shift(-15000))}{b('+15', 'More rest', () => shift(15000))}
    {s.end ? b('❚❚', 'Pause rest', () => store({ total: s.total, left: ms })) : b('▶', 'Resume rest', () => store({ total: s.total, end: Date.now() + ms }))}
    {b('↺', 'Reset rest', () => startRest(s.total / 1000))}{b('Skip', 'Skip rest', () => store(null))}
  </div>;
}
