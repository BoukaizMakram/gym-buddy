import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useLocation } from 'react-router-dom';
import { IonModal, IonToast } from '@ionic/react';
import { initRevenueCat, checkSubscriptionStatus, identifyUser } from './revenuecat';
import Paywall from '../components/Paywall';

// Free tier limits
export const FREE_LIMITS = {
  MAX_EXERCISES: 7,
  MAX_CUSTOM_WORKOUTS: 4,
  HISTORY_DAYS: 7,
  AI_COACH_ENABLED: false,
};

interface PaywallContextType {
  isSubscribed: boolean;
  isPro: boolean;
  showPaywall: () => void;
  hidePaywall: () => void;
  checkSubscription: () => Promise<boolean>;
  canAddExercise: (currentCount: number) => boolean;
  canAddWorkout: (currentCount: number) => boolean;
  canAccessHistory: (daysAgo: number) => boolean;
  canAccessAICoach: () => boolean;
  checkFeatureAccess: (feature: 'exercise' | 'workout' | 'history' | 'ai_coach', value?: number) => boolean;
}

const PaywallContext = createContext<PaywallContextType | undefined>(undefined);

export const usePaywall = () => {
  const context = useContext(PaywallContext);
  if (!context) {
    throw new Error('usePaywall must be used within a PaywallProvider');
  }
  return context;
};

interface PaywallProviderProps {
  children: ReactNode;
  userId?: string;
}

// Routes where paywall should NOT be shown
const EXCLUDED_ROUTES = ['/signup', '/signup/email', '/login', '/onboarding'];

