import React from 'react';
import { IonSpinner } from '@ionic/react';
import { AITip } from '../lib/firestore-schema';

interface AITipsListProps {
  tips: AITip[];
  onTipClick: (tip: AITip) => void;
  loading?: boolean;
}

interface GroupedTips {
  label: string;
  tips: AITip[];
}

const AITipsList: React.FC<AITipsListProps> = ({ tips, onTipClick, loading = false }) => {
  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '60px 20px',
        }}
      >
        <IonSpinner name="crescent" style={{ width: '32px', height: '32px' }} />
      </div>
    );
  }

  if (tips.length === 0) {
    return (
      <div
        style={{
          padding: '60px 20px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            margin: '0 auto 16px',
            borderRadius: '50%',
            backgroundColor: 'var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-secondary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
            <path d="M9 18h6" />
            <path d="M10 22h4" />
          </svg>
        </div>
        <h3
          style={{
            fontSize: '18px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            marginBottom: '8px',
          }}
        >
          No tips yet
        </h3>
        <p
          style={{
            fontSize: '14px',
            color: 'var(--text-secondary)',
            lineHeight: 1.5,
            maxWidth: '280px',
            margin: '0 auto',
          }}
        >
          Complete a few workouts to get personalized recommendations!
        </p>
      </div>
    );
  }

  // Get date label for a timestamp
  const getDateLabel = (timestamp: number): string => {
    const now = new Date();
    const date = new Date(timestamp);

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;

    if (timestamp >= todayStart) {
      return 'Today';
    } else if (timestamp >= yesterdayStart) {
      return 'Yesterday';
    } else if (timestamp >= weekStart) {
      return date.toLocaleDateString('en-US', { weekday: 'long' });
    } else {
      return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    }
  };

  // Sort tips by createdAt (newest first) and group by date
  const sortedTips = [...tips].sort((a, b) => b.createdAt - a.createdAt);

  const groupedByDate: GroupedTips[] = [];
  const dateMap = new Map<string, AITip[]>();

  sortedTips.forEach((tip) => {
    const label = getDateLabel(tip.createdAt);
    const existing = dateMap.get(label) || [];
    existing.push(tip);
    dateMap.set(label, existing);
  });

  // Convert to array maintaining order
  dateMap.forEach((dateTips, label) => {
    groupedByDate.push({ label, tips: dateTips });
  });

  const getTipTypeColor = (type: string): string => {
    switch (type) {
      case 'progressive_overload':
        return '#009dff';
      case 'form_technique':
        return '#34c759';
      case 'recovery_rest':
        return '#ff9500';
      case 'exercise_variety':
        return '#af52de';
      default:
        return '#009dff';
    }
  };

  const getTipTypeIcon = (type: string): React.ReactNode => {
    switch (type) {
      case 'progressive_overload':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M23 6l-9.5 9.5-5-5L1 18" />
            <path d="M17 6h6v6" />
          </svg>
        );
      case 'form_technique':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        );
      case 'recovery_rest':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        );
      case 'exercise_variety':
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        );
      default:
        return (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
        );
    }
  };

  return (
    <div style={{ paddingBottom: '20px' }}>
      {groupedByDate.map((group) => (
        <div key={group.label} style={{ marginBottom: '24px' }}>
          {/* Date Header */}
          <div style={{ padding: '0 20px 12px' }}>
            <h3
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                margin: 0,
              }}
            >
              {group.label}
            </h3>
          </div>

          {/* Tip Cards */}
          {group.tips.map((tip) => {
            const isNew = !tip.isRead;
            const typeColor = getTipTypeColor(tip.type);

            return (
              <div
                key={tip.id}
                onClick={() => onTipClick(tip)}
                style={{
                  marginBottom: '8px',
                  padding: '0 20px',
                }}
              >
                <div
                  style={{
                    backgroundColor: isNew ? 'rgba(0, 157, 255, 0.08)' : 'var(--bg-secondary)',
                    borderRadius: '14px',
                    padding: '14px 16px',
                    cursor: 'pointer',
                    transition: 'transform 0.1s ease, background-color 0.2s ease',
                    border: isNew ? '1px solid rgba(0, 157, 255, 0.2)' : '1px solid transparent',
                  }}
                  onMouseDown={(e) => {
                    e.currentTarget.style.transform = 'scale(0.98)';
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    {/* Type Icon */}
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        backgroundColor: isNew ? typeColor : `${typeColor}20`,
                        color: isNew ? 'white' : typeColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {getTipTypeIcon(tip.type)}
                    </div>

                    {/* Content */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <h4
                          style={{
                            fontSize: '15px',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            margin: 0,
                            flex: 1,
                          }}
                        >
                          {tip.title}
                        </h4>
                        {isNew && (
                          <span
                            style={{
                              backgroundColor: '#009dff',
                              color: 'white',
                              fontSize: '10px',
                              fontWeight: 600,
                              padding: '2px 6px',
                              borderRadius: '4px',
                              textTransform: 'uppercase',
                            }}
                          >
                            New
                          </span>
                        )}
                      </div>
                      <p
                        style={{
                          fontSize: '13px',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.4,
                          margin: 0,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {tip.summary}
                      </p>
                      {tip.exerciseName && (
                        <p
                          style={{
                            fontSize: '12px',
                            color: typeColor,
                            marginTop: '6px',
                            marginBottom: 0,
                            fontWeight: 500,
                          }}
                        >
                          {tip.exerciseName}
                        </p>
                      )}
                    </div>

                    {/* Chevron */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        alignSelf: 'center',
                      }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--text-secondary)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default AITipsList;
