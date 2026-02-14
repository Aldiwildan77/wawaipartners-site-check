'use client';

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

// const FEATURES = [
//   {
//     icon: '📊',
//     title: 'Page Counter',
//     description:
//       'Crawl your domain and discover every internal page, including subdomains.',
//     color: 'border-blue-500/30 bg-blue-500/5',
//   },
//   {
//     icon: '🔗',
//     title: 'Link Checker',
//     description:
//       'Find broken links, server errors, and buttons that lead nowhere.',
//     color: 'border-orange-500/30 bg-orange-500/5',
//   },
//   {
//     icon: '📝',
//     title: 'Content Checker',
//     description:
//       'Detect spelling issues, grammar problems, and leftover placeholder text.',
//     color: 'border-green-500/30 bg-green-500/5',
//   },
//   {
//     icon: '🎨',
//     title: 'UI/UX Advice',
//     description:
//       'Get AI-powered recommendations for desktop, mobile, and tablet experience.',
//     color: 'border-purple-500/30 bg-purple-500/5',
//   },
// ];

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
  // const [showFeatures, setShowFeatures] = useState(false);

  return (
    <div className='w-full max-w-full md:max-w-3xl min-h-screen md:min-h-0 py-12 md:py-10 pb-20 space-y-8 md:space-y-10 flex flex-col justify-center animate-fade-in'>
      {/* Header */}
      <div className='text-center space-y-2 md:space-y-4 animate-slide-down'>
        <h1 className='text-2xl md:text-4xl lg:text-5xl font-bold'>
          <span className='bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent'>
            Website Quality Check
          </span>
        </h1>
        <p className='text-text-secondary text-sm md:text-lg max-w-2xl mx-auto px-2'>
          Get a free, comprehensive quality report for your website. Find broken
          links, content issues, and UX improvements in minutes.
        </p>
      </div>

      {/* Input Container */}
      <div className='relative animate-slide-up [animation-delay:100ms]'>
        <div className='bg-surface rounded-xl md:rounded-2xl border border-border p-3 md:p-3 shadow-lg transition-shadow duration-300 hover:shadow-xl'>
          {/* Mobile: Stacked layout */}
          <div className='flex md:hidden flex-col gap-2.5'>
            <div className='flex items-stretch gap-2'>
              <button
                onClick={onToggleChecksMenu}
                className='shrink-0 w-10 rounded-lg bg-background hover:bg-border border border-border flex items-center justify-center transition-colors'
                aria-label='Select checks'
              >
                <svg
                  width='14'
                  height='14'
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
                className='flex-1 bg-background border border-border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 focus:ring-primary text-sm px-3 py-2.5'
              />
            </div>

            <button
              onClick={onSubmit}
              disabled={!url || selectedChecks.length === 0}
              className='w-full px-5 py-2.5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-md'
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
          <div className='absolute top-full mt-2 left-0 right-0 md:right-auto md:w-80 bg-surface rounded-xl border border-border shadow-xl p-2 z-10 animate-scale-in'>
            <div className='p-2 border-b border-border'>
              <h3 className='text-xs font-medium text-text-primary'>
                Select Quality Checks
              </h3>
            </div>
            <div className='p-1.5 space-y-0.5'>
              {availableChecks.map((check) => (
                <button
                  key={check.id}
                  onClick={() => onCheckToggle(check.id)}
                  className='w-full flex items-start gap-2.5 p-2.5 rounded-lg hover:bg-background transition-colors text-left'
                >
                  <div className='shrink-0 w-7 h-7 rounded-lg bg-background border border-border flex items-center justify-center text-base'>
                    {selectedChecks.includes(check.id) ? '✓' : check.icon}
                  </div>
                  <div className='flex-1 min-w-0'>
                    <div className='text-xs font-medium text-text-primary mb-0.5'>
                      {check.label}
                    </div>
                    <div className='text-[10px] text-text-secondary line-clamp-1'>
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
      <div className='flex flex-wrap gap-2 justify-center px-2'>
        {availableChecks.map((check) => {
          const isActive = selectedChecks.includes(check.id);
          return (
            <button
              key={check.id}
              onClick={() => onCheckToggle(check.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs md:text-sm border transition-all duration-200 hover:scale-105 cursor-pointer ${
                isActive
                  ? 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border-orange-500/30'
                  : 'bg-surface/50 hover:bg-surface text-text-secondary border-border/50 opacity-60'
              }`}
            >
              <span className='text-sm'>{check.icon}</span>
              <span>{check.label}</span>
            </button>
          );
        })}
      </div>

      {/* Feature Cards - Collapsible */}
      {/* <div className='space-y-4 animate-slide-up [animation-delay:200ms]'>
        <button
          onClick={() => setShowFeatures(!showFeatures)}
          className='w-full flex items-center justify-center gap-2 py-3 text-text-secondary hover:text-text-primary transition-all duration-300 hover:scale-105'
        >
          <span className='text-sm md:text-base'>
            {showFeatures ? 'Our Features' : 'Show Features'}
          </span>
          <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            className={`transition-transform ${showFeatures ? 'rotate-180' : ''}`}
          >
            <polyline points='6 9 12 15 18 9'></polyline>
          </svg>
        </button>

        {showFeatures && (
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-4 px-2 animate-scale-in'>
            {FEATURES.map((feature, index) => (
              <div
                key={feature.title}
                className={`rounded-xl border p-3 md:p-5 ${feature.color} transition-all duration-300 hover:scale-105 hover:shadow-md animate-slide-up`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className='text-xl md:text-2xl mb-1.5 md:mb-2'>
                  {feature.icon}
                </div>
                <h3 className='text-xs md:text-sm font-semibold text-text-primary mb-1'>
                  {feature.title}
                </h3>
                <p className='text-[10px] md:text-xs text-text-secondary leading-relaxed'>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div> */}

      {/* Trust Indicators */}
      <div className='flex flex-wrap items-center justify-center gap-3 md:gap-6 text-[10px] md:text-xs text-text-secondary px-2'>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'></path>
          </svg>
          No account required
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <polyline points='20 6 9 17 4 12'></polyline>
          </svg>
          100% free
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <circle cx='12' cy='12' r='10'></circle>
            <polyline points='12 6 12 12 16 14'></polyline>
          </svg>
          Results in minutes
        </span>
      </div>

      {/* Footer Credit - Fixed */}
      <div className='fixed bottom-0 left-0 right-0 bg-background/80 backdrop-blur-sm border-t border-border py-3 z-10'>
        <p className='text-xs text-text-secondary text-center'>
          Powered by{' '}
          <a
            href='https://wawaipartners.com'
            target='_blank'
            rel='noopener noreferrer'
            className='text-primary hover:text-primary-hover transition-colors'
          >
            Wawai Partners
          </a>
        </p>
      </div>
    </div>
  );
}
