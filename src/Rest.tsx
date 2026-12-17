import { useEffect, useState } from 'react';
const KEY = 'restEnd';
let audio: AudioContext | undefined;
function store(end: number) { localStorage.setItem(KEY, String(end)); dispatchEvent(new Event(KEY)); }
/** Call from a tap, so the browser allows the beep. */
export function startRest(seconds: number) { audio ??= new AudioContext(); audio.resume(); store(Date.now() + seconds * 1000); }
export default function RestBar() {
  const read = () => Number(localStorage.getItem(KEY)) || 0;
  const [end, setEnd] = useState(read);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const f = () => { setEnd(read()); setNow(Date.now()); }; addEventListener(KEY, f); return () => removeEventListener(KEY, f); }, []);
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() < end) return;
      navigator.vibrate?.([400, 200, 400]);
      if (audio) { const o = audio.createOscillator(); o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.8); }
      store(0);
    }, 250);
    return () => clearInterval(id);
  }, [end]);
  if (!end) return null;
  const s = Math.max(0, Math.ceil((end - now) / 1000));
  return <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] mx-auto rounded-2xl flex max-w-md items-center gap-2 bg-surface p-2 shadow-lg">
    <span className="num flex-1 text-3xl">Rest {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
    <button className="btn !bg-bg" onClick={() => store(end - 15000)}>-15</button>
    <button className="btn !bg-bg" onClick={() => store(end + 15000)}>+15</button>
    <button className="btn !bg-bg" onClick={() => store(0)}>Skip</button>
  </div>;
}
