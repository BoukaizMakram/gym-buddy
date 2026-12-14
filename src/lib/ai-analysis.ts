import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
} from 'firebase/firestore';
import { db } from './firebase';
import { getWorkoutsByDateRange } from './workouts';
import { generateTips } from './gemini';
import {
  AIAnalysis,
  AggregatedData,
  ExerciseSummary,
  WorkoutLog,
  COLLECTIONS,
  AITip,
} from './firestore-schema';

// ============================================
// DATA AGGREGATION
// ============================================

export async function aggregateWorkoutData(
  userId: string,
  dayRange = 30
): Promise<AggregatedData> {
  const now = Date.now();
  const startDate = now - dayRange * 24 * 60 * 60 * 1000;

  // Fetch workouts from the last N days
  const workouts = await getWorkoutsByDateRange(userId, startDate, now);

  if (workouts.length === 0) {
    throw new Error('No workout data available for analysis. Please log some workouts first.');
  }

  // Group workouts by exercise
  const exerciseMap = new Map<string, WorkoutLog[]>();

  workouts.forEach((workout) => {
    const existing = exerciseMap.get(workout.exerciseId) || [];
    existing.push(workout);
    exerciseMap.set(workout.exerciseId, existing);
  });

  // Calculate summaries for each exercise
  const exerciseSummaries: ExerciseSummary[] = [];

  exerciseMap.forEach((exerciseWorkouts, exerciseId) => {
    const exerciseName = exerciseWorkouts[0].exerciseName;
    const totalWorkouts = exerciseWorkouts.length;

    // Calculate average weight
    const allSets = exerciseWorkouts.flatMap((w) => w.sets);
    const workingSets = allSets.filter((s) => !s.isWarmup);
    const totalWeight = workingSets.reduce((sum, s) => sum + s.weight, 0);
    const avgWeight = workingSets.length > 0 ? totalWeight / workingSets.length : 0;
    const weightUnit = workingSets[0]?.weightUnit || 'kg';

    // Sort workouts by date
    const sortedWorkouts = [...exerciseWorkouts].sort((a, b) => a.completedAt - b.completedAt);
    const lastWorkout = sortedWorkouts[sortedWorkouts.length - 1].completedAt;

    // Calculate trend
    const trend = calculateTrend(sortedWorkouts);

    exerciseSummaries.push({
      exerciseId,
      exerciseName,
      totalWorkouts,
      avgWeight: Math.round(avgWeight * 10) / 10, // Round to 1 decimal
      weightUnit,
      lastWorkout,
      trend,
    });
  });

  return {
    exerciseSummaries: exerciseSummaries.sort((a, b) => b.totalWorkouts - a.totalWorkouts),
    totalWorkouts: workouts.length,
    dateRange: {
      start: startDate,
      end: now,
    },
    uniqueExercises: exerciseMap.size,
  };
}

// ============================================
// TREND CALCULATION
// ============================================

function calculateTrend(
  workouts: WorkoutLog[]
): 'increasing' | 'plateauing' | 'decreasing' {
  if (workouts.length < 3) {
    return 'plateauing'; // Not enough data
  }

  // Sort by date
  const sorted = [...workouts].sort((a, b) => a.completedAt - b.completedAt);

  // Split into first half and second half
  const midpoint = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, midpoint);
  const secondHalf = sorted.slice(midpoint);

  // Calculate average weight for each half (excluding warmup sets)
  const getAvgWeight = (logs: WorkoutLog[]) => {
    const workingSets = logs.flatMap((w) => w.sets).filter((s) => !s.isWarmup);
    if (workingSets.length === 0) return 0;
    return workingSets.reduce((sum, s) => sum + s.weight, 0) / workingSets.length;
  };

  const firstAvg = getAvgWeight(firstHalf);
  const secondAvg = getAvgWeight(secondHalf);

  // Threshold: 5% change
  const threshold = firstAvg * 0.05;

  if (secondAvg > firstAvg + threshold) {
    return 'increasing';
  } else if (secondAvg < firstAvg - threshold) {
    return 'decreasing';
  } else {
    return 'plateauing';
  }
}

// ============================================
// PROGRESSIVE OVERLOAD CALCULATIONS
// ============================================

export function calculateProgressiveOverloadOpportunities(
  exerciseSummaries: ExerciseSummary[]
): ExerciseSummary[] {
  // Find exercises that are plateauing with at least 3 workouts
  return exerciseSummaries.filter(
    (ex) => ex.totalWorkouts >= 3 && ex.trend === 'plateauing'
  );
}

