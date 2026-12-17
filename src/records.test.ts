import { expect, test } from 'vitest';
import { epley, working } from './records';
const set = { workoutExerciseId: 1, order: 0, weightKg: 60, isWarmup: false, completedAt: 1 };
test('Epley 1RM', () => { expect(epley({ ...set, reps: 1 })).toBe(60); expect(epley({ ...set, reps: 8 })).toBe(76); expect(epley({ ...set, reps: 13 })).toBeUndefined(); });
test('warm-ups and unticked sets are excluded', () => expect(working([{ ...set, isWarmup: true }, { ...set, completedAt: undefined }])).toEqual([]));
