import type { CrawlResult } from '../../lib/api';
import { isValidEmail } from '../../utils/validation';

interface EmailDialogProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSubmit: () => void;
  result?: CrawlResult | null;
  url: string;
  error?: string | null;
  submitting?: boolean;
}

export function EmailDialog({
  email,
  onEmailChange,
  onSubmit,
  result,
  url,
  error,
  submitting,
}: EmailDialogProps) {
  const isEmailValid = email.length > 0 && isValidEmail(email);
  const totalIssues = result
    ? (result.linkReport?.broken?.length || 0) +
      (result.linkReport?.serverError?.length || 0) +
      (result.linkReport?.failed?.length || 0) +
      (result.contentReport?.totalIssues || 0)
    : 0;

  const totalAdvice =
    result?.uiAdviceReport?.improvements?.length ??
    result?.uiAdviceReport?.advice?.length ??
    result?.uiAdviceReport?.totalAdvice ??
    0;
  const totalPages = result
    ? (result.pages?.length || 0) +
      (result.subdomainPageCount || 0) +
      (result.sitemapOnlyPages?.length || 0)
    : 0;

  const healthScore =
    totalIssues === 0
      ? 'great'
      : totalIssues <= 5
        ? 'good'
        : totalIssues <= 15
          ? 'needs-work'
          : 'critical';
  const healthColors = {
    great: 'text-secondary',
    good: 'text-secondary',
    'needs-work': 'text-accent',
    critical: 'text-accent',
  };
  const healthLabels = {
    great: 'Looking great!',
    good: 'Looking good',
    'needs-work': 'Needs some work',
    critical: 'Needs attention',
  };

  return (
    <div className='fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in'>
      <div className='bg-background border border-border shadow-2xl max-w-md w-full overflow-hidden animate-scale-in'>
        {/* Success header */}
        <div className='bg-primary/10 border-b border-border px-6 py-5 text-center animate-slide-down'>
          <div className='w-14 h-14 bg-primary/20 flex items-center justify-center mx-auto mb-3'>
            <svg
              width='28'
              height='28'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              className='text-text-primary'
            >
              <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
              <polyline points='22 4 12 14.01 9 11.01'></polyline>
            </svg>
          </div>
          <h2 className='text-xl font-semibold text-text-primary'>
            Scan Complete!
          </h2>
          <p className='text-sm text-text-primary mt-1 break-all'>{url}</p>
        </div>

        {/* Preview stats — only shown when result is available */}
        {result && (
          <div className='px-6 py-4 border-b border-border animate-slide-up [animation-delay:100ms]'>
            <div className='grid grid-cols-3 gap-3 text-center'>
              <div className='bg-background py-2.5 px-2 transition-all duration-300 hover:scale-105 animate-slide-up [animation-delay:200ms]'>
                <div className='text-lg font-bold text-text-primary'>
                  {totalPages}
                </div>
                <div className='text-[10px] text-text-primary uppercase tracking-wide'>
                  Pages
                </div>
              </div>
              <div className='bg-background py-2.5 px-2 transition-all duration-300 hover:scale-105 animate-slide-up [animation-delay:300ms]'>
                <div
                  className={`text-lg font-bold ${healthColors[healthScore]}`}
                >
                  {totalIssues}
                </div>
                <div className='text-[10px] text-text-primary uppercase tracking-wide'>
                  Issues
                </div>
              </div>
              <div className='bg-background py-2.5 px-2 transition-all duration-300 hover:scale-105 animate-slide-up [animation-delay:400ms]'>
                <div className='text-lg font-bold text-text-primary'>
                  {totalAdvice}
                </div>
                <div className='text-[10px] text-text-primary uppercase tracking-wide'>
                  Tips
                </div>
              </div>
            </div>
            <p
              className={`text-center text-sm mt-3 font-medium ${healthColors[healthScore]} animate-fade-in [animation-delay:500ms]`}
            >
              {healthLabels[healthScore]}
            </p>
          </div>
        )}

        {/* Email capture */}
        <div className='px-6 py-5 space-y-4 animate-slide-up [animation-delay:200ms]'>
          <div className='text-center'>
            <p className='text-sm text-text-primary'>
              Enter your email to see the full report. We'll also send a copy to
              your inbox.
            </p>
          </div>

          <div>
            <div
              className={`relative bg-background border-2 ${
                error
                  ? 'border-accent'
                  : isEmailValid
                    ? 'border-secondary'
                    : 'border-text-primary'
              }`}
            >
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
            {error && <p className='text-xs text-accent mt-1.5'>{error}</p>}
          </div>

          <button
            onClick={onSubmit}
            disabled={!isEmailValid || submitting}
            className='w-full bg-primary hover:bg-primary-hover text-background font-medium py-3 px-6 border-2 border-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm handy-border'
          >
            {submitting ? 'Loading...' : 'View Full Report'}
          </button>
          <p className='text-[11px] text-text-primary text-center'>
            No spam. We only send your report and occasional website tips.
          </p>
        </div>
      </div>
    </div>
  );
}
