import { useEffect, useState } from 'react';
import {
  IonPage,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonIcon,
  IonSkeletonText,
} from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { add, flame, barbell, trophy, trendingUp, chevronForward } from 'ionicons/icons';
import { format, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import { useAuthStore } from '../store/authStore';
import { useWorkoutStore } from '../store/workoutStore';
import { getMotivationalTip } from '../services/aiCoach';

// ============================================
// HOME PAGE - Clean Minimal Dashboard
// ============================================

const HomePage: React.FC = () => {
  const history = useHistory();
  const { user } = useAuthStore();
  const { workoutHistory, loadWorkoutHistory, isLoading } = useWorkoutStore();

  const [tip, setTip] = useState<string>('');
  const [tipLoading, setTipLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadWorkoutHistory(user.id);
      loadTip();
    }
  }, [user?.id, loadWorkoutHistory]);

  const loadTip = async () => {
    setTipLoading(true);
    const motivationalTip = await getMotivationalTip();
    setTip(motivationalTip);
    setTipLoading(false);
  };

  const handleRefresh = async (event: CustomEvent) => {
    if (user?.id) {
      await Promise.all([
        loadWorkoutHistory(user.id),
        loadTip(),
      ]);
    }
    event.detail.complete();
  };

  // Calculate weekly stats
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });

  const thisWeekWorkouts = workoutHistory.filter((w) =>
    w.workout.completed_at &&
    isWithinInterval(new Date(w.workout.completed_at), { start: weekStart, end: weekEnd })
  );

  const weeklyStats = {
    workouts: thisWeekWorkouts.length,
    totalSets: thisWeekWorkouts.reduce((sum, w) => sum + w.totalSets, 0),
    totalVolume: thisWeekWorkouts.reduce((sum, w) => sum + w.totalVolume, 0),
    streak: calculateStreak(workoutHistory),
  };

  function calculateStreak(history: typeof workoutHistory): number {
    if (history.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - i);

      const hasWorkout = history.some((w) => {
        if (!w.workout.completed_at) return false;
        const workoutDate = new Date(w.workout.completed_at);
        workoutDate.setHours(0, 0, 0, 0);
        return workoutDate.getTime() === checkDate.getTime();
      });

      if (hasWorkout) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    return streak;
  }

  const greeting = getGreeting();

  function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <div className="px-5 pb-8 pt-16 safe-area-top">
          {/* Welcome Section */}
          <div className="mb-8">
            <p className="text-[#9CA3AF] text-base">{greeting},</p>
            <h1 className="text-2xl font-bold text-[#1A1A2E] mt-1">
              {user?.full_name?.split(' ')[0] || 'Athlete'}
            </h1>
          </div>

          {/* AI Tip Card */}
          <div className="gradient-primary rounded-3xl p-5 mb-8 shadow-blue">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
                <span className="text-2xl">💡</span>
              </div>
              <div className="flex-1">
                <h3 className="text-white font-semibold text-base mb-2">Today's Tip</h3>
                {tipLoading ? (
                  <div className="space-y-2">
                    <div className="h-4 bg-white/20 rounded w-full" />
                    <div className="h-4 bg-white/20 rounded w-3/4" />
                  </div>
                ) : (
                  <p className="text-white/90 text-sm leading-relaxed">{tip}</p>
                )}
              </div>
            </div>
          </div>

          {/* Start Workout Button */}
          <button
            onClick={() => history.push('/tabs/workout')}
            className="btn-primary mb-8"
          >
            <IonIcon icon={add} className="text-xl mr-2" />
            Start Workout
          </button>

          {/* Weekly Stats */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-[#1A1A2E] mb-4">
              This Week
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <div className="stat-card">
                <div className="icon-container icon-container-primary w-10 h-10 mx-auto mb-3">
                  <IonIcon icon={barbell} className="text-lg" />
                </div>
                <div className="stat-value">{weeklyStats.workouts}</div>
                <div className="stat-label">Workouts</div>
              </div>

              <div className="stat-card">
                <div className="icon-container icon-container-warning w-10 h-10 mx-auto mb-3">
                  <IonIcon icon={flame} className="text-lg" />
                </div>
                <div className="stat-value">{weeklyStats.streak}</div>
                <div className="stat-label">Day Streak</div>
              </div>

              <div className="stat-card">
                <div className="icon-container w-10 h-10 mx-auto mb-3" style={{ background: 'rgba(250, 204, 21, 0.1)', color: '#FACC15' }}>
                  <IonIcon icon={trophy} className="text-lg" />
                </div>
                <div className="stat-value">{weeklyStats.totalSets}</div>
                <div className="stat-label">Total Sets</div>
              </div>

              <div className="stat-card">
                <div className="icon-container icon-container-success w-10 h-10 mx-auto mb-3">
                  <IonIcon icon={trendingUp} className="text-lg" />
                </div>
                <div className="stat-value">
                  {weeklyStats.totalVolume > 1000
                    ? `${(weeklyStats.totalVolume / 1000).toFixed(1)}k`
                    : weeklyStats.totalVolume}
                </div>
                <div className="stat-label">Volume (kg)</div>
              </div>
            </div>
          </div>

          {/* Recent Workouts */}
          <div>
            <h2 className="text-lg font-semibold text-[#1A1A2E] mb-4">
              Recent Workouts
            </h2>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="ios-card p-4">
                    <IonSkeletonText animated style={{ width: '60%', height: '20px' }} />
                    <IonSkeletonText animated style={{ width: '40%', height: '16px', marginTop: '8px' }} />
                  </div>
                ))}
              </div>
            ) : workoutHistory.length === 0 ? (
              <div className="empty-state ios-card">
                <div className="empty-state-icon">🏋️</div>
                <h3 className="empty-state-title">No workouts yet</h3>
                <p className="empty-state-text">
                  Start your first workout to track your progress
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {workoutHistory.slice(0, 5).map((entry) => (
                  <button
                    key={entry.workout.id}
                    className="ios-card w-full p-4 flex items-center text-left"
                    onClick={() => {/* Navigate to workout detail */}}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#F7F8FC] flex items-center justify-center mr-4 flex-shrink-0">
                      <span className="text-xl">🏋️</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-[#1A1A2E] truncate">
                        {entry.workout.name}
                      </h3>
                      <p className="text-sm text-[#9CA3AF] mt-0.5">
                        {entry.exerciseCount} exercises • {entry.totalSets} sets
                      </p>
                      <p className="text-xs text-[#D1D5DB] mt-1">
                        {entry.workout.completed_at &&
                          format(new Date(entry.workout.completed_at), 'EEEE, MMM d')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <span className="text-sm font-medium text-[#4A90D9]">
                        {entry.workout.duration_minutes}m
                      </span>
                      <IonIcon icon={chevronForward} className="text-[#D1D5DB]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default HomePage;
