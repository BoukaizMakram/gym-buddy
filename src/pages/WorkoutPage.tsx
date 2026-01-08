import { useState, useEffect } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButton,
  IonIcon,
  IonModal,
  IonSearchbar,
  IonList,
  IonItem,
  IonLabel,
  IonChip,
  IonActionSheet,
  IonSpinner,
  IonAlert,
} from '@ionic/react';
import {
  add,
  close,
  checkmark,
  trash,
  sparkles,
  chevronDown,
  stopwatch,
} from 'ionicons/icons';
import { useAuthStore } from '../store/authStore';
import { useWorkoutStore } from '../store/workoutStore';
import { getExerciseRecommendation } from '../services/aiCoach';
import type { Exercise, ExerciseSet, AIRecommendation } from '../types';
import { MUSCLE_GROUP_LABELS } from '../types';

// ============================================
// WORKOUT PAGE - Active Workout Tracking
// ============================================

const WorkoutPage: React.FC = () => {
  const { user } = useAuthStore();
  const {
    activeWorkout,
    exercises,
    startWorkout,
    addExerciseToWorkout,
    removeExerciseFromWorkout,
    addSet,
    updateSet,
    deleteSet,
    completeWorkout,
    cancelWorkout,
    loadExercises,
    isLoading,
  } = useWorkoutStore();

  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [showStartModal, setShowStartModal] = useState(false);
  const [showCancelAlert, setShowCancelAlert] = useState(false);
  const [workoutName, setWorkoutName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [loadingRecommendation, setLoadingRecommendation] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<Record<string, AIRecommendation>>({});
  const [elapsedTime, setElapsedTime] = useState(0);
  const [actionSheetExercise, setActionSheetExercise] = useState<string | null>(null);

  // Load exercises on mount
  useEffect(() => {
    if (user?.id) {
      loadExercises(user.id);
    }
  }, [user?.id, loadExercises]);

  // Timer for active workout
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedTime(0);
      return;
    }

    const startTime = new Date(activeWorkout.workout.started_at).getTime();

    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [activeWorkout]);

  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartWorkout = async () => {
    if (!user?.id || !workoutName.trim()) return;
    await startWorkout(workoutName.trim(), user.id);
    setShowStartModal(false);
    setWorkoutName('');
  };

  const handleAddExercise = async (exercise: Exercise) => {
    await addExerciseToWorkout(exercise);
    setShowExerciseModal(false);

    // Get AI recommendation
    if (user?.id) {
      setLoadingRecommendation(exercise.id);
      const rec = await getExerciseRecommendation(user.id, exercise);
      if (rec) {
        setRecommendations((prev) => ({ ...prev, [exercise.id]: rec }));
      }
      setLoadingRecommendation(null);
    }
  };

  const handleAddSet = async (workoutExerciseId: string, exerciseId: string) => {
    const rec = recommendations[exerciseId];
    const existingSets = activeWorkout?.exercises.find(
      (e) => e.workoutExercise.id === workoutExerciseId
    )?.sets || [];

    const lastSet = existingSets[existingSets.length - 1];

    await addSet(workoutExerciseId, {
      set_number: existingSets.length + 1,
      weight_kg: lastSet?.weight_kg || rec?.recommended_weight_kg || 20,
      reps: lastSet?.reps || rec?.recommended_reps || 10,
      rpe: null,
      is_warmup: false,
      is_dropset: false,
      is_failure: false,
      rest_seconds: null,
    });
  };

  const handleFinishWorkout = async () => {
    await completeWorkout();
    setRecommendations({});
  };

  const handleCancelWorkout = async () => {
    await cancelWorkout();
    setRecommendations({});
    setShowCancelAlert(false);
  };

  const filteredExercises = exercises.filter((e) => {
    const matchesSearch = e.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesMuscle = !selectedMuscle || e.muscle_group === selectedMuscle;
    return matchesSearch && matchesMuscle;
  });

  // No active workout - show start screen
  if (!activeWorkout) {
    return (
      <IonPage>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Workout</IonTitle>
          </IonToolbar>
        </IonHeader>

        <IonContent className="ion-padding">
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mb-6">
              <span className="text-5xl">🏋️</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Ready to Train?
            </h2>
            <p className="text-gray-500 mb-8 max-w-xs">
              Start a new workout session and track your exercises, weights, and reps
            </p>
            <IonButton
              onClick={() => setShowStartModal(true)}
              style={{ '--border-radius': '14px', height: '54px', width: '200px' }}
            >
              <IonIcon icon={add} slot="start" />
              Start Workout
            </IonButton>
          </div>

          {/* Start Workout Modal */}
          <IonModal isOpen={showStartModal} onDidDismiss={() => setShowStartModal(false)}>
            <IonHeader>
              <IonToolbar>
                <IonTitle>New Workout</IonTitle>
                <IonButton slot="end" fill="clear" onClick={() => setShowStartModal(false)}>
                  Cancel
                </IonButton>
              </IonToolbar>
            </IonHeader>
            <IonContent className="ion-padding">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-2">
                    Workout Name
                  </label>
                  <input
                    type="text"
                    value={workoutName}
                    onChange={(e) => setWorkoutName(e.target.value)}
                    placeholder="e.g., Push Day, Leg Day, Full Body"
                    className="ios-input w-full"
                    autoFocus
                  />
                </div>

                {/* Quick Templates */}
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-2">
                    Quick Select
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['Push Day', 'Pull Day', 'Leg Day', 'Upper Body', 'Lower Body', 'Full Body'].map(
                      (template) => (
                        <IonChip
                          key={template}
                          onClick={() => setWorkoutName(template)}
                          color={workoutName === template ? 'primary' : 'medium'}
                        >
                          {template}
                        </IonChip>
                      )
                    )}
                  </div>
                </div>

                <IonButton
                  expand="block"
                  onClick={handleStartWorkout}
                  disabled={!workoutName.trim() || isLoading}
                  style={{ '--border-radius': '14px', height: '50px', marginTop: '24px' }}
                >
                  {isLoading ? <IonSpinner /> : 'Start Workout'}
                </IonButton>
              </div>
            </IonContent>
          </IonModal>
        </IonContent>
      </IonPage>
    );
  }

  // Active workout view
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButton slot="start" fill="clear" onClick={() => setShowCancelAlert(true)}>
            <IonIcon icon={close} />
          </IonButton>
          <IonTitle>{activeWorkout.workout.name}</IonTitle>
          <IonButton slot="end" fill="clear" onClick={handleFinishWorkout}>
            <IonIcon icon={checkmark} />
          </IonButton>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        {/* Timer Bar */}
        <div className="bg-blue-500 text-white px-4 py-3 flex items-center justify-center gap-2">
          <IonIcon icon={stopwatch} />
          <span className="font-mono text-lg font-semibold">
            {formatTime(elapsedTime)}
          </span>
        </div>

        <div className="pb-24">
          {/* Exercises List */}
          {activeWorkout.exercises.map((exerciseEntry) => (
            <div key={exerciseEntry.workoutExercise.id} className="mb-4">
              {/* Exercise Header */}
              <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <span className="text-xl">🏋️</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {exerciseEntry.exercise.name}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {MUSCLE_GROUP_LABELS[exerciseEntry.exercise.muscle_group]}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActionSheetExercise(exerciseEntry.workoutExercise.id)}
                  className="p-2"
                >
                  <IonIcon icon={chevronDown} className="text-gray-400" />
                </button>
              </div>

              {/* AI Recommendation */}
              {loadingRecommendation === exerciseEntry.exercise.id ? (
                <div className="mx-4 mt-2 p-4 bg-purple-50 rounded-xl flex items-center gap-3">
                  <IonSpinner name="crescent" color="tertiary" />
                  <span className="text-purple-700 text-sm">Getting AI recommendation...</span>
                </div>
              ) : recommendations[exerciseEntry.exercise.id] && exerciseEntry.sets.length === 0 ? (
                <div className="mx-4 mt-2 ai-recommendation">
                  <div className="flex items-center gap-2 mb-2">
                    <IonIcon icon={sparkles} />
                    <span className="font-semibold">AI Recommendation</span>
                  </div>
                  <p className="text-sm opacity-90 mb-3">
                    {recommendations[exerciseEntry.exercise.id].reasoning}
                  </p>
                  <div className="ai-recommendation-values">
                    <div className="ai-value">
                      <div className="ai-value-number">
                        {recommendations[exerciseEntry.exercise.id].recommended_weight_kg}
                      </div>
                      <div className="ai-value-label">kg</div>
                    </div>
                    <div className="ai-value">
                      <div className="ai-value-number">
                        {recommendations[exerciseEntry.exercise.id].recommended_reps}
                      </div>
                      <div className="ai-value-label">reps</div>
                    </div>
                    <div className="ai-value">
                      <div className="ai-value-number">
                        {recommendations[exerciseEntry.exercise.id].recommended_sets}
                      </div>
                      <div className="ai-value-label">sets</div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Sets Table */}
              <div className="bg-white">
                {/* Header */}
                <div className="set-row text-xs text-gray-500 font-medium uppercase">
                  <div>Set</div>
                  <div className="text-center">Previous</div>
                  <div className="text-center">Weight</div>
                  <div className="text-center">Reps</div>
                  <div></div>
                </div>

                {/* Sets */}
                {exerciseEntry.sets.map((set, index) => (
                  <SetRow
                    key={set.id}
                    set={set}
                    setNumber={index + 1}
                    onUpdate={(data) => updateSet(set.id, data)}
                    onDelete={() => deleteSet(set.id, exerciseEntry.workoutExercise.id)}
                  />
                ))}

                {/* Add Set Button */}
                <button
                  onClick={() => handleAddSet(
                    exerciseEntry.workoutExercise.id,
                    exerciseEntry.exercise.id
                  )}
                  className="w-full py-3 text-blue-500 font-medium text-center border-t border-gray-100"
                >
                  + Add Set
                </button>
              </div>
            </div>
          ))}

          {/* Add Exercise Button */}
          <div className="px-4 pt-4">
            <IonButton
              expand="block"
              fill="outline"
              onClick={() => setShowExerciseModal(true)}
              style={{ '--border-radius': '12px' }}
            >
              <IonIcon icon={add} slot="start" />
              Add Exercise
            </IonButton>
          </div>
        </div>

        {/* Finish Workout FAB */}
        <div className="fixed bottom-20 left-0 right-0 px-4 safe-area-bottom">
          <IonButton
            expand="block"
            onClick={handleFinishWorkout}
            disabled={isLoading}
            style={{ '--border-radius': '14px', height: '54px' }}
            className="gradient-success"
          >
            {isLoading ? <IonSpinner /> : 'Finish Workout'}
          </IonButton>
        </div>

        {/* Exercise Selection Modal */}
        <IonModal isOpen={showExerciseModal} onDidDismiss={() => setShowExerciseModal(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>Add Exercise</IonTitle>
              <IonButton slot="end" fill="clear" onClick={() => setShowExerciseModal(false)}>
                Done
              </IonButton>
            </IonToolbar>
            <IonToolbar>
              <IonSearchbar
                value={searchQuery}
                onIonInput={(e) => setSearchQuery(e.detail.value || '')}
                placeholder="Search exercises"
              />
            </IonToolbar>
          </IonHeader>
          <IonContent>
            {/* Muscle Group Filters */}
            <div className="px-4 py-2 overflow-x-auto flex gap-2">
              <IonChip
                onClick={() => setSelectedMuscle(null)}
                color={!selectedMuscle ? 'primary' : 'medium'}
              >
                All
              </IonChip>
              {Object.entries(MUSCLE_GROUP_LABELS).map(([key, label]) => (
                <IonChip
                  key={key}
                  onClick={() => setSelectedMuscle(key)}
                  color={selectedMuscle === key ? 'primary' : 'medium'}
                >
                  {label}
                </IonChip>
              ))}
            </div>

            {/* Exercise List */}
            <IonList>
              {filteredExercises.map((exercise) => (
                <IonItem
                  key={exercise.id}
                  button
                  onClick={() => handleAddExercise(exercise)}
                >
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                    🏋️
                  </div>
                  <IonLabel>
                    <h2>{exercise.name}</h2>
                    <p>{MUSCLE_GROUP_LABELS[exercise.muscle_group]}</p>
                  </IonLabel>
                  {exercise.is_custom && (
                    <IonChip color="tertiary" slot="end">
                      Custom
                    </IonChip>
                  )}
                </IonItem>
              ))}
            </IonList>
          </IonContent>
        </IonModal>

        {/* Exercise Action Sheet */}
        <IonActionSheet
          isOpen={!!actionSheetExercise}
          onDidDismiss={() => setActionSheetExercise(null)}
          buttons={[
            {
              text: 'Remove Exercise',
              role: 'destructive',
              icon: trash,
              handler: () => {
                if (actionSheetExercise) {
                  removeExerciseFromWorkout(actionSheetExercise);
                }
              },
            },
            {
              text: 'Cancel',
              role: 'cancel',
            },
          ]}
        />

        {/* Cancel Workout Alert */}
        <IonAlert
          isOpen={showCancelAlert}
          onDidDismiss={() => setShowCancelAlert(false)}
          header="Cancel Workout?"
          message="Are you sure you want to cancel this workout? All progress will be lost."
          buttons={[
            {
              text: 'Keep Working Out',
              role: 'cancel',
            },
            {
              text: 'Cancel Workout',
              role: 'destructive',
              handler: handleCancelWorkout,
            },
          ]}
        />
      </IonContent>
    </IonPage>
  );
};

