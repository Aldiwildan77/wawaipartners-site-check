import { isValidEmail } from '../../utils/validation';

interface PreScanEmailDialogProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  url: string;
  error?: string | null;
  submitting?: boolean;
}

export function PreScanEmailDialog({
  email,
  onEmailChange,
  onSubmit,
  onCancel,
  url,
  error,
  submitting,
}: PreScanEmailDialogProps) {
  const isEmailValid = email.length > 0 && isValidEmail(email);
  return (
    <div className='fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in'>
      <div className='bg-background border-2 border-border max-w-md w-full overflow-hidden animate-scale-in'>
        {/* Header */}
        <div className='bg-primary/5 border-b border-border px-6 py-6 text-center animate-slide-down'>
          <div className='w-16 h-16 bg-primary/20 border-2 border-primary/30 flex items-center justify-center mx-auto mb-4'>
            <svg
              width='32'
              height='32'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              className='text-text-primary'
            >
              <path d='M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z'></path>
              <polyline points='22,6 12,13 2,6'></polyline>
            </svg>
          </div>
          <h2 className='text-2xl font-bold text-text-primary mb-2'>
            Almost There! 🎉
          </h2>
          <p className='text-sm text-text-primary'>
            One last step before we scan your website
          </p>
        </div>

        {/* Content */}
        <div className='px-6 py-6 space-y-5 animate-slide-up [animation-delay:100ms]'>
          {/* URL being scanned */}
          <div className='bg-background p-4 border border-border'>
            <p className='text-xs text-text-primary mb-1 uppercase tracking-wide'>
              Scanning:
            </p>
            <p className='text-sm text-text-primary font-medium break-all'>
              {url}
            </p>
          </div>
          {/* Message */}
          <div className='text-center space-y-2'>
            <p className='text-base text-text-primary font-medium'>
              Drop your email to get started
            </p>
            <p className='text-sm text-text-primary'>
              We'll run the scan and send you a detailed report with all the
              insights. No spam, just results!
            </p>
          </div>
          {/* Email input */}
          <div>
            <div className={`relative bg-background handy-border border-2 ${
                  error
                    ? 'border-accent'
                    : isEmailValid
                      ? 'border-secondary'
                      : 'border-text-primary'
                }`}>
              <input
                type='email'
                placeholder='your@email.com'
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && isEmailValid && !submitting) {
                    onSubmit();
                  }
                }}
                className={`w-full px-4 py-3 bg-background text-text-primary placeholder-text-secondary outline-none text-sm transition-all ${isEmailValid || error ? 'pr-12' : ''}`}
                autoFocus
                disabled={submitting}
              />
              {isEmailValid && !error && (
                <div className='absolute right-4 top-1/2 -translate-y-1/2 text-secondary'>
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
                </div>
              )}
              {error && (
                <div className='absolute right-4 top-1/2 -translate-y-1/2 text-accent'>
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
                </div>
              )}
            </div>
            {error && <p className='text-xs text-accent mt-2'>{error}</p>}
          </div>
          {/* Buttons */}
          <div className='flex gap-3'>
            <button
              onClick={onCancel}
              disabled={submitting}
              className='flex-1 bg-background hover:bg-background text-text-primary font-medium py-3 px-6 handy-border border-2 border-border disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm cursor-pointer'
            >
              Cancel
            </button>
            <button
              onClick={onSubmit}
              disabled={!isEmailValid || submitting}
              className='flex-1 bg-primary hover:bg-primary-hover text-background font-medium py-3 px-6 border-2 border-text-primary handy-border disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm'
            >
              {submitting ? (
                <span className='flex items-center justify-center gap-2'>
                  <svg
                    className='animate-spin h-4 w-4'
                    viewBox='0 0 24 24'
                    fill='none'
                  >
                    <circle
                      className='opacity-25'
                      cx='12'
                      cy='12'
                      r='10'
                      stroke='currentColor'
                      strokeWidth='4'
                    ></circle>
                    <path
                      className='opacity-75'
                      fill='currentColor'
                      d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                    ></path>
                  </svg>
                  Starting...
                </span>
              ) : (
                'Start Scan 🚀'
              )}
            </button>
          </div>
          {/* Privacy note */}
          <div
            className='text-center mt-4 space-y-1'
            style={{ fontSize: '12px' }}
          >
            <p className='text-text-primary leading-relaxed'>
              🔒 Your email is secure.
            </p>
            <p className='text-text-primary leading-relaxed'>
              We only use it to send your report and occasional helpful updates.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