export function calculateSafeIncrease(exercise: ExerciseSummary): number {
  const weight = exercise.avgWeight;
  const unit = exercise.weightUnit;
  const name = exercise.exerciseName.toLowerCase();

  // Equipment-based logic
  if (name.includes('barbell')) {
    return unit === 'kg' ? 2.5 : 5; // 2.5kg or 5lbs
  } else if (name.includes('dumbbell')) {
    return unit === 'kg' ? 1 : 2.5; // 1kg or 2.5lbs
  } else if (name.includes('cable') || name.includes('machine')) {
    return Math.round(weight * 0.05 * 2) / 2; // 5% increase, rounded to nearest 0.5
  } else {
    // Bodyweight - recommend rep increase instead
    return 0;
  }
}

// ============================================
// ANALYSIS ORCHESTRATION
// ============================================

export async function triggerAnalysis(
  userId: string,
  manual: boolean
): Promise<string> {
  const analysisId = `analysis_${Date.now()}`;
  const analysisRef = doc(db, COLLECTIONS.AI_ANALYSIS(userId), analysisId);

  try {
    // Create pending analysis document
    const pendingAnalysis: AIAnalysis = {
      id: analysisId,
      triggeredBy: manual ? 'manual' : 'automatic',
      status: 'pending',
      prompt: '',
      response: '',
      aggregatedData: {
        exerciseSummaries: [],
        totalWorkouts: 0,
        dateRange: { start: 0, end: 0 },
        uniqueExercises: 0,
      },
      tips: [],
      createdAt: Date.now(),
    };

    await setDoc(analysisRef, pendingAnalysis);

    // Update status to processing
    await setDoc(
      analysisRef,
      {
        status: 'processing',
      },
      { merge: true }
    );

    // Aggregate workout data
    const aggregatedData = await aggregateWorkoutData(userId);

    // Generate tips using Gemini
    const tipPartials = await generateTips(aggregatedData);

    // Save tips to Firestore and collect IDs
    const tipIds: string[] = [];

    for (const tipPartial of tipPartials) {
      const tipId = `tip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const tipRef = doc(db, COLLECTIONS.AI_TIPS(userId), tipId);

      // Build tip object, excluding undefined fields
      const tip: any = {
        id: tipId,
        type: tipPartial.type!,
        title: tipPartial.title!,
        summary: tipPartial.summary!,
        detailedAnalysis: tipPartial.detailedAnalysis!,
        confidence: tipPartial.confidence!,
        priority: tipPartial.priority!,
        isRead: tipPartial.isRead!,
        isDismissed: tipPartial.isDismissed!,
        createdAt: tipPartial.createdAt!,
        expiresAt: tipPartial.expiresAt!,
        metadata: {
          analysisId,
          dataPoints: aggregatedData.totalWorkouts,
          dateRange: aggregatedData.dateRange,
        },
      };

      // Only add optional fields if they have values
      if (tipPartial.exerciseId) {
        tip.exerciseId = tipPartial.exerciseId;
      }
      if (tipPartial.exerciseName) {
        tip.exerciseName = tipPartial.exerciseName;
      }

      await setDoc(tipRef, tip);
      tipIds.push(tipId);

      // Small delay to ensure unique timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    // Update analysis with completion
    const completedAnalysis: Partial<AIAnalysis> = {
      status: 'completed',
      aggregatedData,
      tips: tipIds,
      processedAt: Date.now(),
    };

    await setDoc(analysisRef, completedAnalysis, { merge: true });

    return analysisId;
  } catch (error) {
    // Update analysis with error
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    await setDoc(
      analysisRef,
      {
        status: 'failed',
        error: errorMessage,
        processedAt: Date.now(),
      },
      { merge: true }
    );

    throw error;
  }
}

// ============================================
// ANALYSIS STATUS
// ============================================

export async function getAnalysisStatus(
  userId: string,
  analysisId: string
): Promise<AIAnalysis | null> {
  const analysisRef = doc(db, COLLECTIONS.AI_ANALYSIS(userId), analysisId);
  const analysisSnap = await getDoc(analysisRef);

  if (analysisSnap.exists()) {
    return analysisSnap.data() as AIAnalysis;
  }

  return null;
}

// ============================================
// RECENT ANALYSES
// ============================================

export async function getRecentAnalyses(
  userId: string,
  limitCount = 10
): Promise<AIAnalysis[]> {
  const q = query(
    collection(db, COLLECTIONS.AI_ANALYSIS(userId)),
    orderBy('createdAt', 'desc')
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs
    .map((doc) => doc.data() as AIAnalysis)
    .slice(0, limitCount);
}