// ============================================
// SET ROW COMPONENT
// ============================================

interface SetRowProps {
  set: ExerciseSet;
  setNumber: number;
  onUpdate: (data: Partial<ExerciseSet>) => void;
  onDelete: () => void;
}

const SetRow: React.FC<SetRowProps> = ({ set, setNumber, onUpdate, onDelete }) => {
  const [weight, setWeight] = useState(set.weight_kg.toString());
  const [reps, setReps] = useState(set.reps.toString());

  const handleWeightBlur = () => {
    const value = parseFloat(weight) || 0;
    if (value !== set.weight_kg) {
      onUpdate({ weight_kg: value });
    }
  };

  const handleRepsBlur = () => {
    const value = parseInt(reps) || 0;
    if (value !== set.reps) {
      onUpdate({ reps: value });
    }
  };

  return (
    <div className="set-row">
      <div className="text-center font-semibold text-gray-900">
        {setNumber}
      </div>
      <div className="text-center text-gray-400 text-sm">
        --
      </div>
      <input
        type="number"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={handleWeightBlur}
        className="set-input"
        inputMode="decimal"
      />
      <input
        type="number"
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={handleRepsBlur}
        className="set-input"
        inputMode="numeric"
      />
      <button onClick={onDelete} className="text-red-500">
        <IonIcon icon={trash} />
      </button>
    </div>
  );
};

export default WorkoutPage;
