import { WorkoutPlan, PlannedDay, PlannedExercise } from './firestore-schema';

// Local storage key prefix
const STORAGE_KEY_PREFIX = 'replap_workout_plan_';
const ACTIVE_PLAN_KEY = 'replap_active_workout_plan';

/**
 * Generate a unique plan ID
 */
function generatePlanId(): string {
  return `plan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate a unique exercise ID
 */
export function generateExerciseId(): string {
  return `ex_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get the start of the current week (Sunday at midnight)
 */
export function getWeekStartDate(date: Date = new Date()): number {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Save a workout plan to local storage
 */
function savePlanToStorage(plan: WorkoutPlan): void {
  localStorage.setItem(STORAGE_KEY_PREFIX + plan.id, JSON.stringify(plan));
}

/**
 * Get a workout plan from local storage
 */
function getPlanFromStorage(planId: string): WorkoutPlan | null {
  const data = localStorage.getItem(STORAGE_KEY_PREFIX + planId);
  if (data) {
    return JSON.parse(data) as WorkoutPlan;
  }
  return null;
}

/**
 * Delete a workout plan from local storage
 */
function deletePlanFromStorage(planId: string): void {
  localStorage.removeItem(STORAGE_KEY_PREFIX + planId);
}

/**
 * Set the active plan ID for a user
 */
function setActivePlanId(userId: string, planId: string | null): void {
  const key = `${ACTIVE_PLAN_KEY}_${userId}`;
  if (planId) {
    localStorage.setItem(key, planId);
  } else {
    localStorage.removeItem(key);
  }
}

/**
 * Get the active plan ID for a user
 */
function getActivePlanId(userId: string): string | null {
  return localStorage.getItem(`${ACTIVE_PLAN_KEY}_${userId}`);
}

/**
 * Create a new workout plan
 */
export async function createWorkoutPlan(
  userId: string,
  days: PlannedDay[],
  generatedBy: 'ai' | 'user' | 'body_scan' = 'user'
): Promise<WorkoutPlan> {
  const planId = generatePlanId();
  const weekStartDate = getWeekStartDate();

  const plan: WorkoutPlan = {
    id: planId,
    userId,
    weekStartDate,
    generatedAt: Date.now(),
    generatedBy,
    days,
    status: 'active',
  };

  // Archive any existing active plan
  const currentPlanId = getActivePlanId(userId);
  if (currentPlanId) {
    const currentPlan = getPlanFromStorage(currentPlanId);
    if (currentPlan) {
      currentPlan.status = 'archived';
      savePlanToStorage(currentPlan);
    }
  }

  // Save the new plan
  savePlanToStorage(plan);
  setActivePlanId(userId, planId);

  return plan;
}

/**
 * Get the active workout plan for the current week
 */
export async function getActiveWorkoutPlan(userId: string): Promise<WorkoutPlan | null> {
  const planId = getActivePlanId(userId);
  if (!planId) {
    return null;
  }

  const plan = getPlanFromStorage(planId);
  if (!plan || plan.status !== 'active') {
    return null;
  }

  // Check if the plan is for the current week
  const currentWeekStart = getWeekStartDate();
  if (plan.weekStartDate !== currentWeekStart) {
    // Plan is from a different week, archive it
    plan.status = 'archived';
    savePlanToStorage(plan);
    setActivePlanId(userId, null);
    return null;
  }

  return plan;
}

/**
 * Mark an exercise as completed in a plan
 */
export async function markExerciseComplete(
  userId: string,
  planId: string,
  exerciseId: string,
  completed: boolean = true
): Promise<void> {
  const plan = getPlanFromStorage(planId);
  if (!plan) {
    throw new Error('Workout plan not found');
  }

  plan.days = plan.days.map((day) => ({
    ...day,
    exercises: day.exercises.map((ex) =>
      ex.id === exerciseId
        ? { ...ex, isCompleted: completed, completedAt: completed ? Date.now() : undefined }
        : ex
    ),
  }));

  savePlanToStorage(plan);
}

/**
 * Add an exercise to a specific day in the plan
 */
export async function addExerciseToPlan(
  userId: string,
  planId: string,
  dayOfWeek: PlannedDay['dayOfWeek'],
  exercise: Omit<PlannedExercise, 'id' | 'order' | 'isCompleted'>
): Promise<PlannedExercise> {
  const plan = getPlanFromStorage(planId);
  if (!plan) {
    throw new Error('Workout plan not found');
  }

  const dayIndex = plan.days.findIndex((d) => d.dayOfWeek === dayOfWeek);
  if (dayIndex === -1) {
    throw new Error('Day not found in plan');
  }

  const maxOrder = Math.max(0, ...plan.days[dayIndex].exercises.map((e) => e.order));
  const newExercise: PlannedExercise = {
    ...exercise,
    id: generateExerciseId(),
    order: maxOrder + 1,
    isCompleted: false,
  };

  plan.days[dayIndex].exercises.push(newExercise);
  plan.days[dayIndex].isRestDay = false;

  savePlanToStorage(plan);

  return newExercise;
}

/**
 * Remove an exercise from a plan
 */
export async function removeExerciseFromPlan(
  userId: string,
  planId: string,
  exerciseId: string
): Promise<void> {
  const plan = getPlanFromStorage(planId);
  if (!plan) {
    throw new Error('Workout plan not found');
  }

  plan.days = plan.days.map((day) => ({
    ...day,
    exercises: day.exercises.filter((ex) => ex.id !== exerciseId),
  }));

  savePlanToStorage(plan);
}

/**
 * Update exercise order within a day
 */
export async function reorderExercises(
  userId: string,
  planId: string,
  dayOfWeek: PlannedDay['dayOfWeek'],
  exerciseIds: string[]
): Promise<void> {
  const plan = getPlanFromStorage(planId);
  if (!plan) {
    throw new Error('Workout plan not found');
  }

  const dayIndex = plan.days.findIndex((d) => d.dayOfWeek === dayOfWeek);
  if (dayIndex === -1) {
    throw new Error('Day not found in plan');
  }

  const reorderedExercises = exerciseIds.map((id, index) => {
    const ex = plan.days[dayIndex].exercises.find((e) => e.id === id);
    if (!ex) throw new Error(`Exercise ${id} not found`);
    return { ...ex, order: index };
  });

  plan.days[dayIndex].exercises = reorderedExercises;

  savePlanToStorage(plan);
}

/**
 * Toggle a day as a rest day
 */
export async function toggleRestDay(
  userId: string,
  planId: string,
  dayOfWeek: PlannedDay['dayOfWeek'],
  isRestDay: boolean
): Promise<void> {
  const plan = getPlanFromStorage(planId);
  if (!plan) {
    throw new Error('Workout plan not found');
  }

  plan.days = plan.days.map((day) =>
    day.dayOfWeek === dayOfWeek
      ? { ...day, isRestDay, exercises: isRestDay ? [] : day.exercises }
      : day
  );

  savePlanToStorage(plan);
}

/**
 * Delete a workout plan
 */
export async function deleteWorkoutPlan(userId: string, planId: string): Promise<void> {
  deletePlanFromStorage(planId);

  const activePlanId = getActivePlanId(userId);
  if (activePlanId === planId) {
    setActivePlanId(userId, null);
  }
}

/**
 * Get today's planned exercises
 */
export async function getTodaysExercises(userId: string): Promise<PlannedExercise[]> {
  const plan = await getActiveWorkoutPlan(userId);
  if (!plan) return [];

  const today = new Date();
  const dayOfWeek = today.getDay() as PlannedDay['dayOfWeek'];
  const todaysDay = plan.days.find((d) => d.dayOfWeek === dayOfWeek);

  return todaysDay?.exercises || [];
}

/**
 * Get the progress percentage for the current plan
 */
export function getPlanProgress(plan: WorkoutPlan): number {
  let totalExercises = 0;
  let completedExercises = 0;

  plan.days.forEach((day) => {
    if (!day.isRestDay) {
      totalExercises += day.exercises.length;
      completedExercises += day.exercises.filter((ex) => ex.isCompleted).length;
    }
  });

  if (totalExercises === 0) return 0;
  return Math.round((completedExercises / totalExercises) * 100);
}

/**
 * Create an empty weekly plan structure
 */
export function createEmptyWeekPlan(): PlannedDay[] {
  const weekStart = getWeekStartDate();

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + i);

    return {
      dayOfWeek: i as PlannedDay['dayOfWeek'],
      date: date.getTime(),
      isRestDay: true,
      exercises: [],
    };
  });
}
