/**
 * Custom Exercises - User-created exercises stored locally
 */

export interface CustomExercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  otherMuscles: string[];
  exerciseType: string; // 'strength' | 'cardio' | 'flexibility' | 'other'
  imageUrl?: string; // Base64 or local URL
  createdAt: number;
  isCustom: true; // Flag to distinguish from Firestore exercises
}

const STORAGE_KEY = 'custom_exercises';

// Get all custom exercises from local storage
export function getCustomExercises(): CustomExercise[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return JSON.parse(stored) as CustomExercise[];
  } catch (error) {
    console.error('Error loading custom exercises:', error);
    return [];
  }
}

// Save a new custom exercise
export function saveCustomExercise(exercise: Omit<CustomExercise, 'id' | 'createdAt' | 'isCustom'>): CustomExercise {
  const customExercise: CustomExercise = {
    ...exercise,
    id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    createdAt: Date.now(),
    isCustom: true,
  };

  const exercises = getCustomExercises();
  exercises.push(customExercise);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exercises));

  return customExercise;
}

// Update an existing custom exercise
export function updateCustomExercise(id: string, updates: Partial<Omit<CustomExercise, 'id' | 'createdAt' | 'isCustom'>>): boolean {
  const exercises = getCustomExercises();
  const index = exercises.findIndex(e => e.id === id);

  if (index === -1) return false;

  exercises[index] = {
    ...exercises[index],
    ...updates,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(exercises));
  return true;
}

// Delete a custom exercise
export function deleteCustomExercise(id: string): boolean {
  const exercises = getCustomExercises();
  const filtered = exercises.filter(e => e.id !== id);

  if (filtered.length === exercises.length) return false;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return true;
}

// Get a single custom exercise by ID
export function getCustomExercise(id: string): CustomExercise | null {
  const exercises = getCustomExercises();
  return exercises.find(e => e.id === id) || null;
}

// Available muscle groups
export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Legs',
  'Core',
  'Cardio',
  'Full Body',
  'Other',
];

// Available equipment types
export const EQUIPMENT_TYPES = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'Band',
  'EZ Bar',
  'Plate',
  'Medicine Ball',
  'Suspension',
  'Landmine',
  'Other',
];

// Exercise types
export const EXERCISE_TYPES = [
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'flexibility', label: 'Flexibility' },
  { value: 'other', label: 'Other' },
];
