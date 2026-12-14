import React from 'react';
import { IonModal, IonContent } from '@ionic/react';
import { AITip } from '../lib/firestore-schema';

interface AITipDetailModalProps {
  tip: AITip | null;
  isOpen: boolean;
  onClose: () => void;
  onDismiss: () => void;
}

const AITipDetailModal: React.FC<AITipDetailModalProps> = ({
  tip,
  isOpen,
  onClose,
  onDismiss,
}) => {
  if (!tip) return null;

  const getTipTypeLabel = (type: AITip['type']): string => {
    switch (type) {
      case 'progressive_overload':
        return 'Progressive Overload';
      case 'form_technique':
        return 'Form & Technique';
      case 'recovery_rest':
        return 'Recovery & Rest';
      case 'exercise_variety':
        return 'Exercise Variety';
      default:
        return 'Tip';
    }
  };

  const getTipTypeColor = (type: AITip['type']): string => {
    switch (type) {
      case 'progressive_overload':
        return '#009dff';
      case 'form_technique':
        return '#4caf50';
      case 'recovery_rest':
        return '#ff9800';
      case 'exercise_variety':
        return '#9c27b0';
      default:
        return '#009dff';
    }
  };

  const handleGotIt = () => {
    onClose();
  };

  const handleDismissAndClose = () => {
    onDismiss();
    onClose();
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose}>
      <IonContent style={{ '--background': 'var(--bg-primary)' }}>
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
          {/* Header */}
          <div
            style={{
              position: 'sticky',
              top: 0,
              backgroundColor: 'var(--bg-primary)',
              borderBottom: '1px solid var(--bg-secondary)',
              zIndex: 1000,
              padding: '16px 20px',
              paddingTop: '60px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ flex: 1 }} />
              <h2
                style={{
                  fontSize: '17px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  margin: 0,
                }}
              >
                Tip Details
              </h2>
              <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={onClose}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--bg-secondary)',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--text-primary)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Content */}
          <div style={{ flex: 1, padding: '24px 20px', paddingBottom: '120px' }}>
            {/* Type Badge */}
            <div style={{ marginBottom: '16px' }}>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: getTipTypeColor(tip.type) + '20',
                  color: getTipTypeColor(tip.type),
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                {getTipTypeLabel(tip.type)}
              </span>
            </div>

            {/* Title */}
            <h1
              style={{
                fontSize: '24px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: '8px',
                lineHeight: 1.3,
              }}
            >
              {tip.title}
            </h1>

            {/* Exercise Name */}
            {tip.exerciseName && (
              <p
                style={{
                  fontSize: '15px',
                  color: 'var(--text-secondary)',
                  marginBottom: '24px',
                }}
              >
                Related to: {tip.exerciseName}
              </p>
            )}

            {/* Detailed Analysis */}
            <div
              style={{
                fontSize: '16px',
                color: 'var(--text-primary)',
                lineHeight: 1.6,
                whiteSpace: 'pre-line',
              }}
            >
              {tip.detailedAnalysis}
            </div>

            {/* Metadata */}
            <div
              style={{
                marginTop: '32px',
                padding: '16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Priority</span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {tip.priority}/5
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Confidence</span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {tip.confidence}%
                </span>
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: 'var(--bg-primary)',
              borderTop: '1px solid var(--bg-secondary)',
              padding: '16px 20px',
              paddingBottom: '32px',
              display: 'flex',
              gap: '12px',
            }}
          >
            <button
              onClick={handleDismissAndClose}
              style={{
                flex: 1,
                padding: '14px 24px',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: '16px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
              }}
            >
              Dismiss
            </button>
            <button
              onClick={handleGotIt}
              style={{
                flex: 1,
                padding: '14px 24px',
                backgroundColor: '#009dff',
                color: 'white',
                fontSize: '16px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
              }}
            >
              Got it
            </button>
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
};

export default AITipDetailModal;
