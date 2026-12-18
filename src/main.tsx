import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db, defaults } from './db';
import Settings from './Settings';
import TimerTest from './TimerTest';
import { ExerciseDetail, ExerciseList, NewExercise, seed } from './Exercises';
import Home from './Home';
import { Summary, WorkoutScreen } from './Workout';
import Progress from './Progress';
import RestBar from './Rest';
import Coach from './CoachScreen';
import Program from './Program';
import './index.css';

const icons = [
  'M3 10v4M6 6v12M18 6v12M21 10v4M6 12h12',
  'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  'M12 3l3 6 6 1-4 4 1 7-6-3-6 3 1-7-4-4 6-1z',
  'M3 17l6-6 4 4 8-9',
  'M4 7h10M18 7h2M14 4v6M4 17h2M10 17h10M10 14v6',
];
const tabs = [['/', 'Workout'], ['/exercises', 'Exercises'], ['/coach', 'Coach'], ['/progress', 'Progress'], ['/settings', 'Settings']] as const;

function App() {
  const theme = useLiveQuery(() => db.settings.get(1))?.theme ?? defaults.theme;
  const active = useLiveQuery(() => db.workouts.filter(w => !w.finishedAt).count());
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#1C2322' : '#F7F5EF');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => { navigator.storage?.persist?.(); seed().catch(console.error); }, []);

  return <BrowserRouter>
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(9.5rem+env(safe-area-inset-bottom))]">
      {needRefresh && active === 0 &&
        <button className="btn-main mb-4 w-full" onClick={() => updateServiceWorker(true)}>Update available — tap to reload</button>}
      <main className="flex-1">
        <Routes>
          <Route path="/exercises" element={<ExerciseList />} />
          <Route path="/exercises/new" element={<NewExercise />} />
          <Route path="/exercises/:id" element={<ExerciseDetail />} />
          <Route path="/coach" element={<Coach />} />
          <Route path="/program/:id" element={<Program />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/timer-test" element={<TimerTest />} />
          <Route path="/workout/:id" element={<WorkoutScreen />} />
          <Route path="/summary/:id" element={<Summary />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </div>
    <RestBar />
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/96 px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {tabs.map(([to, label], i) => <NavLink key={to} to={to} end={to === '/'}
          className={({ isActive }) => `flex min-h-[3.25rem] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-medium transition ${isActive ? 'text-accent' : 'text-muted'}`}>
          {({ isActive }) => <>
            <svg aria-hidden viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={isActive ? 2 : 1.7} strokeLinecap="round"><path d={icons[i]} /></svg>
            <span>{label}</span>
          </>}
        </NavLink>)}
      </div>
    </nav>
  </BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
