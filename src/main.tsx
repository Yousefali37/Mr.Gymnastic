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
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800-italic.css';
import { Summary, WorkoutScreen } from './Workout';
import Progress from './Progress';
import RestBar from './Rest';
import Coach from './CoachScreen';
import Program from './Program';
import './index.css';

const icons = ['M3 10v4M6 6v12M18 6v12M21 10v4M6 12h12', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  'M12 3l3 6 6 1-4 4 1 7-6-3-6 3 1-7-4-4 6-1z', 'M3 17l6-6 4 4 8-9', 'M4 7h10M18 7h2M14 4v6M4 17h2M10 17h10M10 14v6'];
const tabs = [['/', 'Workout'], ['/exercises', 'Exercises'], ['/coach', 'Coach'], ['/progress', 'Progress'], ['/settings', 'Settings']];
function App() {
  const theme = useLiveQuery(() => db.settings.get(1))?.theme ?? defaults.theme;
  const active = useLiveQuery(() => db.workouts.filter(w => !w.finishedAt).count());
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const t = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0F1115' : '#FAFAF8');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => { navigator.storage?.persist?.(); seed().catch(console.error); }, []);

  return <BrowserRouter>
    <main className="mx-auto max-w-md p-4 pb-44">
      {needRefresh && active === 0 &&
        <button className="btn-main mb-4 w-full" onClick={() => updateServiceWorker(true)}>Update available. Tap to reload</button>}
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
    <RestBar />
    <nav className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] mx-auto grid max-w-md grid-cols-5 gap-1 rounded-full border border-gray-500/20 bg-surface p-1.5 shadow-2xl">
      {tabs.map(([to, label], i) => <NavLink key={to} aria-label={label} to={to} end={to === '/'}
        className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-xs transition-colors ${isActive ? 'bg-accent font-bold text-onaccent' : ''}`}><svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={icons[i]} /></svg></NavLink>)}
    </nav>
  </BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
