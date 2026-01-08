import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase, isDemoMode } from '../lib/supabase';
import type { UserProfile, Subscription } from '../types';

// ============================================
// AUTH STORE - Global Authentication State
// ============================================

// Demo user for testing without backend
const DEMO_USER: UserProfile = {
  id: 'demo-user-123',
  email: 'demo@gymbuddy.app',
  full_name: 'Demo User',
  avatar_url: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const DEMO_SUBSCRIPTION: Subscription = {
  id: 'demo-sub-123',
  user_id: 'demo-user-123',
  status: 'active',
  plan: 'monthly',
  trial_ends_at: null,
  current_period_start: new Date().toISOString(),
  current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  created_at: new Date().toISOString(),
};

interface AuthState {
  // State
  user: UserProfile | null;
  subscription: Subscription | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  refreshSubscription: () => Promise<void>;
  clearError: () => void;
}

/**
 * Auth store using Zustand with persistence
 * Manages user authentication state and subscription status
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      subscription: null,
      isLoading: true,
      isAuthenticated: false,
      error: null,

      /**
       * Initialize auth state on app load
       * In demo mode, automatically logs in with demo user
       */
      initialize: async () => {
        // Demo mode - auto login
        if (isDemoMode) {
          set({
            user: DEMO_USER,
            subscription: DEMO_SUBSCRIPTION,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }

        try {
          set({ isLoading: true, error: null });

          // Get current session
          const { data: { session }, error: sessionError } = await supabase.auth.getSession();

          if (sessionError) throw sessionError;

          if (!session) {
            set({ user: null, subscription: null, isAuthenticated: false, isLoading: false });
            return;
          }

          // Load user profile
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();

          if (profileError) throw profileError;

          // Load subscription
          const { data: subscription, error: subError } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('user_id', session.user.id)
            .single();

          if (subError && subError.code !== 'PGRST116') throw subError;

          set({
            user: profile,
            subscription: subscription || null,
            isAuthenticated: true,
            isLoading: false,
          });

          // Set up auth state listener
          supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_OUT') {
              set({ user: null, subscription: null, isAuthenticated: false });
            } else if (event === 'SIGNED_IN' && session) {
              await get().initialize();
            }
          });

        } catch (error) {
          console.error('Auth initialization error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to initialize',
            isLoading: false
          });
        }
      },

      /**
       * Sign up with email and password
       */
      signUp: async (email: string, password: string, fullName?: string) => {
        if (isDemoMode) {
          set({
            user: { ...DEMO_USER, email, full_name: fullName || 'Demo User' },
            subscription: DEMO_SUBSCRIPTION,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }

        try {
          set({ isLoading: true, error: null });

          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: fullName },
            },
          });

          if (error) throw error;
          if (!data.user) throw new Error('No user returned from signup');

          await get().initialize();

        } catch (error) {
          console.error('Signup error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to sign up',
            isLoading: false
          });
          throw error;
        }
      },

      /**
       * Sign in with email and password
       */
      signIn: async (email: string, password: string) => {
        if (isDemoMode) {
          set({
            user: { ...DEMO_USER, email },
            subscription: DEMO_SUBSCRIPTION,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }

        try {
          set({ isLoading: true, error: null });

          const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });

          if (error) throw error;

          await get().initialize();

        } catch (error) {
          console.error('Sign in error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to sign in',
            isLoading: false
          });
          throw error;
        }
      },

      /**
       * Sign out current user
       */
      signOut: async () => {
        if (isDemoMode) {
          // In demo mode, just reset to demo user
          set({
            user: DEMO_USER,
            subscription: DEMO_SUBSCRIPTION,
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }

        try {
          set({ isLoading: true, error: null });

          const { error } = await supabase.auth.signOut();
          if (error) throw error;

          set({
            user: null,
            subscription: null,
            isAuthenticated: false,
            isLoading: false,
          });

        } catch (error) {
          console.error('Sign out error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to sign out',
            isLoading: false
          });
        }
      },

      /**
       * Send password reset email
       */
      resetPassword: async (email: string) => {
        if (isDemoMode) {
          alert('Password reset is not available in demo mode');
          return;
        }

        try {
          set({ isLoading: true, error: null });

          const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
          });

          if (error) throw error;

          set({ isLoading: false });

        } catch (error) {
          console.error('Password reset error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to send reset email',
            isLoading: false
          });
          throw error;
        }
      },

      /**
       * Update user profile
       */
      updateProfile: async (data: Partial<UserProfile>) => {
        const { user } = get();
        if (!user) throw new Error('No user logged in');

        if (isDemoMode) {
          set({
            user: { ...user, ...data },
            isLoading: false
          });
          return;
        }

        try {
          set({ isLoading: true, error: null });

          const { error } = await supabase
            .from('profiles')
            .update({ ...data, updated_at: new Date().toISOString() })
            .eq('id', user.id);

          if (error) throw error;

          set({
            user: { ...user, ...data },
            isLoading: false
          });

        } catch (error) {
          console.error('Update profile error:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to update profile',
            isLoading: false
          });
          throw error;
        }
      },

      /**
       * Refresh subscription status
       */
      refreshSubscription: async () => {
        if (isDemoMode) {
          set({ subscription: DEMO_SUBSCRIPTION });
          return;
        }

        const { user } = get();
        if (!user) return;

        try {
          const { data, error } = await supabase
            .from('subscriptions')
            .select('*')
            .eq('user_id', user.id)
            .single();

          if (error && error.code !== 'PGRST116') throw error;

          set({ subscription: data || null });

        } catch (error) {
          console.error('Refresh subscription error:', error);
        }
      },

      /**
       * Clear current error
       */
      clearError: () => set({ error: null }),
    }),
    {
      name: 'gym-buddy-auth',
      partialize: (state) => ({
        // Only persist user and subscription (not loading/error states)
        user: state.user,
        subscription: state.subscription,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// ============================================
// HELPER HOOKS
// ============================================

/**
 * Check if user has active subscription
 */
export const useHasActiveSubscription = () => {
  const subscription = useAuthStore((state) => state.subscription);

  // Demo mode always has active subscription
  if (isDemoMode) return true;

  if (!subscription) return false;

  const now = new Date();
  const periodEnd = new Date(subscription.current_period_end);

  if (subscription.status === 'trial') {
    const trialEnd = subscription.trial_ends_at ? new Date(subscription.trial_ends_at) : periodEnd;
    return now < trialEnd;
  }

  return subscription.status === 'active' && now < periodEnd;
};

/**
 * Get days remaining in trial
 */
export const useTrialDaysRemaining = () => {
  const subscription = useAuthStore((state) => state.subscription);

  if (!subscription || subscription.status !== 'trial' || !subscription.trial_ends_at) {
    return 0;
  }

  const now = new Date();
  const trialEnd = new Date(subscription.trial_ends_at);
  const diffTime = trialEnd.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return Math.max(0, diffDays);
};
