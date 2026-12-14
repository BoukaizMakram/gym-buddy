import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit,
  QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';
import { Exercise, COLLECTIONS } from './firestore-schema';

// In-memory cache for exercises (they rarely change)
let exerciseCache: Exercise[] | null = null;

// Fetch all exercises (with caching)
export async function getExercises(forceRefresh = false): Promise<Exercise[]> {
  if (exerciseCache && !forceRefresh) {
    return exerciseCache;
  }

  const querySnapshot = await getDocs(collection(db, COLLECTIONS.EXERCISES));
  const exercises = querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Exercise[];

  exerciseCache = exercises;
  return exercises;
}

// Fetch single exercise by ID
export async function getExercise(exerciseId: string): Promise<Exercise | null> {
  // Check cache first
  if (exerciseCache) {
    const cached = exerciseCache.find((e) => e.id === exerciseId);
    if (cached) return cached;
  }

  const docRef = doc(db, COLLECTIONS.EXERCISES, exerciseId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as Exercise;
  }
  return null;
}

// Fetch exercises by muscle group
export async function getExercisesByMuscleGroup(
  muscleGroup: string
): Promise<Exercise[]> {
  // Use cache if available
  if (exerciseCache) {
    return exerciseCache.filter((e) => e.muscleGroup === muscleGroup);
  }

  const q = query(
    collection(db, COLLECTIONS.EXERCISES),
    where('muscleGroup', '==', muscleGroup)
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Exercise[];
}

// Fetch exercises by equipment
export async function getExercisesByEquipment(
  equipment: string
): Promise<Exercise[]> {
  if (exerciseCache) {
    return exerciseCache.filter((e) => e.equipment === equipment);
  }

  const q = query(
    collection(db, COLLECTIONS.EXERCISES),
    where('equipment', '==', equipment)
  );

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Exercise[];
}

// Search exercises by name (client-side for simplicity)
export async function searchExercises(searchTerm: string): Promise<Exercise[]> {
  const exercises = await getExercises();
  const term = searchTerm.toLowerCase();

  return exercises.filter(
    (e) =>
      e.name.toLowerCase().includes(term) ||
      e.muscleGroup.toLowerCase().includes(term)
  );
}

// Clear cache (call when user logs out or on app refresh)
export function clearExerciseCache(): void {
  exerciseCache = null;
}
