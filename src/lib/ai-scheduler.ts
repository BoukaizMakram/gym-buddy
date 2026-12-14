import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { triggerAnalysis } from './ai-analysis';
import { cleanupExpiredTips } from './ai-tips';
import { AISchedule, COLLECTIONS } from './firestore-schema';

// ============================================
// CONSTANTS
// ============================================

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
const LOCAL_STORAGE_KEY = 'lastAIAnalysis';

// ============================================
// GET LAST ANALYSIS TIME
// ============================================

export async function getLastAnalysisTime(userId: string): Promise<number | null> {
  // Try localStorage first (faster, works offline)
  const localLastRun = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (localLastRun) {
    return parseInt(localLastRun, 10);
  }

  // Fallback to Firestore
  try {
    const scheduleRef = doc(db, COLLECTIONS.AI_SETTINGS(userId), 'aiSchedule');
    const scheduleSnap = await getDoc(scheduleRef);

    if (scheduleSnap.exists()) {
      const schedule = scheduleSnap.data() as AISchedule;
      // Store in localStorage for next time
      localStorage.setItem(LOCAL_STORAGE_KEY, schedule.lastRun.toString());
      return schedule.lastRun;
    }
  } catch (error) {
    console.error('Failed to get last analysis time from Firestore:', error);
  }

  return null;
}

// ============================================
// SHOULD RUN ANALYSIS
// ============================================

export function shouldRunAnalysis(lastRun: number | null): boolean {
  if (!lastRun) {
    // Never run before
    return true;
  }

  const now = Date.now();
  const timeSinceLastRun = now - lastRun;

  return timeSinceLastRun > TWENTY_FOUR_HOURS;
}

// ============================================
// SCHEDULE NEXT ANALYSIS
// ============================================

export async function scheduleNextAnalysis(userId: string): Promise<void> {
  const now = Date.now();
  const nextRun = now + TWENTY_FOUR_HOURS;

  // Store in localStorage
  localStorage.setItem(LOCAL_STORAGE_KEY, now.toString());

  // Store in Firestore for cross-device sync
  try {
    const scheduleRef = doc(db, COLLECTIONS.AI_SETTINGS(userId), 'aiSchedule');
    const schedule: AISchedule = {
      lastRun: now,
      nextRun,
    };
    await setDoc(scheduleRef, schedule);
  } catch (error) {
    console.error('Failed to save schedule to Firestore:', error);
    // Don't throw - localStorage is enough for basic functionality
  }
}

// ============================================
// CHECK AND RUN SCHEDULED ANALYSIS
// ============================================

export async function checkAndRunScheduledAnalysis(userId: string): Promise<void> {
  try {
    // Cleanup expired tips first
    await cleanupExpiredTips(userId);

    // Check if analysis should run
    const lastRun = await getLastAnalysisTime(userId);

    if (shouldRunAnalysis(lastRun)) {
      console.log('Running scheduled AI analysis...');

      // Trigger analysis (automatic = false for manual parameter)
      await triggerAnalysis(userId, false);

      // Update schedule
      await scheduleNextAnalysis(userId);

      console.log('Scheduled AI analysis completed successfully');
    } else {
      console.log('Scheduled AI analysis not needed yet');
    }
  } catch (error) {
    console.error('Error during scheduled analysis:', error);
    // Don't throw - we don't want to break app startup
  }
}

// ============================================
// FORCE RUN ANALYSIS (MANUAL TRIGGER)
// ============================================

export async function forceRunAnalysis(userId: string): Promise<string> {
  // Trigger analysis (manual = true)
  const analysisId = await triggerAnalysis(userId, true);

  // Update schedule to prevent automatic run for another 24 hours
  await scheduleNextAnalysis(userId);

  return analysisId;
}

// ============================================
// RESET SCHEDULE (FOR TESTING)
// ============================================

export function resetSchedule(): void {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
}
