import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { UserFitnessProfile } from '../lib/firestore-schema';
import { saveFitnessProfile, DEFAULT_FITNESS_PROFILE } from '../lib/fitness-profile';

type OnboardingStep = 'welcome' | 'physical' | 'goals' | 'experience' | 'frequency' | 'aiPlan';

const STEPS: OnboardingStep[] = ['welcome', 'physical', 'goals', 'experience', 'frequency', 'aiPlan'];

const Onboarding: React.FC = () => {
  const history = useHistory();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('welcome');
  const [userId, setUserId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Profile data
  const [profile, setProfile] = useState<Omit<UserFitnessProfile, 'onboardingCompletedAt'>>({
    ...DEFAULT_FITNESS_PROFILE,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
      } else {
        history.replace('/signup');
      }
    });
    return () => unsubscribe();
  }, [history]);

  const currentStepIndex = STEPS.indexOf(currentStep);
  const progress = ((currentStepIndex + 1) / STEPS.length) * 100;

  const goNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < STEPS.length) {
      setCurrentStep(STEPS[nextIndex]);
    }
  };

  const goBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(STEPS[prevIndex]);
    }
  };

  const handleComplete = async () => {
    if (!userId) return;

    setSaving(true);
    try {
      await saveFitnessProfile(userId, {
        ...profile,
        onboardingCompletedAt: Date.now(),
      });

      if (profile.wantsAIPlan) {
        // Navigate to workout page where AI plan will be generated
        history.replace('/workout');
      } else {
        history.replace('/home');
      }
    } catch (error) {
      console.error('Error saving fitness profile:', error);
      // Still navigate even if save fails
      history.replace('/home');
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = <K extends keyof UserFitnessProfile>(
    key: K,
    value: UserFitnessProfile[K]
  ) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  // Shared styles
  const containerStyle: React.CSSProperties = {
    minHeight: '100vh',
    backgroundColor: 'var(--bg-primary)',
    display: 'flex',
    flexDirection: 'column',
    padding: '40px 24px',
    paddingTop: '60px',
  };

  const titleStyle: React.CSSProperties = {
    fontSize: '28px',
    fontWeight: 700,
    color: 'var(--text-primary)',
    marginBottom: '12px',
    lineHeight: 1.3,
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: '16px',
    color: 'var(--text-secondary)',
    marginBottom: '32px',
  };

  const buttonStyle: React.CSSProperties = {
    width: '100%',
    padding: '18px',
    backgroundColor: '#009dff',
    color: 'white',
    fontSize: '18px',
    fontWeight: 600,
    border: 'none',
    borderRadius: '16px',
    cursor: 'pointer',
  };

  const secondaryButtonStyle: React.CSSProperties = {
    ...buttonStyle,
    backgroundColor: 'transparent',
    color: 'var(--text-secondary)',
  };

  const optionButtonStyle = (isSelected: boolean): React.CSSProperties => ({
    width: '100%',
    padding: '16px 20px',
    backgroundColor: isSelected ? 'rgba(0, 157, 255, 0.1)' : 'var(--bg-secondary)',
    color: isSelected ? '#009dff' : 'var(--text-primary)',
    fontSize: '16px',
    fontWeight: 500,
    border: isSelected ? '2px solid #009dff' : '2px solid transparent',
    borderRadius: '12px',
    cursor: 'pointer',
    textAlign: 'left' as const,
    marginBottom: '12px',
    transition: 'all 0.2s ease',
  });

  const renderProgressBar = () => (
    <div style={{ marginBottom: '32px' }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '8px',
      }}>
        {currentStepIndex > 0 && (
          <button
            onClick={goBack}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '16px',
              cursor: 'pointer',
              padding: '8px',
              marginLeft: '-8px',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
        )}
        <span style={{
          fontSize: '14px',
          color: 'var(--text-secondary)',
          marginLeft: 'auto',
        }}>
          {currentStepIndex + 1} of {STEPS.length}
        </span>
      </div>
      <div style={{
        height: '4px',
        backgroundColor: 'var(--bg-secondary)',
        borderRadius: '2px',
        overflow: 'hidden',
      }}>
        <div style={{
          width: `${progress}%`,
          height: '100%',
          backgroundColor: '#009dff',
          transition: 'width 0.3s ease',
        }} />
      </div>
    </div>
  );

  // Step 1: Welcome
  const renderWelcome = () => (
    <div style={containerStyle}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <img
            src="/assets/phone-image.png"
            alt="RepLap App"
            style={{
              maxWidth: '200px',
              width: '100%',
              height: 'auto',
              marginBottom: '32px',
            }}
          />
        </div>
        <h1 style={{ ...titleStyle, textAlign: 'center' }}>
          Let's personalize<br />your workouts
        </h1>
        <p style={{ ...subtitleStyle, textAlign: 'center' }}>
          Answer a few quick questions to get a customized fitness plan
        </p>
      </div>
      <button onClick={goNext} style={buttonStyle}>
        Get Started
      </button>
    </div>
  );

  // Step 2: Physical Stats
  const renderPhysical = () => (
    <div style={containerStyle}>
      {renderProgressBar()}
      <h1 style={titleStyle}>Physical Stats</h1>
      <p style={subtitleStyle}>This helps us calculate your workout intensity</p>

      <div style={{ flex: 1 }}>
        {/* Weight */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Weight
          </label>
          <div style={{ display: 'flex', gap: '12px' }}>
            <input
              type="number"
              value={profile.weight}
              onChange={(e) => updateProfile('weight', Number(e.target.value))}
              style={{
                flex: 1,
                padding: '16px',
                fontSize: '18px',
                border: 'none',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', overflow: 'hidden' }}>
              <button
                onClick={() => updateProfile('weightUnit', 'kg')}
                style={{
                  padding: '16px 20px',
                  border: 'none',
                  backgroundColor: profile.weightUnit === 'kg' ? '#009dff' : 'transparent',
                  color: profile.weightUnit === 'kg' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                kg
              </button>
              <button
                onClick={() => updateProfile('weightUnit', 'lbs')}
                style={{
                  padding: '16px 20px',
                  border: 'none',
                  backgroundColor: profile.weightUnit === 'lbs' ? '#009dff' : 'transparent',
                  color: profile.weightUnit === 'lbs' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                lbs
              </button>
            </div>
          </div>
        </div>

        {/* Height */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Height
          </label>
          <div style={{ display: 'flex', gap: '12px' }}>
            <input
              type="number"
              value={profile.height}
              onChange={(e) => updateProfile('height', Number(e.target.value))}
              style={{
                flex: 1,
                padding: '16px',
                fontSize: '18px',
                border: 'none',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', overflow: 'hidden' }}>
              <button
                onClick={() => updateProfile('heightUnit', 'cm')}
                style={{
                  padding: '16px 20px',
                  border: 'none',
                  backgroundColor: profile.heightUnit === 'cm' ? '#009dff' : 'transparent',
                  color: profile.heightUnit === 'cm' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                cm
              </button>
              <button
                onClick={() => updateProfile('heightUnit', 'ft')}
                style={{
                  padding: '16px 20px',
                  border: 'none',
                  backgroundColor: profile.heightUnit === 'ft' ? '#009dff' : 'transparent',
                  color: profile.heightUnit === 'ft' ? 'white' : 'var(--text-secondary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ft
              </button>
            </div>
          </div>
        </div>

        {/* Gender */}
        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Gender
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {(['male', 'female', 'other', 'prefer_not_to_say'] as const).map((g) => (
              <button
                key={g}
                onClick={() => updateProfile('gender', g)}
                style={optionButtonStyle(profile.gender === g)}
              >
                {g === 'prefer_not_to_say' ? 'Prefer not to say' : g.charAt(0).toUpperCase() + g.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button onClick={goNext} style={buttonStyle}>
        Continue
      </button>
    </div>
  );

  // Step 3: Fitness Goals
  const renderGoals = () => {
    const goals = [
      { value: 'build_muscle', label: 'Build Muscle', icon: '💪' },
      { value: 'lose_weight', label: 'Lose Weight', icon: '🔥' },
      { value: 'maintain', label: 'Maintain Fitness', icon: '⚖️' },
      { value: 'strength', label: 'Increase Strength', icon: '🏋️' },
      { value: 'endurance', label: 'Improve Endurance', icon: '🏃' },
    ] as const;

    return (
      <div style={containerStyle}>
        {renderProgressBar()}
        <h1 style={titleStyle}>What's your main goal?</h1>
        <p style={subtitleStyle}>We'll customize your workouts based on this</p>

        <div style={{ flex: 1 }}>
          {goals.map((goal) => (
            <button
              key={goal.value}
              onClick={() => updateProfile('primaryGoal', goal.value)}
              style={optionButtonStyle(profile.primaryGoal === goal.value)}
            >
              <span style={{ marginRight: '12px', fontSize: '20px' }}>{goal.icon}</span>
              {goal.label}
            </button>
          ))}
        </div>

        <button onClick={goNext} style={buttonStyle}>
          Continue
        </button>
      </div>
    );
  };

  // Step 4: Experience Level
  const renderExperience = () => {
    const levels = [
      { value: 'beginner', label: 'Beginner', desc: 'New to fitness or returning after a break' },
      { value: 'intermediate', label: 'Intermediate', desc: 'Consistent training for 6+ months' },
      { value: 'advanced', label: 'Advanced', desc: 'Years of dedicated training' },
    ] as const;

    return (
      <div style={containerStyle}>
        {renderProgressBar()}
        <h1 style={titleStyle}>Experience Level</h1>
        <p style={subtitleStyle}>This helps us set appropriate intensity</p>

        <div style={{ flex: 1 }}>
          {levels.map((level) => (
            <button
              key={level.value}
              onClick={() => updateProfile('experienceLevel', level.value)}
              style={{
                ...optionButtonStyle(profile.experienceLevel === level.value),
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
              }}
            >
              <span style={{ fontWeight: 600, marginBottom: '4px' }}>{level.label}</span>
              <span style={{
                fontSize: '14px',
                color: profile.experienceLevel === level.value ? '#009dff' : 'var(--text-secondary)',
              }}>
                {level.desc}
              </span>
            </button>
          ))}
        </div>

        <button onClick={goNext} style={buttonStyle}>
          Continue
        </button>
      </div>
    );
  };

  // Step 5: Workout Frequency
  const renderFrequency = () => (
    <div style={containerStyle}>
      {renderProgressBar()}
      <h1 style={titleStyle}>How often can you train?</h1>
      <p style={subtitleStyle}>Days per week you can dedicate to workouts</p>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          fontSize: '72px',
          fontWeight: 700,
          color: '#009dff',
          marginBottom: '8px',
        }}>
          {profile.workoutFrequency}
        </div>
        <div style={{
          fontSize: '18px',
          color: 'var(--text-secondary)',
          marginBottom: '32px',
        }}>
          {profile.workoutFrequency === 1 ? 'day' : 'days'} per week
        </div>

        <input
          type="range"
          min="1"
          max="7"
          value={profile.workoutFrequency}
          onChange={(e) => updateProfile('workoutFrequency', Number(e.target.value))}
          style={{
            width: '100%',
            maxWidth: '300px',
            height: '8px',
            borderRadius: '4px',
            background: `linear-gradient(to right, #009dff 0%, #009dff ${((profile.workoutFrequency - 1) / 6) * 100}%, var(--bg-secondary) ${((profile.workoutFrequency - 1) / 6) * 100}%, var(--bg-secondary) 100%)`,
            appearance: 'none',
            outline: 'none',
            cursor: 'pointer',
          }}
        />

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: '300px',
          marginTop: '8px',
          fontSize: '14px',
          color: 'var(--text-secondary)',
        }}>
          <span>1</span>
          <span>7</span>
        </div>
      </div>

      <button onClick={goNext} style={buttonStyle}>
        Continue
      </button>
    </div>
  );

  // Step 6: AI Plan Option
  const renderAIPlan = () => (
    <div style={containerStyle}>
      {renderProgressBar()}
      <h1 style={titleStyle}>Generate AI Workout Plan?</h1>
      <p style={subtitleStyle}>Our AI will create a personalized weekly routine based on your goals</p>

      <div style={{ flex: 1 }}>
        <button
          onClick={() => updateProfile('wantsAIPlan', true)}
          style={{
            ...optionButtonStyle(profile.wantsAIPlan === true),
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <span style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            backgroundColor: profile.wantsAIPlan ? 'rgba(0, 157, 255, 0.2)' : 'var(--bg-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px',
          }}>
            🤖
          </span>
          <div>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>Yes, create my plan</div>
            <div style={{
              fontSize: '14px',
              color: profile.wantsAIPlan ? '#009dff' : 'var(--text-secondary)',
            }}>
              Get a customized weekly workout routine
            </div>
          </div>
        </button>

        <button
          onClick={() => updateProfile('wantsAIPlan', false)}
          style={{
            ...optionButtonStyle(profile.wantsAIPlan === false),
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <span style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            backgroundColor: !profile.wantsAIPlan ? 'rgba(0, 157, 255, 0.2)' : 'var(--bg-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px',
          }}>
            📝
          </span>
          <div>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>No, I'll plan myself</div>
            <div style={{
              fontSize: '14px',
              color: !profile.wantsAIPlan ? '#009dff' : 'var(--text-secondary)',
            }}>
              Start with a blank slate
            </div>
          </div>
        </button>
      </div>

      <button
        onClick={handleComplete}
        disabled={saving}
        style={{
          ...buttonStyle,
          opacity: saving ? 0.7 : 1,
        }}
      >
        {saving ? 'Setting up...' : 'Complete Setup'}
      </button>
    </div>
  );

  const renderStep = () => {
    switch (currentStep) {
      case 'welcome':
        return renderWelcome();
      case 'physical':
        return renderPhysical();
      case 'goals':
        return renderGoals();
      case 'experience':
        return renderExperience();
      case 'frequency':
        return renderFrequency();
      case 'aiPlan':
        return renderAIPlan();
      default:
        return renderWelcome();
    }
  };

  return (
    <IonPage>
      <IonContent fullscreen scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        {renderStep()}
      </IonContent>
    </IonPage>
  );
};

export default Onboarding;
