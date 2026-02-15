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
}

export function Toast({ message, type = 'info', duration = 5000, onClose, action }: ToastProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Don't auto-close if there's an action button
    if (action) return;

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onClose?.(), 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose, action]);

  const icons = {
    success: (
      <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
        <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
        <polyline points='22 4 12 14.01 9 11.01'></polyline>
      </svg>
    ),
    info: (
      <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
        <circle cx='12' cy='12' r='10'></circle>
        <line x1='12' y1='16' x2='12' y2='12'></line>
        <line x1='12' y1='8' x2='12.01' y2='8'></line>
      </svg>
    ),
    warning: (
      <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
        <path d='M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z'></path>
        <line x1='12' y1='9' x2='12' y2='13'></line>
        <line x1='12' y1='17' x2='12.01' y2='17'></line>
      </svg>
    ),
    error: (
      <svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
        <circle cx='12' cy='12' r='10'></circle>
        <line x1='15' y1='9' x2='9' y2='15'></line>
        <line x1='9' y1='9' x2='15' y2='15'></line>
      </svg>
    ),
  };

  const colors = {
    success: 'bg-green-500/10 border-green-500/30 text-green-400',
    info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
    warning: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400',
    error: 'bg-red-500/10 border-red-500/30 text-red-400',
  };

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 transition-all duration-300 ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      <div
        className={`flex flex-col gap-3 px-5 py-4 rounded-xl border backdrop-blur-sm shadow-lg max-w-md ${colors[type]}`}
      >
        <div className='flex items-center gap-3'>
          <div className='flex-shrink-0'>{icons[type]}</div>
          <p className='text-sm font-medium flex-1'>{message}</p>
          <button
            onClick={() => {
              setIsVisible(false);
              setTimeout(() => onClose?.(), 300);
            }}
            className='flex-shrink-0 hover:opacity-70 transition-opacity'
          >
            <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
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
            className='w-full bg-white/10 hover:bg-white/20 text-current font-medium py-2 px-4 rounded-lg transition-all text-sm border border-current/20'
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
