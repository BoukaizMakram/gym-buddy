// ============================================
// DATABASE TYPES - Matches Supabase Schema
// ============================================

/**
 * User profile stored in Supabase
 */
export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Subscription status for paywall
 */
export interface Subscription {
  id: string;
  user_id: string;
  status: 'trial' | 'active' | 'expired' | 'cancelled';
  plan: 'monthly' | 'yearly';
  trial_ends_at: string | null;
  current_period_start: string;
  current_period_end: string;
  created_at: string;
}

/**
 * Exercise definition (built-in or custom)
 */
export interface Exercise {
  id: string;
  user_id: string | null; // null = built-in exercise
  name: string;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  is_custom: boolean;
  created_at: string;
}

/**
 * Workout session containing multiple exercises
 */
export interface Workout {
  id: string;
  user_id: string;
  name: string;
  notes: string | null;
  started_at: string;
  completed_at: string | null;
  duration_minutes: number | null;
  created_at: string;
}

/**
 * Individual exercise within a workout
 */
export interface WorkoutExercise {
  id: string;
  workout_id: string;
  exercise_id: string;
  exercise?: Exercise;
  order_index: number;
  notes: string | null;
}

/**
 * A single set within an exercise
 */
export interface ExerciseSet {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rpe: number | null; // Rate of Perceived Exertion (1-10)
  is_warmup: boolean;
  is_dropset: boolean;
  is_failure: boolean;
  rest_seconds: number | null;
  completed_at: string | null;
}

/**
 * AI Coach recommendation
 */
export interface AIRecommendation {
  id: string;
  user_id: string;
  exercise_id: string;
  exercise?: Exercise;
  recommended_weight_kg: number;
  recommended_reps: number;
  recommended_sets: number;
  reasoning: string;
  confidence: number; // 0-1
  created_at: string;
}

/**
 * Weekly coaching summary from AI
 */
export interface CoachingSummary {
  id: string;
  user_id: string;
  week_start: string;
  summary: string;
  highlights: string[];
  areas_to_improve: string[];
  plateau_warnings: PlateauWarning[];
  next_week_focus: string;
  created_at: string;
}

/**
 * Plateau detection result
 */
export interface PlateauWarning {
  exercise_name: string;
  weeks_stagnant: number;
  suggestion: 'deload' | 'volume_increase' | 'variation' | 'rest';
  details: string;
}

// ============================================
// ENUMS AND CONSTANTS
// ============================================

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'full_body';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'bodyweight'
  | 'kettlebell'
  | 'resistance_band'
  | 'other';

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  full_body: 'Full Body',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  resistance_band: 'Resistance Band',
  other: 'Other',
};

// ============================================
// UI TYPES
// ============================================

/**
 * Active workout state (in-progress)
 */
export interface ActiveWorkout {
  workout: Workout;
  exercises: ActiveWorkoutExercise[];
}

export interface ActiveWorkoutExercise {
  workoutExercise: WorkoutExercise;
  exercise: Exercise;
  sets: ExerciseSet[];
  aiRecommendation?: AIRecommendation;
}

/**
 * Workout history entry for display
 */
export interface WorkoutHistoryEntry {
  workout: Workout;
  exerciseCount: number;
  totalSets: number;
  totalVolume: number; // weight × reps
}

/**
 * Exercise stats for progress tracking
 */
export interface ExerciseStats {
  exercise: Exercise;
  personalRecord: {
    weight_kg: number;
    reps: number;
    date: string;
  } | null;
  recentSets: ExerciseSet[];
  averageWeight: number;
  averageReps: number;
  totalVolume: number;
  progressPercentage: number; // vs 4 weeks ago
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface APIResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
