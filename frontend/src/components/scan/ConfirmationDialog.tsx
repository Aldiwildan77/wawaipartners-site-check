interface Check {
  id: string;
  label: string;
  description: string;
  icon: string;
}

interface ConfirmationDialogProps {
  url: string;
  email: string;
  selectedChecks: string[];
  availableChecks: Check[];
  onConfirm: () => void;
  onCancel: () => void;
  submitting?: boolean;
}

export function ConfirmationDialog({
  url,
  email,
  selectedChecks,
  availableChecks,
  onConfirm,
  onCancel,
  submitting,
}: ConfirmationDialogProps) {
  const selectedChecksList = availableChecks.filter((check) =>
    selectedChecks.includes(check.id),
  );

  return (
    <div className='fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in'>
      <div className='bg-surface rounded-2xl border border-border shadow-2xl max-w-md w-full overflow-hidden animate-scale-in'>
        {/* Header */}
        <div className='bg-gradient-to-br from-primary/10 to-orange-500/10 border-b border-border px-6 py-6 text-center animate-slide-down'>
          <h2 className='text-xl font-bold text-text-primary mb-2'>
            Confirm Your Scan
          </h2>
          <p className='text-xs text-text-secondary'>
            Please review your details before we start
          </p>
        </div>

        {/* Content */}
        <div className='px-6 py-6 space-y-4 animate-slide-up [animation-delay:100ms]'>
          {/* URL */}
          <div className='bg-background rounded-lg p-4 border border-border'>
            <p className='text-xs text-text-secondary mb-1 uppercase tracking-wide'>
              Website URL:
            </p>
            <p className='text-sm text-text-primary font-medium break-all'>
              {url}
            </p>
          </div>

          {/* Email */}
          <div className='bg-background rounded-lg p-4 border border-border'>
            <p className='text-xs text-text-secondary mb-1 uppercase tracking-wide'>
              Email Address:
            </p>
            <p className='text-sm text-text-primary font-medium break-all'>
              {email}
            </p>
          </div>

          {/* Selected Checks */}
          <div className='bg-background rounded-lg p-4 border border-border'>
            <p className='text-xs text-text-secondary mb-2 uppercase tracking-wide'>
              Quality Checks:
            </p>
            <div className='space-y-2'>
              {selectedChecksList.map((check) => (
                <div
                  key={check.id}
                  className='flex items-center gap-2 text-sm text-text-primary'
                >
                  <span className='text-base'>{check.icon}</span>
                  <span className='font-medium'>{check.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Message */}
          <div className='text-center space-y-2 pt-2'>
            <p className='text-xs text-text-secondary'>
              We'll run the scan and send you a detailed report via email.
            </p>
          </div>

          {/* Buttons */}
          <div className='flex gap-3 pt-2'>
            <button
              onClick={onCancel}
              disabled={submitting}
              className='flex-1 bg-surface hover:bg-background text-text-secondary font-medium py-3 px-6 rounded-xl border border-border disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm cursor-pointer'
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={submitting}
              className='flex-1 bg-primary hover:bg-primary-hover text-white font-medium py-3 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm shadow-lg shadow-primary/20'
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
                'Start Scan'
              )}
            </button>
          </div>

          {/* Privacy note */}
          <div
            className='text-center mt-4 space-y-1'
            style={{ fontSize: '12px' }}
          >
            <p className='text-text-secondary leading-relaxed'>
              🔒 Your email is secure. We only use it to send your report.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
