import { create } from 'zustand';
import { supabase, isDemoMode } from '../lib/supabase';
import type {
  WorkoutExercise,
  ExerciseSet,
  Exercise,
  ActiveWorkout,
  ActiveWorkoutExercise,
  WorkoutHistoryEntry,
} from '../types';

// ============================================
// WORKOUT STORE - Workout Tracking State
// ============================================

// Demo exercises for testing without backend
const DEMO_EXERCISES: Exercise[] = [
  { id: 'ex-1', user_id: null, name: 'Bench Press', muscle_group: 'chest', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-2', user_id: null, name: 'Incline Dumbbell Press', muscle_group: 'chest', equipment: 'dumbbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-3', user_id: null, name: 'Cable Flyes', muscle_group: 'chest', equipment: 'cable', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-4', user_id: null, name: 'Deadlift', muscle_group: 'back', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-5', user_id: null, name: 'Pull-ups', muscle_group: 'back', equipment: 'bodyweight', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-6', user_id: null, name: 'Barbell Row', muscle_group: 'back', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-7', user_id: null, name: 'Lat Pulldown', muscle_group: 'back', equipment: 'cable', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-8', user_id: null, name: 'Overhead Press', muscle_group: 'shoulders', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-9', user_id: null, name: 'Lateral Raises', muscle_group: 'shoulders', equipment: 'dumbbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-10', user_id: null, name: 'Barbell Curl', muscle_group: 'biceps', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-11', user_id: null, name: 'Tricep Pushdown', muscle_group: 'triceps', equipment: 'cable', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-12', user_id: null, name: 'Squat', muscle_group: 'quads', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-13', user_id: null, name: 'Leg Press', muscle_group: 'quads', equipment: 'machine', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-14', user_id: null, name: 'Romanian Deadlift', muscle_group: 'hamstrings', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-15', user_id: null, name: 'Hip Thrust', muscle_group: 'glutes', equipment: 'barbell', is_custom: false, created_at: new Date().toISOString() },
  { id: 'ex-16', user_id: null, name: 'Calf Raises', muscle_group: 'calves', equipment: 'machine', is_custom: false, created_at: new Date().toISOString() },
];

// Demo workout history
const DEMO_HISTORY: WorkoutHistoryEntry[] = [
  {
    workout: { id: 'w-1', user_id: 'demo', name: 'Push Day', notes: null, started_at: new Date(Date.now() - 86400000).toISOString(), completed_at: new Date(Date.now() - 86400000 + 3600000).toISOString(), duration_minutes: 60, created_at: new Date().toISOString() },
    exerciseCount: 4,
    totalSets: 16,
    totalVolume: 8500,
  },
  {
    workout: { id: 'w-2', user_id: 'demo', name: 'Pull Day', notes: null, started_at: new Date(Date.now() - 172800000).toISOString(), completed_at: new Date(Date.now() - 172800000 + 4200000).toISOString(), duration_minutes: 70, created_at: new Date().toISOString() },
    exerciseCount: 5,
    totalSets: 20,
    totalVolume: 9200,
  },
  {
    workout: { id: 'w-3', user_id: 'demo', name: 'Leg Day', notes: null, started_at: new Date(Date.now() - 345600000).toISOString(), completed_at: new Date(Date.now() - 345600000 + 3000000).toISOString(), duration_minutes: 50, created_at: new Date().toISOString() },
    exerciseCount: 4,
    totalSets: 14,
    totalVolume: 12000,
  },
];

