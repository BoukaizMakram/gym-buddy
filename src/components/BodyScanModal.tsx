import { useState } from 'react';
import { IonModal, IonSpinner } from '@ionic/react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { BodyScanAnalysis, Exercise } from '../lib/firestore-schema';
import { analyzeBodyImage } from '../lib/gemini';
import { usePaywall } from '../lib/paywall-context';

interface BodyScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanComplete: (analysis: BodyScanAnalysis) => void;
  availableExercises: Exercise[];
}

type ScanStep = 'intro' | 'capture' | 'analyzing' | 'results' | 'error';

const BodyScanModal: React.FC<BodyScanModalProps> = ({
  isOpen,
  onClose,
  onScanComplete,
  availableExercises,
}) => {
  const { isPro, showPaywall } = usePaywall();
  const [step, setStep] = useState<ScanStep>('intro');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<BodyScanAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetState = () => {
    setStep('intro');
    setCapturedImage(null);
    setAnalysis(null);
    setError(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleStartScan = async () => {
    // Check if user is Pro
    if (!isPro) {
      showPaywall();
      return;
    }

    setStep('capture');

    try {
      const image = await Camera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Prompt, // Let user choose camera or gallery
        width: 1024,
        height: 1024,
      });

      if (image.base64String) {
        setCapturedImage(image.base64String);
        setStep('analyzing');
        await analyzeImage(image.base64String);
      } else {
        setStep('intro');
      }
    } catch (err) {
      console.error('Camera error:', err);
      // User cancelled or camera not available
      setStep('intro');
    }
  };

  const analyzeImage = async (base64Image: string) => {
    try {
      const result = await analyzeBodyImage(base64Image, availableExercises);
      setAnalysis(result);
      setStep('results');
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze image');
      setStep('error');
    }
  };

  const handleUseResults = () => {
    if (analysis) {
      onScanComplete(analysis);
      handleClose();
    }
  };

  const renderIntro = () => (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '40px 24px',
      textAlign: 'center',
    }}>
      <div style={{
        width: '80px',
        height: '80px',
        borderRadius: '20px',
        backgroundColor: 'rgba(0, 157, 255, 0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '24px',
      }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#009dff" strokeWidth="2">
          <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </div>

      <h2 style={{
        fontSize: '24px',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '12px',
      }}>
        AI Body Scan
      </h2>

      <p style={{
        fontSize: '15px',
        color: 'var(--text-secondary)',
        marginBottom: '24px',
        lineHeight: 1.5,
      }}>
        Take a photo and our AI will analyze your physique to suggest targeted exercises for your focus areas.
      </p>

      {/* Privacy Notice */}
      <div style={{
        backgroundColor: 'rgba(52, 199, 89, 0.1)',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '32px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        textAlign: 'left',
      }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#34c759" strokeWidth="2" style={{ flexShrink: 0, marginTop: '2px' }}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
        <div>
          <div style={{
            fontSize: '14px',
            fontWeight: 600,
            color: '#34c759',
            marginBottom: '4px',
          }}>
            Privacy Protected
          </div>
          <div style={{
            fontSize: '13px',
            color: 'var(--text-secondary)',
          }}>
            Your photo is processed by AI and immediately deleted. It is never stored on our servers.
          </div>
        </div>
      </div>

      {!isPro && (
        <div style={{
          backgroundColor: 'rgba(255, 214, 10, 0.15)',
          borderRadius: '12px',
          padding: '12px 16px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span style={{ fontSize: '14px' }}>Pro feature</span>
          <span style={{
            backgroundColor: '#ffd60a',
            color: '#000',
            fontSize: '11px',
            fontWeight: 600,
            padding: '2px 6px',
            borderRadius: '4px',
          }}>
            PRO
          </span>
        </div>
      )}

      <button
        onClick={handleStartScan}
        style={{
          width: '100%',
          padding: '18px',
          backgroundColor: '#009dff',
          color: 'white',
          fontSize: '18px',
          fontWeight: 600,
          border: 'none',
          borderRadius: '16px',
          cursor: 'pointer',
        }}
      >
        {isPro ? 'Start Scan' : 'Unlock with Pro'}
      </button>
    </div>
  );

  const renderAnalyzing = () => (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '60px 24px',
      textAlign: 'center',
    }}>
      <IonSpinner name="circular" color="primary" style={{ width: '48px', height: '48px', marginBottom: '24px' }} />
      <h2 style={{
        fontSize: '20px',
        fontWeight: 600,
        color: 'var(--text-primary)',
        marginBottom: '8px',
      }}>
        Analyzing...
      </h2>
      <p style={{
        fontSize: '14px',
        color: 'var(--text-secondary)',
      }}>
        Our AI is examining your physique
      </p>
    </div>
  );

  const renderResults = () => (
    <div style={{
      padding: '24px',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '24px',
      }}>
        <div style={{
          width: '48px',
          height: '48px',
          borderRadius: '12px',
          backgroundColor: 'rgba(52, 199, 89, 0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#34c759" strokeWidth="2">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div>
          <h2 style={{
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            margin: 0,
          }}>
            Analysis Complete
          </h2>
          <p style={{
            fontSize: '14px',
            color: 'var(--text-secondary)',
            margin: 0,
          }}>
            Found {analysis?.suggestedExercises.length || 0} targeted exercises
          </p>
        </div>
      </div>

      {/* Focus Areas */}
      {analysis?.focusAreas && analysis.focusAreas.length > 0 && (
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            marginBottom: '12px',
          }}>
            Focus Areas
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {analysis.focusAreas.map((area, index) => (
              <span
                key={index}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                {area}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Suggested Exercises */}
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{
          fontSize: '14px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          marginBottom: '12px',
        }}>
          Suggested Exercises
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {analysis?.suggestedExercises.map((exercise, index) => (
            <div
              key={index}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
                padding: '14px',
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '6px',
              }}>
                <span style={{
                  fontSize: '15px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                }}>
                  {exercise.exerciseName}
                </span>
                <span style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '4px 8px',
                  borderRadius: '4px',
                  backgroundColor: exercise.priority === 'high'
                    ? 'rgba(255, 59, 48, 0.15)'
                    : exercise.priority === 'medium'
                    ? 'rgba(255, 149, 0, 0.15)'
                    : 'rgba(142, 142, 147, 0.15)',
                  color: exercise.priority === 'high'
                    ? '#ff3b30'
                    : exercise.priority === 'medium'
                    ? '#ff9500'
                    : 'var(--text-secondary)',
                  textTransform: 'uppercase',
                }}>
                  {exercise.priority}
                </span>
              </div>
              <p style={{
                fontSize: '13px',
                color: 'var(--text-secondary)',
                margin: 0,
                lineHeight: 1.4,
              }}>
                {exercise.reason}
              </p>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={handleUseResults}
        style={{
          width: '100%',
          padding: '18px',
          backgroundColor: '#009dff',
          color: 'white',
          fontSize: '18px',
          fontWeight: 600,
          border: 'none',
          borderRadius: '16px',
          cursor: 'pointer',
          marginBottom: '12px',
        }}
      >
        Add to My Plan
      </button>

      <button
        onClick={handleClose}
        style={{
          width: '100%',
          padding: '18px',
          backgroundColor: 'transparent',
          color: 'var(--text-secondary)',
          fontSize: '16px',
          fontWeight: 500,
          border: 'none',
          borderRadius: '16px',
          cursor: 'pointer',
        }}
      >
        Close
      </button>
    </div>
  );

  const renderError = () => (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '40px 24px',
      textAlign: 'center',
    }}>
      <div style={{
        width: '64px',
        height: '64px',
        borderRadius: '16px',
        backgroundColor: 'rgba(255, 59, 48, 0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '20px',
      }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ff3b30" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      </div>

      <h2 style={{
        fontSize: '20px',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: '8px',
      }}>
        Analysis Failed
      </h2>

      <p style={{
        fontSize: '14px',
        color: 'var(--text-secondary)',
        marginBottom: '24px',
      }}>
        {error || 'Something went wrong. Please try again.'}
      </p>

      <button
        onClick={resetState}
        style={{
          width: '100%',
          padding: '16px',
          backgroundColor: '#009dff',
          color: 'white',
          fontSize: '16px',
          fontWeight: 600,
          border: 'none',
          borderRadius: '12px',
          cursor: 'pointer',
          marginBottom: '12px',
        }}
      >
        Try Again
      </button>

      <button
        onClick={handleClose}
        style={{
          width: '100%',
          padding: '16px',
          backgroundColor: 'transparent',
          color: 'var(--text-secondary)',
          fontSize: '16px',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        Close
      </button>
    </div>
  );

  const renderStep = () => {
    switch (step) {
      case 'intro':
      case 'capture':
        return renderIntro();
      case 'analyzing':
        return renderAnalyzing();
      case 'results':
        return renderResults();
      case 'error':
        return renderError();
      default:
        return renderIntro();
    }
  };

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={handleClose}
      initialBreakpoint={0.9}
      breakpoints={[0, 0.9]}
    >
      <div style={{
        backgroundColor: 'var(--bg-primary)',
        minHeight: '100%',
        paddingTop: '16px',
      }}>
        {/* Handle bar */}
        <div style={{
          width: '36px',
          height: '4px',
          backgroundColor: 'var(--bg-secondary)',
          borderRadius: '2px',
          margin: '0 auto 16px',
        }} />

        {renderStep()}
      </div>
    </IonModal>
  );
};

export default BodyScanModal;
