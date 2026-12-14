import { IonContent, IonPage } from '@ionic/react';
import { useHistory, useLocation } from 'react-router-dom';

interface LocationState {
  exerciseName?: string;
  videoUrl?: string;
}

const FirstExerciseCongrats: React.FC = () => {
  const history = useHistory();
  const location = useLocation<LocationState>();
  const exerciseName = location.state?.exerciseName || 'Bench Press (Barbell)';
  const videoUrl = location.state?.videoUrl || '';

  const handleSkip = () => {
    history.replace('/home');
  };

  const handleContinue = () => {
    history.replace('/home');
  };

  return (
    <IonPage>
      <IonContent fullscreen>
        <div className="page-content-wrapper" style={{
          minHeight: '100vh',
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
          padding: '20px 24px 40px',
          position: 'relative',
          overflowY: 'auto',
        }}>
          {/* Skip Button */}
          <button
            onClick={handleSkip}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              background: 'none',
              border: 'none',
              color: '#009dff',
              fontSize: '17px',
              fontWeight: 400,
              cursor: 'pointer',
              zIndex: 10,
            }}
          >
            Skip
          </button>

          {/* Content */}
          <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            paddingTop: '40px',
          }}>
            {/* Title */}
            <h1 style={{
              fontSize: '32px',
              fontWeight: 700,
              color: '#1c1c1e',
              marginBottom: '12px',
            }}>
              First Exercise is saved!
            </h1>

            {/* Subtitle */}
            <p style={{
              fontSize: '16px',
              color: '#8e8e93',
              lineHeight: 1.5,
              maxWidth: '320px',
              marginBottom: '40px',
            }}>
              Your first exercise is saved, same process for all exercises
              <br />
              Simple, Quick and effective ;)
            </p>

            {/* Liquid Glass Checkmark with Blurred Video Background */}
            <div style={{
              position: 'relative',
              width: '240px',
              height: '240px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '40px',
            }}>
              {/* Blurred Video Background */}
              <div style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                borderRadius: '32px',
                overflow: 'hidden',
                backgroundColor: '#f0f0f0',
              }}>
                {videoUrl ? (
                  <video
                    src={videoUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      filter: 'blur(12px)',
                      transform: 'scale(1.2)',
                    }}
                  />
                ) : (
                  <div style={{
                    width: '100%',
                    height: '100%',
                    background: 'linear-gradient(135deg, #e0e0e0 0%, #f5f5f5 100%)',
                  }} />
                )}
              </div>

              {/* Liquid Glass Overlay */}
              <div style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                borderRadius: '32px',
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0.1) 100%)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.5)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
              }} />

              {/* Checkmark Circle - Liquid Glass Style */}
              <div style={{
                width: '120px',
                height: '120px',
                background: 'linear-gradient(135deg, rgba(0, 157, 255, 0.8) 0%, rgba(0, 157, 255, 0.6) 100%)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                borderRadius: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                zIndex: 2,
                boxShadow: '0 12px 40px rgba(0, 157, 255, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
              }}>
                <svg
                  width="60"
                  height="60"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1))',
                  }}
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>

              {/* Decorative circles */}
              <div style={{
                position: 'absolute',
                top: '10px',
                left: '10px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0.2) 100%)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.4)',
              }} />
              <div style={{
                position: 'absolute',
                bottom: '20px',
                right: '15px',
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.15) 100%)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
              }} />
            </div>

            {/* Exercise Name Card */}
            <div style={{
              width: '100%',
              maxWidth: '350px',
              padding: '16px 20px',
              backgroundColor: '#f5f5f7',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <span style={{
                fontSize: '17px',
                fontWeight: 500,
                color: '#1c1c1e',
              }}>
                {exerciseName}
              </span>
              <div style={{
                width: '28px',
                height: '28px',
                backgroundColor: '#009dff',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
            </div>
          </div>

          {/* Continue Button */}
          <button
            onClick={handleContinue}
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
              marginTop: '20px',
            }}
          >
            Continue
          </button>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default FirstExerciseCongrats;
