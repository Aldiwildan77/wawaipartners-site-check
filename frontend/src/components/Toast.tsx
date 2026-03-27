import { useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  type?: 'success' | 'info' | 'warning' | 'error';
  duration?: number;
  onClose?: () => void;
  action?: {
    label: string;
    onClick: () => void;
  };
  playSound?: boolean;
}

// Extend Window interface for webkit prefix
declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

// Play notification sound using Web Audio API
const playNotificationSound = (
  type: 'success' | 'info' | 'warning' | 'error',
) => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    // Different frequencies for different toast types
    const frequencies = {
      success: [523.25, 659.25], // C5 -> E5 (cheerful)
      info: [440], // A4 (neutral)
      warning: [392, 466.16], // G4 -> A#4 (cautious)
      error: [329.63, 293.66], // E4 -> D4 (descending, alert)
    };

    const freqs = frequencies[type];
    let currentTime = audioContext.currentTime;

    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0, currentTime);

    freqs.forEach((freq) => {
      oscillator.frequency.setValueAtTime(freq, currentTime);
      gainNode.gain.linearRampToValueAtTime(0.15, currentTime + 0.01);
      gainNode.gain.linearRampToValueAtTime(0, currentTime + 0.1);
      currentTime += 0.1;
    });

    oscillator.start(audioContext.currentTime);
    oscillator.stop(currentTime + 0.1);
  } catch (error) {
    // Silent fail if Web Audio API is not supported
    console.warn('Could not play notification sound:', error);
  }
};

export function Toast({
  message,
  type = 'info',
  duration = 5000,
  onClose,
  action,
  playSound = true,
}: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isEntering, setIsEntering] = useState(true);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    // Play notification sound
    if (playSound) {
      playNotificationSound(type);
    }

    // Trigger entrance animation
    requestAnimationFrame(() => {
      setIsVisible(true);
      setTimeout(() => setIsEntering(false), 500);
    });

    // Don't auto-close if there's an action button
    if (action) return;

    // Progress bar animation
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev - 100 / (duration / 100);
        return newProgress < 0 ? 0 : newProgress;
      });
    }, 100);

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onClose?.(), 400);
    }, duration);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [duration, onClose, action, playSound, type]);

  const icons = {
    success: (
      <svg
        width='20'
        height='20'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
      >
        <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
        <polyline points='22 4 12 14.01 9 11.01'></polyline>
      </svg>
    ),
    info: (
      <svg
        width='20'
        height='20'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
      >
        <circle cx='12' cy='12' r='10'></circle>
        <line x1='12' y1='16' x2='12' y2='12'></line>
        <line x1='12' y1='8' x2='12.01' y2='8'></line>
      </svg>
    ),
    warning: (
      <svg
        width='20'
        height='20'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
      >
        <path d='M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z'></path>
        <line x1='12' y1='9' x2='12' y2='13'></line>
        <line x1='12' y1='17' x2='12.01' y2='17'></line>
      </svg>
    ),
    error: (
      <svg
        width='20'
        height='20'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
      >
        <circle cx='12' cy='12' r='10'></circle>
        <line x1='15' y1='9' x2='9' y2='15'></line>
        <line x1='9' y1='9' x2='15' y2='15'></line>
      </svg>
    ),
  };

  const colorClasses = {
    success: 'toast-success',
    info: 'toast-info',
    warning: 'toast-warning',
    error: 'toast-error',
  };

  return (
    <div
      className={`fixed bottom-6 left-4 right-4 md:left-auto md:right-6 mx-auto md:mx-0 z-50 transition-all duration-400 ${
        isVisible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-8 scale-95'
      }`}
      style={{
        transform: isEntering ? 'translateY(0) scale(1)' : undefined,
        animation: isEntering
          ? 'toast-bounce 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)'
          : undefined,
      }}
    >
      <div
        className={`flex flex-col gap-3 px-5 py-4 handy-border border backdrop-blur-sm shadow-lg max-w-md ${colorClasses[type]}`}
        style={{
          boxShadow: isEntering
            ? '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
            : undefined,
        }}
      >
        <div className='flex items-center gap-3'>
          <div
            className='shrink-0'
            style={{
              animation: isEntering
                ? 'toast-icon-pulse 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)'
                : undefined,
            }}
          >
            {icons[type]}
          </div>
          <p className='text-sm font-medium flex-1'>{message}</p>
          <button
            onClick={() => {
              setIsVisible(false);
              setTimeout(() => onClose?.(), 300);
            }}
            className='shrink-0 hover:opacity-70 transition-opacity'
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
            >
              <line x1='18' y1='6' x2='6' y2='18'></line>
              <line x1='6' y1='6' x2='18' y2='18'></line>
            </svg>
          </button>
        </div>
        {action && (
          <button
            onClick={() => {
              action.onClick();
              setIsVisible(false);
              setTimeout(() => onClose?.(), 300);
            }}
            className='toast-action-button w-full font-medium py-2 px-4 rounded-lg transition-all text-sm border border-current/30 hover:border-current/50 relative overflow-hidden cursor-pointer'
          >
            <span className='relative z-10'>{action.label}</span>
          </button>
        )}
        {!action && (
          <div
            className='h-1 rounded-full overflow-hidden mt-1'
            style={{ backgroundColor: 'currentColor', opacity: 0.2 }}
          >
            <div
              className='h-full transition-all duration-100 ease-linear'
              style={{
                width: `${progress}%`,
                backgroundColor: 'currentColor',
                opacity: 1,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
