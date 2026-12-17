import { db, defaults } from './db';
export async function exportBackup() {
  const used = new Set((await db.workoutExercises.toArray()).map(l => l.exerciseId));
  const exercises = await db.exercises.toArray();
  const settings = { ...(await db.settings.get(1) ?? defaults), lastBackupAt: Date.now() };
  const data = { version: 2, routines: await db.routines.toArray(), checkins: await db.checkins.toArray(), settings, workouts: await db.workouts.toArray(), workoutExercises: await db.workoutExercises.toArray(), sets: await db.sets.toArray(),
    custom: exercises.filter(e => e.isCustom),
    overrides: exercises.filter(e => !e.isCustom && (used.has(e.id) || e.restSeconds)).map(({ id, type, restSeconds }) => ({ id, type, restSeconds })) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `mr-gymnastic-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  await db.settings.put(settings);
}
export function parseBackup(text: string) {
  const d = JSON.parse(text);
  if (![1, 2].includes(d?.version) || !d.settings || !['workouts', 'workoutExercises', 'sets', 'custom', 'overrides'].every(k => Array.isArray(d[k]))) throw new Error('bad file');
  return d;
}
export async function restore(d: ReturnType<typeof parseBackup>) {
  await db.transaction('rw', [db.workouts, db.workoutExercises, db.sets, db.settings, db.exercises, db.routines, db.checkins], async () => {
    await Promise.all([db.workouts.clear(), db.workoutExercises.clear(), db.sets.clear(), db.exercises.filter(e => e.isCustom).delete()]);
    await db.routines.clear(); await db.checkins.clear();
    await db.routines.bulkAdd(d.routines ?? []); await db.checkins.bulkAdd(d.checkins ?? []);
    await db.workouts.bulkAdd(d.workouts); await db.workoutExercises.bulkAdd(d.workoutExercises); await db.sets.bulkAdd(d.sets);
    await db.exercises.bulkAdd(d.custom); await db.settings.put(d.settings);
    for (const { id, type, restSeconds } of d.overrides) await db.exercises.update(id, { type, restSeconds });
  });
}
