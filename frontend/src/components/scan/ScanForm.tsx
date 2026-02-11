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
    <div className='w-full max-w-3xl space-y-6 md:space-y-8'>
      {/* Header */}
      <div className='text-center space-y-2 md:space-y-3'>
        <h1 className='text-3xl md:text-4xl lg:text-5xl font-normal text-text-primary'>
          Ready when you are.
        </h1>
        <p className='text-text-secondary text-base md:text-lg'>
          Free website quality checker
        </p>
      </div>

      {/* Input Container */}
      <div className='relative'>
        <div className='bg-surface rounded-xl md:rounded-2xl border border-border p-2 md:p-3 shadow-lg'>
          <div className='flex items-center gap-2 md:gap-3'>
            <button
              onClick={onToggleChecksMenu}
              className='shrink-0 w-9 h-9 md:w-10 md:h-10 rounded-full bg-background hover:bg-border border border-border flex items-center justify-center transition-colors'
              aria-label='Select checks'
            >
              <svg
                width='18'
                height='18'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className='md:w-5 md:h-5'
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
              className='flex-1 bg-transparent text-text-primary placeholder-text-secondary outline-none text-sm md:text-base'
            />

            <button
              onClick={onSubmit}
              disabled={!url || selectedChecks.length === 0}
              className='shrink-0 px-4 md:px-6 py-2 md:py-2.5 bg-primary hover:bg-primary-hover text-white rounded-full font-medium text-sm md:text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
            >
              Check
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
    </div>
  );
}
