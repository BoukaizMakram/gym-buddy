import React, { useEffect, useState, useRef } from 'react';

interface CountdownCircleProps {
  initialCountdown: number;
}

const CountdownCircle: React.FC<CountdownCircleProps> = ({ initialCountdown }) => {
  const [countdown, setCountdown] = useState(initialCountdown);
  const startTimeRef = useRef<number | null>(null);
  const frameIdRef = useRef<number | null>(null);

  const animate = (timestamp: number) => {
    if (!startTimeRef.current) {
      startTimeRef.current = timestamp;
    }

    const elapsed = timestamp - startTimeRef.current;
    const progress = elapsed / (initialCountdown * 1000);

    if (progress < 1) {
      setCountdown(initialCountdown * (1 - progress));
      frameIdRef.current = requestAnimationFrame(animate);
    } else {
      setCountdown(0);
    }
  };

  useEffect(() => {
    frameIdRef.current = requestAnimationFrame(animate);
    return () => {
      if (frameIdRef.current) {
        cancelAnimationFrame(frameIdRef.current);
      }
    };
  }, [initialCountdown]);
  
  const progress = countdown / initialCountdown;
  const rotation = (1 - progress) * 360;

  return (
    <div style={{ position: 'relative', width: '32px', height: '32px' }}>
      <div style={{
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        backgroundColor: '#333',
        position: 'absolute'
      }} />

      <div style={{
        width: '100%',
        height: '100%',
        borderRadius: '50%',
        background: `conic-gradient(#e6e6e6 ${rotation}deg, #333 0deg)`,
        position: 'absolute',
      }} />

      <div style={{
        position: 'absolute',
        width: 'calc(100% - 8px)',
        height: 'calc(100% - 8px)',
        borderRadius: '50%',
        backgroundColor: '#333',
        top: '4px',
        left: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontSize: '14px',
        fontWeight: 600,
        zIndex: 1,
      }}>
        {Math.ceil(countdown)}
      </div>
    </div>
  );
};

export default CountdownCircle;


