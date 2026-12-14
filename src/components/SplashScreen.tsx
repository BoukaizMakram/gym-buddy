import { useState, useEffect, useRef } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

// Detect iOS for video format selection
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasFinished = useRef(false);

  useEffect(() => {
    // Start playing the video
    if (videoRef.current) {
      videoRef.current.playbackRate = 1.5; // Speed up video
      videoRef.current.play().catch(console.error);
    }

    // Fallback: finish after 1.5 seconds max
    const timeout = setTimeout(() => {
      if (!hasFinished.current) {
        triggerFinish();
      }
    }, 1500);

    return () => clearTimeout(timeout);
  }, []);

  const triggerFinish = () => {
    if (hasFinished.current) return;
    hasFinished.current = true;

    setIsAnimatingOut(true);
    // After animation completes, hide and call onFinish
    setTimeout(() => {
      setIsHidden(true);
      onFinish();
    }, 400);
  };

  // Don't render anything once hidden
  if (isHidden) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#000000',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: isAnimatingOut ? 0 : 1,
        transform: isAnimatingOut ? 'scale(1.3)' : 'scale(1)',
        transition: 'opacity 0.4s ease-out, transform 0.4s ease-out',
        pointerEvents: isAnimatingOut ? 'none' : 'auto',
        touchAction: isAnimatingOut ? 'none' : 'auto',
      }}
    >
      <video
        ref={videoRef}
        src={isIOS ? "/Loading.mp4" : "/Loading.webm"}
        autoPlay
        muted
        playsInline
        onEnded={triggerFinish}
        style={{
          maxWidth: '50%',
          maxHeight: '50%',
          objectFit: 'contain',
        }}
      />
    </div>
  );
};

export default SplashScreen;
