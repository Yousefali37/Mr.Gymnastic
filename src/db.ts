import Dexie, { type Table } from 'dexie';
export type ExerciseType = 'weighted' | 'bodyweight' | 'assisted' | 'timed' | 'cardio';
export interface Exercise { id: string; name: string; type: ExerciseType; muscles: string[]; equipment: string; instructions: string[]; images: string[]; isCustom: boolean; restSeconds?: number }
export interface Workout { id?: number; startedAt: number; finishedAt?: number; name?: string; pausedAt?: number; pausedMs?: number; current?: number }
export interface WorkoutExercise { id?: number; workoutId: number; exerciseId: string; order: number; targetWeight?: number; targetReps?: number; skipped?: boolean }
export interface SetRow { id?: number; workoutExerciseId: number; order: number; weightKg?: number; reps?: number; durationSec?: number; distanceM?: number; isWarmup: boolean; completedAt?: number; effort?: 'easy' | 'right' | 'hard' }
export interface Routine { id?: number; name: string; exerciseIds: string[]; day?: number; description?: string; items?: Item[] }
export interface Item { exerciseId: string; sets: number; weight?: number; reps?: number }
export interface Checkin { date: string; sleep?: number; soreness?: '' | 'low' | 'medium' | 'high'; weight?: number }
export type Theme = 'dark' | 'light' | 'system';
export interface Settings { id: 1; theme: Theme; defaultRestSeconds: number; lastBackupAt?: number; goal?: 'strength' | 'muscle' | 'fitness'; level?: 'beginner' | 'experienced' }
export const defaults: Settings = { id: 1, theme: 'light', defaultRestSeconds: 90 };
export const db = new Dexie('gym') as Dexie & {
  exercises: Table<Exercise, string>; workouts: Table<Workout, number>;
  workoutExercises: Table<WorkoutExercise, number>; sets: Table<SetRow, number>; settings: Table<Settings, number>; routines: Table<Routine, number>; checkins: Table<Checkin, string>;
};
// Never edit a released version; add version(2) with a migration instead.
db.version(1).stores({ exercises: 'id, name, equipment, *muscles', workouts: '++id, startedAt',
  workoutExercises: '++id, workoutId, exerciseId', sets: '++id, workoutExerciseId', settings: 'id' });
db.version(2).stores({ routines: '++id', checkins: 'date' });
