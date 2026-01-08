import { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonSpinner,
  IonIcon,
} from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { mailOutline, lockClosedOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { useAuthStore } from '../store/authStore';

// ============================================
// LOGIN PAGE - Clean Minimal Design
// ============================================

const LoginPage: React.FC = () => {
  const history = useHistory();
  const { signIn, isLoading, error, clearError } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    try {
      await signIn(email, password);
      history.replace('/tabs/home');
    } catch {
      // Error is handled by the store
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="flex flex-col min-h-full px-6 safe-area-top safe-area-bottom">
          {/* Top spacing */}
          <div className="flex-1 min-h-[80px]" />

          {/* Logo & Title */}
          <div className="text-center mb-12">
            <div className="w-20 h-20 mx-auto mb-6 gradient-primary rounded-[24px] flex items-center justify-center shadow-blue">
              <span className="text-4xl">💪</span>
            </div>
            <h1 className="text-3xl font-bold text-[#1A1A2E] tracking-tight">
              Gym Buddy
            </h1>
            <p className="text-[#9CA3AF] mt-2 text-base">
              Your AI-powered personal trainer
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email Input */}
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A0A3BD]">
                <IonIcon icon={mailOutline} className="text-xl" />
              </div>
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ios-input pl-12"
                required
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A0A3BD]">
                <IonIcon icon={lockClosedOutline} className="text-xl" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ios-input pl-12 pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#A0A3BD]"
              >
                <IonIcon icon={showPassword ? eyeOffOutline : eyeOutline} className="text-xl" />
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                <p className="text-red-500 text-sm">{error}</p>
              </div>
            )}

            {/* Forgot Password */}
            <div className="text-right">
              <button type="button" className="text-[#4A90D9] text-sm font-medium">
                Forgot Password?
              </button>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="btn-primary mt-2"
            >
              {isLoading ? <IonSpinner name="crescent" /> : 'Sign In'}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center my-8">
            <div className="flex-1 h-px bg-[#F3F4F6]" />
            <span className="px-4 text-[#9CA3AF] text-sm">or continue with</span>
            <div className="flex-1 h-px bg-[#F3F4F6]" />
          </div>

          {/* Apple Sign In (placeholder) */}
          <button
            disabled
            className="btn-secondary flex items-center justify-center gap-2 opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
            </svg>
            Continue with Apple
          </button>

          {/* Bottom spacing and sign up */}
          <div className="flex-1 min-h-[40px]" />

          <div className="text-center pb-8">
            <span className="text-[#9CA3AF]">Don't have an account? </span>
            <button
              onClick={() => history.push('/signup')}
              className="text-[#4A90D9] font-semibold"
            >
              Sign Up
            </button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default LoginPage;
