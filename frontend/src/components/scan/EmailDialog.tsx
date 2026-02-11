interface EmailDialogProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSubmit: () => void;
}

export function EmailDialog({ email, onEmailChange, onSubmit }: EmailDialogProps) {
  return (
    <div className='fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50'>
      <div className='bg-surface rounded-2xl border border-border shadow-2xl max-w-md w-full p-6 space-y-6'>
        <div className='text-center space-y-2'>
          <div className='w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4'>
            <svg
              width='32'
              height='32'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              className='text-primary'
            >
              <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
              <polyline points='22 4 12 14.01 9 11.01'></polyline>
            </svg>
          </div>
          <h2 className='text-2xl font-semibold text-text-primary'>
            Scan Complete!
          </h2>
          <p className='text-text-secondary'>
            Enter your email to view the results and receive a copy in your
            inbox
          </p>
        </div>

        <div className='space-y-4'>
          <input
            type='email'
            placeholder='your@email.com'
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && email) {
                onSubmit();
              }
            }}
            className='w-full px-4 py-3 bg-background border border-border rounded-xl text-text-primary placeholder-text-secondary focus:outline-none focus:ring-2 focus:ring-primary'
            autoFocus
          />
          <button
            onClick={onSubmit}
            disabled={!email}
            className='w-full bg-primary hover:bg-primary-hover text-white font-medium py-3 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
          >
            View Results
          </button>
        </div>
      </div>
    </div>
  );
}
