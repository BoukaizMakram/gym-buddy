import { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonIcon,
  IonToggle,
  IonAlert,
  IonModal,
  IonSpinner,
} from '@ionic/react';
import {
  personOutline,
  mailOutline,
  cardOutline,
  notificationsOutline,
  helpCircleOutline,
  documentTextOutline,
  shieldCheckmarkOutline,
  logOutOutline,
  chevronForward,
} from 'ionicons/icons';
import { format } from 'date-fns';
import { useAuthStore, useTrialDaysRemaining, useHasActiveSubscription } from '../store/authStore';

// ============================================
// PROFILE PAGE - Clean Minimal Design
// ============================================

const ProfilePage: React.FC = () => {
  const { user, subscription, signOut, updateProfile, isLoading } = useAuthStore();
  const trialDaysRemaining = useTrialDaysRemaining();
  const hasActiveSubscription = useHasActiveSubscription();

  const [showSignOutAlert, setShowSignOutAlert] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(user?.full_name || '');
  const [notifications, setNotifications] = useState(true);

  const handleSignOut = async () => {
    await signOut();
    setShowSignOutAlert(false);
  };

  const handleUpdateProfile = async () => {
    if (!editName.trim()) return;

    try {
      await updateProfile({ full_name: editName.trim() });
      setShowEditModal(false);
    } catch (error) {
      console.error('Failed to update profile:', error);
    }
  };

  const getSubscriptionStatus = () => {
    if (!subscription) return { label: 'No Subscription', color: '#9CA3AF' };

    switch (subscription.status) {
      case 'trial':
        return { label: `Trial (${trialDaysRemaining} days left)`, color: '#FFB347' };
      case 'active':
        return { label: 'Active', color: '#4CD964' };
      case 'expired':
        return { label: 'Expired', color: '#FF6B6B' };
      case 'cancelled':
        return { label: 'Cancelled', color: '#9CA3AF' };
      default:
        return { label: 'Unknown', color: '#9CA3AF' };
    }
  };

  const subscriptionStatus = getSubscriptionStatus();

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="px-5 pb-8 pt-16 safe-area-top">
          {/* Profile Header */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-24 h-24 avatar avatar-gradient mb-4 shadow-blue">
              <span className="text-3xl font-bold">
                {user?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || '?'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#1A1A2E]">
              {user?.full_name || 'Athlete'}
            </h1>
            <p className="text-[#9CA3AF] mt-1">{user?.email}</p>

            <button
              onClick={() => setShowEditModal(true)}
              className="mt-4 text-[#4A90D9] font-medium text-sm"
            >
              Edit Profile
            </button>
          </div>

          {/* Subscription Card */}
          <div className="ios-card p-5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm text-[#9CA3AF]">Subscription</p>
                <p className="font-semibold text-lg" style={{ color: subscriptionStatus.color }}>
                  {subscriptionStatus.label}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#F7F8FC] flex items-center justify-center">
                <IonIcon icon={cardOutline} className="text-2xl text-[#4A90D9]" />
              </div>
            </div>

            {subscription && (
              <div className="text-sm text-[#9CA3AF] space-y-1">
                <p>
                  Plan: <span className="text-[#1A1A2E] capitalize">{subscription.plan}</span>
                </p>
                {subscription.status === 'active' && (
                  <p>
                    Renews:{' '}
                    <span className="text-[#1A1A2E]">
                      {format(new Date(subscription.current_period_end), 'MMM d, yyyy')}
                    </span>
                  </p>
                )}
              </div>
            )}

            {!hasActiveSubscription && (
              <button className="btn-primary mt-4">
                Upgrade to Premium
              </button>
            )}
          </div>

          {/* Account Section */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-3 ml-1">
              Account
            </h2>
            <div className="ios-card overflow-hidden">
              <div className="flex items-center p-4 border-b border-[#F5F5F8]">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={personOutline} className="text-lg" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-[#9CA3AF]">Name</p>
                  <p className="text-[#1A1A2E] font-medium">{user?.full_name || 'Not set'}</p>
                </div>
              </div>

              <div className="flex items-center p-4 border-b border-[#F5F5F8]">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={mailOutline} className="text-lg" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-[#9CA3AF]">Email</p>
                  <p className="text-[#1A1A2E] font-medium">{user?.email}</p>
                </div>
              </div>

              <button className="flex items-center p-4 w-full">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={cardOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-left text-[#1A1A2E]">Manage Subscription</span>
                <IonIcon icon={chevronForward} className="text-[#D1D5DB]" />
              </button>
            </div>
          </div>

          {/* Preferences Section */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-3 ml-1">
              Preferences
            </h2>
            <div className="ios-card overflow-hidden">
              <div className="flex items-center p-4">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={notificationsOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-[#1A1A2E]">Push Notifications</span>
                <IonToggle
                  checked={notifications}
                  onIonChange={(e) => setNotifications(e.detail.checked)}
                  aria-label="Push Notifications"
                />
              </div>
            </div>
          </div>

          {/* Support Section */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-3 ml-1">
              Support
            </h2>
            <div className="ios-card overflow-hidden">
              <button className="flex items-center p-4 w-full border-b border-[#F5F5F8]">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={helpCircleOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-left text-[#1A1A2E]">Help Center</span>
                <IonIcon icon={chevronForward} className="text-[#D1D5DB]" />
              </button>

              <button className="flex items-center p-4 w-full border-b border-[#F5F5F8]">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={documentTextOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-left text-[#1A1A2E]">Terms of Service</span>
                <IonIcon icon={chevronForward} className="text-[#D1D5DB]" />
              </button>

              <button className="flex items-center p-4 w-full">
                <div className="icon-container icon-container-primary w-10 h-10 mr-4">
                  <IonIcon icon={shieldCheckmarkOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-left text-[#1A1A2E]">Privacy Policy</span>
                <IonIcon icon={chevronForward} className="text-[#D1D5DB]" />
              </button>
            </div>
          </div>

          {/* Sign Out */}
          <div className="mb-6">
            <div className="ios-card overflow-hidden">
              <button
                onClick={() => setShowSignOutAlert(true)}
                className="flex items-center p-4 w-full"
              >
                <div className="icon-container w-10 h-10 mr-4" style={{ background: 'rgba(255, 107, 107, 0.1)', color: '#FF6B6B' }}>
                  <IonIcon icon={logOutOutline} className="text-lg" />
                </div>
                <span className="flex-1 text-left text-[#FF6B6B] font-medium">Sign Out</span>
              </button>
            </div>
          </div>

          {/* App Version */}
          <div className="text-center text-[#D1D5DB] text-sm py-4">
            <p>Gym Buddy v1.0.0</p>
          </div>
        </div>

        {/* Sign Out Alert */}
        <IonAlert
          isOpen={showSignOutAlert}
          onDidDismiss={() => setShowSignOutAlert(false)}
          header="Sign Out"
          message="Are you sure you want to sign out?"
          buttons={[
            { text: 'Cancel', role: 'cancel' },
            { text: 'Sign Out', role: 'destructive', handler: handleSignOut },
          ]}
        />

        {/* Edit Profile Modal */}
        <IonModal isOpen={showEditModal} onDidDismiss={() => setShowEditModal(false)}>
          <IonContent>
            <div className="p-6 safe-area-top">
              <div className="flex items-center justify-between mb-8">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="text-[#4A90D9] font-medium"
                >
                  Cancel
                </button>
                <h2 className="text-lg font-semibold text-[#1A1A2E]">Edit Profile</h2>
                <button
                  onClick={handleUpdateProfile}
                  disabled={!editName.trim() || isLoading}
                  className="text-[#4A90D9] font-semibold disabled:opacity-50"
                >
                  {isLoading ? <IonSpinner name="crescent" /> : 'Save'}
                </button>
              </div>

              <div>
                <label className="text-sm font-medium text-[#9CA3AF] block mb-2">
                  Full Name
                </label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter your name"
                  className="ios-input"
                />
              </div>
            </div>
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default ProfilePage;
