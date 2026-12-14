import { IonContent, IonPage, IonActionSheet, IonToast, IonAlert, IonModal, IonDatetime, useIonPicker } from '@ionic/react';
import { useHistory, useParams, useLocation } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { getExercise } from '../lib/exercises';
import { auth } from '../lib/firebase';
import { logWorkout, getWorkoutsForExercise, getExerciseStats, updateWorkout, deleteWorkout, isFirstWorkout, getUniqueExerciseCount, hasLoggedExercise } from '../lib/workouts';
import { usePaywall, FREE_LIMITS } from '../lib/paywall-context';
import { WorkoutLog, WorkoutSet as FirestoreWorkoutSet, ExerciseStats, Exercise } from '../lib/firestore-schema';
import { cacheExercise } from '../lib/media-cache';
import { getCustomExercise, CustomExercise } from '../lib/custom-exercises';
import { usePreferences } from '../lib/preferences-context';

interface WorkoutSet {
  id: number;
  type: 'warmup' | 'working';
  weight: string;
  reps: string;
  weightInputRef: React.RefObject<HTMLInputElement | null>;
  repsInputRef: React.RefObject<HTMLInputElement | null>;
}

interface LocationState {
  fromOnboarding?: boolean;
}

const ExerciseDetail: React.FC = () => {
  const history = useHistory();
  const location = useLocation<LocationState>();
  const { preferences, hapticImpact, hapticNotification, hapticSelection } = usePreferences();
  const { isPro, showPaywall } = usePaywall();
  const fromOnboarding = location.state?.fromOnboarding || false;
  const { exerciseId } = useParams<{ exerciseId: string }>();
  const [activeTab, setActiveTab] = useState<'summary' | 'history' | 'howto'>('summary');
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<number | null>(null);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutLog[]>([]);
  const [exerciseStats, setExerciseStats] = useState<ExerciseStats | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [exercise, setExercise] = useState<Exercise | CustomExercise | null>(null);
  const [loadingExercise, setLoadingExercise] = useState(true);
  const [cachedVideoUrl, setCachedVideoUrl] = useState<string>('');
  const [lastSetWeight, setLastSetWeight] = useState<string>('');
  const [lastSetReps, setLastSetReps] = useState<string>('');

  const userId = auth.currentUser?.uid;
  const weightUnit = preferences.weightUnit;

  // Convert weight between kg and lbs
  const convertWeight = (weight: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs'): number => {
    if (fromUnit === toUnit) return weight;
    if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
    return weight / 2.20462;
  };

  // Format weight for display based on user preference
  const formatWeight = (weight: number, storedUnit: 'kg' | 'lbs' = 'kg'): string => {
    const convertedWeight = convertWeight(weight, storedUnit, weightUnit);
    return `${Math.round(convertedWeight * 10) / 10} ${weightUnit}`;
  };

  // Load exercise data on mount
  useEffect(() => {
    if (exerciseId) {
      loadExercise();
      loadLastWorkoutData();
    }
  }, [exerciseId, userId, weightUnit]); // Reload if exerciseId, userId or weightUnit changes

  const loadExercise = async () => {
    if (!exerciseId) return;
    setLoadingExercise(true);
    try {
      // Check if it's a custom exercise first
      if (exerciseId.startsWith('custom-')) {
        const customEx = getCustomExercise(exerciseId);
        setExercise(customEx);
      } else {
        // Load from Firestore
        const ex = await getExercise(exerciseId);
        setExercise(ex);

        // Download and cache video/thumbnail in background
        if (ex?.videoUrl) {
          cacheExercise(ex.videoUrl, ex.thumbnailUrl).then((cached) => {
            setCachedVideoUrl(cached.videoUrl);
          });
        }
      }
    } catch (error) {
      console.error('Error loading exercise:', error);
    } finally {
      setLoadingExercise(false);
    }
  };

  const loadLastWorkoutData = async () => {
    if (!userId || !exerciseId) return;
    try {
      const history = await getWorkoutsForExercise(userId, exerciseId, 1); // Get only the most recent workout
      if (history.length > 0) {
        const lastWorkout = history[0];
        if (lastWorkout.sets && lastWorkout.sets.length > 0) {
          const lastSet = lastWorkout.sets[lastWorkout.sets.length - 1];
          // Convert the last set's weight to the user's preferred unit for pre-filling
          const convertedWeight = convertWeight(lastSet.weight, lastSet.weightUnit, weightUnit);
          setLastSetWeight(convertedWeight.toString());
          setLastSetReps(lastSet.reps.toString());
          // Initialize the first set with this data if no sets are present
          if (sets.length === 0) {
            const newId = Math.max(...sets.map(s => s.id), 0) + 1;
            setSets([{
              id: newId,
              type: 'working',
              weight: convertedWeight.toString(),
              reps: lastSet.reps.toString(),
              weightInputRef: React.createRef<HTMLInputElement>(),
              repsInputRef: React.createRef<HTMLInputElement>(),
            }]);
          }
        }
      }
    } catch (error) {
      console.error('Error loading last workout data:', error);
    }
  };

  // Load workout history when tab changes to history
  useEffect(() => {
    if (activeTab === 'history' && userId && exerciseId) {
      loadHistory();
    }
  }, [activeTab, userId, exerciseId]);

  const loadHistory = async () => {
    if (!userId || !exerciseId) return;

    setLoadingHistory(true);
    try {
      const [history, stats] = await Promise.all([
        getWorkoutsForExercise(userId, exerciseId, 20),
        getExerciseStats(userId, exerciseId),
      ]);
      setWorkoutHistory(history);
      setExerciseStats(stats);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleCancel = () => {
    if (fromOnboarding) {
      history.replace('/onboarding');
    } else {
      history.goBack();
    }
  };

  // Constraints
  const MAX_SETS = 10;
  const MIN_WEIGHT = 1;
  const MAX_WEIGHT = 500;
  const MIN_REPS = 1;
  const MAX_REPS = 100;

  const handleSave = async () => {
    if (!userId || !exercise) {
      setToastMessage('Please sign in to save workouts');
      setShowToast(true);
      return;
    }

    // Filter out sets with no data
    const validSets = sets.filter(s => s.weight || s.reps);
    if (validSets.length === 0) {
      setToastMessage('Please add at least one set with weight or reps');
      setShowToast(true);
      return;
    }

    // Validate minimum values
    for (const set of validSets) {
      const weight = parseFloat(set.weight) || 0;
      const reps = parseInt(set.reps) || 0;

      if (weight > 0 && weight < MIN_WEIGHT) {
        setToastMessage(`Minimum weight is ${MIN_WEIGHT} ${weightUnit}`);
        setShowToast(true);
        hapticNotification('error');
        return;
      }
      if (reps > 0 && reps < MIN_REPS) {
        setToastMessage(`Minimum reps is ${MIN_REPS}`);
        setShowToast(true);
        hapticNotification('error');
        return;
      }
    }

    // Check exercise limit for free users
    if (!isPro) {
      const hasLogged = await hasLoggedExercise(userId, exercise.id);
      if (!hasLogged) {
        // This is a new exercise - check if they've reached the limit
        const currentCount = await getUniqueExerciseCount(userId);
        if (currentCount >= FREE_LIMITS.MAX_EXERCISES) {
          hapticNotification('warning');
          setToastMessage(`Free plan limited to ${FREE_LIMITS.MAX_EXERCISES} exercises. Upgrade to Pro for unlimited!`);
          setShowToast(true);
          showPaywall();
          return;
        }
      }
    }

    setSaving(true);
    hapticImpact('medium');
    try {
      // Check if this is the user's first workout BEFORE saving
      const firstWorkout = await isFirstWorkout(userId);

      // Convert local sets to Firestore format
      // Store weight in user's preferred unit
      const firestoreSets: FirestoreWorkoutSet[] = validSets.map(s => ({
        reps: parseInt(s.reps) || 0,
        weight: parseFloat(s.weight) || 0,
        weightUnit: weightUnit,
        isWarmup: s.type === 'warmup',
      }));

      await logWorkout(userId, exercise.id, exercise.name, firestoreSets);

      // If first workout, navigate to congrats page
      if (firstWorkout) {
        hapticNotification('success');
        history.replace('/first-exercise-congrats', {
          exerciseName: exercise.name,
          videoUrl: mediaPath,
        });
        return;
      }

      hapticNotification('success');
      setToastMessage('Workout saved successfully!');
      setShowToast(true);

      // Clear sets and go home after a short delay
      setTimeout(() => {
        history.replace('/home');
      }, 1000);
    } catch (error) {
      console.error('Error saving workout:', error);
      hapticNotification('error');
      setToastMessage('Failed to save workout. Please try again.');
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  const handleAddSet = () => {
    if (sets.length >= MAX_SETS) {
      setToastMessage(`Maximum ${MAX_SETS} sets allowed`);
      setShowToast(true);
      hapticNotification('warning');
      return;
    }
    hapticImpact('light');
    const newId = sets.length > 0 ? Math.max(...sets.map(s => s.id)) + 1 : 1;
    const newWeight = sets.length > 0 ? sets[sets.length - 1].weight : lastSetWeight;
    const newReps = sets.length > 0 ? sets[sets.length - 1].reps : lastSetReps;

    const newSet: WorkoutSet = {
      id: newId,
      type: 'working',
      weight: newWeight,
      reps: newReps,
      weightInputRef: React.createRef<HTMLInputElement>(),
      repsInputRef: React.createRef<HTMLInputElement>(),
    };

    setSets((prevSets) => {
      const updatedSets = [...prevSets, newSet];
      // Use setTimeout to ensure the input is rendered before trying to focus
      setTimeout(() => {
        newSet.weightInputRef.current?.focus();
      }, 0);
      return updatedSets;
    });
  };

  const updateSet = (id: number, field: 'weight' | 'reps', value: string) => {
    let validatedValue = value;

    if (field === 'weight') {
      const numValue = parseFloat(value);
      if (!isNaN(numValue)) {
        if (numValue > MAX_WEIGHT) {
          validatedValue = MAX_WEIGHT.toString();
        } else if (numValue < 0) {
          validatedValue = '';
        }
      }
    } else if (field === 'reps') {
      const numValue = parseInt(value);
      if (!isNaN(numValue)) {
        if (numValue > MAX_REPS) {
          validatedValue = MAX_REPS.toString();
        } else if (numValue < 0) {
          validatedValue = '';
        }
      }
    }

    setSets(sets.map(s => s.id === id ? { ...s, [field]: validatedValue } : s));
  };

  const handleSetClick = (setId: number) => {
    setSelectedSetId(setId);
    setShowActionSheet(true);
  };

  const deleteSet = (id: number) => {
    // No minimum constraint on sets - user can delete all and start fresh
    setSets(sets.filter(s => s.id !== id));
  };

  const moveSetUp = (id: number) => {
    const index = sets.findIndex(s => s.id === id);
    if (index > 0) {
      const newSets = [...sets];
      [newSets[index - 1], newSets[index]] = [newSets[index], newSets[index - 1]];
      setSets(newSets);
    }
  };

  const moveSetDown = (id: number) => {
    const index = sets.findIndex(s => s.id === id);
    if (index < sets.length - 1) {
      const newSets = [...sets];
      [newSets[index], newSets[index + 1]] = [newSets[index + 1], newSets[index]];
      setSets(newSets);
    }
  };

  const toggleSetType = (id: number) => {
    setSets(sets.map(s => s.id === id ? { ...s, type: s.type === 'warmup' ? 'working' : 'warmup' } : s));
  };

  if (loadingExercise) {
    return (
      <IonPage>
        <IonContent>
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#8e8e93' }}>
            Loading exercise...
          </div>
        </IonContent>
      </IonPage>
    );
  }

  if (!exercise) {
    return (
      <IonPage>
        <IonContent>
          <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}>
            <div style={{
              fontSize: '18px',
              fontWeight: 600,
              color: '#1c1c1e',
              marginBottom: '20px',
            }}>
              Exercise not found
            </div>
            <button
              onClick={handleCancel}
              style={{
                padding: '14px 28px',
                backgroundColor: '#009dff',
                color: 'white',
                fontSize: '16px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
              }}
            >
              Go Back
            </button>
          </div>
        </IonContent>
      </IonPage>
    );
  }

  // Get video/image URL
  const isCustom = 'isCustom' in exercise && exercise.isCustom;
  const mediaPath = isCustom
    ? (exercise as CustomExercise).imageUrl || ''
    : cachedVideoUrl || (exercise as Exercise).videoUrl || '';

  const selectedSetIndex = selectedSetId !== null ? sets.findIndex(s => s.id === selectedSetId) : -1;

  return (
    <IonPage>
      <IonContent scrollY={true}>
        <div className="page-content-wrapper" style={{
          minHeight: '100vh',
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
          }}>
            <button
              onClick={handleCancel}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Cancel
            </button>
            <span style={{
              fontSize: '17px',
              fontWeight: 600,
              color: '#1c1c1e',
              maxWidth: '200px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              {exercise.name}
            </span>
            <button
              onClick={handleSave}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Save
            </button>
          </div>

          {/* Tabs */}
          <div style={{
            display: 'flex',
            borderBottom: '1px solid #e5e5ea',
          }}>
            <TabButton
              label="Summary"
              isActive={activeTab === 'summary'}
              onClick={() => setActiveTab('summary')}
            />
            <TabButton
              label="History"
              isActive={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
            />
            <TabButton
              label="How To"
              isActive={activeTab === 'howto'}
              onClick={() => setActiveTab('howto')}
            />
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {activeTab === 'summary' && (
              <SummaryTab
                exercise={exercise}
                mediaPath={mediaPath}
                sets={sets}
                onUpdateSet={updateSet}
                onAddSet={handleAddSet}
                onSave={handleSave}
                onSetClick={handleSetClick}
                saving={saving}
                weightUnit={weightUnit}
              />
            )}
            {activeTab === 'history' && (
              <HistoryTab
                exercise={exercise}
                workoutHistory={workoutHistory}
                exerciseStats={exerciseStats}
                loading={loadingHistory}
                onWorkoutUpdated={loadHistory}
                weightUnit={weightUnit}
              />
            )}
            {activeTab === 'howto' && (
              <HowToTab exercise={exercise} mediaPath={mediaPath} />
            )}
          </div>
        </div>

        {/* Action Sheet for Set Options */}
        <IonActionSheet
          isOpen={showActionSheet}
          onDidDismiss={() => {
            setShowActionSheet(false);
            setSelectedSetId(null);
          }}
          header="Set Options"
          buttons={[
            {
              text: sets.find(s => s.id === selectedSetId)?.type === 'warmup' ? 'Change to Working Set' : 'Change to Warm-up Set',
              handler: () => {
                if (selectedSetId !== null) toggleSetType(selectedSetId);
              },
            },
            {
              text: 'Move Up',
              handler: () => {
                if (selectedSetId !== null) moveSetUp(selectedSetId);
              },
              cssClass: selectedSetIndex === 0 ? 'action-sheet-disabled' : '',
            },
            {
              text: 'Move Down',
              handler: () => {
                if (selectedSetId !== null) moveSetDown(selectedSetId);
              },
              cssClass: selectedSetIndex === sets.length - 1 ? 'action-sheet-disabled' : '',
            },
            {
              text: 'Delete Set',
              role: 'destructive',
              handler: () => {
                if (selectedSetId !== null) deleteSet(selectedSetId);
              },
            },
            {
              text: 'Cancel',
              role: 'cancel',
            },
          ]}
        />

        {/* Toast for feedback */}
        <IonToast
          isOpen={showToast}
          onDidDismiss={() => setShowToast(false)}
          message={toastMessage}
          duration={2000}
          position="bottom"
        />
      </IonContent>
    </IonPage>
  );
};

interface TabButtonProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
}

const TabButton: React.FC<TabButtonProps> = ({ label, isActive, onClick }) => (
  <button
    onClick={onClick}
    style={{
      flex: 1,
      padding: '12px 16px',
      background: 'none',
      border: 'none',
      borderBottom: isActive ? '2px solid #009dff' : '2px solid transparent',
      color: isActive ? '#009dff' : '#8e8e93',
      fontSize: '16px',
      fontWeight: 500,
      cursor: 'pointer',
    }}
  >
    {label}
  </button>
);

interface SummaryTabProps {
  exercise: Exercise | CustomExercise;
  mediaPath: string;
  sets: WorkoutSet[];
  onUpdateSet: (id: number, field: 'weight' | 'reps', value: string) => void;
  onAddSet: () => void;
  onSave: () => void;
  onSetClick: (setId: number) => void;
  saving?: boolean;
  weightUnit: 'kg' | 'lbs';
}

const SummaryTab: React.FC<SummaryTabProps> = ({
  exercise,
  mediaPath,
  sets,
  onUpdateSet,
  onAddSet,
  onSave,
  onSetClick,
  saving = false,
  weightUnit,
}) => {
  // Count working sets for numbering
  let workingSetNumber = 0;

  const isCustom = 'isCustom' in exercise && exercise.isCustom;

  // Reps picker using Ionic hook
  const [present] = useIonPicker();
  const [showManualInput, setShowManualInput] = useState(false);
  const [activeSetId, setActiveSetId] = useState<number | null>(null);
  const [manualRepsValue, setManualRepsValue] = useState('');

  // Generate reps options 1-100
  const repsOptions = Array.from({ length: 100 }, (_, i) => ({
    text: String(i + 1),
    value: i + 1,
  }));

  const handleRepsClick = (setId: number, currentReps: string) => {
    const currentValue = parseInt(currentReps) || 1;
    setActiveSetId(setId);
    setManualRepsValue(currentReps || '1');

    present({
      columns: [
        {
          name: 'reps',
          options: repsOptions,
          selectedIndex: Math.max(0, currentValue - 1),
        },
      ],
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel',
        },
        {
          text: 'Type',
          handler: () => {
            setShowManualInput(true);
          },
        },
        {
          text: 'Confirm',
          handler: (value: { reps: { value: number } }) => {
            onUpdateSet(setId, 'reps', String(value.reps.value));
          },
        },
      ],
    });
  };

  return (
    <div style={{ padding: '0 20px 20px' }}>
      {/* Exercise Video/Image */}
      <div style={{
        width: '100%',
        height: '250px',
        backgroundColor: 'white',
        marginBottom: '20px',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '12px',
      }}>
        {mediaPath ? ( // Conditionally render based on mediaPath presence
          isCustom ? (
            <img
              src={mediaPath}
              alt={exercise.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          ) : (
            <video
              src={mediaPath}
              autoPlay
              loop
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
              onError={(e) => {
                const target = e.target as HTMLVideoElement;
                target.style.display = 'none';
              }}
            />
          )
        ) : (
          <svg // Fallback SVG when no mediaPath
            width="80"
            height="80"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#c7c7cc"
            strokeWidth="1.5"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
          </svg>
        )}
      </div>

      {/* Exercise Name & Muscle Group */}
      <h1 style={{
        fontSize: '24px',
        fontWeight: 700,
        color: '#1c1c1e',
        marginBottom: '4px',
      }}>
        {exercise.name}
      </h1>
      <p style={{
        fontSize: '15px',
        color: '#8e8e93',
        marginBottom: '24px',
      }}>
        Primary: {exercise.muscleGroup}
      </p>

      {/* Rest Timer */}
      <p style={{
        fontSize: '16px',
        color: '#009dff',
        marginBottom: '20px',
      }}>
        Rest timer: 1m 30s
      </p>

      {/* Sets Table Header */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr 1fr',
        gap: '12px',
        marginBottom: '8px',
        padding: '0 8px',
      }}>
        <span style={{ fontSize: '13px', color: '#8e8e93', textTransform: 'uppercase' }}>
          Sets
        </span>
        <span style={{ fontSize: '13px', color: '#8e8e93', textTransform: 'uppercase', textAlign: 'center' }}>
          Weight
        </span>
        <span style={{ fontSize: '13px', color: '#8e8e93', textTransform: 'uppercase', textAlign: 'right' }}>
          Reps
        </span>
      </div>

      {/* Sets Rows */}
      {sets.length === 0 ? (
        <div style={{
          padding: '30px 20px',
          textAlign: 'center',
          color: '#8e8e93',
          backgroundColor: '#f5f5f7',
          borderRadius: '12px',
          marginBottom: '10px',
        }}>
          No sets added yet. Tap "Add Set" to begin.
        </div>
      ) : (
        sets.map((set) => {
          const displayLabel = set.type === 'warmup' ? 'W' : ++workingSetNumber;

          return (
            <div
              key={set.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: '12px',
                backgroundColor: '#f5f5f7',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '10px',
                alignItems: 'center',
              }}
            >
              <button
                onClick={() => onSetClick(set.id)}
                style={{
                  fontSize: '20px',
                  fontWeight: 600,
                  color: '#009dff',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  textAlign: 'left',
                }}
              >
                {displayLabel}
              </button>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
              }}>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="-"
                  value={set.weight}
                  onChange={(e) => onUpdateSet(set.id, 'weight', e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      set.repsInputRef.current?.focus();
                    }
                  }}
                  ref={set.weightInputRef}
                  style={{
                    fontSize: '18px',
                    fontWeight: 500,
                    color: '#1c1c1e',
                    textAlign: 'right',
                    background: 'none',
                    border: 'none',
                    outline: 'none',
                    width: '60px',
                    MozAppearance: 'textfield',
                    appearance: 'textfield',
                  }}
                />
                <span style={{
                  fontSize: '16px',
                  fontWeight: 500,
                  color: '#8e8e93',
                }}>
                  {weightUnit}
                </span>
              </div>
              <button
                onClick={() => handleRepsClick(set.id, set.reps)}
                ref={set.repsInputRef as React.RefObject<HTMLButtonElement>}
                style={{
                  fontSize: '18px',
                  fontWeight: 500,
                  color: set.reps ? '#1c1c1e' : '#8e8e93',
                  textAlign: 'right',
                  background: 'none',
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {set.reps || '-'}
              </button>
            </div>
          );
        })
      )}

      {/* Action Buttons */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '12px',
        marginTop: '20px',
      }}>
        <button
          onClick={onAddSet}
          style={{
            padding: '16px',
            backgroundColor: '#f5f5f7',
            color: '#1c1c1e',
            fontSize: '17px',
            fontWeight: 600,
            border: 'none',
            borderRadius: '14px',
            cursor: 'pointer',
          }}
        >
          Add Set
        </button>
        <button
          onClick={onSave}
          disabled={saving}
          style={{
            padding: '16px',
            backgroundColor: saving ? '#80ceff' : '#009dff',
            color: 'white',
            fontSize: '17px',
            fontWeight: 600,
            border: 'none',
            borderRadius: '14px',
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      {/* Manual Reps Input Alert */}
      <IonAlert
        isOpen={showManualInput}
        onDidDismiss={() => {
          setShowManualInput(false);
          setActiveSetId(null);
        }}
        header="Enter Reps"
        inputs={[
          {
            name: 'reps',
            type: 'number',
            placeholder: 'Reps (1-100)',
            min: 1,
            max: 100,
            value: manualRepsValue,
          },
        ]}
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
          },
          {
            text: 'OK',
            handler: (data) => {
              const reps = Math.min(100, Math.max(1, parseInt(data.reps) || 1));
              if (activeSetId !== null) {
                onUpdateSet(activeSetId, 'reps', String(reps));
              }
              setShowManualInput(false);
              setActiveSetId(null);
            },
          },
        ]}
      />
    </div>
  );
};

