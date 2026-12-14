import { IonContent, IonPage, IonLoading, IonAlert } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useState } from 'react';
import { signInWithGoogle, signInWithApple } from '../lib/auth';

const SignUp: React.FC = () => {
  const history = useHistory();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAppleSignUp = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithApple();
      // Redirect to root which will check if onboarding is needed
      history.replace('/');
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || 'Failed to sign in with Apple');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      // Redirect to root which will check if onboarding is needed
      history.replace('/');
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = () => {
    history.push('/signup/email');
  };

  const handleLogin = () => {
    history.push('/login');
  };

  const buttonStyle: React.CSSProperties = {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '18px 24px',
    color: 'black',
    fontWeight: 500,
    fontSize: '16px',
    border: 'none',
    cursor: 'pointer',
  };

  return (
    <IonPage>
      <IonContent fullscreen scrollY={false}>
        <IonLoading isOpen={loading} message="Signing in..." />
        <IonAlert
          isOpen={!!error}
          onDidDismiss={() => setError(null)}
          header="Error"
          message={error || ''}
          buttons={['OK']}
        />
        <div className="page-content-wrapper" style={{ position: 'relative', minHeight: '100vh', width: '100%', display: 'flex', flexDirection: 'column' }}>
          {/* Background Image */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'url(/assets/background.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />

          {/* Gradient Overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.3) 50%, rgba(0,0,0,0.95) 100%)',
            }}
          />

          {/* Content */}
          <div
            style={{
              position: 'relative',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              minHeight: '100vh',
              padding: '40px 24px 40px',
            }}
          >
            {/* Logo + App Name */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
              <img
                src="/assets/logo.png"
                alt="RepLap Logo"
                style={{ height: '44px', width: 'auto' }}
              />
              <span style={{
                color: 'white',
                fontSize: '28px',
                fontWeight: 700,
                letterSpacing: '2px',
              }}>
                REPLAP
              </span>
            </div>

            {/* Spacer */}
            <div style={{ flexGrow: 1 }} />

            {/* Sign Up Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '40px', padding: '0 8px' }}>
              {/* Sign Up with Apple */}
              <button onClick={handleAppleSignUp} style={buttonStyle}>
                <svg style={{ width: '22px', height: '22px', flexShrink: 0 }} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                <span>Sign Up with Apple</span>
              </button>

              {/* Sign Up with Google */}
              <button onClick={handleGoogleSignUp} style={buttonStyle}>
                <svg style={{ width: '22px', height: '22px', flexShrink: 0 }} viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span>Sign Up with Google</span>
              </button>

              {/* Sign Up with Email */}
              <button onClick={handleEmailSignUp} style={buttonStyle}>
                <svg style={{ width: '22px', height: '22px', flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2"/>
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                </svg>
                <span>Sign Up with Email</span>
              </button>
            </div>

            {/* Login Link */}
            <div style={{ textAlign: 'center' }}>
              <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '15px' }}>Already have an account? </span>
              <button
                onClick={handleLogin}
                style={{
                  color: '#009dff',
                  fontSize: '15px',
                  fontWeight: 600,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Login
              </button>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default SignUp;
