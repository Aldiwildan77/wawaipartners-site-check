interface ScanningStateProps {
  url: string;
  progress: number;
  status: string;
  checks: string[];
  queueLength?: number;
}

const CHECK_LABELS: Record<string, string> = {
  page_counter: 'Counting pages',
  link_checker: 'Checking links',
  content_checker: 'Analyzing content',
  ui_advice: 'Reviewing UI/UX',
};

export function ScanningState({
  url,
  progress,
  status,
  checks,
  queueLength,
}: ScanningStateProps) {
  const progressPercent = Math.min(Math.round(progress), 99);
  const isQueued = status === 'pending' && typeof queueLength === 'number' && queueLength > 1;
  const statusLabel = isQueued
    ? `${queueLength} scan${queueLength === 1 ? '' : 's'} in queue ahead of you`
    : status === 'pending'
    ? 'Starting scan...'
    : 'Scanning in progress...';

  return (
    <div className='w-full max-w-lg space-y-6 text-center px-4 animate-fade-in'>
      {/* Spinner with progress */}
      <div className='flex justify-center animate-scale-in'>
        <div className='relative w-20 h-20 transition-transform duration-300 hover:scale-110'>
          <div className='absolute inset-0 border-4 border-border rounded-full'></div>
          <div
            className='absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin'
            style={{ animationDuration: '1s' }}
          ></div>
          <div className='absolute inset-0 flex items-center justify-center'>
            <span className='text-lg font-semibold text-text-primary'>
              {progressPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Status */}
      <div className='space-y-2 animate-slide-down [animation-delay:100ms]'>
        <h2 className='text-xl md:text-2xl font-medium text-text-primary'>
          {statusLabel}
        </h2>
        <p className='text-sm text-text-secondary font-mono break-all'>{url}</p>
      </div>

      {/* Progress bar */}
      <div className='w-full bg-border rounded-full h-2 overflow-hidden animate-slide-up [animation-delay:200ms]'>
        <div
          className='h-full bg-primary rounded-full transition-all duration-500 ease-out'
          style={{ width: `${Math.max(progressPercent, 3)}%` }}
        />
      </div>

      {/* Active checks */}
      <div className='flex flex-wrap justify-center gap-2 animate-slide-up [animation-delay:300ms]'>
        {checks.map((checkId, index) => (
          <span
            key={checkId}
            className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-border rounded-full text-xs text-text-secondary transition-all duration-300 hover:scale-105 hover:border-primary animate-slide-in-right'
            style={{ animationDelay: `${400 + index * 100}ms` }}
          >
            <span className='inline-block w-1.5 h-1.5 bg-primary rounded-full animate-pulse'></span>
            {CHECK_LABELS[checkId] || checkId}
          </span>
        ))}
      </div>

      <p className='text-xs text-text-secondary animate-fade-in [animation-delay:500ms]'>
        This usually takes 1-3 minutes depending on site size
      </p>

      <button
        className='w-full h-10 px-5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm md:text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer'
        onClick={() => (window.location.href = '/')}
      >
        Back to Home
      </button>
    </div>
  );
}
