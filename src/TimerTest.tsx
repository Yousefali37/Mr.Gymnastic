import { useEffect, useRef, useState } from 'react';
const KEY = 'timerEnd';
export default function TimerTest() {
  const [end, setEnd] = useState(() => Number(localStorage.getItem(KEY)) || 0);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState('');
  const audio = useRef<AudioContext>();
  const lock = useRef<WakeLockSentinel>();

  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t < end) return;
      clearInterval(id);
      navigator.vibrate?.([400, 200, 400]);
      const a = audio.current;
      if (a) { const o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.8); }
      setResult(`Alert fired ${((t - end) / 1000).toFixed(1)} s after zero.`);
      localStorage.removeItem(KEY);
      lock.current?.release();
      setEnd(0);
    }, 250);
    return () => clearInterval(id);
  }, [end]);

  async function start() {
    audio.current ??= new AudioContext();
    audio.current.resume();
    const t = Date.now() + 30000;
    localStorage.setItem(KEY, String(t));
    setNow(Date.now()); setEnd(t); setResult('');
    try { lock.current = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ }
  }
  return <>
    <h1 className="text-3xl font-bold">Timer test</h1>
    <p className="mt-3">Start, then lock the screen. Run it again and switch to another app. Note whether you hear and feel the alert on time.</p>
    <p className="my-8 text-center text-7xl font-bold tabular-nums">{end ? Math.max(0, Math.ceil((end - now) / 1000)) : 30}</p>
    <button className="btn-main w-full" onClick={start}>Start 30 s timer</button>
    <p className="mt-4" role="status">{result}</p>
  </>;
}
