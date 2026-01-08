import { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonButton,
  IonIcon,
  IonSpinner,
} from '@ionic/react';
import { useHistory } from 'react-router-dom';
import {
  checkmarkCircle,
  sparkles,
  barbell,
  analytics,
  notifications,
  close,
} from 'ionicons/icons';
import { useAuthStore, useTrialDaysRemaining } from '../store/authStore';
import { supabase } from '../lib/supabase';

// ============================================
// PAYWALL PAGE - Subscription Screen
// ============================================

interface PricingPlan {
  id: 'monthly' | 'yearly';
  name: string;
  price: number;
  period: string;
  savings?: string;
  popular?: boolean;
}

const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'yearly',
    name: 'Yearly',
    price: 59.99,
    period: 'year',
    savings: 'Save 50%',
    popular: true,
  },
  {
    id: 'monthly',
    name: 'Monthly',
    price: 9.99,
    period: 'month',
  },
];

const FEATURES = [
  {
    icon: sparkles,
    title: 'AI Personal Coach',
    description: 'Get personalized workout recommendations based on your progress',
  },
  {
    icon: barbell,
    title: 'Smart Workout Tracking',
    description: 'Log exercises, weights, reps, and sets with ease',
  },
  {
    icon: analytics,
    title: 'Progress Analytics',
    description: 'Visualize your gains and identify plateaus',
  },
  {
    icon: notifications,
    title: 'Weekly Coaching Reports',
    description: 'Receive AI-generated insights and recommendations',
  },
];

const PaywallPage: React.FC = () => {
  const history = useHistory();
  const { user, signOut, refreshSubscription } = useAuthStore();
  const trialDaysRemaining = useTrialDaysRemaining();

  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async () => {
    setIsLoading(true);

    try {
      // In production, this would integrate with RevenueCat or Apple StoreKit
      // For now, we'll simulate activating the subscription

      // Update subscription in database
      const { error } = await supabase
        .from('subscriptions')
        .update({
          status: 'active',
          plan: selectedPlan,
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(
            Date.now() + (selectedPlan === 'yearly' ? 365 : 30) * 24 * 60 * 60 * 1000
          ).toISOString(),
        })
        .eq('user_id', user?.id);

      if (error) throw error;

      await refreshSubscription();
      history.replace('/tabs/home');

    } catch (error) {
      console.error('Subscription error:', error);
      alert('Failed to process subscription. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartTrial = async () => {
    // Trial is already active from signup
    await refreshSubscription();
    history.replace('/tabs/home');
  };

  const handleRestorePurchases = async () => {
    // In production, this would check with RevenueCat/StoreKit
    alert('Checking for previous purchases...');
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="min-h-full flex flex-col bg-gradient-to-b from-blue-600 to-purple-700 safe-area-top">
          {/* Header */}
          <div className="flex justify-between items-center p-4">
            <button
              onClick={() => signOut()}
              className="text-white/80 text-sm"
            >
              Sign Out
            </button>
            <button
              onClick={() => history.goBack()}
              className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center"
            >
              <IonIcon icon={close} className="text-white text-xl" />
            </button>
          </div>

          {/* Hero Section */}
          <div className="text-center px-6 py-8">
            <div className="w-20 h-20 mx-auto mb-4 bg-white/20 rounded-[20px] flex items-center justify-center">
              <span className="text-4xl">💪</span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Unlock Your Full Potential
            </h1>
            <p className="text-white/80">
              Get AI-powered coaching and track your progress
            </p>
          </div>

          {/* Features */}
          <div className="px-6 py-4">
            {FEATURES.map((feature, index) => (
              <div
                key={index}
                className="flex items-center gap-4 py-3"
              >
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <IonIcon icon={feature.icon} className="text-white text-xl" />
                </div>
                <div>
                  <h3 className="text-white font-semibold">{feature.title}</h3>
                  <p className="text-white/70 text-sm">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Pricing Cards */}
          <div className="bg-white rounded-t-[24px] flex-1 px-6 py-8 mt-4 safe-area-bottom">
            <div className="space-y-3 mb-6">
              {PRICING_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => setSelectedPlan(plan.id)}
                  className={`w-full p-4 rounded-xl border-2 transition-all relative ${
                    selectedPlan === plan.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  {plan.popular && (
                    <span className="absolute -top-2.5 left-4 bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                      BEST VALUE
                    </span>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                          selectedPlan === plan.id
                            ? 'border-blue-500 bg-blue-500'
                            : 'border-gray-300'
                        }`}
                      >
                        {selectedPlan === plan.id && (
                          <IonIcon icon={checkmarkCircle} className="text-white text-lg" />
                        )}
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-gray-900">
                          {plan.name}
                        </div>
                        {plan.savings && (
                          <div className="text-green-600 text-sm font-medium">
                            {plan.savings}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-2xl font-bold text-gray-900">
                        ${plan.price}
                      </div>
                      <div className="text-gray-500 text-sm">
                        /{plan.period}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Trial Badge */}
            {trialDaysRemaining > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-4 text-center">
                <span className="text-green-700 font-medium">
                  🎉 You have {trialDaysRemaining} days left in your free trial!
                </span>
              </div>
            )}

            {/* CTA Buttons */}
            <IonButton
              expand="block"
              onClick={handleSubscribe}
              disabled={isLoading}
              className="mb-3"
              style={{ '--border-radius': '14px', height: '54px' }}
            >
              {isLoading ? (
                <IonSpinner name="crescent" />
              ) : (
                `Subscribe - $${PRICING_PLANS.find(p => p.id === selectedPlan)?.price}/${selectedPlan === 'yearly' ? 'year' : 'month'}`
              )}
            </IonButton>

            {trialDaysRemaining > 0 && (
              <IonButton
                expand="block"
                fill="outline"
                onClick={handleStartTrial}
                className="mb-3"
                style={{ '--border-radius': '14px', height: '50px' }}
              >
                Continue Free Trial
              </IonButton>
            )}

            {/* Restore Purchases */}
            <button
              onClick={handleRestorePurchases}
              className="w-full text-center text-blue-500 text-sm py-2"
            >
              Restore Purchases
            </button>

            {/* Terms */}
            <p className="text-center text-gray-400 text-xs mt-4 leading-relaxed">
              Subscription automatically renews unless cancelled at least 24 hours before
              the end of the current period. Manage your subscription in Settings.
            </p>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default PaywallPage;
