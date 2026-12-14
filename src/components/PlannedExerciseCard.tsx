import { PlannedExercise } from '../lib/firestore-schema';

interface PlannedExerciseCardProps {
  exercise: PlannedExercise;
  onToggleComplete: (exerciseId: string, completed: boolean) => void;
  onExerciseClick: (exerciseId: string) => void;
  onRemove?: (exerciseId: string) => void;
  showAIReasoning?: boolean;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (exerciseId: string) => void;
}

const PlannedExerciseCard: React.FC<PlannedExerciseCardProps> = ({
  exercise,
  onToggleComplete,
  onExerciseClick,
  onRemove,
  showAIReasoning = false,
  isSelectMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSelectMode && onToggleSelect) {
      onToggleSelect(exercise.id);
    } else {
      onToggleComplete(exercise.id, !exercise.isCompleted);
    }
  };

  const handleCardClick = () => {
    if (isSelectMode && onToggleSelect) {
      onToggleSelect(exercise.id);
    } else {
      onExerciseClick(exercise.exerciseId);
    }
  };

  const handleRemoveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onRemove) {
      onRemove(exercise.id);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        backgroundColor: isSelected ? 'rgba(255, 59, 48, 0.1)' : 'var(--bg-secondary)',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '12px',
        cursor: 'pointer',
        opacity: exercise.isCompleted && !isSelectMode ? 0.7 : 1,
        transition: 'all 0.2s ease',
        border: isSelected ? '2px solid #ff3b30' : '2px solid transparent',
      }}
    >
      {/* Checkbox / Selection indicator */}
      <button
        onClick={handleCheckboxClick}
        style={{
          width: '28px',
          height: '28px',
          minWidth: '28px',
          borderRadius: isSelectMode ? '6px' : '50%',
          border: isSelectMode
            ? isSelected
              ? 'none'
              : '2px solid var(--text-secondary)'
            : exercise.isCompleted
            ? 'none'
            : '2px solid var(--text-secondary)',
          backgroundColor: isSelectMode
            ? isSelected
              ? '#ff3b30'
              : 'transparent'
            : exercise.isCompleted
            ? '#34c759'
            : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: '16px',
          cursor: 'pointer',
        }}
      >
        {isSelectMode ? (
          isSelected && (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )
        ) : (
          exercise.isCompleted && (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )
        )}
      </button>

      {/* Exercise Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '16px',
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginBottom: '4px',
          textDecoration: exercise.isCompleted && !isSelectMode ? 'line-through' : 'none',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {exercise.exerciseName}
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          fontSize: '14px',
          color: 'var(--text-secondary)',
        }}>
          <span style={{
            backgroundColor: 'var(--bg-primary)',
            padding: '4px 8px',
            borderRadius: '6px',
            fontSize: '12px',
            textTransform: 'capitalize',
          }}>
            {exercise.muscleGroup}
          </span>
          <span>{exercise.targetSets} sets</span>
          <span>{exercise.targetReps} reps</span>
          {exercise.targetWeight && (
            <span>{exercise.targetWeight} kg</span>
          )}
        </div>

        {/* AI Reasoning (optional) */}
        {showAIReasoning && exercise.aiReasoning && !isSelectMode && (
          <div style={{
            marginTop: '8px',
            padding: '8px 12px',
            backgroundColor: 'rgba(0, 157, 255, 0.1)',
            borderRadius: '8px',
            fontSize: '13px',
            color: '#009dff',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
          }}>
            <span style={{ fontSize: '14px' }}>AI</span>
            <span>{exercise.aiReasoning}</span>
          </div>
        )}
      </div>

      {/* Badge & Actions */}
      {!isSelectMode && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginLeft: '12px',
        }}>
          {exercise.addedBy === 'ai' && (
            <span style={{
              backgroundColor: 'rgba(0, 157, 255, 0.15)',
              color: '#009dff',
              fontSize: '10px',
              fontWeight: 600,
              padding: '4px 6px',
              borderRadius: '4px',
            }}>
              AI
            </span>
          )}

          {onRemove && (
            <button
              onClick={handleRemoveClick}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: 'transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--text-secondary)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          )}

          {/* Chevron */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-secondary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      )}
    </div>
  );
};

export default PlannedExerciseCard;
