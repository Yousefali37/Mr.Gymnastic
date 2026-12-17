import { db, type ExerciseType, type SetRow } from './db';

export const startWorkout = () => db.transaction('rw', db.workouts, async () =>
  (await db.workouts.filter(w => !w.finishedAt).first())?.id ?? db.workouts.add({ startedAt: Date.now() }));

export async function lastSets(exerciseId: string, before: number): Promise<SetRow[]> {
  const links = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray();
  const workouts = await db.workouts.bulkGet(links.map(l => l.workoutId));
  const best = links.map((l, i) => ({ l, w: workouts[i] }))
    .filter(x => x.w?.finishedAt && x.w.startedAt < before)
    .sort((a, b) => b.w!.startedAt - a.w!.startedAt)[0];
  return best ? db.sets.where('workoutExerciseId').equals(best.l.id!).sortBy('order') : [];
}

export async function addExercise(workoutId: number, exerciseId: string, count = 0, target: { weight?: number; reps?: number } = {}) {
  const workout = await db.workouts.get(workoutId);
  if (!workout) return;
  const prev = await lastSets(exerciseId, workout.startedAt);
  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    const links = await db.workoutExercises.where('workoutId').equals(workoutId).toArray();
    const id = await db.workoutExercises.add({ workoutId, exerciseId, order: Math.max(0, ...links.map(l => l.order)) + 1, targetWeight: target.weight, targetReps: target.reps });
    // actual values start empty; previous results and targets are only placeholders
    await db.sets.bulkAdd(Array.from({ length: count || prev.length || 1 }, (_, order) => ({ workoutExerciseId: id, order, isWarmup: !count && !!prev[order]?.isWarmup })));
  });
}

export async function removeExercise(linkId: number) {
  await db.sets.where('workoutExerciseId').equals(linkId).delete();
  await db.workoutExercises.delete(linkId);
}

export async function deleteWorkout(id: number) {
  for (const l of await db.workoutExercises.where('workoutId').equals(id).toArray()) await removeExercise(l.id!);
  await db.workouts.delete(id);
}

export async function summary(id: number) {
  let sets = 0, volume = 0;
  for (const l of await db.workoutExercises.where('workoutId').equals(id).toArray()) {
    const type: ExerciseType | undefined = (await db.exercises.get(l.exerciseId))?.type;
    for (const s of await db.sets.where('workoutExerciseId').equals(l.id!).toArray()) {
      if (!s.completedAt || s.isWarmup) continue;
      sets++;
      if (type === 'weighted') volume += (s.weightKg ?? 0) * (s.reps ?? 0);
    }
  }
  return { sets, volume };
}

/** Discards unticked sets. Returns false if nothing was ticked, leaving the workout untouched. */
export async function finishWorkout(id: number) {
  const links = await db.workoutExercises.where('workoutId').equals(id).toArray();
  const ids = links.map(l => l.id!);
  const all = await db.sets.where('workoutExerciseId').anyOf(ids).toArray();
  if (!all.some(s => s.completedAt)) return false;
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    await db.sets.bulkDelete(all.filter(s => !s.completedAt).map(s => s.id!));
    for (const linkId of ids) if (!all.some(s => s.workoutExerciseId === linkId && s.completedAt)) await db.workoutExercises.delete(linkId);
    const w = await db.workouts.get(id);
    if (w && !w.finishedAt) await db.workouts.update(id, { finishedAt: Date.now(), pausedAt: undefined, pausedMs: (w.pausedMs ?? 0) + (w.pausedAt ? Date.now() - w.pausedAt : 0) });
  });
  return true;
}
