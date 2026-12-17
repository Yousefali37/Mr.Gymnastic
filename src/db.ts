import Dexie, { type Table } from 'dexie';
export type ExerciseType = 'weighted' | 'bodyweight' | 'assisted' | 'timed' | 'cardio';
export interface Exercise { id: string; name: string; type: ExerciseType; muscles: string[]; equipment: string; instructions: string[]; images: string[]; isCustom: boolean; restSeconds?: number }
export interface Workout { id?: number; startedAt: number; finishedAt?: number }
export interface WorkoutExercise { id?: number; workoutId: number; exerciseId: string; order: number }
export interface SetRow { id?: number; workoutExerciseId: number; order: number; weightKg?: number; reps?: number; durationSec?: number; distanceM?: number; isWarmup: boolean; completedAt?: number }
export type Theme = 'dark' | 'light' | 'system';
export interface Settings { id: 1; theme: Theme; defaultRestSeconds: number; lastBackupAt?: number }
export const defaults: Settings = { id: 1, theme: 'dark', defaultRestSeconds: 90 };
export const db = new Dexie('gym') as Dexie & {
  exercises: Table<Exercise, string>; workouts: Table<Workout, number>;
  workoutExercises: Table<WorkoutExercise, number>; sets: Table<SetRow, number>; settings: Table<Settings, number>;
};
// Never edit a released version; add version(2) with a migration instead.
db.version(1).stores({ exercises: 'id, name, equipment, *muscles', workouts: '++id, startedAt',
  workoutExercises: '++id, workoutId, exerciseId', sets: '++id, workoutExerciseId', settings: 'id' });
