import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  useIonViewWillEnter,
} from '@ionic/react';
import { RefresherEventDetail } from '@ionic/core';
import { useEffect, useState } from 'react';
import { auth } from '../lib/firebase';
import { useHistory } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { getRecentWorkouts } from '../lib/workouts';
import { WorkoutLog, WorkoutPlan, PlannedDay, PlannedExercise, AggregatedData, Exercise } from '../lib/firestore-schema';
import BottomNav from '../components/BottomNav';
import ExerciseProgressGraph, { ExerciseDataPoint } from '../components/ExerciseProgressGraph';
import PlannedExerciseCard from '../components/PlannedExerciseCard';
import WeekOverview from '../components/WeekOverview';
import BodyScanModal from '../components/BodyScanModal';
import { createDailyDataPoints, createWeeklyDataPoints, createMonthlyDataPoints } from '../lib/exercise-data-utils';
import { usePreferences } from '../lib/preferences-context';
import { getFitnessProfile } from '../lib/fitness-profile';
import { getExercises } from '../lib/exercises';
import {
  getActiveWorkoutPlan,
  createWorkoutPlan,
  markExerciseComplete,
  removeExerciseFromPlan,
  createEmptyWeekPlan,
} from '../lib/workout-plans';
import { generateWeeklyRoutine } from '../lib/gemini';
import { UserFitnessProfile, BodyScanAnalysis } from '../lib/firestore-schema';

type TabType = 'today' | 'week' | 'progress';

interface ExerciseGraphData {
  exerciseId: string;
  exerciseName: string;
  dailyData: ExerciseDataPoint[];
  weeklyData: ExerciseDataPoint[];
  monthlyData: ExerciseDataPoint[];
}

