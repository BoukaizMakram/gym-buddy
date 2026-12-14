import { WorkoutLog } from './firestore-schema';
import { ExerciseDataPoint } from '../components/ExerciseProgressGraph';

// Convert weight between kg and lbs
const convertWeight = (weight: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs'): number => {
  if (fromUnit === toUnit) return weight;
  if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
  return weight / 2.20462;
};

/**
 * Converts workout logs into daily data points for graphing
 * Groups all workouts from the same day into a single data point
 * @param workouts - The workout logs to convert
 * @param targetUnit - The user's preferred weight unit to display
 */
export function createDailyDataPoints(workouts: WorkoutLog[], targetUnit: 'kg' | 'lbs' = 'kg'): ExerciseDataPoint[] {
  // Sort by date ascending for the graph
  const sorted = [...workouts].sort((a, b) => a.completedAt - b.completedAt);

  // Group workouts by day
  const dayMap = new Map<string, { totalWeight: number; totalSets: number; displayDate: string }>();

  sorted.forEach(workout => {
    const date = new Date(workout.completedAt);
    const dayKey = date.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const displayDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    // Get working sets only (exclude warmup sets)
    const workingSets = workout.sets.filter(s => !(s as any).isWarmup);
    const setsToUse = workingSets.length > 0 ? workingSets : workout.sets;

    // Sum up weights from all sets (will average later)
    const totalWeight = setsToUse.reduce((sum, s) => {
      const storedUnit = s.weightUnit || 'kg';
      return sum + convertWeight(s.weight, storedUnit, targetUnit);
    }, 0);

    const existing = dayMap.get(dayKey);
    if (existing) {
      existing.totalWeight += totalWeight;
      existing.totalSets += setsToUse.length;
    } else {
      dayMap.set(dayKey, {
        totalWeight,
        totalSets: setsToUse.length,
        displayDate,
      });
    }
  });

  // Convert to data points - one per day with average weight
  const dataPoints: ExerciseDataPoint[] = Array.from(dayMap.entries()).map(([dayKey, data]) => ({
    date: dayKey,
    displayDate: data.displayDate,
    avgWeight: Math.round(data.totalWeight / data.totalSets),
    sets: data.totalSets,
    weightUnit: targetUnit,
  }));

  return dataPoints;
}

/**
 * Groups workout logs by week and aggregates data
 * @param workouts - The workout logs to convert
 * @param targetUnit - The user's preferred weight unit to display
 */
export function createWeeklyDataPoints(workouts: WorkoutLog[], targetUnit: 'kg' | 'lbs' = 'kg'): ExerciseDataPoint[] {
  // Sort by date ascending for the graph
  const sorted = [...workouts].sort((a, b) => a.completedAt - b.completedAt);

  // Helper function to get week key (year + week number)
  const getWeekKey = (date: Date) => {
    const year = date.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const daysSinceStart = Math.floor((date.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const weekNumber = Math.ceil((daysSinceStart + startOfYear.getDay() + 1) / 7);
    return `${year}-W${weekNumber}`;
  };

  // Helper function to get week display string (e.g., "Jan 15-21")
  const getWeekDisplay = (date: Date) => {
    const dayOfWeek = date.getDay();
    const startOfWeek = new Date(date);
    startOfWeek.setDate(date.getDate() - dayOfWeek);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startMonth = startOfWeek.toLocaleDateString('en-US', { month: 'short' });
    const startDay = startOfWeek.getDate();
    const endDay = endOfWeek.getDate();

    return `${startMonth} ${startDay}-${endDay}`;
  };

  // Group by week to aggregate data points
  const weekMap = new Map<string, { totalWeight: number; totalSets: number; count: number; firstDate: Date }>();

  sorted.forEach(workout => {
    const date = new Date(workout.completedAt);
    const weekKey = getWeekKey(date);

    // Get working sets only (exclude warmup sets)
    const workingSets = workout.sets.filter(s => !(s as any).isWarmup);
    const setsToUse = workingSets.length > 0 ? workingSets : workout.sets;

    // Calculate average weight from working sets only
    const avgWeight = setsToUse.reduce((sum, s) => {
      const storedUnit = s.weightUnit || 'kg';
      return sum + convertWeight(s.weight, storedUnit, targetUnit);
    }, 0) / setsToUse.length;

    const existing = weekMap.get(weekKey);
    if (existing) {
      existing.totalWeight += avgWeight;
      existing.totalSets += setsToUse.length;
      existing.count += 1;
    } else {
      weekMap.set(weekKey, {
        totalWeight: avgWeight,
        totalSets: setsToUse.length,
        count: 1,
        firstDate: date,
      });
    }
  });

  // Convert to data points
  const dataPoints: ExerciseDataPoint[] = Array.from(weekMap.entries()).map(([weekKey, data]) => ({
    date: weekKey,
    displayDate: getWeekDisplay(data.firstDate),
    avgWeight: Math.round(data.totalWeight / data.count),
    sets: Math.round(data.totalSets / data.count),
    weightUnit: targetUnit,
  }));

  return dataPoints;
}

/**
 * Groups workout logs by month and aggregates data
 * @param workouts - The workout logs to convert
 * @param targetUnit - The user's preferred weight unit to display
 */
export function createMonthlyDataPoints(workouts: WorkoutLog[], targetUnit: 'kg' | 'lbs' = 'kg'): ExerciseDataPoint[] {
  // Sort by date ascending for the graph
  const sorted = [...workouts].sort((a, b) => a.completedAt - b.completedAt);

  // Group by month to aggregate data points
  const monthMap = new Map<string, { totalWeight: number; totalSets: number; count: number }>();

  sorted.forEach(workout => {
    const date = new Date(workout.completedAt);
    const monthKey = date.toLocaleDateString('en-US', { month: 'short' });

    // Get working sets only (exclude warmup sets)
    const workingSets = workout.sets.filter(s => !(s as any).isWarmup);
    const setsToUse = workingSets.length > 0 ? workingSets : workout.sets;

    // Calculate average weight from working sets only
    const avgWeight = setsToUse.reduce((sum, s) => {
      const storedUnit = s.weightUnit || 'kg';
      return sum + convertWeight(s.weight, storedUnit, targetUnit);
    }, 0) / setsToUse.length;

    const existing = monthMap.get(monthKey);
    if (existing) {
      existing.totalWeight += avgWeight;
      existing.totalSets += setsToUse.length;
      existing.count += 1;
    } else {
      monthMap.set(monthKey, {
        totalWeight: avgWeight,
        totalSets: setsToUse.length,
        count: 1,
      });
    }
  });

  // Convert to data points
  const dataPoints: ExerciseDataPoint[] = Array.from(monthMap.entries()).map(([month, data]) => ({
    date: month,
    displayDate: month,
    avgWeight: Math.round(data.totalWeight / data.count),
    sets: Math.round(data.totalSets / data.count),
    weightUnit: targetUnit,
  }));

  return dataPoints;
}
