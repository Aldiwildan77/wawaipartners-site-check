interface Check {
  id: string;
  label: string;
  description: string;
  icon: string;
}

interface ScanFormProps {
  url: string;
  onUrlChange: (url: string) => void;
  selectedChecks: string[];
  onCheckToggle: (checkId: string) => void;
  onSubmit: () => void;
  availableChecks: Check[];
  showChecksMenu: boolean;
  onToggleChecksMenu: () => void;
}

const FEATURES = [
  {
    icon: '📊',
    title: 'Page Counter',
    description: 'Crawl your domain and discover every internal page, including subdomains.',
    color: 'border-blue-500/30 bg-blue-500/5',
  },
  {
    icon: '🔗',
    title: 'Link Checker',
    description: 'Find broken links, server errors, and buttons that lead nowhere.',
    color: 'border-orange-500/30 bg-orange-500/5',
  },
  {
    icon: '📝',
    title: 'Content Checker',
    description: 'Detect spelling issues, grammar problems, and leftover placeholder text.',
    color: 'border-green-500/30 bg-green-500/5',
  },
  {
    icon: '🎨',
    title: 'UI/UX Advice',
    description: 'Get AI-powered recommendations for desktop, mobile, and tablet experience.',
    color: 'border-purple-500/30 bg-purple-500/5',
  },
];

export function ScanForm({
  url,
  onUrlChange,
  selectedChecks,
  onCheckToggle,
  onSubmit,
  availableChecks,
  showChecksMenu,
  onToggleChecksMenu,
}: ScanFormProps) {
  return (
    <div className='w-full max-w-3xl space-y-8 md:space-y-10'>
      {/* Header */}
      <div className='text-center space-y-3 md:space-y-4'>
        <h1 className='text-3xl md:text-4xl lg:text-5xl font-bold'>
          <span className='bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent'>
            Website Quality Check
          </span>
        </h1>
        <p className='text-text-secondary text-base md:text-lg max-w-xl mx-auto'>
          Get a free, comprehensive quality report for your website. Find broken links,
          content issues, and UX improvements in minutes.
        </p>
      </div>

      {/* Input Container */}
      <div className='relative'>
        <div className='bg-surface rounded-xl md:rounded-2xl border border-border p-3 md:p-3 shadow-lg'>
          {/* Mobile: Stacked layout */}
          <div className='flex md:hidden flex-col gap-3'>
            <div className='flex items-stretch gap-2'>
              <button
                onClick={onToggleChecksMenu}
                className='shrink-0 w-12 rounded-lg bg-background hover:bg-border border border-border flex items-center justify-center transition-colors'
                aria-label='Select checks'
              >
                <svg
                  width='20'
                  height='20'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <line x1='12' y1='5' x2='12' y2='19'></line>
                  <line x1='5' y1='12' x2='19' y2='12'></line>
                </svg>
              </button>

              <input
                type='url'
                placeholder='Enter website URL...'
                value={url}
                onChange={(e) => onUrlChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && url && selectedChecks.length > 0) {
                    onSubmit();
                  }
                }}
                className='flex-1 bg-background border border-border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 focus:ring-primary text-base px-4 py-3'
              />
            </div>

            <button
              onClick={onSubmit}
              disabled={!url || selectedChecks.length === 0}
              className='w-full px-6 py-3.5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-md'
            >
              Check Now
            </button>
          </div>

          {/* Desktop: Horizontal layout */}
          <div className='hidden md:flex items-center gap-3'>
            <button
              onClick={onToggleChecksMenu}
              className='shrink-0 w-10 h-10 rounded-full bg-background hover:bg-border border border-border flex items-center justify-center transition-colors'
              aria-label='Select checks'
            >
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
              >
                <line x1='12' y1='5' x2='12' y2='19'></line>
                <line x1='5' y1='12' x2='19' y2='12'></line>
              </svg>
            </button>

            <input
              type='url'
              placeholder='Enter website URL...'
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && url && selectedChecks.length > 0) {
                  onSubmit();
                }
              }}
              className='flex-1 bg-transparent text-text-primary placeholder-text-secondary outline-none text-base'
            />

            <button
              onClick={onSubmit}
              disabled={!url || selectedChecks.length === 0}
              className='shrink-0 px-6 py-2.5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-full font-semibold text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-md'
            >
              Check Now
            </button>
          </div>
        </div>

        {/* Checks Dropdown Menu */}
        {showChecksMenu && (
          <div className='absolute top-full mt-2 left-0 right-0 md:right-auto md:w-80 bg-surface rounded-xl border border-border shadow-xl p-2 z-10'>
            <div className='p-3 border-b border-border'>
              <h3 className='text-sm font-medium text-text-primary'>
                Select Quality Checks
              </h3>
            </div>
            <div className='p-2 space-y-1'>
              {availableChecks.map((check) => (
                <button
                  key={check.id}
                  onClick={() => onCheckToggle(check.id)}
                  className='w-full flex items-start gap-3 p-3 rounded-lg hover:bg-background transition-colors text-left'
                >
                  <div className='shrink-0 w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center text-lg'>
                    {selectedChecks.includes(check.id) ? '✓' : check.icon}
                  </div>
                  <div className='flex-1 min-w-0'>
                    <div className='text-sm font-medium text-text-primary mb-0.5'>
                      {check.label}
                    </div>
                    <div className='text-xs text-text-secondary line-clamp-1'>
                      {check.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Checks Display */}
      {selectedChecks.length > 0 && (
        <div className='flex flex-wrap gap-2 justify-center'>
          {selectedChecks.map((checkId) => {
            const check = availableChecks.find((c) => c.id === checkId);
            return (
              <span
                key={checkId}
                className='inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-border rounded-full text-sm text-text-primary'
              >
                <span>{check?.icon}</span>
                <span>{check?.label}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Feature Cards */}
      <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4'>
        {FEATURES.map((feature) => (
          <div
            key={feature.title}
            className={`rounded-xl border p-4 md:p-5 ${feature.color} transition-colors`}
          >
            <div className='text-2xl mb-2'>{feature.icon}</div>
            <h3 className='text-sm font-semibold text-text-primary mb-1'>{feature.title}</h3>
            <p className='text-xs text-text-secondary leading-relaxed'>{feature.description}</p>
          </div>
        ))}
      </div>

      {/* Trust Indicators */}
      <div className='flex flex-wrap items-center justify-center gap-4 md:gap-6 text-xs text-text-secondary'>
        <span className='flex items-center gap-1.5'>
          <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' className='text-green-500'>
            <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'></path>
          </svg>
          No account required
        </span>
        <span className='flex items-center gap-1.5'>
          <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' className='text-green-500'>
            <polyline points='20 6 9 17 4 12'></polyline>
          </svg>
          100% free
        </span>
        <span className='flex items-center gap-1.5'>
          <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' className='text-green-500'>
            <circle cx='12' cy='12' r='10'></circle>
            <polyline points='12 6 12 12 16 14'></polyline>
          </svg>
          Results in minutes
        </span>
      </div>
    </div>
  );
}
