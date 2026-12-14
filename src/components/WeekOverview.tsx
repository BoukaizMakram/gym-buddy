import { WorkoutPlan, PlannedDay } from '../lib/firestore-schema';

interface WeekOverviewProps {
  plan: WorkoutPlan;
  onDayClick: (dayOfWeek: PlannedDay['dayOfWeek']) => void;
  selectedDay?: PlannedDay['dayOfWeek'];
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const WeekOverview: React.FC<WeekOverviewProps> = ({ plan, onDayClick, selectedDay }) => {
  const today = new Date().getDay() as PlannedDay['dayOfWeek'];

  const getDayProgress = (day: PlannedDay): { completed: number; total: number } => {
    if (day.isRestDay) {
      return { completed: 0, total: 0 };
    }
    const total = day.exercises.length;
    const completed = day.exercises.filter((ex) => ex.isCompleted).length;
    return { completed, total };
  };

  return (
    <div style={{ padding: '0 20px' }}>
      {/* Compact Week Row */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '24px',
        overflowX: 'auto',
        paddingBottom: '8px',
      }}>
        {plan.days.map((day) => {
          const progress = getDayProgress(day);
          const isToday = day.dayOfWeek === today;
          const isSelected = day.dayOfWeek === selectedDay;
          const isComplete = progress.total > 0 && progress.completed === progress.total;

          return (
            <button
              key={day.dayOfWeek}
              onClick={() => onDayClick(day.dayOfWeek)}
              style={{
                flex: 1,
                minWidth: '46px',
                padding: '12px 8px',
                borderRadius: '12px',
                border: isSelected ? '2px solid #009dff' : isToday ? '2px solid var(--text-secondary)' : '2px solid transparent',
                backgroundColor: isComplete
                  ? 'rgba(52, 199, 89, 0.15)'
                  : day.isRestDay
                  ? 'var(--bg-secondary)'
                  : 'var(--bg-secondary)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span style={{
                fontSize: '12px',
                fontWeight: 600,
                color: isSelected ? '#009dff' : 'var(--text-secondary)',
              }}>
                {DAY_NAMES[day.dayOfWeek]}
              </span>
              <span style={{
                fontSize: '16px',
                fontWeight: 700,
                color: isComplete ? '#34c759' : isSelected ? '#009dff' : 'var(--text-primary)',
              }}>
                {new Date(day.date).getDate()}
              </span>
              {day.isRestDay ? (
                <span style={{
                  fontSize: '10px',
                  color: 'var(--text-secondary)',
                }}>
                  Rest
                </span>
              ) : progress.total > 0 ? (
                <span style={{
                  fontSize: '10px',
                  color: isComplete ? '#34c759' : 'var(--text-secondary)',
                  fontWeight: isComplete ? 600 : 400,
                }}>
                  {progress.completed}/{progress.total}
                </span>
              ) : (
                <span style={{
                  fontSize: '10px',
                  color: 'var(--text-secondary)',
                }}>
                  Empty
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Detailed Day Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {plan.days.map((day) => {
          const progress = getDayProgress(day);
          const isToday = day.dayOfWeek === today;
          const progressPercent = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0;

          return (
            <div
              key={day.dayOfWeek}
              onClick={() => onDayClick(day.dayOfWeek)}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '16px',
                padding: '16px',
                cursor: 'pointer',
                border: isToday ? '2px solid #009dff' : '2px solid transparent',
              }}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}>
                    {DAY_NAMES_FULL[day.dayOfWeek]}
                  </span>
                  {isToday && (
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#009dff',
                      backgroundColor: 'rgba(0, 157, 255, 0.15)',
                      padding: '2px 8px',
                      borderRadius: '4px',
                    }}>
                      Today
                    </span>
                  )}
                </div>
                <span style={{
                  fontSize: '14px',
                  color: 'var(--text-secondary)',
                }}>
                  {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>

              {day.isRestDay ? (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: 'var(--text-secondary)',
                  fontSize: '14px',
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 18a5 5 0 00-10 0M12 9V2M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M8 6l4-4 4 4" />
                  </svg>
                  Rest Day
                </div>
              ) : (
                <>
                  {/* Exercise Summary */}
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    marginBottom: '12px',
                  }}>
                    {day.exercises.slice(0, 4).map((ex) => (
                      <span
                        key={ex.id}
                        style={{
                          fontSize: '12px',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          backgroundColor: ex.isCompleted ? 'rgba(52, 199, 89, 0.15)' : 'var(--bg-primary)',
                          color: ex.isCompleted ? '#34c759' : 'var(--text-secondary)',
                          textDecoration: ex.isCompleted ? 'line-through' : 'none',
                        }}
                      >
                        {ex.exerciseName}
                      </span>
                    ))}
                    {day.exercises.length > 4 && (
                      <span style={{
                        fontSize: '12px',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--bg-primary)',
                        color: 'var(--text-secondary)',
                      }}>
                        +{day.exercises.length - 4} more
                      </span>
                    )}
                    {day.exercises.length === 0 && (
                      <span style={{
                        fontSize: '13px',
                        color: 'var(--text-secondary)',
                      }}>
                        No exercises planned
                      </span>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {progress.total > 0 && (
                    <div>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '4px',
                      }}>
                        <span style={{
                          fontSize: '12px',
                          color: 'var(--text-secondary)',
                        }}>
                          Progress
                        </span>
                        <span style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          color: progressPercent === 100 ? '#34c759' : 'var(--text-primary)',
                        }}>
                          {progress.completed}/{progress.total} exercises
                        </span>
                      </div>
                      <div style={{
                        height: '6px',
                        backgroundColor: 'var(--bg-primary)',
                        borderRadius: '3px',
                        overflow: 'hidden',
                      }}>
                        <div style={{
                          width: `${progressPercent}%`,
                          height: '100%',
                          backgroundColor: progressPercent === 100 ? '#34c759' : '#009dff',
                          borderRadius: '3px',
                          transition: 'width 0.3s ease',
                        }} />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WeekOverview;