// Helper to generate unique IDs
const generateId = () => `demo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

interface WorkoutState {
  activeWorkout: ActiveWorkout | null;
  workoutHistory: WorkoutHistoryEntry[];
  exercises: Exercise[];
  isLoading: boolean;
  error: string | null;

  startWorkout: (name: string, userId: string) => Promise<void>;
  addExerciseToWorkout: (exercise: Exercise) => Promise<void>;
  removeExerciseFromWorkout: (workoutExerciseId: string) => Promise<void>;
  addSet: (workoutExerciseId: string, set: Omit<ExerciseSet, 'id' | 'workout_exercise_id' | 'completed_at'>) => Promise<void>;
  updateSet: (setId: string, data: Partial<ExerciseSet>) => Promise<void>;
  deleteSet: (setId: string, workoutExerciseId: string) => Promise<void>;
  completeWorkout: () => Promise<void>;
  cancelWorkout: () => Promise<void>;
  loadWorkoutHistory: (userId: string) => Promise<void>;
  loadWorkout: (workoutId: string) => Promise<ActiveWorkout | null>;
  deleteWorkout: (workoutId: string) => Promise<void>;
  loadExercises: (userId: string) => Promise<void>;
  createCustomExercise: (exercise: Omit<Exercise, 'id' | 'created_at'>) => Promise<Exercise>;
  clearError: () => void;
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
  activeWorkout: null,
  workoutHistory: [],
  exercises: [],
  isLoading: false,
  error: null,

  startWorkout: async (name: string, userId: string) => {
    if (isDemoMode) {
      const workout = {
        id: generateId(),
        user_id: userId,
        name,
        notes: null,
        started_at: new Date().toISOString(),
        completed_at: null,
        duration_minutes: null,
        created_at: new Date().toISOString(),
      };
      set({ activeWorkout: { workout, exercises: [] }, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase
        .from('workouts')
        .insert({ user_id: userId, name, started_at: new Date().toISOString() })
        .select()
        .single();
      if (error) throw error;
      set({ activeWorkout: { workout: data, exercises: [] }, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to start workout', isLoading: false });
      throw error;
    }
  },

  addExerciseToWorkout: async (exercise: Exercise) => {
    const { activeWorkout } = get();
    if (!activeWorkout) throw new Error('No active workout');

    if (isDemoMode) {
      const workoutExercise = {
        id: generateId(),
        workout_id: activeWorkout.workout.id,
        exercise_id: exercise.id,
        order_index: activeWorkout.exercises.length,
        notes: null,
      };
      const newExercise: ActiveWorkoutExercise = { workoutExercise, exercise, sets: [] };
      set({
        activeWorkout: { ...activeWorkout, exercises: [...activeWorkout.exercises, newExercise] },
        isLoading: false,
      });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase
        .from('workout_exercises')
        .insert({ workout_id: activeWorkout.workout.id, exercise_id: exercise.id, order_index: activeWorkout.exercises.length })
        .select()
        .single();
      if (error) throw error;
      const newExercise: ActiveWorkoutExercise = { workoutExercise: data, exercise, sets: [] };
      set({ activeWorkout: { ...activeWorkout, exercises: [...activeWorkout.exercises, newExercise] }, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to add exercise', isLoading: false });
      throw error;
    }
  },

  removeExerciseFromWorkout: async (workoutExerciseId: string) => {
    const { activeWorkout } = get();
    if (!activeWorkout) throw new Error('No active workout');

    if (isDemoMode) {
      set({
        activeWorkout: {
          ...activeWorkout,
          exercises: activeWorkout.exercises.filter((e) => e.workoutExercise.id !== workoutExerciseId),
        },
        isLoading: false,
      });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('workout_exercises').delete().eq('id', workoutExerciseId);
      if (error) throw error;
      set({
        activeWorkout: { ...activeWorkout, exercises: activeWorkout.exercises.filter((e) => e.workoutExercise.id !== workoutExerciseId) },
        isLoading: false,
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to remove exercise', isLoading: false });
      throw error;
    }
  },

  addSet: async (workoutExerciseId: string, setData) => {
    const { activeWorkout } = get();
    if (!activeWorkout) throw new Error('No active workout');

    if (isDemoMode) {
      const newSet: ExerciseSet = {
        id: generateId(),
        workout_exercise_id: workoutExerciseId,
        ...setData,
        completed_at: new Date().toISOString(),
      };
      const updatedExercises = activeWorkout.exercises.map((e) => {
        if (e.workoutExercise.id === workoutExerciseId) {
          return { ...e, sets: [...e.sets, newSet] };
        }
        return e;
      });
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase
        .from('exercise_sets')
        .insert({ workout_exercise_id: workoutExerciseId, ...setData, completed_at: new Date().toISOString() })
        .select()
        .single();
      if (error) throw error;
      const updatedExercises = activeWorkout.exercises.map((e) => {
        if (e.workoutExercise.id === workoutExerciseId) return { ...e, sets: [...e.sets, data] };
        return e;
      });
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to add set', isLoading: false });
      throw error;
    }
  },

  updateSet: async (setId: string, data: Partial<ExerciseSet>) => {
    const { activeWorkout } = get();
    if (!activeWorkout) throw new Error('No active workout');

    const updatedExercises = activeWorkout.exercises.map((e) => ({
      ...e,
      sets: e.sets.map((s) => (s.id === setId ? { ...s, ...data } : s)),
    }));

    if (isDemoMode) {
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('exercise_sets').update(data).eq('id', setId);
      if (error) throw error;
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to update set', isLoading: false });
      throw error;
    }
  },

  deleteSet: async (setId: string, workoutExerciseId: string) => {
    const { activeWorkout } = get();
    if (!activeWorkout) throw new Error('No active workout');

    const updatedExercises = activeWorkout.exercises.map((e) => {
      if (e.workoutExercise.id === workoutExerciseId) {
        return { ...e, sets: e.sets.filter((s) => s.id !== setId) };
      }
      return e;
    });

    if (isDemoMode) {
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('exercise_sets').delete().eq('id', setId);
      if (error) throw error;
      set({ activeWorkout: { ...activeWorkout, exercises: updatedExercises }, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete set', isLoading: false });
      throw error;
    }
  },

  completeWorkout: async () => {
    const { activeWorkout, workoutHistory } = get();
    if (!activeWorkout) throw new Error('No active workout');

    const startTime = new Date(activeWorkout.workout.started_at);
    const endTime = new Date();
    const durationMinutes = Math.round((endTime.getTime() - startTime.getTime()) / 60000);

    if (isDemoMode) {
      const completedWorkout = { ...activeWorkout.workout, completed_at: endTime.toISOString(), duration_minutes: durationMinutes };
      const totalSets = activeWorkout.exercises.reduce((sum, e) => sum + e.sets.length, 0);
      const totalVolume = activeWorkout.exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + set.weight_kg * set.reps, 0), 0);
      const entry: WorkoutHistoryEntry = {
        workout: completedWorkout,
        exerciseCount: activeWorkout.exercises.length,
        totalSets,
        totalVolume,
      };
      set({ activeWorkout: null, workoutHistory: [entry, ...workoutHistory], isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase
        .from('workouts')
        .update({ completed_at: endTime.toISOString(), duration_minutes: durationMinutes })
        .eq('id', activeWorkout.workout.id);
      if (error) throw error;
      set({ activeWorkout: null, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to complete workout', isLoading: false });
      throw error;
    }
  },

  cancelWorkout: async () => {
    const { activeWorkout } = get();
    if (!activeWorkout) return;

    if (isDemoMode) {
      set({ activeWorkout: null, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('workouts').delete().eq('id', activeWorkout.workout.id);
      if (error) throw error;
      set({ activeWorkout: null, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to cancel workout', isLoading: false });
    }
  },

  loadWorkoutHistory: async (_userId: string) => {
    if (isDemoMode) {
      set({ workoutHistory: DEMO_HISTORY, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { data: workouts, error } = await supabase
        .from('workouts')
        .select(`*, workout_exercises (id, exercise_sets (id, weight_kg, reps))`)
        .eq('user_id', _userId)
        .not('completed_at', 'is', null)
        .order('completed_at', { ascending: false })
        .limit(50);
      if (error) throw error;

      const history: WorkoutHistoryEntry[] = (workouts || []).map((w) => {
        const allSets = w.workout_exercises?.flatMap((we: WorkoutExercise & { exercise_sets: ExerciseSet[] }) => we.exercise_sets || []) || [];
        const totalVolume = allSets.reduce((sum: number, s: ExerciseSet) => sum + s.weight_kg * s.reps, 0);
        return {
          workout: { id: w.id, user_id: w.user_id, name: w.name, notes: w.notes, started_at: w.started_at, completed_at: w.completed_at, duration_minutes: w.duration_minutes, created_at: w.created_at },
          exerciseCount: w.workout_exercises?.length || 0,
          totalSets: allSets.length,
          totalVolume,
        };
      });
      set({ workoutHistory: history, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load history', isLoading: false });
    }
  },

  loadWorkout: async (workoutId: string) => {
    if (isDemoMode) return null;

    try {
      set({ isLoading: true, error: null });
      const { data: workout, error: workoutError } = await supabase.from('workouts').select('*').eq('id', workoutId).single();
      if (workoutError) throw workoutError;
      const { data: workoutExercises, error: exercisesError } = await supabase
        .from('workout_exercises')
        .select(`*, exercise:exercises(*), exercise_sets(*)`)
        .eq('workout_id', workoutId)
        .order('order_index');
      if (exercisesError) throw exercisesError;

      const activeWorkout: ActiveWorkout = {
        workout,
        exercises: (workoutExercises || []).map((we) => ({
          workoutExercise: { id: we.id, workout_id: we.workout_id, exercise_id: we.exercise_id, order_index: we.order_index, notes: we.notes },
          exercise: we.exercise,
          sets: we.exercise_sets || [],
        })),
      };
      set({ isLoading: false });
      return activeWorkout;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load workout', isLoading: false });
      return null;
    }
  },

  deleteWorkout: async (workoutId: string) => {
    if (isDemoMode) {
      set((state) => ({ workoutHistory: state.workoutHistory.filter((w) => w.workout.id !== workoutId), isLoading: false }));
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('workouts').delete().eq('id', workoutId);
      if (error) throw error;
      set((state) => ({ workoutHistory: state.workoutHistory.filter((w) => w.workout.id !== workoutId), isLoading: false }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete workout', isLoading: false });
      throw error;
    }
  },

  loadExercises: async (_userId: string) => {
    if (isDemoMode) {
      set({ exercises: DEMO_EXERCISES, isLoading: false });
      return;
    }

    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.from('exercises').select('*').or(`user_id.is.null,user_id.eq.${_userId}`).order('name');
      if (error) throw error;
      set({ exercises: data || [], isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to load exercises', isLoading: false });
    }
  },

  createCustomExercise: async (exercise) => {
    if (isDemoMode) {
      const newExercise: Exercise = { ...exercise, id: generateId(), created_at: new Date().toISOString() };
      set((state) => ({
        exercises: [...state.exercises, newExercise].sort((a, b) => a.name.localeCompare(b.name)),
        isLoading: false,
      }));
      return newExercise;
    }

    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase.from('exercises').insert(exercise).select().single();
      if (error) throw error;
      set((state) => ({ exercises: [...state.exercises, data].sort((a, b) => a.name.localeCompare(b.name)), isLoading: false }));
      return data;
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to create exercise', isLoading: false });
      throw error;
    }
  },

  clearError: () => set({ error: null }),
}));
