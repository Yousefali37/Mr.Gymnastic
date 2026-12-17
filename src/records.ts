import { db, type ExerciseType, type SetRow } from './db';
export interface Metric { name: string; unit: string; of: (s: SetRow[]) => number | undefined; lower?: boolean; atFinish?: boolean }
const nums = (a: (number | undefined)[]) => a.filter((n): n is number => n !== undefined);
const max = (f: (s: SetRow) => number | undefined) => (s: SetRow[]) => { const v = nums(s.map(f)); return v.length ? Math.max(...v) : undefined; };
export const epley = (s: SetRow) => !s.reps || s.reps > 12 || s.weightKg === undefined ? undefined
  : s.reps === 1 ? s.weightKg : Math.round(s.weightKg * (1 + s.reps / 30) * 10) / 10;
export const metrics: Record<ExerciseType, Metric[]> = {
  weighted: [{ name: 'Weight', unit: 'kg', of: max(s => s.weightKg) }, { name: '1RM', unit: 'kg', of: max(epley) },
    { name: 'Volume', unit: 'kg', atFinish: true, of: s => s.length ? s.reduce((t, x) => t + (x.weightKg ?? 0) * (x.reps ?? 0), 0) : undefined }],
  bodyweight: [{ name: 'Reps', unit: 'reps', of: max(s => s.reps) }, { name: 'Added weight', unit: 'kg', of: max(s => s.weightKg ?? 0) }],
  assisted: [{ name: 'Assistance (lower is better)', unit: 'kg', lower: true, of: s => { const v = nums(s.map(x => x.weightKg)); return v.length ? Math.min(...v) : undefined; } }],
  timed: [{ name: 'Best time', unit: 's', of: max(s => s.durationSec) }],
  cardio: [{ name: 'Distance', unit: 'km', of: max(s => s.distanceM === undefined ? undefined : s.distanceM / 1000) },
    { name: 'Time', unit: 'min', of: max(s => s.durationSec === undefined ? undefined : Math.round(s.durationSec / 6) / 10) }],
};
export const working = (s: SetRow[]) => s.filter(x => x.completedAt && !x.isWarmup);
export const beats = (m: Metric, now?: number, old?: number) => now !== undefined && old !== undefined && (m.lower ? now < old : now > old);

/** Finished sessions of an exercise, oldest first. Warm-ups are excluded. */
export async function history(exerciseId: string, before = Infinity) {
  const links = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray();
  const out: { date: number; sets: SetRow[] }[] = [];
  for (const l of links) {
    const w = await db.workouts.get(l.workoutId);
    if (!w?.finishedAt || w.startedAt >= before) continue;
    const sets = working(await db.sets.where('workoutExerciseId').equals(l.id!).toArray());
    const same = out.find(o => o.date === w.startedAt);
    if (same) same.sets.push(...sets); else if (sets.length) out.push({ date: w.startedAt, sets });
  }
  return out.sort((a, b) => a.date - b.date);
}

export async function newRecords(workoutId: number) {
  const w = await db.workouts.get(workoutId);
  const links = await db.workoutExercises.where('workoutId').equals(workoutId).toArray();
  const found: string[] = [];
  for (const id of new Set(links.map(l => l.exerciseId))) {
    const ex = await db.exercises.get(id);
    const old = await history(id, w!.startedAt);
    if (!ex || !old.length) continue;
    const mine = working(await db.sets.where('workoutExerciseId').anyOf(links.filter(l => l.exerciseId === id).map(l => l.id!)).toArray());
    for (const m of metrics[ex.type]) {
      const best = m.of(m.atFinish ? old.map(o => ({ o, v: m.of(o.sets)! })).sort((a, b) => b.v - a.v)[0].o.sets : old.flatMap(o => o.sets));
      if (beats(m, m.of(mine), best)) found.push(`${ex.name}: ${m.name} ${m.of(mine)} ${m.unit}`);
    }
  }
  return found;
}
