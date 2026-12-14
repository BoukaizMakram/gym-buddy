import { IonContent, IonPage, IonLoading, IonAlert } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useState } from 'react';
import { signUp } from '../lib/auth';

const EmailSignUp: React.FC = () => {
  const history = useHistory();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCancel = () => {
    history.goBack();
  };

  const handleContinue = async () => {
    if (!username.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await signUp(email, password, username);
      // Redirect to root which will check if onboarding is needed
      history.replace('/');
    } catch (err: any) {
      let message = 'Failed to create account';
      if (err.code === 'auth/email-already-in-use') {
        message = 'This email is already registered';
      } else if (err.code === 'auth/invalid-email') {
        message = 'Invalid email address';
      } else if (err.code === 'auth/weak-password') {
        message = 'Password is too weak';
      }
      setError(message);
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

  return (
    <IonPage>
      <IonContent fullscreen>
        <IonLoading isOpen={loading} message="Creating account..." />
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
              Sign up
            </span>
            <div style={{ width: '50px' }} /> {/* Spacer for alignment */}
          </div>

          {/* Form */}
          <div style={{ padding: '32px 20px', flex: 1 }}>
            {/* Username Input */}
            <div style={{ marginBottom: '16px' }}>
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                style={inputStyle}
              />
            </div>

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

            {/* Terms and Conditions */}
            <p style={{
              fontSize: '14px',
              color: '#8e8e93',
              lineHeight: 1.5,
              margin: 0,
            }}>
              By creating an account, you agree to RepLap's{' '}
              <a href="#" style={{ color: '#1c1c1e', textDecoration: 'underline' }}>
                terms & conditions
              </a>{' '}
              and{' '}
              <a href="#" style={{ color: '#1c1c1e', textDecoration: 'underline' }}>
                privacy policy
              </a>.
            </p>

            {/* Continue Button */}
            <button
              onClick={handleContinue}
              disabled={loading}
              style={{
                width: '100%',
                padding: '18px',
                marginTop: '48px',
                backgroundColor: loading ? '#ccc' : '#009dff',
                color: 'white',
                fontSize: '17px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '14px',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              Continue
            </button>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default EmailSignUp;
