import { IonContent, IonPage } from '@ionic/react';
import { useHistory, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { getExercises, searchExercises } from '../lib/exercises';
import { Exercise } from '../lib/firestore-schema';
import { getCustomExercises, CustomExercise } from '../lib/custom-exercises';
import { usePreferences } from '../lib/preferences-context';

interface LocationState {
  fromOnboarding?: boolean;
}

const AddExercise: React.FC = () => {
  const history = useHistory();
  const location = useLocation<LocationState>();
  const { preferences } = usePreferences();
  const weightUnit = preferences.weightUnit;
  const fromOnboarding = location.state?.fromOnboarding || false;
  const [searchQuery, setSearchQuery] = useState('');
  const [exercises, setExercises] = useState<(Exercise | CustomExercise)[]>([]);
  const [loading, setLoading] = useState(true);

  // Load exercises on mount
  useEffect(() => {
    loadExercises();
  }, []);

  // Search when query changes
  useEffect(() => {
    if (searchQuery.trim()) {
      handleSearch(searchQuery);
    } else {
      loadExercises();
    }
  }, [searchQuery]);

  const handleSearch = async (query: string) => {
    try {
      const q = query.toLowerCase().trim();

      // Search Firestore exercises
      const firestoreResults = await searchExercises(q);

      // Search custom exercises
      const customExercises = getCustomExercises();
      const customResults = customExercises.filter(e =>
        e.name.toLowerCase().includes(q) ||
        e.muscleGroup.toLowerCase().includes(q) ||
        e.equipment.toLowerCase().includes(q)
      );

      // Combine results
      setExercises([...customResults, ...firestoreResults]);
    } catch (error) {
      console.error('Error searching exercises:', error);
    }
  };

  const loadExercises = async () => {
    setLoading(true);
    try {
      // Get Firestore exercises
      const firestoreExercises = await getExercises(true);

      // Get custom exercises from local storage
      const customExercises = getCustomExercises();

      // Combine both lists
      const allExercises = [...customExercises, ...firestoreExercises];

      // Sort with popular exercises first, then alphabetically
      const sorted = sortWithPopularFirst(allExercises);
      setExercises(sorted);
    } catch (error) {
      console.error('Error loading exercises:', error);
    } finally {
      setLoading(false);
    }
  };

  // Sort exercises with popular ones first, then alphabetically
  const sortWithPopularFirst = (allExercises: (Exercise | CustomExercise)[]): (Exercise | CustomExercise)[] => {
    const popularIds = [
      'barbell-bench-press',
      'barbell-deadlift',
      'barbell-full-squat',
      'dumbbell-biceps-curl',
      'pull-up',
      'push-up',
      'dumbbell-seated-shoulder-press',
      'cable-bar-lateral-pulldown',
      'barbell-bent-over-row',
      'dumbbell-lateral-raise',
    ];

    const popular = popularIds
      .map(id => allExercises.find(e => e.id === id))
      .filter((e): e is Exercise | CustomExercise => e !== undefined);

    // Get remaining exercises sorted alphabetically
    const remaining = allExercises
      .filter(e => !popularIds.includes(e.id))
      .sort((a, b) => a.name.localeCompare(b.name));

    return [...popular, ...remaining];
  };

  const handleCancel = () => {
    if (fromOnboarding) {
      history.replace('/onboarding');
    } else {
      history.goBack();
    }
  };

  const handleCreate = () => {
    // Navigate to create custom exercise page
    history.push('/create-exercise');
  };

  const handleSelectExercise = (exercise: Exercise | CustomExercise) => {
    // Navigate to exercise detail page, passing onboarding state
    history.push(`/exercise/${exercise.id}`, { fromOnboarding });
  };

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
            borderBottom: '1px solid #f0f0f0',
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
            }}>
              Add Exercise
            </span>
            <button
              onClick={handleCreate}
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
              Create
            </button>
          </div>

          {/* Search Bar */}
          <div style={{ padding: '16px 20px 8px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#f5f5f7',
              borderRadius: '12px',
              padding: '12px 16px',
              gap: '10px',
            }}>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#8e8e93"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="text"
                placeholder="Search An Exercise"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'none',
                  fontSize: '16px',
                  color: '#1c1c1e',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Section Title */}
          <div style={{ padding: '16px 20px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{
              fontSize: '15px',
              fontWeight: 400,
              color: '#8e8e93',
            }}>
              {searchQuery ? 'Results' : 'All Exercises'} {!searchQuery && exercises.length > 0 ? `(${exercises.length})` : ''}
            </span>
            <span style={{
              fontSize: '13px',
              fontWeight: 600,
              color: '#009dff',
              backgroundColor: '#e8f4fd',
              padding: '4px 10px',
              borderRadius: '12px',
            }}>
              {weightUnit}
            </span>
          </div>

          {/* Exercise List */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0 20px 20px',
          }}>
            {loading ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#8e8e93',
              }}>
                Loading exercises...
              </div>
            ) : exercises.length === 0 ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#8e8e93',
              }}>
                No exercises found
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {exercises.map((exercise) => (
                  <ExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    onSelect={() => handleSelectExercise(exercise)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

interface ExerciseCardProps {
  exercise: Exercise | CustomExercise;
  onSelect: () => void;
}

const ExerciseCard: React.FC<ExerciseCardProps> = ({ exercise, onSelect }) => {
  const [thumbnailUrl, setThumbnailUrl] = useState('');

  useEffect(() => {
    // Check if it's a custom exercise
    if ('isCustom' in exercise && exercise.isCustom) {
      setThumbnailUrl(exercise.imageUrl || '');
    } else {
      // Get thumbnail URL for Firestore exercises - will use cached version if available
      const firestoreExercise = exercise as Exercise;
      const url = firestoreExercise.thumbnailUrl ||
        (firestoreExercise.videoUrl
          ? firestoreExercise.videoUrl.replace('/exercise_videos/', '/exercise_thumbnails/').replace('.mp4', '.jpg')
          : '');
      setThumbnailUrl(url);
    }
  }, [exercise]);

  return (
    <button
      onClick={onSelect}
      style={{
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        padding: '12px 16px',
        backgroundColor: '#f5f5f7',
        borderRadius: '12px',
        border: 'none',
        cursor: 'pointer',
        gap: '14px',
        textAlign: 'left',
      }}
    >
      {/* Exercise Thumbnail */}
      <div style={{
        width: '56px',
        height: '56px',
        borderRadius: '8px',
        backgroundColor: 'white',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}>
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={exercise.name}
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : null}
        {/* Fallback icon if no thumbnail */}
        {!thumbnailUrl && (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#8e8e93"
            strokeWidth="1.5"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
          </svg>
        )}
      </div>

      {/* Exercise Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '16px',
          fontWeight: 500,
          color: '#1c1c1e',
          marginBottom: '2px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          {exercise.name}
          {'isCustom' in exercise && exercise.isCustom && (
            <span style={{
              fontSize: '11px',
              fontWeight: 600,
              color: '#009dff',
              backgroundColor: '#e8f4fd',
              padding: '2px 8px',
              borderRadius: '10px',
              whiteSpace: 'nowrap',
            }}>
              Custom
            </span>
          )}
        </div>
        <div style={{
          fontSize: '14px',
          color: '#8e8e93',
        }}>
          {exercise.muscleGroup}
        </div>
      </div>

      {/* Arrow Icon */}
      <div style={{
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        border: '2px solid #1c1c1e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#1c1c1e"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </svg>
      </div>
    </button>
  );
};

export default AddExercise;
