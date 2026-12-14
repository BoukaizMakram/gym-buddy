import {
  collection,
  doc,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  WorkoutLog,
  WorkoutSet,
  ExerciseStats,
  PersonalRecord,
  COLLECTIONS,
} from './firestore-schema';

// ============================================
// WORKOUT LOGS
// ============================================

// Log a workout (works offline, syncs when online)
export async function logWorkout(
  userId: string,
  exerciseId: string,
  exerciseName: string,
  sets: WorkoutSet[],
  notes?: string
): Promise<string> {
  const now = Date.now();
  const logId = `log_${now}`;

  const workoutLog: Omit<WorkoutLog, 'syncedAt'> = {
    id: logId,
    exerciseId,
    exerciseName,
    sets,
    ...(notes ? { notes } : {}),
    completedAt: now,
  };

  const colRef = collection(db, COLLECTIONS.WORKOUT_LOGS(userId));
  const docRef = doc(colRef, logId);

  await setDoc(docRef, {
    ...workoutLog,
    syncedAt: serverTimestamp(), // Will be null until synced
  });

  // Update exercise stats
  await updateExerciseStats(userId, exerciseId, exerciseName, sets);

  return logId;
}

// Update an existing workout log
export async function updateWorkout(
  userId: string,
  workoutId: string,
  updates: {
    sets?: WorkoutSet[];
    completedAt?: number;
    notes?: string;
  }
): Promise<void> {
  const docRef = doc(db, COLLECTIONS.WORKOUT_LOGS(userId), workoutId);

  const updateData: Record<string, any> = {};

  if (updates.sets !== undefined) {
    updateData.sets = updates.sets;
  }
  if (updates.completedAt !== undefined) {
    updateData.completedAt = updates.completedAt;
  }
  if (updates.notes !== undefined) {
    updateData.notes = updates.notes;
  }

  await setDoc(docRef, updateData, { merge: true });
}

// Delete a workout log
export async function deleteWorkout(
  userId: string,
  workoutId: string
): Promise<void> {
  const docRef = doc(db, COLLECTIONS.WORKOUT_LOGS(userId), workoutId);
  await setDoc(docRef, { deleted: true }, { merge: true });
}

// Get recent workout logs
export async function getRecentWorkouts(
  userId: string,
  limitCount = 20
): Promise<WorkoutLog[]> {
  const q = query(
    collection(db, COLLECTIONS.WORKOUT_LOGS(userId)),
    orderBy('completedAt', 'desc'),
    limit(limitCount * 2) // Fetch extra to account for deleted ones
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs
    .map((doc) => doc.data() as WorkoutLog)
    .filter((workout) => !(workout as any).deleted)
    .slice(0, limitCount);
}

// Check if this is the user's first workout
export async function isFirstWorkout(userId: string): Promise<boolean> {
  // Get any workout log and filter deleted ones in memory
  // We can't use where('deleted', '!=', true) because Firestore's !=
  // doesn't match documents where the field doesn't exist
  const q = query(
    collection(db, COLLECTIONS.WORKOUT_LOGS(userId)),
    limit(10) // Get a few to account for possible deleted ones
  );

  const querySnapshot = await getDocs(q);

  // Check if any non-deleted workout exists
  const hasWorkout = querySnapshot.docs.some(doc => {
    const data = doc.data();
    return data.deleted !== true;
  });

  return !hasWorkout;
}

// Get workouts for a specific exercise
export async function getWorkoutsForExercise(
  userId: string,
  exerciseId: string,
  limitCount = 10
): Promise<WorkoutLog[]> {
  // Simple query without composite index - filter by exerciseId only
  const q = query(
    collection(db, COLLECTIONS.WORKOUT_LOGS(userId)),
    where('exerciseId', '==', exerciseId),
    limit(50) // Get more to account for filtering
  );

  const querySnapshot = await getDocs(q);
  const logs = querySnapshot.docs.map((doc) => doc.data() as WorkoutLog);

  // Sort by completedAt in memory and filter out deleted
  return logs
    .filter((workout) => !(workout as any).deleted)
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, limitCount);
}

