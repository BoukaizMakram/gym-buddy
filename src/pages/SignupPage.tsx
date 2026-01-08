import { useState } from 'react';
import {
  IonPage,
  IonContent,
  IonButton,
  IonInput,
  IonText,
  IonSpinner,
  IonIcon,
  IonCheckbox,
} from '@ionic/react';
import { useHistory } from 'react-router-dom';
import {
  personOutline,
  mailOutline,
  lockClosedOutline,
  eyeOutline,
  eyeOffOutline,
  chevronBack,
} from 'ionicons/icons';
import { useAuthStore } from '../store/authStore';

// ============================================
// SIGNUP PAGE
// ============================================

const SignupPage: React.FC = () => {
  const history = useHistory();
  const { signUp, isLoading, error, clearError } = useAuthStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [validationError, setValidationError] = useState('');

  const validateForm = (): boolean => {
    if (password.length < 8) {
      setValidationError('Password must be at least 8 characters');
      return false;
    }
    if (password !== confirmPassword) {
      setValidationError('Passwords do not match');
      return false;
    }
    if (!agreedToTerms) {
      setValidationError('Please agree to the terms and conditions');
      return false;
    }
    setValidationError('');
    return true;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    if (!validateForm()) return;

    try {
      await signUp(email, password, fullName);
      history.replace('/paywall');
    } catch {
      // Error is handled by the store
    }
  };

  return (
    <IonPage>
      <IonContent className="ion-padding" fullscreen>
        <div className="flex flex-col min-h-full px-4 safe-area-top safe-area-bottom">
          {/* Back Button */}
          <button
            onClick={() => history.goBack()}
            className="flex items-center text-blue-500 py-4 -ml-1"
          >
            <IonIcon icon={chevronBack} className="text-2xl" />
            <span>Back</span>
          </button>

          {/* Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">
              Create Account
            </h1>
            <p className="text-gray-500 mt-2">
              Start your fitness journey with AI coaching
            </p>
          </div>

          {/* Signup Form */}
          <form onSubmit={handleSignup} className="space-y-4 flex-1">
            {/* Full Name Input */}
            <div className="ios-input-group">
              <div className="flex items-center">
                <IonIcon icon={personOutline} className="text-gray-400 ml-4 text-xl" />
                <IonInput
                  type="text"
                  placeholder="Full Name"
                  value={fullName}
                  onIonInput={(e) => setFullName(e.detail.value || '')}
                  className="ios-input"
                  required
                />
              </div>
            </div>

            {/* Email Input */}
            <div className="ios-input-group">
              <div className="flex items-center">
                <IonIcon icon={mailOutline} className="text-gray-400 ml-4 text-xl" />
                <IonInput
                  type="email"
                  placeholder="Email"
                  value={email}
                  onIonInput={(e) => setEmail(e.detail.value || '')}
                  className="ios-input"
                  required
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="ios-input-group">
              <div className="flex items-center">
                <IonIcon icon={lockClosedOutline} className="text-gray-400 ml-4 text-xl" />
                <IonInput
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password (min 8 characters)"
                  value={password}
                  onIonInput={(e) => setPassword(e.detail.value || '')}
                  className="ios-input flex-1"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-4"
                >
                  <IonIcon
                    icon={showPassword ? eyeOffOutline : eyeOutline}
                    className="text-gray-400 text-xl"
                  />
                </button>
              </div>
            </div>

            {/* Confirm Password Input */}
            <div className="ios-input-group">
              <div className="flex items-center">
                <IonIcon icon={lockClosedOutline} className="text-gray-400 ml-4 text-xl" />
                <IonInput
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onIonInput={(e) => setConfirmPassword(e.detail.value || '')}
                  className="ios-input"
                  required
                />
              </div>
            </div>

            {/* Password Strength Indicator */}
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`h-1 flex-1 rounded-full ${
                    password.length >= level * 3
                      ? password.length >= 12
                        ? 'bg-green-500'
                        : password.length >= 8
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                      : 'bg-gray-200'
                  }`}
                />
              ))}
            </div>

            {/* Terms Checkbox */}
            <div className="flex items-start gap-3 py-2">
              <IonCheckbox
                checked={agreedToTerms}
                onIonChange={(e) => setAgreedToTerms(e.detail.checked)}
                className="mt-0.5"
              />
              <label className="text-sm text-gray-600">
                I agree to the{' '}
                <button type="button" className="text-blue-500">
                  Terms of Service
                </button>{' '}
                and{' '}
                <button type="button" className="text-blue-500">
                  Privacy Policy
                </button>
              </label>
            </div>

            {/* Error Message */}
            {(error || validationError) && (
              <div className="bg-red-50 border border-red-200 rounded-ios p-3">
                <IonText color="danger" className="text-sm">
                  {error || validationError}
                </IonText>
              </div>
            )}

            {/* Signup Button */}
            <IonButton
              type="submit"
              expand="block"
              className="ios-button ios-button-primary mt-6"
              disabled={isLoading || !email || !password || !fullName}
            >
              {isLoading ? <IonSpinner name="crescent" /> : 'Create Account'}
            </IonButton>

            {/* Trial Info */}
            <div className="text-center py-4">
              <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 px-4 py-2 rounded-full text-sm">
                <span>🎉</span>
                <span>7-day free trial included</span>
              </div>
            </div>
          </form>

          {/* Login Link */}
          <div className="text-center py-6">
            <span className="text-gray-500">Already have an account? </span>
            <button
              onClick={() => history.push('/login')}
              className="text-blue-500 font-semibold"
            >
              Sign In
            </button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SignupPage;
