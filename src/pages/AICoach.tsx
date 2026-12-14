import { IonContent, IonPage, IonToast, useIonViewWillEnter } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import BottomNav from '../components/BottomNav';
import AIAnalyzeButton from '../components/AIAnalyzeButton';
import AITipsList from '../components/AITipsList';
import AITipDetailModal from '../components/AITipDetailModal';
import { AITip } from '../lib/firestore-schema';
import { getTips, dismissTip, markTipAsRead } from '../lib/ai-tips';
import { forceRunAnalysis } from '../lib/ai-scheduler';
import { usePaywall } from '../lib/paywall-context';

const AICoach: React.FC = () => {
  const history = useHistory();
  const { isPro, showPaywall } = usePaywall();
  const [user, setUser] = useState<User | null>(null);
  const [tips, setTips] = useState<AITip[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedTip, setSelectedTip] = useState<AITip | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        history.replace('/signup');
      } else {
        setUser(currentUser);
        loadTips(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, [history]);

  useIonViewWillEnter(() => {
    if (user) {
      loadTips(user.uid);
    }
  });

  const loadTips = async (userId: string) => {
    setLoading(true);
    try {
      const fetchedTips = await getTips(userId, 20);
      setTips(fetchedTips);
    } catch (error) {
      console.error('Error loading tips:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!user) return;

    if (!navigator.onLine) {
      setToastMessage('Analysis requires internet connection');
      setShowToast(true);
      return;
    }

    setAnalyzing(true);
    setError('');
    try {
      await forceRunAnalysis(user.uid);
      await loadTips(user.uid);
      setToastMessage('Analysis complete! Check your new tips.');
      setShowToast(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to analyze workouts';
      setError(errorMessage);
      setToastMessage(errorMessage);
      setShowToast(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleTipClick = async (tip: AITip) => {
    if (user) {
      setSelectedTip(tip);
      await markTipAsRead(user.uid, tip.id);
    }
  };

  const handleDismissTip = async () => {
    if (selectedTip && user) {
      await dismissTip(user.uid, selectedTip.id);
      setSelectedTip(null);
      loadTips(user.uid);
    }
  };

  const handleProfileClick = () => {
    history.push('/profile');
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

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}>
            <span style={{
              fontSize: '20px',
              fontWeight: 700,
              color: 'var(--text-primary)',
            }}>
              AI Coach
            </span>
            <span style={{
              backgroundColor: '#009dff',
              color: 'white',
              fontSize: '10px',
              fontWeight: 600,
              padding: '3px 6px',
              borderRadius: '4px',
            }}>
              BETA
            </span>
          </div>

          {/* Spacer for alignment */}
          <div style={{ width: '40px' }} />
        </div>
      </div>

      <IonContent scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        {/* Content with top padding for fixed header */}
        <div style={{ paddingTop: '104px', paddingBottom: '100px' }}>
          {!isPro ? (
            // Locked State for Free Users
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '40px 24px',
              textAlign: 'center',
              minHeight: 'calc(100vh - 250px)',
            }}>
              {/* Lock Icon */}
              <div style={{
                width: '100px',
                height: '100px',
                borderRadius: '50%',
                backgroundColor: 'var(--bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '24px',
              }}>
                <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#8e8e93" strokeWidth="1.5">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>

              <h2 style={{
                fontSize: '24px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '12px',
              }}>
                AI Coach is Pro Only
              </h2>

              <p style={{
                fontSize: '16px',
                color: 'var(--text-secondary)',
                marginBottom: '32px',
                maxWidth: '280px',
                lineHeight: 1.5,
              }}>
                Get personalized workout tips and insights powered by AI. Upgrade to Pro to unlock this feature.
              </p>

              {/* Feature Preview */}
              <div style={{
                width: '100%',
                maxWidth: '320px',
                marginBottom: '32px',
              }}>
                {[
                  { icon: '🎯', text: 'Personalized workout tips' },
                  { icon: '📈', text: 'Progress analysis' },
                  { icon: '💡', text: 'Form improvement suggestions' },
                  { icon: '🔥', text: 'Motivation & encouragement' },
                ].map((feature, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 16px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: '12px',
                      marginBottom: '8px',
                      opacity: 0.7,
                    }}
                  >
                    <span style={{ fontSize: '20px' }}>{feature.icon}</span>
                    <span style={{
                      fontSize: '15px',
                      color: 'var(--text-primary)',
                    }}>
                      {feature.text}
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#8e8e93"
                      strokeWidth="2"
                      style={{ marginLeft: 'auto' }}
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                ))}
              </div>

              <button
                onClick={showPaywall}
                style={{
                  width: '100%',
                  maxWidth: '320px',
                  padding: '18px',
                  backgroundColor: '#009dff',
                  color: 'white',
                  fontSize: '18px',
                  fontWeight: 600,
                  border: 'none',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '20px' }}>👑</span>
                Upgrade to Pro
              </button>
            </div>
          ) : (
            <>
              {/* Analyze Button */}
              <div style={{ padding: '20px' }}>
                <AIAnalyzeButton
                  onAnalyze={handleAnalyze}
                  loading={analyzing}
                  disabled={!navigator.onLine}
                />
              </div>

              {/* Error Message */}
              {error && (
                <div style={{ padding: '0 20px 20px' }}>
                  <div
                    style={{
                      backgroundColor: '#fee',
                      border: '1px solid #fcc',
                      borderRadius: '12px',
                      padding: '14px 16px',
                    }}
                  >
                    <p
                      style={{
                        fontSize: '14px',
                        color: '#c33',
                        lineHeight: 1.4,
                        margin: 0,
                      }}
                    >
                      {error}
                    </p>
                  </div>
                </div>
              )}

              {/* Tips List */}
              <AITipsList
                tips={tips}
                onTipClick={handleTipClick}
                loading={loading}
              />
            </>
          )}
        </div>

        {/* Toast */}
        <IonToast
          isOpen={showToast}
          onDidDismiss={() => setShowToast(false)}
          message={toastMessage}
          duration={3000}
          position="bottom"
        />
      </IonContent>
      <BottomNav />
      <AITipDetailModal
        tip={selectedTip}
        isOpen={!!selectedTip}
        onClose={() => setSelectedTip(null)}
        onDismiss={handleDismissTip}
      />
    </IonPage>
  );
};

export default AICoach;
