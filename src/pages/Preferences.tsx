import { IonContent, IonPage, IonToggle } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { usePreferences } from '../lib/preferences-context';

const Preferences: React.FC = () => {
  const history = useHistory();
  const { preferences, updatePreference } = usePreferences();

  const handleBack = () => {
    history.goBack();
  };

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '8px',
    paddingLeft: '4px',
  };

  const settingsGroupStyle: React.CSSProperties = {
    backgroundColor: 'var(--card-bg)',
    borderRadius: '12px',
    overflow: 'hidden',
    marginBottom: '24px',
  };

  const settingRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px',
    borderBottom: '1px solid var(--border-color)',
  };

  const lastRowStyle: React.CSSProperties = {
    ...settingRowStyle,
    borderBottom: 'none',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '16px',
    color: 'var(--text-primary)',
  };

  const sublabelStyle: React.CSSProperties = {
    fontSize: '13px',
    color: 'var(--text-secondary)',
    marginTop: '2px',
  };

  const valueStyle: React.CSSProperties = {
    fontSize: '16px',
    color: 'var(--text-secondary)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  };

  const selectStyle: React.CSSProperties = {
    padding: '8px 12px',
    fontSize: '15px',
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-tertiary)',
    border: 'none',
    borderRadius: '8px',
    outline: 'none',
    cursor: 'pointer',
  };

  return (
    <IonPage>
      <IonContent scrollY={true} style={{ '--background': 'var(--bg-primary)' }}>
        <div
          className="page-content-wrapper"
          style={{
            minHeight: '100vh',
            backgroundColor: 'var(--bg-primary)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <button
              onClick={handleBack}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent-color)',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              Back
            </button>
            <span
              style={{
                fontSize: '17px',
                fontWeight: 600,
                color: 'var(--text-primary)',
              }}
            >
              Preferences
            </span>
            <div style={{ width: '60px' }} />
          </div>

          {/* Settings Content */}
          <div style={{ padding: '24px 20px', flex: 1 }}>
            {/* Appearance Section */}
            <div style={sectionTitleStyle}>Appearance</div>
            <div style={settingsGroupStyle}>
              <div style={lastRowStyle}>
                <div>
                  <div style={labelStyle}>Dark Mode</div>
                  <div style={sublabelStyle}>Use dark theme</div>
                </div>
                <IonToggle
                  checked={preferences.darkMode}
                  onIonChange={(e) => updatePreference('darkMode', e.detail.checked)}
                  style={{ '--background-checked': 'var(--accent-color)' }}
                />
              </div>
            </div>

            {/* Units Section */}
            <div style={sectionTitleStyle}>Units</div>
            <div style={settingsGroupStyle}>
              <div style={lastRowStyle}>
                <div style={labelStyle}>Weight Unit</div>
                <select
                  value={preferences.weightUnit}
                  onChange={(e) =>
                    updatePreference('weightUnit', e.target.value as 'kg' | 'lbs')
                  }
                  style={selectStyle}
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="lbs">Pounds (lbs)</option>
                </select>
              </div>
            </div>

            {/* Rest Timer Section */}
            <div style={sectionTitleStyle}>Rest Timer</div>
            <div style={settingsGroupStyle}>
              <div style={settingRowStyle}>
                <div style={labelStyle}>Default Rest Time</div>
                <select
                  value={preferences.defaultRestTimer}
                  onChange={(e) =>
                    updatePreference('defaultRestTimer', parseInt(e.target.value))
                  }
                  style={selectStyle}
                >
                  <option value="30">30 seconds</option>
                  <option value="60">1 minute</option>
                  <option value="90">1 min 30 sec</option>
                  <option value="120">2 minutes</option>
                  <option value="180">3 minutes</option>
                  <option value="300">5 minutes</option>
                </select>
              </div>
              <div style={settingRowStyle}>
                <div>
                  <div style={labelStyle}>Sound Alert</div>
                  <div style={sublabelStyle}>Play sound when timer ends</div>
                </div>
                <IonToggle
                  checked={preferences.restTimerSound}
                  onIonChange={(e) => updatePreference('restTimerSound', e.detail.checked)}
                  style={{ '--background-checked': 'var(--accent-color)' }}
                />
              </div>
              <div style={lastRowStyle}>
                <div>
                  <div style={labelStyle}>Vibration</div>
                  <div style={sublabelStyle}>Vibrate when timer ends</div>
                </div>
                <IonToggle
                  checked={preferences.restTimerVibration}
                  onIonChange={(e) =>
                    updatePreference('restTimerVibration', e.detail.checked)
                  }
                  style={{ '--background-checked': 'var(--accent-color)' }}
                />
              </div>
            </div>

            {/* Haptic Feedback Section */}
            <div style={sectionTitleStyle}>Haptic Feedback</div>
            <div style={settingsGroupStyle}>
              <div style={lastRowStyle}>
                <div>
                  <div style={labelStyle}>Haptic Feedback</div>
                  <div style={sublabelStyle}>Vibrate on button taps and actions</div>
                </div>
                <IonToggle
                  checked={preferences.hapticFeedback}
                  onIonChange={(e) => updatePreference('hapticFeedback', e.detail.checked)}
                  style={{ '--background-checked': 'var(--accent-color)' }}
                />
              </div>
            </div>

            {/* Notifications Section */}
            <div style={sectionTitleStyle}>Notifications</div>
            <div style={settingsGroupStyle}>
              <div style={settingRowStyle}>
                <div>
                  <div style={labelStyle}>Workout Reminders</div>
                  <div style={sublabelStyle}>Get reminded to workout</div>
                </div>
                <IonToggle
                  checked={preferences.workoutReminders}
                  onIonChange={(e) =>
                    updatePreference('workoutReminders', e.detail.checked)
                  }
                  style={{ '--background-checked': 'var(--accent-color)' }}
                />
              </div>
              {preferences.workoutReminders && (
                <>
                  <div style={settingRowStyle}>
                    <div style={labelStyle}>Reminder Time</div>
                    <input
                      type="time"
                      value={preferences.reminderTime}
                      onChange={(e) => updatePreference('reminderTime', e.target.value)}
                      style={{
                        ...selectStyle,
                        padding: '8px 12px',
                      }}
                    />
                  </div>
                  <div style={lastRowStyle}>
                    <div style={{ width: '100%' }}>
                      <div style={labelStyle}>Reminder Days</div>
                      <div style={{ ...sublabelStyle, marginBottom: '12px' }}>
                        Select which days to receive reminders
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {[
                          { id: 'monday', label: 'Mon' },
                          { id: 'tuesday', label: 'Tue' },
                          { id: 'wednesday', label: 'Wed' },
                          { id: 'thursday', label: 'Thu' },
                          { id: 'friday', label: 'Fri' },
                          { id: 'saturday', label: 'Sat' },
                          { id: 'sunday', label: 'Sun' },
                        ].map((day) => {
                          const isSelected = preferences.reminderDays.includes(day.id);
                          return (
                            <button
                              key={day.id}
                              onClick={() => {
                                const newDays = isSelected
                                  ? preferences.reminderDays.filter((d) => d !== day.id)
                                  : [...preferences.reminderDays, day.id];
                                updatePreference('reminderDays', newDays);
                              }}
                              style={{
                                padding: '8px 14px',
                                borderRadius: '20px',
                                border: 'none',
                                backgroundColor: isSelected
                                  ? 'var(--accent-color)'
                                  : 'var(--bg-tertiary)',
                                color: isSelected ? 'white' : 'var(--text-primary)',
                                fontSize: '14px',
                                fontWeight: 500,
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                              }}
                            >
                              {day.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Preferences;
