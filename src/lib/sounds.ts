// Sound utility for playing notification sounds

// Sound types
export type SoundType = 'tip' | 'success' | 'warning' | 'notification';

// Sound URLs - using Web Audio API to generate sounds
const audioContext = typeof window !== 'undefined' ? new (window.AudioContext || (window as any).webkitAudioContext)() : null;

// Generate a pleasant notification sound using Web Audio API
function createNotificationSound(
  frequency: number = 800,
  duration: number = 0.15,
  type: OscillatorType = 'sine'
): void {
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.frequency.value = frequency;
  oscillator.type = type;

  // Fade in/out for smoother sound
  gainNode.gain.setValueAtTime(0, audioContext.currentTime);
  gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.02);
  gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + duration);

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + duration);
}

// Play a two-tone chime for tips
function playTipSound(): void {
  if (!audioContext) return;

  // Resume audio context if suspended (needed for mobile)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  // First tone
  createNotificationSound(880, 0.12, 'sine');

  // Second tone (higher, delayed)
  setTimeout(() => {
    createNotificationSound(1046, 0.15, 'sine');
  }, 120);
}

// Play success sound (ascending tones)
function playSuccessSound(): void {
  if (!audioContext) return;

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  createNotificationSound(660, 0.1, 'sine');
  setTimeout(() => createNotificationSound(880, 0.1, 'sine'), 100);
  setTimeout(() => createNotificationSound(1100, 0.15, 'sine'), 200);
}

// Play warning sound
function playWarningSound(): void {
  if (!audioContext) return;

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  createNotificationSound(440, 0.2, 'triangle');
  setTimeout(() => createNotificationSound(440, 0.2, 'triangle'), 250);
}

// Play general notification sound
function playNotificationSound(): void {
  if (!audioContext) return;

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  createNotificationSound(740, 0.15, 'sine');
}

// Main function to play sounds
export function playSound(type: SoundType): void {
  try {
    switch (type) {
      case 'tip':
        playTipSound();
        break;
      case 'success':
        playSuccessSound();
        break;
      case 'warning':
        playWarningSound();
        break;
      case 'notification':
      default:
        playNotificationSound();
        break;
    }
  } catch (error) {
    console.log('Sound playback not supported:', error);
  }
}

// Check if sound is supported
export function isSoundSupported(): boolean {
  return audioContext !== null;
}

// Resume audio context (must be called from user interaction)
export function resumeAudioContext(): void {
  if (audioContext && audioContext.state === 'suspended') {
    audioContext.resume();
  }
}
