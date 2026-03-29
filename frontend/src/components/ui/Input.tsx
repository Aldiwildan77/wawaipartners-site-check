import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  state?: 'default' | 'valid' | 'error';
  showValidIcon?: boolean;
}

const STATE_BORDER: Record<string, string> = {
  default: 'border-text-primary',
  valid: 'border-secondary',
  error: 'border-accent',
};

export function Input({
  state = 'default',
  showValidIcon,
  className = '',
  ...props
}: InputProps) {
  return (
    <div className={`relative h-10 bg-background handy-border border-2 ${STATE_BORDER[state]}`}>
      <input
        className={`w-full h-full bg-background text-text-primary placeholder-text-secondary outline-none text-sm px-3 transition-colors ${showValidIcon ? 'pr-10' : ''} ${className}`}
        {...props}
      />
      {showValidIcon && state === 'valid' && (
        <div className='absolute right-3 top-1/2 -translate-y-1/2'>
          <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-secondary'
          >
            <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14' />
            <polyline points='22 4 12 14.01 9 11.01' />
          </svg>
        </div>
      )}
      {showValidIcon && state === 'error' && (
        <div className='absolute right-3 top-1/2 -translate-y-1/2'>
          <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-accent'
          >
            <circle cx='12' cy='12' r='10' />
            <line x1='15' y1='9' x2='9' y2='15' />
            <line x1='9' y1='9' x2='15' y2='15' />
          </svg>
        </div>
      )}
    </div>
  );
}