export const PaywallProvider: React.FC<PaywallProviderProps> = ({ children, userId }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [hasShownInitialPaywall, setHasShownInitialPaywall] = useState(false);
  const location = useLocation();

  // Feature access checking functions
  const canAddExercise = (currentCount: number): boolean => {
    return isSubscribed || currentCount < FREE_LIMITS.MAX_EXERCISES;
  };

  const canAddWorkout = (currentCount: number): boolean => {
    return isSubscribed || currentCount < FREE_LIMITS.MAX_CUSTOM_WORKOUTS;
  };

  const canAccessHistory = (daysAgo: number): boolean => {
    return isSubscribed || daysAgo <= FREE_LIMITS.HISTORY_DAYS;
  };

  const canAccessAICoach = (): boolean => {
    return isSubscribed || FREE_LIMITS.AI_COACH_ENABLED;
  };

  const checkFeatureAccess = (feature: 'exercise' | 'workout' | 'history' | 'ai_coach', value?: number): boolean => {
    if (isSubscribed) return true;
    switch (feature) {
      case 'exercise':
        return (value ?? 0) < FREE_LIMITS.MAX_EXERCISES;
      case 'workout':
        return (value ?? 0) < FREE_LIMITS.MAX_CUSTOM_WORKOUTS;
      case 'history':
        return (value ?? 0) <= FREE_LIMITS.HISTORY_DAYS;
      case 'ai_coach':
        return FREE_LIMITS.AI_COACH_ENABLED;
      default:
        return false;
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        await initRevenueCat(userId);

        if (userId) {
          await identifyUser(userId);
        }

        const subscribed = await checkSubscriptionStatus();
        setIsSubscribed(subscribed);
      } catch (error) {
        console.error('Error initializing paywall:', error);
        // Default to not subscribed on error
        setIsSubscribed(false);
      } finally {
        // Always mark as initialized so paywall can show
        setInitialized(true);
      }
    };

    init();
  }, [userId]);

  // Show paywall when navigating to a non-excluded route (after onboarding)
  // Delay to allow splash screen to finish first
  useEffect(() => {
    if (!initialized || isSubscribed || hasShownInitialPaywall) return;

    const currentPath = location.pathname;
    const isExcludedRoute = EXCLUDED_ROUTES.some(route => currentPath.startsWith(route));

    // Show paywall when landing on home or other main routes
    // Add 2 second delay to allow splash screen to finish
    if (!isExcludedRoute && userId) {
      const timer = setTimeout(() => {
        setShowPaywallModal(true);
        setHasShownInitialPaywall(true);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, initialized, isSubscribed, hasShownInitialPaywall, userId]);

  // Listen for app resume to show paywall
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listener = CapApp.addListener('appStateChange', async ({ isActive }) => {
      if (isActive && initialized && userId) {
        const subscribed = await checkSubscriptionStatus();
        setIsSubscribed(subscribed);

        const currentPath = location.pathname;
        const isExcludedRoute = EXCLUDED_ROUTES.some(route => currentPath.startsWith(route));

        if (!subscribed && !isExcludedRoute) {
          setShowPaywallModal(true);
        }
      }
    });

    return () => {
      listener.then((l) => l.remove());
    };
  }, [initialized, userId, location.pathname]);

  const showPaywall = () => {
    // Always allow showing paywall - useful for upgrade buttons
    // The paywall itself will check subscription status
    setShowPaywallModal(true);
  };

  const hidePaywall = () => {
    setShowPaywallModal(false);
  };

  const checkSubscription = async (): Promise<boolean> => {
    const subscribed = await checkSubscriptionStatus();
    setIsSubscribed(subscribed);
    return subscribed;
  };

  const handleSubscribed = () => {
    setIsSubscribed(true);
    setShowPaywallModal(false);
    setShowCelebration(true);
  };

  const handlePurchaseError = (message: string) => {
    setErrorMessage(message);
    setShowError(true);
  };

  return (
    <PaywallContext.Provider
      value={{
        isSubscribed,
        isPro: isSubscribed,
        showPaywall,
        hidePaywall,
        checkSubscription,
        canAddExercise,
        canAddWorkout,
        canAccessHistory,
        canAccessAICoach,
        checkFeatureAccess,
      }}
    >
      {children}
      <Paywall
        isOpen={showPaywallModal}
        onClose={hidePaywall}
        onSubscribed={handleSubscribed}
        onError={handlePurchaseError}
      />

      {/* Celebration Modal */}
      <IonModal isOpen={showCelebration} onDidDismiss={() => setShowCelebration(false)}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '40px 24px',
          backgroundColor: 'var(--bg-primary, #fff)',
          textAlign: 'center',
        }}>
          {/* Celebration Animation */}
          <div style={{
            fontSize: '80px',
            marginBottom: '24px',
            animation: 'bounce 0.6s ease infinite',
          }}>
            🎉
          </div>

          {/* Confetti emojis */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}>
            {['🎊', '✨', '⭐', '🌟', '💫', '🎉'].map((emoji, i) => (
              <span
                key={i}
                style={{
                  position: 'absolute',
                  fontSize: '30px',
                  left: `${15 + i * 15}%`,
                  top: '-50px',
                  animation: `confetti-fall ${2 + i * 0.3}s ease-in-out infinite`,
                  animationDelay: `${i * 0.2}s`,
                }}
              >
                {emoji}
              </span>
            ))}
          </div>

          <h1 style={{
            fontSize: '32px',
            fontWeight: 700,
            color: 'var(--text-primary, #1c1c1e)',
            marginBottom: '12px',
          }}>
            Welcome to Pro! 🚀
          </h1>

          <p style={{
            fontSize: '18px',
            color: 'var(--text-secondary, #8e8e93)',
            marginBottom: '32px',
            maxWidth: '300px',
          }}>
            You now have unlimited access to all features. Let's crush those goals!
          </p>

          {/* Unlocked Features */}
          <div style={{
            width: '100%',
            maxWidth: '320px',
            marginBottom: '32px',
          }}>
            {[
              { icon: '💪', text: 'Unlimited Exercises' },
              { icon: '📊', text: 'Full Workout History' },
              { icon: '🤖', text: 'AI Coach Access' },
              { icon: '📝', text: 'Unlimited Custom Workouts' },
            ].map((feature, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  backgroundColor: 'var(--bg-secondary, #f5f5f7)',
                  borderRadius: '12px',
                  marginBottom: '8px',
                }}
              >
                <span style={{ fontSize: '24px' }}>{feature.icon}</span>
                <span style={{
                  fontSize: '16px',
                  fontWeight: 500,
                  color: 'var(--text-primary, #1c1c1e)',
                }}>
                  {feature.text}
                </span>
                <span style={{
                  marginLeft: 'auto',
                  color: '#34c759',
                  fontSize: '20px',
                }}>
                  ✓
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={() => setShowCelebration(false)}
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
            }}
          >
            Let's Go! 💪
          </button>
        </div>

        <style>{`
          @keyframes bounce {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-20px); }
          }
          @keyframes confetti-fall {
            0% { transform: translateY(-50px) rotate(0deg); opacity: 1; }
            100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
          }
        `}</style>
      </IonModal>

      {/* Error Toast */}
      <IonToast
        isOpen={showError}
        onDidDismiss={() => setShowError(false)}
        message={errorMessage || 'Purchase failed. Please try again.'}
        duration={3000}
        position="bottom"
        color="danger"
        buttons={[
          {
            text: 'OK',
            role: 'cancel',
          },
        ]}
      />
    </PaywallContext.Provider>
  );
};
