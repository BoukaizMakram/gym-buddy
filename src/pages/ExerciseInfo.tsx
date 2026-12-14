import { IonContent, IonPage } from '@ionic/react';
import { useHistory, useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getExercise } from '../lib/exercises';
import { auth } from '../lib/firebase';
import { getWorkoutsForExercise } from '../lib/workouts';
import { WorkoutLog, Exercise } from '../lib/firestore-schema';
import { cacheExercise } from '../lib/media-cache';
import ExerciseProgressGraph, { ExerciseDataPoint } from '../components/ExerciseProgressGraph';
import { createDailyDataPoints, createWeeklyDataPoints, createMonthlyDataPoints } from '../lib/exercise-data-utils';
import { usePreferences } from '../lib/preferences-context';

const ExerciseInfo: React.FC = () => {
  const history = useHistory();
  const { exerciseId } = useParams<{ exerciseId: string }>();
  const { preferences } = usePreferences();
  const weightUnit = preferences.weightUnit;
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loadingExercise, setLoadingExercise] = useState(true);
  const [cachedVideoUrl, setCachedVideoUrl] = useState<string>('');
  const [dailyData, setDailyData] = useState<ExerciseDataPoint[]>([]);
  const [weeklyData, setWeeklyData] = useState<ExerciseDataPoint[]>([]);
  const [monthlyData, setMonthlyData] = useState<ExerciseDataPoint[]>([]);
  const [loadingGraph, setLoadingGraph] = useState(true);

  const userId = auth.currentUser?.uid;

  useEffect(() => {
    if (exerciseId) {
      loadExercise();
    }
  }, [exerciseId]);

  useEffect(() => {
    if (userId && exerciseId) {
      loadGraphData();
    }
  }, [userId, exerciseId, weightUnit]);

  const loadExercise = async () => {
    if (!exerciseId) return;
    setLoadingExercise(true);
    try {
      const ex = await getExercise(exerciseId);
      setExercise(ex);

      if (ex?.videoUrl) {
        cacheExercise(ex.videoUrl, ex.thumbnailUrl).then((cached) => {
          setCachedVideoUrl(cached.videoUrl);
        });
      }
    } catch (error) {
      console.error('Error loading exercise:', error);
    } finally {
      setLoadingExercise(false);
    }
  };

  const loadGraphData = async () => {
    if (!userId || !exerciseId) return;
    setLoadingGraph(true);
    try {
      const workouts = await getWorkoutsForExercise(userId, exerciseId, 50);

      // Convert workouts to all three data types, using user's preferred weight unit
      const daily = createDailyDataPoints(workouts, weightUnit);
      const weekly = createWeeklyDataPoints(workouts, weightUnit);
      const monthly = createMonthlyDataPoints(workouts, weightUnit);

      setDailyData(daily);
      setWeeklyData(weekly);
      setMonthlyData(monthly);
    } catch (error) {
      console.error('Error loading graph data:', error);
    } finally {
      setLoadingGraph(false);
    }
  };

  const handleBack = () => {
    history.goBack();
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
          <div style={{ padding: '20px', textAlign: 'center' }}>
            Exercise not found
          </div>
        </IonContent>
      </IonPage>
    );
  }

  const mediaPath = cachedVideoUrl || exercise.videoUrl || '';

  return (
    <IonPage>
      <IonContent scrollY={true}>
        <div className="page-content-wrapper" style={{
          minHeight: '100vh',
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
          }}>
            <button
              onClick={handleBack}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#009dff" strokeWidth="2">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              Back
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
            <div style={{ width: '60px' }} />
          </div>

          {/* Video */}
          <div style={{
            width: '100%',
            height: '280px',
            backgroundColor: '#f5f5f7',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {mediaPath ? (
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
            ) : (
              <svg
                width="80"
                height="80"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#c7c7cc"
                strokeWidth="1.5"
              >
                <rect x="2" y="2" width="20" height="20" rx="2" />
                <circle cx="8" cy="8" r="2" />
                <path d="M2 15l5-5 4 4 5-5 6 6" />
              </svg>
            )}
          </div>

          {/* Exercise Info */}
          <div style={{ padding: '20px' }}>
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
              marginBottom: '8px',
            }}>
              Primary: {exercise.muscleGroup}
            </p>
            <p style={{
              fontSize: '14px',
              color: '#8e8e93',
            }}>
              Equipment: {exercise.equipment}
            </p>
          </div>

          {/* Progress Graph */}
          <div style={{ padding: '0 20px 20px' }}>
            <h2 style={{
              fontSize: '18px',
              fontWeight: 600,
              color: '#1c1c1e',
              marginBottom: '12px',
            }}>
              Progress
            </h2>

            {loadingGraph ? (
              <div style={{
                backgroundColor: '#f5f5f7',
                borderRadius: '16px',
                padding: '40px 20px',
                textAlign: 'center',
                color: '#8e8e93',
              }}>
                Loading progress...
              </div>
            ) : dailyData.length === 0 ? (
              <div style={{
                backgroundColor: '#f5f5f7',
                borderRadius: '16px',
                padding: '40px 20px',
                textAlign: 'center',
                color: '#8e8e93',
              }}>
                No workout history yet
              </div>
            ) : (
              <ExerciseProgressGraph
                exerciseName=""
                dailyData={dailyData}
                weeklyData={weeklyData}
                monthlyData={monthlyData}
              />
            )}
          </div>

          {/* Instructions */}
          <div style={{ padding: '0 20px 20px' }}>
            <h2 style={{
              fontSize: '18px',
              fontWeight: 600,
              color: '#1c1c1e',
              marginBottom: '12px',
            }}>
              How To Perform
            </h2>

            <div style={{
              backgroundColor: '#f5f5f7',
              borderRadius: '16px',
              padding: '16px',
              color: '#1c1c1e',
              fontSize: '15px',
              lineHeight: 1.6,
            }}>
              <p style={{ marginBottom: '12px' }}>
                <strong>1. Setup:</strong> Position yourself properly for the {exercise.name.toLowerCase()}.
              </p>
              <p style={{ marginBottom: '12px' }}>
                <strong>2. Execution:</strong> Perform the movement with controlled motion.
              </p>
              <p style={{ marginBottom: '12px' }}>
                <strong>3. Breathing:</strong> Exhale during the effort phase, inhale during the return.
              </p>
              <p>
                <strong>4. Tips:</strong> Focus on the {exercise.muscleGroup.toLowerCase()} muscles throughout the movement.
              </p>
            </div>
          </div>

          {/* Add to Workout Button */}
          <div style={{ padding: '0 20px 40px' }}>
            <button
              onClick={() => history.push(`/exercise/${exerciseId}`)}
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
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              Add to Workout
            </button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default ExerciseInfo;