// Get workouts by date range
export async function getWorkoutsByDateRange(
  userId: string,
  startDate: number,
  endDate: number
): Promise<WorkoutLog[]> {
  const q = query(
    collection(db, COLLECTIONS.WORKOUT_LOGS(userId)),
    where('completedAt', '>=', startDate),
    where('completedAt', '<=', endDate),
    orderBy('completedAt', 'desc')
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs
    .map((doc) => doc.data() as WorkoutLog)
    .filter((workout) => !(workout as any).deleted);
}

// ============================================
// EXERCISE STATS
// ============================================

// Update exercise stats after logging a workout
async function updateExerciseStats(
  userId: string,
  exerciseId: string,
  exerciseName: string,
  newSets: WorkoutSet[]
): Promise<void> {
  const statsRef = doc(db, COLLECTIONS.EXERCISE_STATS(userId), exerciseId);
  const statsSnap = await getDoc(statsRef);

  const now = Date.now();
  const totalNewReps = newSets.reduce((sum, s) => sum + s.reps, 0);
  const maxNewWeight = Math.max(...newSets.map((s) => s.weight));
  const maxNewWeightUnit = newSets.find((s) => s.weight === maxNewWeight)?.weightUnit || 'kg';

  if (statsSnap.exists()) {
    const existing = statsSnap.data() as ExerciseStats;

    // Check for new personal record
    const newPRs = [...existing.personalRecords];
    if (maxNewWeight > existing.maxWeight) {
      newPRs.push({
        weight: maxNewWeight,
        weightUnit: maxNewWeightUnit,
        reps: newSets.find((s) => s.weight === maxNewWeight)?.reps || 1,
        achievedAt: now,
      });
    }

    await setDoc(statsRef, {
      ...existing,
      totalSets: existing.totalSets + newSets.length,
      totalReps: existing.totalReps + totalNewReps,
      maxWeight: Math.max(existing.maxWeight, maxNewWeight),
      maxWeightUnit: maxNewWeight > existing.maxWeight ? maxNewWeightUnit : existing.maxWeightUnit,
      lastPerformed: now,
      personalRecords: newPRs.slice(-10), // Keep last 10 PRs
      updatedAt: now,
    });
  } else {
    // Create new stats document
    const newStats: ExerciseStats = {
      exerciseId,
      exerciseName,
      totalSets: newSets.length,
      totalReps: totalNewReps,
      maxWeight: maxNewWeight,
      maxWeightUnit: maxNewWeightUnit,
      lastPerformed: now,
      personalRecords: [
        {
          weight: maxNewWeight,
          weightUnit: maxNewWeightUnit,
          reps: newSets.find((s) => s.weight === maxNewWeight)?.reps || 1,
          achievedAt: now,
        },
      ],
      updatedAt: now,
    };

    await setDoc(statsRef, newStats);
  }
}

// Get all exercise stats for a user
export async function getAllExerciseStats(userId: string): Promise<ExerciseStats[]> {
  const querySnapshot = await getDocs(
    collection(db, COLLECTIONS.EXERCISE_STATS(userId))
  );
  return querySnapshot.docs.map((doc) => doc.data() as ExerciseStats);
}

// Get stats for a specific exercise
export async function getExerciseStats(
  userId: string,
  exerciseId: string
): Promise<ExerciseStats | null> {
  const docRef = doc(db, COLLECTIONS.EXERCISE_STATS(userId), exerciseId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return docSnap.data() as ExerciseStats;
  }
  return null;
}

// Get count of unique exercises the user has logged
export async function getUniqueExerciseCount(userId: string): Promise<number> {
  const stats = await getAllExerciseStats(userId);
  return stats.length;
}

// Check if user has logged a specific exercise before
export async function hasLoggedExercise(userId: string, exerciseId: string): Promise<boolean> {
  const stats = await getExerciseStats(userId, exerciseId);
  return stats !== null;
}
