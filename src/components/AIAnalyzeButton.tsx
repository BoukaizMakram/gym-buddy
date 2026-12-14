import React from 'react';
import { IonSpinner } from '@ionic/react';

interface AIAnalyzeButtonProps {
  onAnalyze: () => void;
  loading: boolean;
  disabled?: boolean;
}

const AIAnalyzeButton: React.FC<AIAnalyzeButtonProps> = ({
  onAnalyze,
  loading,
  disabled = false,
}) => {
  const isDisabled = disabled || loading;

  return (
    <button
      onClick={onAnalyze}
      disabled={isDisabled}
      style={{
        padding: '14px 24px',
        backgroundColor: isDisabled ? '#ccc' : '#009dff',
        color: 'white',
        fontSize: '16px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '12px',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        width: '100%',
        transition: 'background-color 0.2s ease',
        opacity: isDisabled ? 0.6 : 1,
      }}
    >
      {loading ? (
        <>
          <IonSpinner
            name="crescent"
            style={{
              width: '18px',
              height: '18px',
              color: 'white',
            }}
          />
          <span>Analyzing...</span>
        </>
      ) : (
        <>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
          </svg>
          <span>Analyze Workouts</span>
        </>
      )}
    </button>
  );
};

export default AIAnalyzeButton;
