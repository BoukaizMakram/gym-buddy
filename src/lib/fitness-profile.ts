import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { UserFitnessProfile } from './firestore-schema';

const SETTINGS_COLLECTION = 'settings';
const FITNESS_PROFILE_DOC = 'fitnessProfile';

/**
 * Get the fitness profile document path for a user
 */
function getFitnessProfileRef(userId: string) {
  return doc(db, 'users', userId, SETTINGS_COLLECTION, FITNESS_PROFILE_DOC);
}

/**
 * Save or update a user's fitness profile
 */
export async function saveFitnessProfile(
  userId: string,
  profile: UserFitnessProfile
): Promise<void> {
  const docRef = getFitnessProfileRef(userId);
  await setDoc(docRef, {
    ...profile,
    onboardingCompletedAt: profile.onboardingCompletedAt || Date.now(),
  });
}

/**
 * Get a user's fitness profile
 * Returns null if no profile exists
 */
export async function getFitnessProfile(
  userId: string
): Promise<UserFitnessProfile | null> {
  const docRef = getFitnessProfileRef(userId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return docSnap.data() as UserFitnessProfile;
  }

  return null;
}

/**
 * Check if a user has completed the fitness onboarding
 */
export async function hasCompletedFitnessOnboarding(
  userId: string
): Promise<boolean> {
  const profile = await getFitnessProfile(userId);
  return profile !== null && profile.onboardingCompletedAt !== undefined;
}

/**
 * Update specific fields of the fitness profile
 */
export async function updateFitnessProfile(
  userId: string,
  updates: Partial<UserFitnessProfile>
): Promise<void> {
  const docRef = getFitnessProfileRef(userId);
  const existing = await getFitnessProfile(userId);

  if (existing) {
    await setDoc(docRef, {
      ...existing,
      ...updates,
    });
  } else {
    throw new Error('Fitness profile does not exist. Use saveFitnessProfile to create one.');
  }
}

/**
 * Default fitness profile values for initialization
 */
export const DEFAULT_FITNESS_PROFILE: Omit<UserFitnessProfile, 'onboardingCompletedAt'> = {
  weight: 70,
  weightUnit: 'kg',
  height: 170,
  heightUnit: 'cm',
  gender: 'prefer_not_to_say',
  primaryGoal: 'build_muscle',
  experienceLevel: 'beginner',
  workoutFrequency: 3,
  wantsAIPlan: true,
};
