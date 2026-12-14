import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { COLLECTIONS } from './firestore-schema';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { scheduleWorkoutReminders, initNotifications } from './notifications';

// User preferences interface
export interface UserPreferences {
  // Appearance
  darkMode: boolean;
  // Units
  weightUnit: 'kg' | 'lbs';

  // Workout settings
  defaultRestTimer: number; // in seconds
  restTimerSound: boolean;
  restTimerVibration: boolean;

  // Haptic feedback for actions
  hapticFeedback: boolean;

  // Notifications
  workoutReminders: boolean;
  reminderTime: string; // HH:mm format
  reminderDays: string[]; // ['monday', 'tuesday', ...]

  // Language
  language: 'en' | 'es' | 'fr' | 'de';
  showWorkoutsInFeed: boolean;
}

const defaultPreferences: UserPreferences = {
  darkMode: false,
  weightUnit: 'kg',
  defaultRestTimer: 90,
  restTimerSound: true,
  restTimerVibration: true,
  hapticFeedback: true,
  workoutReminders: false,
  reminderTime: '09:00',
  reminderDays: ['monday', 'wednesday', 'friday'],
  language: 'en',
  showWorkoutsInFeed: true,
};

interface PreferencesContextType {
  preferences: UserPreferences;
  updatePreference: <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
  loading: boolean;
  vibrate: (pattern?: number | number[]) => void;
  hapticImpact: (style?: 'light' | 'medium' | 'heavy') => void;
  hapticNotification: (type?: 'success' | 'warning' | 'error') => void;
  hapticSelection: () => void;
}

const PreferencesContext = createContext<PreferencesContextType | null>(null);

// Local storage key for offline support
const LOCAL_STORAGE_KEY = 'replap_preferences';

export const PreferencesProvider = ({ children }: { children: ReactNode }) => {
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);
  const [loading, setLoading] = useState(true);

  // Load preferences on mount and auth change
  useEffect(() => {
    // First load from local storage for instant UI
    const savedPrefs = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedPrefs) {
      try {
        const parsed = JSON.parse(savedPrefs);
        setPreferences({ ...defaultPreferences, ...parsed });
        applyDarkMode(parsed.darkMode ?? false);
      } catch (e) {
        console.error('Error parsing local preferences:', e);
      }
    }

    // Then sync with Firestore if user is logged in
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        await loadFromFirestore(user.uid);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loadFromFirestore = async (userId: string) => {
    try {
      const docRef = doc(db, COLLECTIONS.USERS, userId, 'settings', 'preferences');
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const firestorePrefs = docSnap.data() as Partial<UserPreferences>;
        const merged = { ...defaultPreferences, ...firestorePrefs };
        setPreferences(merged);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
        applyDarkMode(merged.darkMode);

        // Initialize workout reminders based on saved preferences
        if (merged.workoutReminders) {
          initNotifications().then(() => {
            scheduleWorkoutReminders(
              merged.workoutReminders,
              merged.reminderTime,
              merged.reminderDays
            );
          });
        }
      }
    } catch (error) {
      console.error('Error loading preferences from Firestore:', error);
    }
  };

  const saveToFirestore = async (prefs: UserPreferences) => {
    const userId = auth.currentUser?.uid;
    if (!userId) return;

    try {
      const docRef = doc(db, COLLECTIONS.USERS, userId, 'settings', 'preferences');
      await setDoc(docRef, prefs, { merge: true });
    } catch (error) {
      console.error('Error saving preferences to Firestore:', error);
    }
  };

  const applyDarkMode = (isDark: boolean) => {
    if (isDark) {
      document.documentElement.classList.add('dark-mode');
      document.body.classList.add('dark-mode');
    } else {
      document.documentElement.classList.remove('dark-mode');
      document.body.classList.remove('dark-mode');
    }
  };

  const updatePreference = async <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    const newPrefs = { ...preferences, [key]: value };
    setPreferences(newPrefs);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newPrefs));

    if (key === 'darkMode') {
      applyDarkMode(value as boolean);
    }

    // Update workout reminders when relevant preferences change
    if (key === 'workoutReminders' || key === 'reminderTime' || key === 'reminderDays') {
      scheduleWorkoutReminders(
        newPrefs.workoutReminders,
        newPrefs.reminderTime,
        newPrefs.reminderDays
      );
    }

    await saveToFirestore(newPrefs);
  };

  const updatePreferences = async (updates: Partial<UserPreferences>) => {
    const newPrefs = { ...preferences, ...updates };
    setPreferences(newPrefs);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newPrefs));

    if ('darkMode' in updates) {
      applyDarkMode(updates.darkMode!);
    }

    // Update workout reminders when relevant preferences change
    if ('workoutReminders' in updates || 'reminderTime' in updates || 'reminderDays' in updates) {
      scheduleWorkoutReminders(
        newPrefs.workoutReminders,
        newPrefs.reminderTime,
        newPrefs.reminderDays
      );
    }

    await saveToFirestore(newPrefs);
  };

  // Vibration function that respects user preferences (fallback)
  const vibrate = (pattern: number | number[] = 50) => {
    if (preferences.hapticFeedback && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        console.log('Vibration not supported');
      }
    }
  };

  // Haptic impact feedback - for button taps, UI interactions
  const hapticImpact = async (style: 'light' | 'medium' | 'heavy' = 'medium') => {
    if (!preferences.hapticFeedback) return;
    try {
      const impactStyle = {
        light: ImpactStyle.Light,
        medium: ImpactStyle.Medium,
        heavy: ImpactStyle.Heavy,
      }[style];
      await Haptics.impact({ style: impactStyle });
    } catch (e) {
      // Fallback to navigator.vibrate for web
      vibrate(style === 'light' ? 25 : style === 'medium' ? 50 : 75);
    }
  };

  // Haptic notification feedback - for success/warning/error states
  const hapticNotification = async (type: 'success' | 'warning' | 'error' = 'success') => {
    if (!preferences.hapticFeedback) return;
    try {
      const notificationType = {
        success: NotificationType.Success,
        warning: NotificationType.Warning,
        error: NotificationType.Error,
      }[type];
      await Haptics.notification({ type: notificationType });
    } catch (e) {
      // Fallback to navigator.vibrate for web
      vibrate(type === 'success' ? [50, 50, 50] : type === 'warning' ? [100, 50, 100] : [150, 100, 150]);
    }
  };

  // Haptic selection feedback - for selections, toggles
  const hapticSelection = async () => {
    if (!preferences.hapticFeedback) return;
    try {
      await Haptics.selectionStart();
      await Haptics.selectionEnd();
    } catch (e) {
      // Fallback to navigator.vibrate for web
      vibrate(15);
    }
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        updatePreference,
        updatePreferences,
        loading,
        vibrate,
        hapticImpact,
        hapticNotification,
        hapticSelection,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return context;
};
