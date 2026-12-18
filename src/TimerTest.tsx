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
  const sec = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 30;
  return <div className="space-y-4">
    <div className="pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent2">Diagnostics</p>
      <h1 className="mt-1 !text-[2rem]">Timer test</h1>
      <p className="mt-1 text-sm text-muted">Start, then lock the screen or switch apps to check whether the alert fires on time.</p>
    </div>
    <div className="card p-6 text-center">
      <p className="label">Countdown</p>
      <p className="num my-4 text-6xl font-semibold leading-none text-ink">{sec}</p>
      <button className="btn-main min-h-12 w-full" onClick={start}>Start 30s timer</button>
    </div>
    {result && <p className="card text-sm text-muted" role="status">{result}</p>}
  </div>;
}
