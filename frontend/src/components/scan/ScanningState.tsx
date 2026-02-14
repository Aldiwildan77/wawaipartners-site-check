interface ScanningStateProps {
  url: string;
  progress: number;
  status: string;
  checks: string[];
}

const CHECK_LABELS: Record<string, string> = {
  page_counter: 'Counting pages',
  link_checker: 'Checking links',
  content_checker: 'Analyzing content',
  ui_advice: 'Reviewing UI/UX',
};

export function ScanningState({ url, progress, status, checks }: ScanningStateProps) {
  const progressPercent = Math.min(Math.round(progress), 99);
  const statusLabel = status === 'pending' ? 'Starting scan...' : 'Scanning in progress...';

  return (
    <div className='w-full max-w-lg space-y-6 text-center px-4'>
      {/* Spinner with progress */}
      <div className='flex justify-center'>
        <div className='relative w-20 h-20'>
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
      <div className='space-y-2'>
        <h2 className='text-xl md:text-2xl font-medium text-text-primary'>
          {statusLabel}
        </h2>
        <p className='text-sm text-text-secondary font-mono break-all'>{url}</p>
      </div>

      {/* Progress bar */}
      <div className='w-full bg-border rounded-full h-2 overflow-hidden'>
        <div
          className='h-full bg-primary rounded-full transition-all duration-500'
          style={{ width: `${Math.max(progressPercent, 3)}%` }}
        />
      </div>

      {/* Active checks */}
      <div className='flex flex-wrap justify-center gap-2'>
        {checks.map((checkId) => (
          <span
            key={checkId}
            className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-border rounded-full text-xs text-text-secondary'
          >
            <span className='inline-block w-1.5 h-1.5 bg-primary rounded-full animate-pulse'></span>
            {CHECK_LABELS[checkId] || checkId}
          </span>
        ))}
      </div>

      <p className='text-xs text-text-secondary'>
        This usually takes 1-3 minutes depending on site size
      </p>
    </div>
  );
}