interface HistoryTabProps {
  exercise: Exercise | CustomExercise;
  workoutHistory: WorkoutLog[];
  exerciseStats: ExerciseStats | null;
  loading: boolean;
  onWorkoutUpdated: () => void;
  weightUnit: 'kg' | 'lbs';
}

const HistoryTab: React.FC<HistoryTabProps> = ({ exercise, workoutHistory, exerciseStats, loading, onWorkoutUpdated, weightUnit }) => {
  // Convert weight between kg and lbs
  const convertWeight = (weight: number, fromUnit: 'kg' | 'lbs', toUnit: 'kg' | 'lbs'): number => {
    if (fromUnit === toUnit) return weight;
    if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
    return weight / 2.20462;
  };

  // Format weight for display based on user preference
  const formatWeight = (weight: number, storedUnit: 'kg' | 'lbs' = 'kg'): string => {
    const convertedWeight = convertWeight(weight, storedUnit, weightUnit);
    return `${Math.round(convertedWeight * 10) / 10}`;
  };
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Multi-select state
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedSets, setSelectedSets] = useState<Set<string>>(new Set()); // "workoutId-setIndex" format
  const longPressTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const longPressTriggered = React.useRef(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutLog | null>(null);
  const [showEditWarning, setShowEditWarning] = useState(false);
  const [pendingEditWorkout, setPendingEditWorkout] = useState<WorkoutLog | null>(null);
  const [showDeleteWarning, setShowDeleteWarning] = useState(false);
  const [showBulkDeleteWarning, setShowBulkDeleteWarning] = useState(false);
  const [editSets, setEditSets] = useState<Array<{ id: number; weight: string; reps: string; isWarmup: boolean }>>([]);
  const [editDate, setEditDate] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const userId = auth.currentUser?.uid;

  // Constraints
  const MAX_SETS = 10;
  const MAX_WEIGHT = 500;
  const MAX_REPS = 100;

  // Multi-select handlers
  const handleLongPressStart = (workoutId: string, setIndex: number) => {
    longPressTriggered.current = false;
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggered.current = true;
      setIsMultiSelectMode(true);
      // Select the long-pressed set
      const setKey = `${workoutId}-${setIndex}`;
      setSelectedSets(new Set([setKey]));
    }, 500); // 500ms for long press
  };

  const handleLongPressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const toggleSetSelection = (workoutId: string, setIndex: number) => {
    if (!isMultiSelectMode) return;
    const setKey = `${workoutId}-${setIndex}`;
    setSelectedSets(prev => {
      const newSet = new Set(prev);
      if (newSet.has(setKey)) {
        newSet.delete(setKey);
      } else {
        newSet.add(setKey);
      }
      return newSet;
    });
  };

  const selectAllSetsInWorkout = (workout: WorkoutLog) => {
    if (!isMultiSelectMode) return;
    const allSetKeys = workout.sets.map((_, index) => `${workout.id}-${index}`);
    const allSelected = allSetKeys.every(key => selectedSets.has(key));

    setSelectedSets(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        // Deselect all sets in this workout
        allSetKeys.forEach(key => newSet.delete(key));
      } else {
        // Select all sets in this workout
        allSetKeys.forEach(key => newSet.add(key));
      }
      return newSet;
    });
  };

  const cancelMultiSelect = () => {
    setIsMultiSelectMode(false);
    setSelectedSets(new Set());
  };

  const handleDeleteSelectedClick = () => {
    if (selectedSets.size === 0) return;
    setShowBulkDeleteWarning(true);
  };

  const deleteSelectedSets = async () => {
    if (!userId || selectedSets.size === 0) return;

    setShowBulkDeleteWarning(false);
    setSaving(true);
    try {
      // Group selected sets by workout
      const setsByWorkout = new Map<string, number[]>();
      selectedSets.forEach(key => {
        const [workoutId, setIndexStr] = key.split('-');
        const setIndex = parseInt(setIndexStr);
        if (!setsByWorkout.has(workoutId)) {
          setsByWorkout.set(workoutId, []);
        }
        setsByWorkout.get(workoutId)!.push(setIndex);
      });

      // Update each affected workout
      for (const [workoutId, setIndices] of setsByWorkout) {
        const workout = workoutHistory.find(w => w.id === workoutId);
        if (!workout) continue;

        // Filter out the selected sets
        const remainingSets = workout.sets.filter((_, index) => !setIndices.includes(index));

        if (remainingSets.length === 0) {
          // Delete the entire workout if no sets remain
          await deleteWorkout(userId, workoutId);
        } else {
          // Update workout with remaining sets
          await updateWorkout(userId, workoutId, { sets: remainingSets });
        }
      }

      setToastMessage(`Deleted ${selectedSets.size} set${selectedSets.size > 1 ? 's' : ''}`);
      setShowToast(true);
      cancelMultiSelect();
      onWorkoutUpdated();
    } catch (error) {
      console.error('Error deleting sets:', error);
      setToastMessage('Failed to delete sets');
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  const formatFullDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  // Generate workout summary like "3x40kg" (total working sets x max weight)
  const getWorkoutSummary = (sets: FirestoreWorkoutSet[]) => {
    const workingSets = sets.filter(s => !(s as any).isWarmup);
    if (workingSets.length === 0) return 'No working sets';

    // Find the set with max weight and its unit
    const setWithMaxWeight = workingSets.reduce((max, s) => s.weight > max.weight ? s : max, workingSets[0]);
    const maxWeightConverted = formatWeight(setWithMaxWeight.weight, setWithMaxWeight.weightUnit || 'kg');

    return `${workingSets.length}x${maxWeightConverted}${weightUnit}`;
  };

  // Generate AI rating placeholder (will be replaced with actual AI later)
  const getAIRating = (sets: FirestoreWorkoutSet[]) => {
    const workingSets = sets.filter(s => !(s as any).isWarmup);
    if (workingSets.length === 0) return { score: 0, label: 'No data' };

    const totalVolume = workingSets.reduce((sum, s) => sum + (s.weight * s.reps), 0);
    const avgReps = workingSets.reduce((sum, s) => sum + s.reps, 0) / workingSets.length;

    // Simple placeholder rating logic
    if (avgReps >= 8 && workingSets.length >= 3) {
      return { score: 5, label: 'Great workout!' };
    } else if (avgReps >= 6 && workingSets.length >= 2) {
      return { score: 4, label: 'Good effort' };
    } else if (workingSets.length >= 1) {
      return { score: 3, label: 'Keep pushing' };
    }
    return { score: 2, label: 'Room to grow' };
  };

  // Edit functions
  const handleEditClick = (workout: WorkoutLog, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingEditWorkout(workout);
    setShowEditWarning(true);
  };

  const confirmEdit = () => {
    if (!pendingEditWorkout) return;

    // Convert workout sets to editable format, converting weights to user's preferred unit
    const convertedSets = pendingEditWorkout.sets.map((s, i) => {
      const storedUnit = s.weightUnit || 'kg';
      const convertedWeight = convertWeight(s.weight, storedUnit, weightUnit);
      return {
        id: i + 1,
        weight: (Math.round(convertedWeight * 10) / 10).toString(),
        reps: s.reps.toString(),
        isWarmup: (s as any).isWarmup || false,
      };
    });

    setEditSets(convertedSets);
    setEditDate(new Date(pendingEditWorkout.completedAt).toISOString());
    setEditingWorkout(pendingEditWorkout);
    setShowEditWarning(false);
    setPendingEditWorkout(null);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteWarning(true);
  };

  const confirmDelete = async () => {
    if (!editingWorkout || !userId) return;

    setSaving(true);
    try {
      await deleteWorkout(userId, editingWorkout.id);
      setToastMessage('Workout deleted');
      setShowToast(true);
      setEditingWorkout(null);
      onWorkoutUpdated();
    } catch (error) {
      console.error('Error deleting workout:', error);
      setToastMessage('Failed to delete workout');
      setShowToast(true);
    } finally {
      setSaving(false);
      setShowDeleteWarning(false);
    }
  };

  const updateEditSet = (id: number, field: 'weight' | 'reps', value: string) => {
    let validatedValue = value;

    if (field === 'weight') {
      const numValue = parseFloat(value);
      if (!isNaN(numValue) && numValue > MAX_WEIGHT) {
        validatedValue = MAX_WEIGHT.toString();
      }
    } else if (field === 'reps') {
      const numValue = parseInt(value);
      if (!isNaN(numValue) && numValue > MAX_REPS) {
        validatedValue = MAX_REPS.toString();
      }
    }

    setEditSets(editSets.map(s => s.id === id ? { ...s, [field]: validatedValue } : s));
  };

  const toggleEditSetType = (id: number) => {
    setEditSets(editSets.map(s => s.id === id ? { ...s, isWarmup: !s.isWarmup } : s));
  };

  const addEditSet = () => {
    if (editSets.length >= MAX_SETS) {
      setToastMessage(`Maximum ${MAX_SETS} sets allowed`);
      setShowToast(true);
      return;
    }
    const newId = Math.max(...editSets.map(s => s.id), 0) + 1;
    setEditSets([...editSets, { id: newId, weight: '', reps: '', isWarmup: false }]);
  };

  const removeEditSet = (id: number) => {
    setEditSets(editSets.filter(s => s.id !== id));
  };

  const saveEdit = async () => {
    if (!editingWorkout || !userId) return;

    const validSets = editSets.filter(s => s.weight || s.reps);
    if (validSets.length === 0) {
      setToastMessage('Please add at least one set');
      setShowToast(true);
      return;
    }

    setSaving(true);
    try {
      const firestoreSets: FirestoreWorkoutSet[] = validSets.map(s => ({
        reps: parseInt(s.reps) || 0,
        weight: parseFloat(s.weight) || 0,
        weightUnit: weightUnit,
        isWarmup: s.isWarmup,
      }));

      await updateWorkout(userId, editingWorkout.id, {
        sets: firestoreSets,
        completedAt: new Date(editDate).getTime(),
      });

      setToastMessage('Workout updated successfully');
      setShowToast(true);
      setEditingWorkout(null);
      onWorkoutUpdated();
    } catch (error) {
      console.error('Error updating workout:', error);
      setToastMessage('Failed to update workout');
      setShowToast(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <p style={{ color: '#8e8e93', fontSize: '16px' }}>Loading history...</p>
      </div>
    );
  }

  if (workoutHistory.length === 0) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center' }}>
        <p style={{ color: '#8e8e93', fontSize: '16px' }}>
          No workout history for {exercise.name} yet.
        </p>
        <p style={{ color: '#8e8e93', fontSize: '14px', marginTop: '8px' }}>
          Complete a workout to see your progress here.
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      {/* Multi-Select Action Bar */}
      {isMultiSelectMode && (
        <div style={{
          position: 'sticky',
          top: 0,
          backgroundColor: 'white',
          padding: '12px 0',
          marginBottom: '16px',
          borderBottom: '1px solid #e5e5ea',
          zIndex: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <button
            onClick={cancelMultiSelect}
            style={{
              background: 'none',
              border: 'none',
              color: '#009dff',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '8px 0',
            }}
          >
            Cancel
          </button>
          <span style={{
            fontSize: '15px',
            fontWeight: 600,
            color: '#1c1c1e',
          }}>
            {selectedSets.size} set{selectedSets.size !== 1 ? 's' : ''} selected
          </span>
          <button
            onClick={handleDeleteSelectedClick}
            disabled={selectedSets.size === 0 || saving}
            style={{
              background: 'none',
              border: 'none',
              color: selectedSets.size === 0 || saving ? '#c7c7cc' : '#ff3b30',
              fontSize: '16px',
              fontWeight: 600,
              cursor: selectedSets.size === 0 || saving ? 'not-allowed' : 'pointer',
              padding: '8px 0',
            }}
          >
            {saving ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      )}

      {/* Hint for multi-select when not active */}
      {!isMultiSelectMode && workoutHistory.length > 0 && (
        <p style={{
          fontSize: '12px',
          color: '#8e8e93',
          textAlign: 'center',
          marginBottom: '16px',
          fontStyle: 'italic',
        }}>
          Long press on a set to select multiple
        </p>
      )}

      {/* Stats Summary */}
      {exerciseStats && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '12px',
          marginBottom: '24px',
        }}>
          <div style={{
            backgroundColor: '#f5f5f7',
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#009dff' }}>
              {exerciseStats.totalSets}
            </div>
            <div style={{ fontSize: '12px', color: '#8e8e93', marginTop: '4px' }}>
              Total Sets
            </div>
          </div>
          <div style={{
            backgroundColor: '#f5f5f7',
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#009dff' }}>
              {formatWeight(exerciseStats.maxWeight, exerciseStats.maxWeightUnit || 'kg')}
            </div>
            <div style={{ fontSize: '12px', color: '#8e8e93', marginTop: '4px' }}>
              Max {weightUnit}
            </div>
          </div>
          <div style={{
            backgroundColor: '#f5f5f7',
            borderRadius: '12px',
            padding: '16px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#009dff' }}>
              {exerciseStats.totalReps}
            </div>
            <div style={{ fontSize: '12px', color: '#8e8e93', marginTop: '4px' }}>
              Total Reps
            </div>
          </div>
        </div>
      )}

      {/* Workout History */}
      <h3 style={{
        fontSize: '16px',
        fontWeight: 600,
        color: '#1c1c1e',
        marginBottom: '12px',
      }}>
        Recent Workouts
      </h3>

      {workoutHistory.map((workout) => {
        const isExpanded = expandedId === workout.id || isMultiSelectMode;
        const summary = getWorkoutSummary(workout.sets);
        const rating = getAIRating(workout.sets);
        const allSetsInWorkoutSelected = workout.sets.every((_, index) => selectedSets.has(`${workout.id}-${index}`));
        const someSetsInWorkoutSelected = workout.sets.some((_, index) => selectedSets.has(`${workout.id}-${index}`));

        return (
          <div
            key={workout.id}
            onClick={() => {
              if (isMultiSelectMode) {
                selectAllSetsInWorkout(workout);
              } else {
                setExpandedId(isExpanded ? null : workout.id);
              }
            }}
            style={{
              width: '100%',
              backgroundColor: '#f5f5f7',
              borderRadius: '12px',
              padding: '16px',
              marginBottom: '12px',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            {/* Collapsed Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {/* Checkbox for workout (selects all sets) */}
                {isMultiSelectMode && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      selectAllSetsInWorkout(workout);
                    }}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: allSetsInWorkoutSelected ? 'none' : '2px solid #c7c7cc',
                      backgroundColor: allSetsInWorkoutSelected ? '#009dff' : (someSetsInWorkoutSelected ? 'rgba(0, 157, 255, 0.3)' : 'white'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {(allSetsInWorkoutSelected || someSetsInWorkoutSelected) && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                        {allSetsInWorkoutSelected ? (
                          <polyline points="20 6 9 17 4 12" />
                        ) : (
                          <line x1="6" y1="12" x2="18" y2="12" />
                        )}
                      </svg>
                    )}
                  </div>
                )}
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: '#1c1c1e' }}>
                    {formatFullDate(workout.completedAt)}
                  </div>
                  <div style={{ fontSize: '13px', color: '#8e8e93', marginTop: '2px' }}>
                    {formatTime(workout.completedAt)}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {/* Summary */}
                <div style={{
                  backgroundColor: '#009dff',
                  color: 'white',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 600,
                }}>
                  {summary}
                </div>
                {/* Expand Arrow (hidden in multi-select mode) */}
                {!isMultiSelectMode && (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#8e8e93"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                )}
              </div>
            </div>

            {/* AI Rating (hidden in multi-select mode) */}
            {!isMultiSelectMode && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid #e5e5ea',
            }}>
              <div style={{ display: 'flex', gap: '2px' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg
                    key={star}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill={star <= rating.score ? '#FFD700' : 'none'}
                    stroke={star <= rating.score ? '#FFD700' : '#8e8e93'}
                    strokeWidth="2"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                ))}
              </div>
              <span style={{ fontSize: '13px', color: '#8e8e93' }}>
                {rating.label}
              </span>
              <span style={{
                fontSize: '11px',
                color: '#8e8e93',
                backgroundColor: '#e5e5ea',
                padding: '2px 6px',
                borderRadius: '4px',
                marginLeft: 'auto',
              }}>
                AI Rating
              </span>
            </div>
            )}

            {/* Expanded Details */}
            {isExpanded && (
              <div style={{ marginTop: '16px' }}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: isMultiSelectMode ? '32px 1fr 1fr 1fr' : '1fr 1fr 1fr',
                  gap: '8px',
                  fontSize: '13px',
                  color: '#8e8e93',
                  marginBottom: '8px',
                }}>
                  {isMultiSelectMode && <span></span>}
                  <span>Set</span>
                  <span style={{ textAlign: 'center' }}>Weight</span>
                  <span style={{ textAlign: 'right' }}>Reps</span>
                </div>

                {workout.sets.map((set, index) => {
                  const isWarmup = (set as any).isWarmup;
                  const setKey = `${workout.id}-${index}`;
                  const isSetSelected = selectedSets.has(setKey);
                  return (
                    <div
                      key={index}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isMultiSelectMode) {
                          toggleSetSelection(workout.id, index);
                        }
                      }}
                      onTouchStart={() => handleLongPressStart(workout.id, index)}
                      onTouchEnd={handleLongPressEnd}
                      onTouchCancel={handleLongPressEnd}
                      onMouseDown={() => handleLongPressStart(workout.id, index)}
                      onMouseUp={handleLongPressEnd}
                      onMouseLeave={handleLongPressEnd}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isMultiSelectMode ? '32px 1fr 1fr 1fr' : '1fr 1fr 1fr',
                        gap: '8px',
                        padding: '10px 0',
                        borderTop: '1px solid #e5e5ea',
                        backgroundColor: isSetSelected ? 'rgba(0, 157, 255, 0.15)' : (isWarmup ? 'rgba(0, 157, 255, 0.05)' : 'transparent'),
                        marginLeft: '-16px',
                        marginRight: '-16px',
                        paddingLeft: '16px',
                        paddingRight: '16px',
                        cursor: isMultiSelectMode ? 'pointer' : 'default',
                        userSelect: 'none',
                        WebkitUserSelect: 'none',
                      }}
                    >
                      {/* Checkbox for individual set */}
                      {isMultiSelectMode && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSetSelection(workout.id, index);
                          }}
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '4px',
                            border: isSetSelected ? 'none' : '2px solid #c7c7cc',
                            backgroundColor: isSetSelected ? '#009dff' : 'white',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          {isSetSelected && (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      )}
                      <span style={{
                        fontSize: '15px',
                        color: isWarmup ? '#009dff' : '#1c1c1e',
                        fontWeight: isWarmup ? 500 : 400,
                      }}>
                        {isWarmup ? 'Warm-up' : `Set ${index + 1 - workout.sets.filter((s, i) => i < index && (s as any).isWarmup).length}`}
                      </span>
                      <span style={{ fontSize: '15px', color: '#1c1c1e', textAlign: 'center' }}>
                        {formatWeight(set.weight, set.weightUnit || 'kg')} {weightUnit}
                      </span>
                      <span style={{ fontSize: '15px', color: '#1c1c1e', textAlign: 'right' }}>
                        {set.reps} reps
                      </span>
                    </div>
                  );
                })}

                {/* Total Volume (hidden in multi-select mode) */}
                {!isMultiSelectMode && (
                <div style={{
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid #e5e5ea',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}>
                  <span style={{ fontSize: '14px', color: '#8e8e93' }}>Total Volume</span>
                  <span style={{ fontSize: '14px', fontWeight: 600, color: '#1c1c1e' }}>
                    {Math.round(workout.sets.reduce((sum, s) => {
                      const convertedWeight = convertWeight(s.weight, s.weightUnit || 'kg', weightUnit);
                      return sum + (convertedWeight * s.reps);
                    }, 0)).toLocaleString()} {weightUnit}
                  </span>
                </div>
                )}

                {/* Edit Button (hidden in multi-select mode) */}
                {!isMultiSelectMode && (
                <button
                  onClick={(e) => handleEditClick(workout, e)}
                  style={{
                    marginTop: '16px',
                    width: '100%',
                    padding: '12px',
                    backgroundColor: 'white',
                    color: '#009dff',
                    fontSize: '15px',
                    fontWeight: 600,
                    border: '1px solid #009dff',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                  Edit Workout
                </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Edit Warning Alert */}
      <IonAlert
        isOpen={showEditWarning}
        onDidDismiss={() => {
          setShowEditWarning(false);
          setPendingEditWorkout(null);
        }}
        header="Edit Workout"
        message="You are about to edit a past workout. This will modify your workout history. Are you sure you want to continue?"
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
            cssClass: 'alert-button-cancel',
          },
          {
            text: 'Edit',
            handler: confirmEdit,
          },
        ]}
      />

      {/* Delete Warning Alert */}
      <IonAlert
        isOpen={showDeleteWarning}
        onDidDismiss={() => setShowDeleteWarning(false)}
        header="Delete Workout"
        message="This action cannot be undone. Are you sure you want to delete this workout?"
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
          },
          {
            text: 'Delete',
            role: 'destructive',
            handler: confirmDelete,
          },
        ]}
      />

      {/* Bulk Delete Warning Alert */}
      <IonAlert
        isOpen={showBulkDeleteWarning}
        onDidDismiss={() => setShowBulkDeleteWarning(false)}
        header="Delete Selected Sets"
        message={`Are you sure you want to delete ${selectedSets.size} set${selectedSets.size !== 1 ? 's' : ''}? This action cannot be undone.`}
        buttons={[
          {
            text: 'Cancel',
            role: 'cancel',
          },
          {
            text: 'Delete',
            role: 'destructive',
            handler: deleteSelectedSets,
          },
        ]}
      />

      {/* Edit Modal */}
      <IonModal isOpen={!!editingWorkout} onDidDismiss={() => setEditingWorkout(null)}>
        <IonContent>
          <div style={{
            minHeight: '100vh',
            backgroundColor: 'white',
            padding: '20px',
          }}>
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '24px',
            }}>
              <button
                onClick={() => setEditingWorkout(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#009dff',
                  fontSize: '17px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <span style={{ fontSize: '17px', fontWeight: 600, color: '#1c1c1e' }}>
                Edit Workout
              </span>
              <button
                onClick={saveEdit}
                disabled={saving}
                style={{
                  background: 'none',
                  border: 'none',
                  color: saving ? '#80ceff' : '#009dff',
                  fontSize: '17px',
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>

            {/* Date Picker */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                fontSize: '13px',
                color: '#8e8e93',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: '8px',
              }}>
                Date & Time
              </label>
              <button
                onClick={() => setShowDatePicker(true)}
                style={{
                  width: '100%',
                  padding: '16px',
                  backgroundColor: '#f5f5f7',
                  border: 'none',
                  borderRadius: '12px',
                  fontSize: '16px',
                  color: '#1c1c1e',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                {editDate ? new Date(editDate).toLocaleString() : 'Select date'}
              </button>
            </div>

            {/* Sets Editor */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                fontSize: '13px',
                color: '#8e8e93',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: '8px',
              }}>
                Sets
              </label>

              <div style={{
                display: 'grid',
                gridTemplateColumns: '60px 1fr 1fr 40px',
                gap: '8px',
                marginBottom: '8px',
                padding: '0 8px',
              }}>
                <span style={{ fontSize: '12px', color: '#8e8e93' }}>Type</span>
                <span style={{ fontSize: '12px', color: '#8e8e93', textAlign: 'center' }}>Weight</span>
                <span style={{ fontSize: '12px', color: '#8e8e93', textAlign: 'center' }}>Reps</span>
                <span></span>
              </div>

              {editSets.map((set) => (
                <div
                  key={set.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '60px 1fr 1fr 40px',
                    gap: '8px',
                    backgroundColor: '#f5f5f7',
                    borderRadius: '12px',
                    padding: '12px',
                    marginBottom: '8px',
                    alignItems: 'center',
                  }}
                >
                  <button
                    onClick={() => toggleEditSetType(set.id)}
                    style={{
                      padding: '6px 10px',
                      backgroundColor: set.isWarmup ? '#009dff' : '#e5e5ea',
                      color: set.isWarmup ? 'white' : '#1c1c1e',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    {set.isWarmup ? 'W' : 'Set'}
                  </button>
                  <input
                    type="text"
                    placeholder={weightUnit}
                    value={set.weight}
                    onChange={(e) => updateEditSet(set.id, 'weight', e.target.value.replace(/[^0-9.]/g, ''))}
                    style={{
                      width: '100%',
                      padding: '10px',
                      fontSize: '16px',
                      border: '1px solid #e5e5ea',
                      borderRadius: '8px',
                      textAlign: 'center',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <input
                    type="text"
                    placeholder="reps"
                    value={set.reps}
                    onChange={(e) => updateEditSet(set.id, 'reps', e.target.value.replace(/[^0-9]/g, ''))}
                    style={{
                      width: '100%',
                      padding: '10px',
                      fontSize: '16px',
                      border: '1px solid #e5e5ea',
                      borderRadius: '8px',
                      textAlign: 'center',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    onClick={() => removeEditSet(set.id)}
                    style={{
                      padding: '8px',
                      backgroundColor: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#ff3b30',
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}

              <button
                onClick={addEditSet}
                style={{
                  width: '100%',
                  padding: '14px',
                  backgroundColor: '#f5f5f7',
                  color: '#009dff',
                  fontSize: '15px',
                  fontWeight: 600,
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                }}
              >
                + Add Set
              </button>
            </div>

            {/* Delete Button */}
            <button
              onClick={handleDeleteClick}
              style={{
                width: '100%',
                padding: '16px',
                backgroundColor: 'transparent',
                color: '#ff3b30',
                fontSize: '17px',
                fontWeight: 600,
                border: '1px solid #ff3b30',
                borderRadius: '14px',
                cursor: 'pointer',
                marginTop: '20px',
              }}
            >
              Delete Workout
            </button>
          </div>

          {/* Date Picker Modal */}
          <IonModal isOpen={showDatePicker} onDidDismiss={() => setShowDatePicker(false)}>
            <IonContent>
              <div style={{ padding: '20px' }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '20px',
                }}>
                  <button
                    onClick={() => setShowDatePicker(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#009dff',
                      fontSize: '17px',
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <span style={{ fontSize: '17px', fontWeight: 600 }}>Select Date</span>
                  <button
                    onClick={() => setShowDatePicker(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#009dff',
                      fontSize: '17px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Done
                  </button>
                </div>
                <IonDatetime
                  value={editDate}
                  onIonChange={(e) => setEditDate(e.detail.value as string)}
                  presentation="date-time"
                  max={new Date().toISOString()}
                  style={{ width: '100%' }}
                />
              </div>
            </IonContent>
          </IonModal>
        </IonContent>
      </IonModal>

      {/* Toast */}
      <IonToast
        isOpen={showToast}
        onDidDismiss={() => setShowToast(false)}
        message={toastMessage}
        duration={2000}
        position="bottom"
      />
    </div>
  );
};

interface HowToTabProps {
  exercise: Exercise | CustomExercise;
  mediaPath: string;
}

const HowToTab: React.FC<HowToTabProps> = ({ exercise, mediaPath }) => {
  const isCustom = 'isCustom' in exercise && exercise.isCustom;

  return (
    <div style={{ padding: '20px' }}>
      {/* Video/Image */}
      <div style={{
        width: '100%',
        height: '250px',
        backgroundColor: 'white',
        borderRadius: '12px',
        marginBottom: '20px',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {mediaPath ? ( // Conditionally render based on mediaPath presence
          isCustom ? (
            <img
              src={mediaPath}
              alt={exercise.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          ) : (
            <video
              src={mediaPath}
              controls
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
              }}
            />
          )
        ) : (
          <svg // Fallback SVG when no mediaPath
            width="80"
            height="80"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#c7c7cc"
            strokeWidth="1.5"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
          </svg>
        )}
      </div>

      <h2 style={{
        fontSize: '20px',
        fontWeight: 600,
        color: '#1c1c1e',
        marginBottom: '16px',
      }}>
        Instructions
      </h2>

      <div style={{ color: '#1c1c1e', fontSize: '15px', lineHeight: 1.6 }}>
        <p style={{ marginBottom: '12px' }}>
          <strong>1. Setup:</strong> Position yourself properly for the {exercise.name.toLowerCase()}.
        </p>
        <p style={{ marginBottom: '12px' }}>
          <strong>2. Execution:</strong> Perform the movement with controlled motion.
        </p>
        <p style={{ marginBottom: '12px' }}>
          <strong>3. Breathing:</strong> Exhale during the effort phase, inhale during the return.
        </p>
        <p style={{ marginBottom: '12px' }}>
          <strong>4. Tips:</strong> Focus on the {exercise.muscleGroup.toLowerCase()} muscles throughout the movement.
        </p>
      </div>

      <div style={{
        marginTop: '20px',
        padding: '16px',
        backgroundColor: '#f5f5f7',
        borderRadius: '12px',
      }}>
        <p style={{ fontSize: '14px', color: '#8e8e93' }}>
          <strong>Equipment:</strong> {exercise.equipment}
        </p>
        <p style={{ fontSize: '14px', color: '#8e8e93', marginTop: '8px' }}>
          <strong>Primary Muscle:</strong> {exercise.muscleGroup}
        </p>
        {isCustom && (exercise as CustomExercise).exerciseType && (
          <p style={{ fontSize: '14px', color: '#8e8e93', marginTop: '8px' }}>
            <strong>Type:</strong> {(exercise as CustomExercise).exerciseType}
          </p>
        )}
        {isCustom && (exercise as CustomExercise).otherMuscles && (exercise as CustomExercise).otherMuscles.length > 0 && (
          <p style={{ fontSize: '14px', color: '#8e8e93', marginTop: '8px' }}>
            <strong>Other Muscles:</strong> {(exercise as CustomExercise).otherMuscles.join(', ')}
          </p>
        )}
      </div>
    </div>
  );
};

export default ExerciseDetail;