const Workout: React.FC = () => {
  const history = useHistory();
  const { preferences, hapticImpact, hapticSelection } = usePreferences();
  const weightUnit = preferences.weightUnit;

  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('today');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Plan state
  const [workoutPlan, setWorkoutPlan] = useState<WorkoutPlan | null>(null);
  const [fitnessProfile, setFitnessProfile] = useState<UserFitnessProfile | null>(null);
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);

  // Progress tab state
  const [exerciseGraphs, setExerciseGraphs] = useState<ExerciseGraphData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Body scan modal
  const [showBodyScan, setShowBodyScan] = useState(false);

  // Multiselect mode
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<Set<string>>(new Set());

  // Selected day for week view
  const [selectedDay, setSelectedDay] = useState<PlannedDay['dayOfWeek']>(
    new Date().getDay() as PlannedDay['dayOfWeek']
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        history.replace('/signup');
      } else {
        setUser(currentUser);
        await loadData(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, [history]);

  useIonViewWillEnter(() => {
    if (user) {
      loadData(user.uid);
    }
  });

  useEffect(() => {
    if (user && activeTab === 'progress') {
      loadWorkouts(user.uid);
    }
  }, [activeTab, weightUnit]);

  const loadData = async (userId: string) => {
    setLoading(true);
    try {
      // Load exercises from database
      const exercises = await getExercises();
      setAvailableExercises(exercises);

      // Load fitness profile
      const profile = await getFitnessProfile(userId);
      setFitnessProfile(profile);

      // Load active workout plan
      const plan = await getActiveWorkoutPlan(userId);
      setWorkoutPlan(plan);

      // If user wants AI plan but doesn't have one, generate it
      if (profile?.wantsAIPlan && !plan && exercises.length > 0) {
        await handleGeneratePlan(userId, profile, exercises);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadWorkouts = async (userId: string) => {
    try {
      const workouts = await getRecentWorkouts(userId, 100);

      const exerciseMap = new Map<string, WorkoutLog[]>();
      workouts.forEach((workout) => {
        const existing = exerciseMap.get(workout.exerciseId) || [];
        existing.push(workout);
        exerciseMap.set(workout.exerciseId, existing);
      });

      const graphsData: ExerciseGraphData[] = [];

      exerciseMap.forEach((exerciseWorkouts, exerciseId) => {
        const dailyData = createDailyDataPoints(exerciseWorkouts, weightUnit);
        const weeklyData = createWeeklyDataPoints(exerciseWorkouts, weightUnit);
        const monthlyData = createMonthlyDataPoints(exerciseWorkouts, weightUnit);

        if (dailyData.length > 0) {
          graphsData.push({
            exerciseId,
            exerciseName: exerciseWorkouts[0].exerciseName,
            dailyData,
            weeklyData,
            monthlyData,
          });
        }
      });

      graphsData.sort((a, b) => {
        const aRecent = exerciseMap.get(a.exerciseId)?.[0]?.completedAt || 0;
        const bRecent = exerciseMap.get(b.exerciseId)?.[0]?.completedAt || 0;
        return bRecent - aRecent;
      });

      setExerciseGraphs(graphsData);
    } catch (error) {
      console.error('Error loading workouts:', error);
    }
  };

  const handleGeneratePlan = async (
    userId: string,
    profile: UserFitnessProfile,
    exercises?: Exercise[],
    bodyScan?: BodyScanAnalysis
  ) => {
    setGenerating(true);
    try {
      const exerciseList = exercises || availableExercises;
      if (exerciseList.length === 0) {
        throw new Error('No exercises available');
      }

      // Get workout history for better recommendations
      const workouts = await getRecentWorkouts(userId, 50);
      const aggregatedData = aggregateWorkoutHistory(workouts);

      // Generate AI plan
      const plannedDays = await generateWeeklyRoutine(profile, exerciseList, aggregatedData, bodyScan);

      // Save the plan
      const plan = await createWorkoutPlan(userId, plannedDays, bodyScan ? 'body_scan' : 'ai');
      setWorkoutPlan(plan);

      hapticImpact('medium');
    } catch (error) {
      console.error('Error generating plan:', error);
    } finally {
      setGenerating(false);
    }
  };

  const aggregateWorkoutHistory = (workouts: WorkoutLog[]): AggregatedData => {
    const exerciseMap = new Map<string, WorkoutLog[]>();
    workouts.forEach((w) => {
      const existing = exerciseMap.get(w.exerciseId) || [];
      existing.push(w);
      exerciseMap.set(w.exerciseId, existing);
    });

    const exerciseSummaries = Array.from(exerciseMap.entries()).map(([exerciseId, logs]) => {
      const avgWeight = logs.reduce((sum, log) => {
        const maxWeight = Math.max(...log.sets.map((s) => s.weight));
        return sum + maxWeight;
      }, 0) / logs.length;

      return {
        exerciseId,
        exerciseName: logs[0].exerciseName,
        totalWorkouts: logs.length,
        avgWeight: Math.round(avgWeight),
        weightUnit: weightUnit,
        lastWorkout: logs[0].completedAt,
        trend: 'plateauing' as const,
      };
    });

    return {
      exerciseSummaries,
      totalWorkouts: workouts.length,
      dateRange: {
        start: workouts[workouts.length - 1]?.completedAt || Date.now(),
        end: workouts[0]?.completedAt || Date.now(),
      },
      uniqueExercises: exerciseMap.size,
    };
  };

  const handleToggleComplete = async (exerciseId: string, completed: boolean) => {
    if (!user || !workoutPlan) return;

    hapticSelection();

    try {
      await markExerciseComplete(user.uid, workoutPlan.id, exerciseId, completed);

      // Update local state
      setWorkoutPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          days: prev.days.map((day) => ({
            ...day,
            exercises: day.exercises.map((ex) =>
              ex.id === exerciseId
                ? { ...ex, isCompleted: completed, completedAt: completed ? Date.now() : undefined }
                : ex
            ),
          })),
        };
      });
    } catch (error) {
      console.error('Error toggling exercise:', error);
    }
  };

  const handleRemoveExercise = async (exerciseId: string) => {
    if (!user || !workoutPlan) return;

    hapticImpact('light');

    try {
      await removeExerciseFromPlan(user.uid, workoutPlan.id, exerciseId);

      // Update local state
      setWorkoutPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          days: prev.days.map((day) => ({
            ...day,
            exercises: day.exercises.filter((ex) => ex.id !== exerciseId),
          })),
        };
      });
    } catch (error) {
      console.error('Error removing exercise:', error);
    }
  };

  const handleExerciseClick = (exerciseId: string) => {
    hapticSelection();
    history.push(`/exercise/${exerciseId}`);
  };

  const handleAddExercise = () => {
    hapticImpact('medium');
    history.push('/add-exercise');
  };

  const handleProfileClick = () => {
    hapticImpact('light');
    history.push('/profile');
  };

  const handleDayClick = (dayOfWeek: PlannedDay['dayOfWeek']) => {
    hapticSelection();
    setSelectedDay(dayOfWeek);
  };

  const handleBodyScanComplete = async (analysis: BodyScanAnalysis) => {
    if (!user || !fitnessProfile) return;
    await handleGeneratePlan(user.uid, fitnessProfile, availableExercises, analysis);
  };

  const handleRefresh = async (event: CustomEvent<RefresherEventDetail>) => {
    if (user) {
      await loadData(user.uid);
      if (activeTab === 'progress') {
        await loadWorkouts(user.uid);
      }
    }
    event.detail.complete();
  };

  const handleRegeneratePlan = async () => {
    if (!user || !fitnessProfile) return;
    await handleGeneratePlan(user.uid, fitnessProfile, availableExercises);
  };

  // Multiselect handlers
  const toggleSelectMode = () => {
    hapticImpact('light');
    setIsSelectMode(!isSelectMode);
    setSelectedExerciseIds(new Set());
  };

  const toggleExerciseSelection = (exerciseId: string) => {
    hapticSelection();
    const newSelected = new Set(selectedExerciseIds);
    if (newSelected.has(exerciseId)) {
      newSelected.delete(exerciseId);
    } else {
      newSelected.add(exerciseId);
    }
    setSelectedExerciseIds(newSelected);
  };

  const handleDeleteSelected = async () => {
    if (!user || !workoutPlan || selectedExerciseIds.size === 0) return;

    hapticImpact('medium');

    try {
      // Remove all selected exercises
      for (const exerciseId of selectedExerciseIds) {
        await removeExerciseFromPlan(user.uid, workoutPlan.id, exerciseId);
      }

      // Update local state
      setWorkoutPlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          days: prev.days.map((day) => ({
            ...day,
            exercises: day.exercises.filter((ex) => !selectedExerciseIds.has(ex.id)),
          })),
        };
      });

      // Exit select mode
      setIsSelectMode(false);
      setSelectedExerciseIds(new Set());
    } catch (error) {
      console.error('Error deleting exercises:', error);
    }
  };

  const handleCreateEmptyPlan = async () => {
    if (!user) return;

    setGenerating(true);
    try {
      const emptyDays = createEmptyWeekPlan();
      const plan = await createWorkoutPlan(user.uid, emptyDays, 'user');
      setWorkoutPlan(plan);
      hapticImpact('medium');
    } catch (error) {
      console.error('Error creating empty plan:', error);
    } finally {
      setGenerating(false);
    }
  };

  // Get today's exercises
  const today = new Date().getDay() as PlannedDay['dayOfWeek'];
  const todaysDay = workoutPlan?.days.find((d) => d.dayOfWeek === today);
  const todaysExercises = todaysDay?.exercises || [];
  const isRestDay = todaysDay?.isRestDay ?? true;

  const filteredExerciseGraphs = searchQuery
    ? exerciseGraphs.filter((g) => g.exerciseName.toLowerCase().includes(searchQuery.toLowerCase()))
    : exerciseGraphs;

  const renderTabs = () => (
    <div
      style={{
        display: 'flex',
        backgroundColor: 'var(--bg-secondary)',
        borderRadius: '12px',
        padding: '4px',
        margin: '0 20px 16px',
      }}
    >
      {(['today', 'week', 'progress'] as TabType[]).map((tab) => (
        <button
          key={tab}
          onClick={() => {
            hapticSelection();
            setActiveTab(tab);
          }}
          style={{
            flex: 1,
            padding: '10px 16px',
            backgroundColor: activeTab === tab ? 'var(--bg-primary)' : 'transparent',
            color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontSize: '14px',
            fontWeight: 600,
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            textTransform: 'capitalize',
          }}
        >
          {tab === 'week' ? 'This Week' : tab}
        </button>
      ))}
    </div>
  );

  const renderEmptyState = () => (
    <div
      style={{
        padding: '40px 20px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: '80px',
          height: '80px',
          borderRadius: '20px',
          backgroundColor: 'var(--bg-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px',
        }}
      >
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      </div>

      <h2
        style={{
          fontSize: '20px',
          fontWeight: 700,
          color: 'var(--text-primary)',
          marginBottom: '8px',
        }}
      >
        No Workout Plan Yet
      </h2>

      <p
        style={{
          fontSize: '15px',
          color: 'var(--text-secondary)',
          marginBottom: '32px',
        }}
      >
        Generate an AI-powered workout plan or create your own
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button
          onClick={() => fitnessProfile && user && handleGeneratePlan(user.uid, fitnessProfile, availableExercises)}
          disabled={generating || !fitnessProfile || availableExercises.length === 0}
          style={{
            width: '100%',
            padding: '16px',
            backgroundColor: '#009dff',
            color: 'white',
            fontSize: '16px',
            fontWeight: 600,
            border: 'none',
            borderRadius: '12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            opacity: generating ? 0.7 : 1,
          }}
        >
          {generating ? (
            <>
              <IonSpinner name="circular" style={{ width: '20px', height: '20px' }} />
              Generating...
            </>
          ) : (
            <>
              <span style={{ fontSize: '18px' }}>AI</span>
              Generate AI Plan
            </>
          )}
        </button>

        <button
          onClick={() => setShowBodyScan(true)}
          style={{
            width: '100%',
            padding: '16px',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            fontSize: '16px',
            fontWeight: 600,
            border: 'none',
            borderRadius: '12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          Body Scan
        </button>

        <button
          onClick={handleCreateEmptyPlan}
          disabled={generating}
          style={{
            width: '100%',
            padding: '16px',
            backgroundColor: 'transparent',
            color: 'var(--text-secondary)',
            fontSize: '16px',
            fontWeight: 500,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Start with empty plan
        </button>
      </div>
    </div>
  );

  const renderTodayTab = () => {
    if (!workoutPlan) {
      return renderEmptyState();
    }

    return (
      <div style={{ padding: '0 20px 100px' }}>
        {/* Today's Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <div>
            <h2
              style={{
                fontSize: '18px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {new Date().toLocaleDateString('en-US', { weekday: 'long' })}
            </h2>
            <p
              style={{
                fontSize: '14px',
                color: 'var(--text-secondary)',
                margin: 0,
              }}
            >
              {isRestDay ? 'Rest Day' : `${todaysExercises.length} exercises planned`}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Edit/Done button for multiselect */}
            {!isRestDay && todaysExercises.length > 0 && (
              <button
                onClick={toggleSelectMode}
                style={{
                  padding: '8px 16px',
                  backgroundColor: isSelectMode ? '#009dff' : 'var(--bg-secondary)',
                  color: isSelectMode ? 'white' : 'var(--text-primary)',
                  fontSize: '14px',
                  fontWeight: 600,
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                }}
              >
                {isSelectMode ? 'Done' : 'Edit'}
              </button>
            )}

            {/* Progress badge */}
            {!isRestDay && todaysExercises.length > 0 && !isSelectMode && (
              <div
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                  {todaysExercises.filter((e) => e.isCompleted).length}/{todaysExercises.length}
                </span>
                <div
                  style={{
                    width: '60px',
                    height: '6px',
                    backgroundColor: 'var(--bg-primary)',
                    borderRadius: '3px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${(todaysExercises.filter((e) => e.isCompleted).length / todaysExercises.length) * 100}%`,
                      height: '100%',
                      backgroundColor:
                        todaysExercises.filter((e) => e.isCompleted).length === todaysExercises.length
                          ? '#34c759'
                          : '#009dff',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Multiselect Delete Bar */}
        {isSelectMode && selectedExerciseIds.size > 0 && (
          <div
            style={{
              backgroundColor: '#ff3b30',
              borderRadius: '12px',
              padding: '12px 16px',
              marginBottom: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'white', fontSize: '14px', fontWeight: 600 }}>
              {selectedExerciseIds.size} selected
            </span>
            <button
              onClick={handleDeleteSelected}
              style={{
                backgroundColor: 'white',
                color: '#ff3b30',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Delete
            </button>
          </div>
        )}

        {/* Rest Day */}
        {isRestDay ? (
          <div
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '16px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                backgroundColor: 'rgba(52, 199, 89, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#34c759" strokeWidth="2">
                <path d="M17 18a5 5 0 00-10 0M12 9V2M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M8 6l4-4 4 4" />
              </svg>
            </div>
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 600,
                color: 'var(--text-primary)',
                marginBottom: '8px',
              }}
            >
              Rest Day
            </h3>
            <p
              style={{
                fontSize: '14px',
                color: 'var(--text-secondary)',
              }}
            >
              Take it easy today. Recovery is essential for muscle growth.
            </p>
          </div>
        ) : todaysExercises.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '16px',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <p
              style={{
                fontSize: '15px',
                color: 'var(--text-secondary)',
                marginBottom: '16px',
              }}
            >
              No exercises planned for today
            </p>
            <button
              onClick={handleAddExercise}
              style={{
                padding: '14px 24px',
                backgroundColor: '#009dff',
                color: 'white',
                fontSize: '16px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
              }}
            >
              Add Exercise
            </button>
          </div>
        ) : (
          <>
            {/* Exercise List */}
            {todaysExercises
              .sort((a, b) => a.order - b.order)
              .map((exercise) => (
                <PlannedExerciseCard
                  key={exercise.id}
                  exercise={exercise}
                  onToggleComplete={handleToggleComplete}
                  onExerciseClick={handleExerciseClick}
                  onRemove={isSelectMode ? undefined : handleRemoveExercise}
                  isSelectMode={isSelectMode}
                  isSelected={selectedExerciseIds.has(exercise.id)}
                  onToggleSelect={toggleExerciseSelection}
                />
              ))}

            {/* Add Exercise Button */}
            <button
              onClick={handleAddExercise}
              style={{
                width: '100%',
                padding: '14px',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: '15px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '8px',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add Exercise
            </button>
          </>
        )}

        {/* Action Buttons */}
        <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
          <button
            onClick={handleRegeneratePlan}
            disabled={generating}
            style={{
              flex: 1,
              padding: '14px',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: '14px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            {generating ? <IonSpinner name="circular" style={{ width: '16px', height: '16px' }} /> : 'AI'}
            Regenerate
          </button>
          <button
            onClick={() => setShowBodyScan(true)}
            style={{
              flex: 1,
              padding: '14px',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: '14px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            Body Scan
          </button>
        </div>
      </div>
    );
  };

  const renderWeekTab = () => {
    if (!workoutPlan) {
      return renderEmptyState();
    }

    return (
      <div style={{ paddingBottom: '100px' }}>
        <WeekOverview plan={workoutPlan} onDayClick={handleDayClick} selectedDay={selectedDay} />
      </div>
    );
  };

  const renderProgressTab = () => (
    <div style={{ padding: '0 20px 100px' }}>
      {/* Search Bar */}
      <div style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '12px',
            padding: '12px 16px',
            gap: '10px',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Search exercises"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              background: 'none',
              fontSize: '15px',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {/* Section Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <h2
          style={{
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            margin: 0,
          }}
        >
          Exercise Progress
        </h2>
      </div>

      {/* Exercise Graphs */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <IonSpinner name="circular" color="primary" />
        </div>
      ) : filteredExerciseGraphs.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '16px',
            padding: '32px',
            textAlign: 'center',
          }}
        >
          <p style={{ fontSize: '15px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            No exercise data yet
          </p>
          <button
            onClick={handleAddExercise}
            style={{
              padding: '14px 24px',
              backgroundColor: '#009dff',
              color: 'white',
              fontSize: '16px',
              fontWeight: 600,
              border: 'none',
              borderRadius: '12px',
              cursor: 'pointer',
            }}
          >
            Log Your First Workout
          </button>
        </div>
      ) : (
        filteredExerciseGraphs.map((exercise) => (
          <ExerciseProgressGraph
            key={exercise.exerciseId}
            exerciseName={exercise.exerciseName}
            dailyData={exercise.dailyData}
            weeklyData={exercise.weeklyData}
            monthlyData={exercise.monthlyData}
            onExerciseClick={() => handleExerciseClick(exercise.exerciseId)}
          />
        ))
      )}
    </div>
  );

  return (
    <IonPage>
      {/* Fixed Header */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          backgroundColor: 'var(--bg-primary)',
          zIndex: 1000,
          borderBottom: '1px solid transparent',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            paddingTop: '48px',
          }}
        >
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
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-primary)" strokeWidth="2">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          </button>

          {/* Title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>Workout Planner</span>
          </div>

          {/* Add Button */}
          <button
            onClick={handleAddExercise}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              backgroundColor: '#009dff',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </div>

      <IonContent scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh} style={{ marginTop: '104px' }}>
          <IonRefresherContent pullingIcon={undefined} refreshingSpinner="circular" />
        </IonRefresher>

        <div style={{ paddingTop: '104px' }}>
          {renderTabs()}

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
              <IonSpinner name="circular" color="primary" />
            </div>
          ) : (
            <>
              {activeTab === 'today' && renderTodayTab()}
              {activeTab === 'week' && renderWeekTab()}
              {activeTab === 'progress' && renderProgressTab()}
            </>
          )}
        </div>
      </IonContent>

      <BottomNav />

      {/* Body Scan Modal */}
      <BodyScanModal
        isOpen={showBodyScan}
        onClose={() => setShowBodyScan(false)}
        onScanComplete={handleBodyScanComplete}
        availableExercises={availableExercises}
      />
    </IonPage>
  );
};

export default Workout;
