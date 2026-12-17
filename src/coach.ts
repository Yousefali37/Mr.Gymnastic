import { db, defaults, type Item, type Routine } from './db';
import { addExercise, startWorkout } from './logic';
import { history, metrics } from './records';

export const targets = { strength: [3, 6], muscle: [8, 12], fitness: [10, 15] } as const;
export const today = () => new Date().toLocaleDateString('en-CA');

export async function advise(exerciseId: string, before: number) {
  const ex = await db.exercises.get(exerciseId);
  if (!ex || (ex.type !== 'weighted' && ex.type !== 'bodyweight')) return '';
  const s = await db.settings.get(1) ?? defaults;
  const [low, high] = targets[s.goal ?? 'muscle'];
  const past = await history(exerciseId, before);
  if (!past.length) return `Aim for ${low}–${high} reps with a weight you can control.`;
  const sets = past[past.length - 1].sets;
  const top = Math.max(...sets.map(x => x.weightKg ?? 0));
  const main = sets.filter(x => (x.weightKg ?? 0) === top);
  const c = await db.checkins.get(today());
  if (c && ((c.sleep ?? 8) < 6 || c.soreness === 'high')) return 'Rough recovery today. Repeat last time or go lighter.';
  if (ex.type === 'bodyweight') return 'Try one more rep than last time.';
  const orm = past.map(p => metrics.weighted[1].of(p.sets) ?? 0);
  if (orm.length >= 4 && Math.max(...orm.slice(-3)) <= Math.max(...orm.slice(0, -3))) return `No progress in 3 sessions. Take a lighter week: about ${Math.round(top * 0.9 / 2.5) * 2.5} kg.`;
  if (main.some(x => x.effort === 'hard' && (x.reps ?? 0) < low)) return `That was heavy. Try ${Math.max(0, top - 2.5)} kg.`;
  if (main.every(x => (x.reps ?? 0) >= high && x.effort !== 'hard')) return `Move up: ${top + 2.5} kg for ${low}+ reps.`;
  return `Stay at ${top} kg and add a rep (target ${high}).`;
}

const kits = {
  gym: { squat: 'Barbell_Squat', hinge: 'Romanian_Deadlift', push: 'Barbell_Bench_Press_-_Medium_Grip', press: 'Standing_Military_Press', pull: 'Wide-Grip_Lat_Pulldown', row: 'Bent_Over_Barbell_Row', arms: 'Barbell_Curl', core: 'Plank' },
  dumbbells: { squat: 'Dumbbell_Squat', hinge: 'Stiff-Legged_Dumbbell_Deadlift', push: 'Dumbbell_Bench_Press', press: 'Dumbbell_Shoulder_Press', pull: 'One-Arm_Dumbbell_Row', row: 'Bent_Over_Two-Dumbbell_Row', arms: 'Dumbbell_Bicep_Curl', core: 'Plank' },
  bodyweight: { squat: 'Bodyweight_Squat', hinge: 'Butt_Lift_Bridge', push: 'Pushups', press: 'Bench_Dips', pull: 'Pullups', row: 'Inverted_Row', arms: 'Chin-Up', core: 'Plank' },
};
export type Kit = keyof typeof kits;
export async function makePlan(days: number, kit: Kit) {
  const k = kits[kit];
  const full = [['Full body A', [k.squat, k.push, k.row, k.core]], ['Full body B', [k.hinge, k.press, k.pull, k.arms]], ['Full body C', [k.squat, k.push, k.pull, k.core]]] as const;
  const split = [['Upper A', [k.push, k.row, k.press, k.arms]], ['Lower A', [k.squat, k.hinge, k.core]], ['Upper B', [k.press, k.pull, k.push, k.arms]], ['Lower B', [k.hinge, k.squat, k.core]]] as const;
  const list = days === 4 ? split : full.slice(0, days);
  const weekdays = ({ 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] } as Record<number, number[]>)[days]; // 0 = Sunday
  await db.routines.clear();
  await db.routines.bulkAdd(list.map(([name, ids], i) => ({ name, exerciseIds: [...ids], day: weekdays[i] })));
}
export async function startRoutine(r: Routine) {
  const id = await startWorkout();
  const s = await db.settings.get(1);
  if (!await db.workoutExercises.where('workoutId').equals(id).count()) {
    await db.workouts.update(id, { name: r.name });
    for (const i of itemsOf(r, s?.level === 'experienced' ? 4 : 3))
      if (await db.exercises.get(i.exerciseId)) await addExercise(id, i.exerciseId, i.sets, i);
  }
  return id;
}
export const itemsOf = (r: Routine, sets = 3): Item[] => r.items ?? r.exerciseIds.map(exerciseId => ({ exerciseId, sets }));
