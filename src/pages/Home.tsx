import { IonContent, IonPage, IonRefresher, IonRefresherContent, IonSpinner, IonAlert } from '@ionic/react';
import { RefresherEventDetail } from '@ionic/core';
import { useEffect, useState, useRef } from 'react';
import { useHistory } from 'react-router-dom';
import { auth } from '../lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { getRecentWorkouts, deleteWorkout, updateWorkout } from '../lib/workouts';
import { WorkoutLog } from '../lib/firestore-schema';
import BottomNav from '../components/BottomNav';
import { usePreferences } from '../lib/preferences-context';
import { usePaywall } from '../lib/paywall-context';

// Convert weight between kg and lbs
const convertWeight = (weight: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs'): number => {
  if (fromUnit === toUnit) return weight;
  if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
  return weight / 2.20462;
};

interface TodayWorkout {
  exerciseId: string;
  exerciseName: string;
  setCount: number;
  avgWeight: number;
  weightUnit: string;
  sets: { reps: number; weight: number; weightUnit: string; isWarmup?: boolean }[];
  workoutIds: string[]; // Store IDs of all workouts for this exercise today
}

interface GroupedWorkouts {
  label: string;
  workouts: WorkoutLog[];
}

const Home: React.FC = () => {
  const history = useHistory();
  const { preferences, hapticImpact, hapticSelection } = usePreferences();
  const { isPro, showPaywall } = usePaywall();
  const weightUnit = preferences.weightUnit;
  const [user, setUser] = useState<User | null>(null);
  const [todayWorkouts, setTodayWorkouts] = useState<TodayWorkout[]>([]);
  const [groupedPreviousWorkouts, setGroupedPreviousWorkouts] = useState<GroupedWorkouts[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredTodayWorkouts, setFilteredTodayWorkouts] = useState<TodayWorkout[]>([]);
  const [filteredPreviousWorkouts, setFilteredPreviousWorkouts] = useState<GroupedWorkouts[]>([]);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [workoutToDelete, setWorkoutToDelete] = useState<{ id: string; name: string; isToday?: boolean; exerciseId?: string } | null>(null);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);

  // Multi-select mode state - now tracks individual sets as "workoutId-setIndex"
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedSetIds, setSelectedSetIds] = useState<Set<string>>(new Set());
  const [showDeleteSelectedAlert, setShowDeleteSelectedAlert] = useState(false);

  // Delete progress state
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);
  const [deleteTotal, setDeleteTotal] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        loadWorkouts(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, []);

  // Reload workouts when weight unit preference changes
  useEffect(() => {
    if (user) {
      loadWorkouts(user.uid);
    }
  }, [weightUnit]);

  // Filter workouts based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredTodayWorkouts(todayWorkouts);
      setFilteredPreviousWorkouts(groupedPreviousWorkouts);
      return;
    }

    const query = searchQuery.toLowerCase();

    // Filter today's workouts
    const filteredToday = todayWorkouts.filter(workout =>
      workout.exerciseName.toLowerCase().includes(query)
    );

    // Filter previous workouts
    const filteredPrevious = groupedPreviousWorkouts
      .map(group => ({
        ...group,
        workouts: group.workouts.filter(workout =>
          workout.exerciseName.toLowerCase().includes(query)
        ),
      }))
      .filter(group => group.workouts.length > 0);

    setFilteredTodayWorkouts(filteredToday);
    setFilteredPreviousWorkouts(filteredPrevious);
  }, [searchQuery, todayWorkouts, groupedPreviousWorkouts]);

  const getDateLabel = (timestamp: number): string => {
    const now = new Date();
    const date = new Date(timestamp);

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    const oneWeekAgo = todayStart - 7 * 24 * 60 * 60 * 1000;

    if (timestamp >= yesterdayStart && timestamp < todayStart) {
      return 'Yesterday';
    } else if (timestamp >= oneWeekAgo) {
      return date.toLocaleDateString('en-US', { weekday: 'long' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    }
  };

  const loadWorkouts = async (userId: string) => {
    setLoading(true);
    try {
      const workouts = await getRecentWorkouts(userId, 100);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

      const today: WorkoutLog[] = [];
      const previous: WorkoutLog[] = [];

      workouts.forEach(workout => {
        if (workout.completedAt >= todayStart) {
          today.push(workout);
        } else {
          previous.push(workout);
        }
      });

      // Group today's workouts by exercise - collect all sets, converting to user's preferred unit
      const exerciseMap = new Map<string, TodayWorkout>();
      today.forEach(workout => {
        const existing = exerciseMap.get(workout.exerciseId);
        const workoutSets = workout.sets.map(s => {
          const storedUnit = s.weightUnit || 'kg';
          const convertedWeight = convertWeight(s.weight, storedUnit, weightUnit);
          return {
            reps: s.reps,
            weight: Math.round(convertedWeight * 10) / 10,
            weightUnit: weightUnit,
            isWarmup: (s as any).isWarmup || false,
          };
        });

        if (existing) {
          existing.sets.push(...workoutSets);
          existing.setCount = existing.sets.length;
          existing.workoutIds.push(workout.id);
          const totalWeight = existing.sets.reduce((sum, s) => sum + s.weight, 0);
          existing.avgWeight = totalWeight / existing.sets.length;
        } else {
          const avgWeight = workoutSets.reduce((sum, s) => sum + s.weight, 0) / workoutSets.length;
          exerciseMap.set(workout.exerciseId, {
            exerciseId: workout.exerciseId,
            exerciseName: workout.exerciseName,
            setCount: workout.sets.length,
            avgWeight,
            weightUnit: weightUnit,
            sets: workoutSets,
            workoutIds: [workout.id],
          });
        }
      });

      // Group previous workouts by date label
      const groupedMap = new Map<string, WorkoutLog[]>();
      previous.forEach(workout => {
        const label = getDateLabel(workout.completedAt);
        const existing = groupedMap.get(label) || [];
        existing.push(workout);
        groupedMap.set(label, existing);
      });

      // Convert to array maintaining order
      const grouped: GroupedWorkouts[] = Array.from(groupedMap.entries()).map(([label, workouts]) => ({
        label,
        workouts,
      }));

      setTodayWorkouts(Array.from(exerciseMap.values()));
      setGroupedPreviousWorkouts(grouped);
    } catch (error) {
      console.error('Error loading workouts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExerciseExpand = (exerciseId: string) => {
    if (isSelectMode) return; // Don't expand in select mode
    if (expandedExercise === exerciseId) {
      setExpandedExercise(null);
      return;
    }
    setExpandedExercise(exerciseId);
  };

  const handleAddExercise = () => {
    history.push('/add-exercise');
  };

  const handleProfileClick = () => {
    history.push('/profile');
  };

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    const user = auth.currentUser;
    if (user) {
      await loadWorkouts(user.uid);
    }
    event.detail.complete();
  };

  // Long press handlers for today's workouts - uses exerciseId as key
  const handleLongPressStartToday = (exerciseId: string, setCount: number) => {
    longPressTimer.current = setTimeout(() => {
      hapticImpact('medium');
      setIsSelectMode(true);
      // Select all sets using exerciseId-setIndex format
      const setIds = new Set<string>();
      for (let i = 0; i < setCount; i++) {
        setIds.add(`${exerciseId}-${i}`);
      }
      setSelectedSetIds(setIds);
      setExpandedExercise(null);
    }, 500);
  };

  // Long press for previous workouts - uses workoutId as key
  const handleLongPressStartPrevious = (workoutId: string, setCount: number) => {
    longPressTimer.current = setTimeout(() => {
      hapticImpact('medium');
      setIsSelectMode(true);
      const setIds = new Set<string>();
      for (let i = 0; i < setCount; i++) {
        setIds.add(`${workoutId}-${i}`);
      }
      setSelectedSetIds(setIds);
      setExpandedExercise(null);
    }, 500);
  };

  const handleLongPressEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  // Toggle selection of an individual set
  const toggleSetSelection = (workoutId: string, setIndex: number) => {
    if (!isSelectMode) return;
    hapticSelection();
    const setKey = `${workoutId}-${setIndex}`;
    setSelectedSetIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(setKey)) {
        newSet.delete(setKey);
      } else {
        newSet.add(setKey);
      }
      return newSet;
    });
  };

  // Toggle selection of all sets in a workout (for today's grouped workouts)
  const toggleTodayExerciseSelection = (workout: TodayWorkout) => {
    if (!isSelectMode) return;
    hapticSelection();

    // Use exerciseId-setIndex format for today's workouts
    const setKeys = workout.sets.map((_, idx) => `${workout.exerciseId}-${idx}`);
    const allSelected = setKeys.every(key => selectedSetIds.has(key));

    setSelectedSetIds(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        setKeys.forEach(key => newSet.delete(key));
      } else {
        setKeys.forEach(key => newSet.add(key));
      }
      return newSet;
    });
  };

  // Toggle selection of all sets in a previous workout
  const togglePreviousWorkoutSelection = (workout: WorkoutLog) => {
    if (!isSelectMode) return;
    hapticSelection();

    const setKeys = workout.sets.map((_, idx) => `${workout.id}-${idx}`);
    const allSelected = setKeys.every(key => selectedSetIds.has(key));

    setSelectedSetIds(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        setKeys.forEach(key => newSet.delete(key));
      } else {
        setKeys.forEach(key => newSet.add(key));
      }
      return newSet;
    });
  };

  // Cancel select mode
  const cancelSelectMode = () => {
    setIsSelectMode(false);
    setSelectedSetIds(new Set());
  };

  // Select all sets
  const selectAll = () => {
    hapticSelection();
    const allSetIds = new Set<string>();

    // Add today's sets (using exerciseId)
    filteredTodayWorkouts.forEach(w => {
      w.sets.forEach((_, idx) => allSetIds.add(`${w.exerciseId}-${idx}`));
    });

    // Add previous workout sets (using workout.id)
    filteredPreviousWorkouts.forEach(group => {
      group.workouts.forEach(w => {
        w.sets.forEach((_, idx) => allSetIds.add(`${w.id}-${idx}`));
      });
    });

    setSelectedSetIds(allSetIds);
  };

  // Select all sets of today
  const selectAllToday = () => {
    hapticSelection();
    setSelectedSetIds(prev => {
      const newSet = new Set(prev);
      filteredTodayWorkouts.forEach(w => {
        w.sets.forEach((_, idx) => newSet.add(`${w.exerciseId}-${idx}`));
      });
      return newSet;
    });
  };

  // Select all sets of a specific day
  const selectAllOfDay = (label: string) => {
    hapticSelection();
    const group = filteredPreviousWorkouts.find(g => g.label === label);
    if (!group) return;

    setSelectedSetIds(prev => {
      const newSet = new Set(prev);
      group.workouts.forEach(w => {
        w.sets.forEach((_, idx) => newSet.add(`${w.id}-${idx}`));
      });
      return newSet;
    });
  };

  // Delete selected sets
  const handleDeleteSelected = async () => {
    if (!user || selectedSetIds.size === 0) return;

    setShowDeleteSelectedAlert(false);
    setIsDeleting(true);

    try {
      // Group selected sets by workout/exercise ID
      const setsByKey = new Map<string, number[]>();
      selectedSetIds.forEach(setId => {
        const lastDashIndex = setId.lastIndexOf('-');
        const key = setId.substring(0, lastDashIndex);
        const setIndex = parseInt(setId.substring(lastDashIndex + 1));
        if (!setsByKey.has(key)) {
          setsByKey.set(key, []);
        }
        setsByKey.get(key)!.push(setIndex);
      });

      const workoutsToDelete: string[] = [];
      const workoutsToUpdate: { id: string; remainingSets: any[] }[] = [];

      // Process today's workouts (keyed by exerciseId)
      for (const todayWorkout of filteredTodayWorkouts) {
        const selectedIndices = setsByKey.get(todayWorkout.exerciseId);
        if (selectedIndices && selectedIndices.length > 0) {
          // For today's grouped workouts, we delete all associated workouts
          // since sets are merged from multiple workouts
          workoutsToDelete.push(...todayWorkout.workoutIds);
        }
      }

      // Process previous workouts (keyed by workout.id)
      for (const group of filteredPreviousWorkouts) {
        for (const workout of group.workouts) {
          const selectedIndices = setsByKey.get(workout.id);
          if (selectedIndices && selectedIndices.length > 0) {
            const remainingSets = workout.sets.filter((_, idx) => !selectedIndices.includes(idx));
            if (remainingSets.length === 0) {
              workoutsToDelete.push(workout.id);
            } else {
              workoutsToUpdate.push({ id: workout.id, remainingSets });
            }
          }
        }
      }

      // Remove duplicates
      const uniqueWorkoutsToDelete = [...new Set(workoutsToDelete)];
      const totalOperations = uniqueWorkoutsToDelete.length + workoutsToUpdate.length;

      setDeleteTotal(totalOperations);
      setDeleteProgress(0);

      let progress = 0;

      // Delete workouts that have all sets selected
      for (const workoutId of uniqueWorkoutsToDelete) {
        await deleteWorkout(user.uid, workoutId);
        progress++;
        setDeleteProgress(progress);
      }

      // Update workouts with remaining sets (partial deletion)
      for (const { id, remainingSets } of workoutsToUpdate) {
        await updateWorkout(user.uid, id, { sets: remainingSets });
        progress++;
        setDeleteProgress(progress);
      }

      cancelSelectMode();
      await loadWorkouts(user.uid);
    } catch (error) {
      console.error('Error deleting sets:', error);
    } finally {
      setIsDeleting(false);
      setDeleteProgress(0);
      setDeleteTotal(0);
    }
  };

  const handleDeleteWorkout = async () => {
    if (!workoutToDelete || !user) return;

    // Handle comma-separated IDs for today's workouts (which may have multiple)
    const ids = workoutToDelete.id.split(',').map(id => id.trim());
    setDeleteTotal(ids.length);
    setDeleteProgress(0);
    setIsDeleting(true);
    setShowDeleteAlert(false);

    try {
      for (let i = 0; i < ids.length; i++) {
        await deleteWorkout(user.uid, ids[i]);
        setDeleteProgress(i + 1);
      }
      setWorkoutToDelete(null);
      setExpandedExercise(null);
      await loadWorkouts(user.uid);
    } catch (error) {
      console.error('Error deleting workout:', error);
    } finally {
      setIsDeleting(false);
      setDeleteProgress(0);
      setDeleteTotal(0);
    }
  };

  const handleDeleteClick = (workoutId: string, workoutName: string, isToday: boolean = false, exerciseId?: string) => {
    setWorkoutToDelete({ id: workoutId, name: workoutName, isToday, exerciseId });
    setShowDeleteAlert(true);
  };

  // Check if a set is selected
  const isSetSelected = (workoutOrExerciseId: string, setIndex: number): boolean => {
    return selectedSetIds.has(`${workoutOrExerciseId}-${setIndex}`);
  };

  // Check if all sets in workout/exercise are selected
  const areAllSetsSelected = (workoutOrExerciseId: string, setCount: number): boolean => {
    for (let i = 0; i < setCount; i++) {
      if (!selectedSetIds.has(`${workoutOrExerciseId}-${i}`)) {
        return false;
      }
    }
    return setCount > 0;
  };

  // Check if some (but not all) sets are selected
  const areSomeSetsSelected = (workoutOrExerciseId: string, setCount: number): boolean => {
    let someSelected = false;
    let allSelected = true;
    for (let i = 0; i < setCount; i++) {
      if (selectedSetIds.has(`${workoutOrExerciseId}-${i}`)) {
        someSelected = true;
      } else {
        allSelected = false;
      }
    }
    return someSelected && !allSelected;
  };

  return (
    <IonPage>
      {/* Fixed Header - Normal or Select Mode */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: 'var(--bg-primary)',
        zIndex: 1000,
        borderBottom: '1px solid transparent',
      }}>
        {isSelectMode ? (
          // Select Mode Header
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            paddingTop: '48px',
          }}>
            <button
              onClick={cancelSelectMode}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 500,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Cancel
            </button>
            <span style={{
              fontSize: '17px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}>
              {selectedSetIds.size} Set{selectedSetIds.size !== 1 ? 's' : ''} Selected
            </span>
            <button
              onClick={selectAll}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 500,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Select All
            </button>
          </div>
        ) : (
          // Normal Header
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            paddingTop: '48px',
          }}>
            {/* Profile Button */}
            <button
              onClick={handleProfileClick}
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-secondary)',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--text-primary)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
              </svg>
            </button>
            <span style={{
              fontSize: '20px',
              fontWeight: 700,
              color: 'var(--text-primary)',
            }}>
              Workouts
            </span>
            {isPro ? (
              <span style={{
                backgroundColor: '#ffd60a',
                color: '#000',
                fontSize: '13px',
                fontWeight: 600,
                padding: '6px 12px',
                borderRadius: '20px',
              }}>
                Pro
              </span>
            ) : (
              <button
                onClick={showPaywall}
                style={{
                  backgroundColor: '#009dff',
                  color: 'white',
                  fontSize: '13px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '20px',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>👑</span> Upgrade
              </button>
            )}
          </div>
        )}
      </div>

      <IonAlert
        isOpen={showDeleteAlert}
        onDidDismiss={() => {
          setShowDeleteAlert(false);
          setWorkoutToDelete(null);
        }}
        header="Delete Workout"
        message={`Are you sure you want to delete "${workoutToDelete?.name}"?`}
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
          },
          {
            text: 'Delete',
            role: 'destructive',
            handler: handleDeleteWorkout,
          },
        ]}
      />

      <IonAlert
        isOpen={showDeleteSelectedAlert}
        onDidDismiss={() => setShowDeleteSelectedAlert(false)}
        header="Delete Selected"
        message={`Are you sure you want to delete ${selectedSetIds.size} set${selectedSetIds.size !== 1 ? 's' : ''}? Workouts with all sets selected will be completely removed.`}
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
          },
          {
            text: 'Delete',
            role: 'destructive',
            handler: handleDeleteSelected,
          },
        ]}
      />

      {/* Delete Progress Overlay */}
      {isDeleting && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '20px',
        }}>
          <div style={{
            backgroundColor: 'var(--bg-primary)',
            borderRadius: '16px',
            padding: '32px 40px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
            minWidth: '280px',
          }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" strokeWidth="2">
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            <span style={{
              fontSize: '17px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}>
              Deleting Workouts...
            </span>
            <span style={{
              fontSize: '15px',
              color: 'var(--text-secondary)',
            }}>
              {deleteProgress} of {deleteTotal}
            </span>
            {/* Progress Bar */}
            <div style={{
              width: '100%',
              height: '8px',
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '4px',
              overflow: 'hidden',
            }}>
              <div style={{
                width: `${(deleteProgress / deleteTotal) * 100}%`,
                height: '100%',
                backgroundColor: '#ff3b30',
                borderRadius: '4px',
                transition: 'width 0.2s ease',
              }} />
            </div>
          </div>
        </div>
      )}

      <IonContent scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        {/* Pull to Refresh */}
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh} style={{ marginTop: '104px' }}>
          <IonRefresherContent
            pullingIcon={undefined}
            refreshingSpinner="circular"
          />
        </IonRefresher>

        {/* Content with top padding for fixed header */}
        <div style={{ paddingTop: '104px', paddingBottom: isSelectMode ? '180px' : '160px' }}>

          {/* Search Bar - Hidden in select mode */}
          {!isSelectMode && (
            <div style={{ padding: '0 20px 16px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  placeholder="Search An Exercise you did previously"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    flex: 1,
                    fontSize: '15px',
                    color: 'var(--text-primary)',
                    backgroundColor: 'transparent',
                    border: 'none',
                    outline: 'none',
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    style={{
                      padding: '4px',
                      backgroundColor: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Today's Workout Section */}
          <div style={{ padding: '0 20px 20px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}>
              <h2 style={{
                fontSize: '18px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                margin: 0,
              }}>
                Today's Workout
              </h2>
              {isSelectMode && filteredTodayWorkouts.length > 0 && (
                <button
                  onClick={selectAllToday}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#009dff',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Select All
                </button>
              )}
            </div>

            {/* Table Header */}
            {!isSelectMode && (
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '0 4px 8px',
              }}>
                <span style={{ fontSize: '13px', color: '#8e8e93' }}>Exercise</span>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', marginRight: '44px' }}>Avg</span>
              </div>
            )}

            {filteredTodayWorkouts.length === 0 ? (
              <div style={{
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
                padding: '24px',
                textAlign: 'center',
              }}>
                <p style={{ fontSize: '15px', color: 'var(--text-secondary)', margin: 0, marginBottom: searchQuery ? 0 : '16px' }}>
                  {searchQuery ? 'No matching exercises found' : 'No exercises yet today'}
                </p>
                {!searchQuery && !isSelectMode && (
                  <button
                    onClick={handleAddExercise}
                    style={{
                      padding: '12px 24px',
                      backgroundColor: '#009dff',
                      color: 'white',
                      fontSize: '15px',
                      fontWeight: 600,
                      border: 'none',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                      <path d="M12 5v14" />
                      <path d="M5 12h14" />
                    </svg>
                    Add Exercise
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {filteredTodayWorkouts.map((workout) => {
                  const allSelected = areAllSetsSelected(workout.exerciseId, workout.sets.length);
                  const someSelected = areSomeSetsSelected(workout.exerciseId, workout.sets.length);
                  return (
                  <div key={workout.exerciseId}>
                    <button
                      onClick={() => isSelectMode ? toggleTodayExerciseSelection(workout) : handleExerciseExpand(workout.exerciseId)}
                      onTouchStart={() => !isSelectMode && handleLongPressStartToday(workout.exerciseId, workout.sets.length)}
                      onTouchEnd={handleLongPressEnd}
                      onMouseDown={() => !isSelectMode && handleLongPressStartToday(workout.exerciseId, workout.sets.length)}
                      onMouseUp={handleLongPressEnd}
                      onMouseLeave={handleLongPressEnd}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        width: '100%',
                        padding: '14px 16px',
                        backgroundColor: (allSelected || someSelected) ? 'rgba(0, 157, 255, 0.1)' : 'var(--bg-secondary)',
                        borderRadius: (isSelectMode || expandedExercise === workout.exerciseId) ? '12px 12px 0 0' : '12px',
                        border: allSelected ? '2px solid #009dff' : '2px solid transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        gap: '12px',
                        touchAction: 'pan-y',
                      }}
                    >
                      {isSelectMode && (
                        <div style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          border: allSelected ? 'none' : '2px solid var(--text-secondary)',
                          backgroundColor: allSelected ? '#009dff' : (someSelected ? 'rgba(0, 157, 255, 0.3)' : 'transparent'),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginRight: '12px',
                        }}>
                          {(allSelected || someSelected) && (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                              {allSelected ? <path d="M20 6L9 17l-5-5" /> : <line x1="6" y1="12" x2="18" y2="12" />}
                            </svg>
                          )}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{
                          fontSize: '15px',
                          fontWeight: 500,
                          color: 'var(--text-primary)',
                        }}>
                          {workout.exerciseName}
                        </span>
                      </div>
                      <span style={{
                        fontSize: '15px',
                        color: 'var(--text-secondary)',
                      }}>
                        {workout.setCount}x{Math.round(workout.avgWeight)}{workout.weightUnit}
                      </span>
                      {!isSelectMode && (
                        <div style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: '#009dff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transform: expandedExercise === workout.exerciseId ? 'rotate(90deg)' : 'none',
                          transition: 'transform 0.2s ease',
                        }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                            <path d="M5 12h14" />
                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        </div>
                      )}
                    </button>

                    {/* Expanded Content - Shows individual sets (always shown in select mode) */}
                    {(isSelectMode || expandedExercise === workout.exerciseId) && (
                      <div style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderRadius: '0 0 12px 12px',
                        padding: '0 16px 16px',
                      }}>
                        {/* Sets List */}
                        <div style={{ marginBottom: isSelectMode ? '0' : '16px' }}>
                          {workout.sets.map((set, idx) => {
                            const setSelected = isSetSelected(workout.exerciseId, idx);
                            return (
                            <div
                              key={idx}
                              onClick={() => isSelectMode && toggleSetSelection(workout.exerciseId, idx)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                padding: '12px 0',
                                borderBottom: idx < workout.sets.length - 1 ? '1px solid #e5e5ea' : 'none',
                                backgroundColor: setSelected ? 'rgba(0, 157, 255, 0.1)' : 'transparent',
                                marginLeft: isSelectMode ? '-16px' : 0,
                                marginRight: isSelectMode ? '-16px' : 0,
                                paddingLeft: isSelectMode ? '16px' : 0,
                                paddingRight: isSelectMode ? '16px' : 0,
                                cursor: isSelectMode ? 'pointer' : 'default',
                              }}
                            >
                              {isSelectMode && (
                                <div
                                  style={{
                                    width: '20px',
                                    height: '20px',
                                    borderRadius: '4px',
                                    border: setSelected ? 'none' : '2px solid var(--text-secondary)',
                                    backgroundColor: setSelected ? '#009dff' : 'transparent',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginRight: '12px',
                                    flexShrink: 0,
                                  }}
                                >
                                  {setSelected && (
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                                      <path d="M20 6L9 17l-5-5" />
                                    </svg>
                                  )}
                                </div>
                              )}
                              <span style={{
                                fontSize: '14px',
                                fontWeight: 600,
                                color: set.isWarmup ? '#009dff' : '#1c1c1e',
                                width: '60px',
                              }}>
                                {set.isWarmup ? 'Warm-up' : `Set ${idx + 1 - workout.sets.filter((s, i) => i < idx && s.isWarmup).length}`}
                              </span>
                              <span style={{
                                flex: 1,
                                fontSize: '15px',
                                color: 'var(--text-primary)',
                                textAlign: 'center',
                              }}>
                                {set.weight} {set.weightUnit}
                              </span>
                              <span style={{
                                fontSize: '15px',
                                color: 'var(--text-primary)',
                                width: '60px',
                                textAlign: 'right',
                              }}>
                                {set.reps} reps
                              </span>
                            </div>
                            );
                          })}
                        </div>

                        {/* Exercise Details Button - Hidden in select mode */}
                        {!isSelectMode && (
                        <button
                          onClick={() => history.push(`/exercise-info/${workout.exerciseId}`)}
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            backgroundColor: 'var(--bg-primary)',
                            border: '2px solid #009dff',
                            borderRadius: '10px',
                            fontSize: '15px',
                            fontWeight: 600,
                            color: '#009dff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                          }}
                        >
                          Exercise Details
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#009dff" strokeWidth="2.5">
                            <path d="M5 12h14" />
                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        </button>
                        )}

                        {/* Delete Button - Hidden in select mode */}
                        {!isSelectMode && (
                        <button
                          onClick={() => handleDeleteClick(workout.workoutIds.join(','), workout.exerciseName, true, workout.exerciseId)}
                          style={{
                            width: '100%',
                            padding: '12px 16px',
                            backgroundColor: 'transparent',
                            border: '2px solid #ff3b30',
                            borderRadius: '10px',
                            fontSize: '15px',
                            fontWeight: 600,
                            color: '#ff3b30',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            marginTop: '8px',
                          }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" strokeWidth="2.5">
                            <path d="M3 6h18" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                          Delete Workout
                        </button>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Previous Sections by Date */}
          <div style={{ padding: '0 20px' }}>
            {filteredPreviousWorkouts.length === 0 ? (
              <>
                <h2 style={{
                  fontSize: '18px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: '12px',
                }}>
                  Yesterday
                </h2>
                <div style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: '12px',
                  padding: '32px 24px',
                  textAlign: 'center',
                }}>
                  <p style={{ fontSize: '15px', color: 'var(--text-secondary)', margin: 0 }}>
                    {searchQuery ? 'No matching exercises found' : 'No Data Yet'}
                  </p>
                </div>
              </>
            ) : (
              filteredPreviousWorkouts.map((group) => (
                <div key={group.label} style={{ marginBottom: '20px' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '12px',
                  }}>
                    <h2 style={{
                      fontSize: '18px',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      margin: 0,
                    }}>
                      {group.label}
                    </h2>
                    {isSelectMode && (
                      <button
                        onClick={() => selectAllOfDay(group.label)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#009dff',
                          fontSize: '14px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        Select All
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {group.workouts.map((workout) => {
                      // Calculate average weight, converting to user's preferred unit
                      const avgWeight = workout.sets.reduce((sum, s) => {
                        const storedUnit = s.weightUnit || 'kg';
                        return sum + convertWeight(s.weight, storedUnit, weightUnit);
                      }, 0) / workout.sets.length;
                      const allSetsSelected = areAllSetsSelected(workout.id, workout.sets.length);
                      const someSetsSelected = areSomeSetsSelected(workout.id, workout.sets.length);
                      return (
                        <div key={workout.id}>
                          <button
                            onClick={() => isSelectMode ? togglePreviousWorkoutSelection(workout) : handleExerciseExpand(workout.id)}
                            onTouchStart={() => !isSelectMode && handleLongPressStartPrevious(workout.id, workout.sets.length)}
                            onTouchEnd={handleLongPressEnd}
                            onMouseDown={() => !isSelectMode && handleLongPressStartPrevious(workout.id, workout.sets.length)}
                            onMouseUp={handleLongPressEnd}
                            onMouseLeave={handleLongPressEnd}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              width: '100%',
                              padding: '14px 16px',
                              backgroundColor: (allSetsSelected || someSetsSelected) ? 'rgba(0, 157, 255, 0.1)' : 'var(--bg-secondary)',
                              borderRadius: (isSelectMode || expandedExercise === workout.id) ? '12px 12px 0 0' : '12px',
                              border: allSetsSelected ? '2px solid #009dff' : '2px solid transparent',
                              cursor: 'pointer',
                              textAlign: 'left',
                              gap: '12px',
                              touchAction: 'pan-y',
                            }}
                          >
                            {isSelectMode && (
                              <div style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '50%',
                                border: allSetsSelected ? 'none' : '2px solid var(--text-secondary)',
                                backgroundColor: allSetsSelected ? '#009dff' : (someSetsSelected ? 'rgba(0, 157, 255, 0.3)' : 'transparent'),
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                marginRight: '12px',
                              }}>
                                {(allSetsSelected || someSetsSelected) && (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                                    {allSetsSelected ? <path d="M20 6L9 17l-5-5" /> : <line x1="6" y1="12" x2="18" y2="12" />}
                                  </svg>
                                )}
                              </div>
                            )}
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span style={{
                                fontSize: '15px',
                                fontWeight: 500,
                                color: 'var(--text-primary)',
                              }}>
                                {workout.exerciseName}
                              </span>
                            </div>
                            <span style={{
                              fontSize: '15px',
                              color: 'var(--text-secondary)',
                            }}>
                              {workout.sets.length}x{Math.round(avgWeight)}{weightUnit}
                            </span>
                            {!isSelectMode && (
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                border: '2px solid #1c1c1e',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transform: expandedExercise === workout.id ? 'rotate(90deg)' : 'none',
                                transition: 'transform 0.2s ease',
                              }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-primary)" strokeWidth="2.5">
                                  <path d="M5 12h14" />
                                  <path d="m12 5 7 7-7 7" />
                                </svg>
                              </div>
                            )}
                          </button>

                          {/* Expanded Content - Shows individual sets (always shown in select mode) */}
                          {(isSelectMode || expandedExercise === workout.id) && (
                            <div style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderRadius: '0 0 12px 12px',
                              padding: '0 16px 16px',
                            }}>
                              {/* Sets List */}
                              <div style={{ marginBottom: isSelectMode ? '0' : '16px' }}>
                                {workout.sets.map((set, idx) => {
                                  const isWarmup = (set as any).isWarmup || false;
                                  const storedUnit = set.weightUnit || 'kg';
                                  const convertedWeight = Math.round(convertWeight(set.weight, storedUnit, weightUnit) * 10) / 10;
                                  const setSelected = isSetSelected(workout.id, idx);
                                  return (
                                    <div
                                      key={idx}
                                      onClick={() => isSelectMode && toggleSetSelection(workout.id, idx)}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        padding: '12px 0',
                                        borderBottom: idx < workout.sets.length - 1 ? '1px solid #e5e5ea' : 'none',
                                        backgroundColor: setSelected ? 'rgba(0, 157, 255, 0.1)' : 'transparent',
                                        marginLeft: isSelectMode ? '-16px' : 0,
                                        marginRight: isSelectMode ? '-16px' : 0,
                                        paddingLeft: isSelectMode ? '16px' : 0,
                                        paddingRight: isSelectMode ? '16px' : 0,
                                        cursor: isSelectMode ? 'pointer' : 'default',
                                      }}
                                    >
                                      {isSelectMode && (
                                        <div
                                          style={{
                                            width: '20px',
                                            height: '20px',
                                            borderRadius: '4px',
                                            border: setSelected ? 'none' : '2px solid var(--text-secondary)',
                                            backgroundColor: setSelected ? '#009dff' : 'transparent',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            marginRight: '12px',
                                            flexShrink: 0,
                                          }}
                                        >
                                          {setSelected && (
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                                              <path d="M20 6L9 17l-5-5" />
                                            </svg>
                                          )}
                                        </div>
                                      )}
                                      <span style={{
                                        fontSize: '14px',
                                        fontWeight: 600,
                                        color: isWarmup ? '#009dff' : '#1c1c1e',
                                        width: '60px',
                                      }}>
                                        {isWarmup ? 'Warm-up' : `Set ${idx + 1 - workout.sets.filter((s, i) => i < idx && (s as any).isWarmup).length}`}
                                      </span>
                                      <span style={{
                                        flex: 1,
                                        fontSize: '15px',
                                        color: 'var(--text-primary)',
                                        textAlign: 'center',
                                      }}>
                                        {convertedWeight} {weightUnit}
                                      </span>
                                      <span style={{
                                        fontSize: '15px',
                                        color: 'var(--text-primary)',
                                        width: '60px',
                                        textAlign: 'right',
                                      }}>
                                        {set.reps} reps
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Exercise Details Button - Hidden in select mode */}
                              {!isSelectMode && (
                              <button
                                onClick={() => history.push(`/exercise-info/${workout.exerciseId}`)}
                                style={{
                                  width: '100%',
                                  padding: '12px 16px',
                                  backgroundColor: 'var(--bg-primary)',
                                  border: '2px solid #009dff',
                                  borderRadius: '10px',
                                  fontSize: '15px',
                                  fontWeight: 600,
                                  color: '#009dff',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '8px',
                                }}
                              >
                                Exercise Details
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#009dff" strokeWidth="2.5">
                                  <path d="M5 12h14" />
                                  <path d="m12 5 7 7-7 7" />
                                </svg>
                              </button>
                              )}

                              {/* Delete Button - Hidden in select mode */}
                              {!isSelectMode && (
                              <button
                                onClick={() => handleDeleteClick(workout.id, workout.exerciseName)}
                                style={{
                                  width: '100%',
                                  padding: '12px 16px',
                                  backgroundColor: 'transparent',
                                  border: '2px solid #ff3b30',
                                  borderRadius: '10px',
                                  fontSize: '15px',
                                  fontWeight: 600,
                                  color: '#ff3b30',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '8px',
                                  marginTop: '8px',
                                }}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" strokeWidth="2.5">
                                  <path d="M3 6h18" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                                Delete Workout
                              </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </IonContent>

      {/* Fixed Bottom Button - Add Exercise or Delete Selected */}
      <div style={{
        position: 'fixed',
        bottom: '90px',
        left: '20px',
        right: '20px',
        zIndex: 100,
      }}>
        {isSelectMode ? (
          <button
            onClick={() => selectedSetIds.size > 0 && setShowDeleteSelectedAlert(true)}
            disabled={selectedSetIds.size === 0}
            style={{
              width: '100%',
              padding: '16px',
              backgroundColor: selectedSetIds.size > 0 ? '#ff3b30' : 'var(--bg-secondary)',
              color: selectedSetIds.size > 0 ? 'white' : 'var(--text-secondary)',
              fontSize: '17px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '14px',
              cursor: selectedSetIds.size > 0 ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: selectedSetIds.size > 0 ? '0 4px 12px rgba(255, 59, 48, 0.3)' : 'none',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            Delete {selectedSetIds.size > 0 ? `(${selectedSetIds.size} set${selectedSetIds.size !== 1 ? 's' : ''})` : ''}
          </button>
        ) : (
          <button
            onClick={handleAddExercise}
            style={{
              width: '100%',
              padding: '16px',
              backgroundColor: '#009dff',
              color: 'white',
              fontSize: '17px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px rgba(0, 157, 255, 0.3)',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
            Add Exercise
          </button>
        )}
      </div>

      <BottomNav />
    </IonPage>
  );
};

export default Home;
