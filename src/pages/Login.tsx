import { IonContent, IonPage, IonLoading, IonAlert } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useState } from 'react';
import { signIn, signInWithGoogle, signInWithApple } from '../lib/auth';

const Login: React.FC = () => {
  const history = useHistory();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCancel = () => {
    history.goBack();
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await signIn(email, password);
      history.replace('/');
    } catch (err: any) {
      let message = 'Failed to sign in';
      if (err.code === 'auth/user-not-found') {
        message = 'No account found with this email';
      } else if (err.code === 'auth/wrong-password') {
        message = 'Incorrect password';
      } else if (err.code === 'auth/invalid-email') {
        message = 'Invalid email address';
      } else if (err.code === 'auth/invalid-credential') {
        message = 'Invalid email or password';
      } else if (err.code === 'auth/too-many-requests') {
        message = 'Too many failed attempts. Please try again later';
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      history.replace('/');
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithApple();
      history.replace('/');
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setError(err.message || 'Failed to sign in with Apple');
      }
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '18px 20px',
    fontSize: '16px',
    border: 'none',
    borderRadius: '12px',
    backgroundColor: '#f5f5f7',
    outline: 'none',
    color: '#1c1c1e',
  };

  const socialButtonStyle: React.CSSProperties = {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    backgroundColor: '#f5f5f7',
    borderRadius: '12px',
    padding: '16px 20px',
    color: '#1c1c1e',
    fontWeight: 500,
    fontSize: '16px',
    border: 'none',
    cursor: 'pointer',
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonLoading isOpen={loading} message="Signing in..." />
        <IonAlert
          isOpen={!!error}
          onDidDismiss={() => setError(null)}
          header="Error"
          message={error || ''}
          buttons={['OK']}
        />

        <div className="page-content-wrapper" style={{
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #f0f0f0',
          }}>
            <button
              onClick={handleCancel}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Cancel
            </button>
            <span style={{
              fontSize: '17px',
              fontWeight: 600,
              color: '#1c1c1e',
            }}>
              Login
            </span>
            <div style={{ width: '50px' }} />
          </div>

          {/* Form */}
          <div style={{ padding: '32px 20px', flex: 1 }}>
            {/* Email Input */}
            <div style={{ marginBottom: '16px' }}>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inputStyle}
              />
            </div>

            {/* Password Input */}
            <div style={{ marginBottom: '24px' }}>
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={inputStyle}
              />
            </div>

            {/* Login Button */}
            <button
              onClick={handleLogin}
              disabled={loading}
              style={{
                width: '100%',
                padding: '18px',
                backgroundColor: loading ? '#ccc' : '#009dff',
                color: 'white',
                fontSize: '17px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '14px',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              Login
            </button>

            {/* Divider */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              margin: '32px 0',
              gap: '16px',
            }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#e5e5ea' }} />
              <span style={{ color: '#8e8e93', fontSize: '14px' }}>or</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#e5e5ea' }} />
            </div>

            {/* Social Login Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button onClick={handleAppleLogin} style={socialButtonStyle}>
                <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                <span>Continue with Apple</span>
              </button>

              <button onClick={handleGoogleLogin} style={socialButtonStyle}>
                <svg style={{ width: '20px', height: '20px', flexShrink: 0 }} viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span>Continue with Google</span>
              </button>
            </div>

            {/* Sign Up Link */}
            <div style={{ textAlign: 'center', marginTop: '32px' }}>
              <span style={{ color: '#8e8e93', fontSize: '15px' }}>Don't have an account? </span>
              <button
                onClick={() => history.replace('/signup')}
                style={{
                  color: '#009dff',
                  fontSize: '15px',
                  fontWeight: 600,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Sign Up
              </button>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Login;
