import { IonContent, IonPage, IonAlert } from '@ionic/react';
import { useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import { auth } from '../lib/firebase';
import { signOut } from '../lib/auth';
import { onAuthStateChanged, User } from 'firebase/auth';
import { getAllExerciseStats } from '../lib/workouts';
import { ExerciseStats } from '../lib/firestore-schema';
import BottomNav from '../components/BottomNav';

const Profile: React.FC = () => {
  const history = useHistory();
  const [user, setUser] = useState<User | null>(null);
  const [showSignOutAlert, setShowSignOutAlert] = useState(false);
  const [stats, setStats] = useState<{
    totalWorkouts: number;
    totalExercises: number;
    totalSets: number;
  }>({ totalWorkouts: 0, totalExercises: 0, totalSets: 0 });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        history.replace('/signup');
      } else {
        setUser(currentUser);
        loadStats(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, [history]);

  const loadStats = async (userId: string) => {
    try {
      const exerciseStats = await getAllExerciseStats(userId);
      const totalSets = exerciseStats.reduce((sum, s) => sum + s.totalSets, 0);
      setStats({
        totalWorkouts: exerciseStats.length,
        totalExercises: exerciseStats.length,
        totalSets,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    history.replace('/signup');
  };

  const getInitials = (email: string | null) => {
    if (!email) return 'U';
    return email.charAt(0).toUpperCase();
  };

  return (
    <IonPage>
      {/* Fixed Header */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: 'var(--bg-primary)',
        zIndex: 1000,
        borderBottom: '1px solid transparent',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px 20px',
          paddingTop: '48px',
        }}>
          <span style={{
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}>
            Profile
          </span>
        </div>
      </div>

      <IonContent scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        <IonAlert
          isOpen={showSignOutAlert}
          onDidDismiss={() => setShowSignOutAlert(false)}
          header="Sign Out"
          message="Are you sure you want to sign out?"
          buttons={[
            {
              text: 'Cancel',
              role: 'cancel',
            },
            {
              text: 'Sign Out',
              role: 'destructive',
              handler: handleSignOut,
            },
          ]}
        />

        {/* Content with top padding for fixed header */}
        <div style={{ paddingTop: '104px', paddingBottom: '100px' }}>

          {/* Profile Card */}
          <div style={{
            padding: '20px',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              padding: '20px',
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '16px',
              gap: '16px',
            }}>
              {/* Avatar */}
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #009dff 0%, #00d4ff 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <span style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: 'white',
                }}>
                  {getInitials(user?.email || null)}
                </span>
              </div>

              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '18px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: '4px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {user?.displayName || user?.email?.split('@')[0] || 'User'}
                </div>
                <div style={{
                  fontSize: '14px',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {user?.email}
                </div>
              </div>

              {/* Pro Badge */}
              <span style={{
                backgroundColor: '#ffd60a',
                color: 'var(--text-primary)',
                fontSize: '12px',
                fontWeight: 600,
                padding: '6px 10px',
                borderRadius: '8px',
              }}>
                Pro
              </span>
            </div>
          </div>

          {/* Stats Grid */}
          <div style={{
            padding: '0 20px 20px',
          }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '12px',
            }}>
              Your Stats
            </h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '12px',
            }}>
              <div style={{
                padding: '16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
                textAlign: 'center',
              }}>
                <div style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#009dff',
                  marginBottom: '4px',
                }}>
                  {stats.totalExercises}
                </div>
                <div style={{
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                }}>
                  Exercises
                </div>
              </div>

              <div style={{
                padding: '16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
                textAlign: 'center',
              }}>
                <div style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#009dff',
                  marginBottom: '4px',
                }}>
                  {stats.totalSets}
                </div>
                <div style={{
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                }}>
                  Total Sets
                </div>
              </div>

              <div style={{
                padding: '16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
                textAlign: 'center',
              }}>
                <div style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#009dff',
                  marginBottom: '4px',
                }}>
                  0
                </div>
                <div style={{
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                }}>
                  PRs
                </div>
              </div>
            </div>
          </div>

          {/* Settings Section */}
          <div style={{
            padding: '0 20px',
          }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginBottom: '12px',
            }}>
              Settings
            </h3>

            <div style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '12px',
              overflow: 'hidden',
            }}>
              {/* Settings Items */}
              <button
                onClick={() => history.push('/preferences')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '16px',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderBottom: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  gap: '14px',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--text-primary)" strokeWidth="2">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span style={{ flex: 1, fontSize: '16px', color: 'var(--text-primary)', textAlign: 'left' }}>
                  Preferences
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>

              <button style={{
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                padding: '16px',
                backgroundColor: 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--border-color)',
                cursor: 'pointer',
                gap: '14px',
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--text-primary)" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <span style={{ flex: 1, fontSize: '16px', color: 'var(--text-primary)', textAlign: 'left' }}>
                  Help & Feedback
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>

              <button
                onClick={() => setShowSignOutAlert(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  padding: '16px',
                  backgroundColor: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  gap: '14px',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" strokeWidth="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span style={{ flex: 1, fontSize: '16px', color: '#ff3b30', textAlign: 'left' }}>
                  Sign Out
                </span>
              </button>
            </div>
          </div>
        </div>
      </IonContent>
      <BottomNav />
    </IonPage>
  );
};

export default Profile;
