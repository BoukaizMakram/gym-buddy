/**
 * FIRESTORE DATA MODEL FOR REPLAP
 * ================================
 *
 * COLLECTION STRUCTURE:
 *
 * /exercises/{exerciseId}                    - Global read-only exercise library
 * /users/{userId}                            - User profile
 * /users/{userId}/workoutLogs/{logId}        - Append-only workout logs
 * /users/{userId}/exerciseStats/{exerciseId} - Aggregated stats per exercise
 */

// ============================================
// TYPES
// ============================================

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;        // 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core'
  equipment: string;          // 'barbell' | 'dumbbell' | 'cable' | 'bodyweight' | 'machine'
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  videoUrl?: string;
  thumbnailUrl?: string;
  instructions?: string[];
  createdAt: number;          // Unix timestamp
}

export interface UserProfile {
  uid: string;
  email: string;
  username: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutLog {
  id: string;
  exerciseId: string;
  exerciseName: string;       // Denormalized for offline display
  sets: WorkoutSet[];
  notes?: string;
  completedAt: number;        // Unix timestamp
  syncedAt?: number;          // When synced to server (null = pending)
}

export interface WorkoutSet {
  reps: number;
  weight: number;             // In user's preferred unit
  weightUnit: 'kg' | 'lbs';
  rpe?: number;               // Rate of perceived exertion (1-10)
  isWarmup?: boolean;         // True if this is a warm-up set
}

export interface ExerciseStats {
  exerciseId: string;
  exerciseName: string;
  totalSets: number;
  totalReps: number;
  maxWeight: number;
  maxWeightUnit: 'kg' | 'lbs';
  lastPerformed: number;
  personalRecords: PersonalRecord[];
  updatedAt: number;
}

export interface PersonalRecord {
  weight: number;
  weightUnit: 'kg' | 'lbs';
  reps: number;
  achievedAt: number;
}

// ============================================
// AI TIPS & ANALYSIS
// ============================================

export type TipType = 'progressive_overload' | 'form_technique' | 'recovery_rest' | 'exercise_variety';

export interface AITip {
  id: string;
  type: TipType;
  title: string;
  summary: string;
  detailedAnalysis: string;
  exerciseId?: string;
  exerciseName?: string;
  confidence: number;         // 0-100
  priority: number;           // 1-5 (5 = highest)
  isRead: boolean;
  isDismissed: boolean;
  createdAt: number;
  expiresAt: number;
  metadata: {
    analysisId: string;
    dataPoints: number;
    dateRange: {
      start: number;
      end: number;
    };
  };
}

export interface ExerciseSummary {
  exerciseId: string;
  exerciseName: string;
  totalWorkouts: number;
  avgWeight: number;
  weightUnit: 'kg' | 'lbs';
  lastWorkout: number;
  trend: 'increasing' | 'plateauing' | 'decreasing';
}

export interface AggregatedData {
  exerciseSummaries: ExerciseSummary[];
  totalWorkouts: number;
  dateRange: {
    start: number;
    end: number;
  };
  uniqueExercises: number;
}

export interface AIAnalysis {
  id: string;
  triggeredBy: 'automatic' | 'manual';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  prompt: string;
  response: string;
  aggregatedData: AggregatedData;
  tips: string[];             // Array of tip IDs generated
  createdAt: number;
  processedAt?: number;
  error?: string;
}

export interface AISchedule {
  lastRun: number;
  nextRun: number;
}

// ============================================
// USER FITNESS PROFILE
// ============================================

export interface UserFitnessProfile {
  weight: number;
  weightUnit: 'kg' | 'lbs';
  height: number;
  heightUnit: 'cm' | 'ft';
  gender: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  primaryGoal: 'build_muscle' | 'lose_weight' | 'maintain' | 'strength' | 'endurance';
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  workoutFrequency: number; // 1-7 days per week
  wantsAIPlan: boolean;
  onboardingCompletedAt?: number;
}

// ============================================
// WORKOUT PLANS
// ============================================

export interface WorkoutPlan {
  id: string;
  userId: string;
  weekStartDate: number;
  generatedAt: number;
  generatedBy: 'ai' | 'user' | 'body_scan';
  days: PlannedDay[];
  status: 'active' | 'completed' | 'archived';
}

export interface PlannedDay {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // Sunday = 0
  date: number;
  isRestDay: boolean;
  exercises: PlannedExercise[];
}

export interface PlannedExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: string; // e.g., "8-12"
  targetWeight?: number;
  isCompleted: boolean;
  completedAt?: number;
  order: number;
  addedBy: 'ai' | 'user';
  aiReasoning?: string;
}

// ============================================
// BODY SCAN ANALYSIS
// ============================================

export interface BodyScanAnalysis {
  id: string;
  analyzedAt: number;
  focusAreas: string[];
  suggestedExercises: Array<{
    exerciseId: string;
    exerciseName: string;
    reason: string;
    priority: 'high' | 'medium' | 'low';
  }>;
}

// ============================================
// COLLECTION PATHS
// ============================================

export const COLLECTIONS = {
  EXERCISES: 'exercises',
  USERS: 'users',
  WORKOUT_LOGS: (userId: string) => `users/${userId}/workoutLogs`,
  EXERCISE_STATS: (userId: string) => `users/${userId}/exerciseStats`,
  AI_TIPS: (userId: string) => `users/${userId}/aiTips`,
  AI_ANALYSIS: (userId: string) => `users/${userId}/aiAnalysis`,
  AI_SETTINGS: (userId: string) => `users/${userId}/settings`,
  FITNESS_PROFILE: (userId: string) => `users/${userId}/settings/fitnessProfile`,
  WORKOUT_PLANS: (userId: string) => `users/${userId}/workoutPlans`,
  BODY_SCAN_ANALYSES: (userId: string) => `users/${userId}/bodyScanAnalyses`,
} as const;

// ============================================
// EXAMPLE DOCUMENTS (JSON)
// ============================================

/*
Exercise document (/exercises/barbell-bench-press):
{
  "id": "barbell-bench-press",
  "name": "Barbell Bench Press",
  "muscleGroup": "chest",
  "equipment": "barbell",
  "difficulty": "intermediate",
  "videoUrl": "/assets/exercise_videos/00251201-Barbell-Bench-Press_Chest.mp4",
  "instructions": [
    "Lie flat on bench with feet on floor",
    "Grip bar slightly wider than shoulder width",
    "Lower bar to chest with control",
    "Press up to full extension"
  ],
  "createdAt": 1704067200000
}

User profile (/users/abc123):
{
  "uid": "abc123",
  "email": "user@example.com",
  "username": "fituser",
  "createdAt": 1704067200000,
  "updatedAt": 1704067200000
}

Workout log (/users/abc123/workoutLogs/log_1704153600000):
{
  "id": "log_1704153600000",
  "exerciseId": "barbell-bench-press",
  "exerciseName": "Barbell Bench Press",
  "sets": [
    { "reps": 10, "weight": 60, "weightUnit": "kg", "rpe": 7 },
    { "reps": 8, "weight": 70, "weightUnit": "kg", "rpe": 8 },
    { "reps": 6, "weight": 80, "weightUnit": "kg", "rpe": 9 }
  ],
  "completedAt": 1704153600000,
  "syncedAt": 1704153605000
}

Exercise stats (/users/abc123/exerciseStats/barbell-bench-press):
{
  "exerciseId": "barbell-bench-press",
  "exerciseName": "Barbell Bench Press",
  "totalSets": 45,
  "totalReps": 380,
  "maxWeight": 100,
  "maxWeightUnit": "kg",
  "lastPerformed": 1704153600000,
  "personalRecords": [
    { "weight": 100, "weightUnit": "kg", "reps": 1, "achievedAt": 1704067200000 }
  ],
  "updatedAt": 1704153600000
}
*/
