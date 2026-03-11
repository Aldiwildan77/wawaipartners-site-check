interface AdviceItem {
  device: string;
  category: string;
  severity: string;
  issue: string;
  detail: string;
  recommendation: string;
  codeExample?: string;
}

interface UIAdviceProps {
  report: {
    summary: string;
    // Old format
    improvements?: string[];
    // New format
    advice?: AdviceItem[];
    quickWins?: string[];
    executiveSummary?: string;
    totalAdvice?: number;
  };
}

const SEVERITY_STYLES: Record<string, string> = {
  high: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300',
  medium: 'bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-900/20 dark:border-yellow-800 dark:text-yellow-300',
  low: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-300',
};

export function UIAdvice({ report }: UIAdviceProps) {
  // Normalise: prefer new `advice` array; fall back to old `improvements` or `quickWins`
  const adviceItems: AdviceItem[] = report.advice ?? [];
  const simpleItems: string[] = report.improvements ?? report.quickWins ?? [];
  const execSummary = report.executiveSummary ?? report.summary;

  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          🎨
        </div>
        <div className='flex-1 min-w-0'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-3'>
            UI/UX Recommendations
          </h3>

          {execSummary && (
            <p className='text-sm md:text-base text-text-secondary mb-4 leading-relaxed'>
              {execSummary}
            </p>
          )}

          {/* New format: rich advice items */}
          {adviceItems.length > 0 && (
            <div className='mb-4 space-y-3'>
              {adviceItems.map((item, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 text-sm ${SEVERITY_STYLES[item.severity] ?? SEVERITY_STYLES.low}`}
                >
                  <div className='flex items-start gap-2'>
                    <span className='shrink-0 mt-0.5 font-semibold text-xs uppercase tracking-wide opacity-70'>
                      {item.severity}
                    </span>
                    <span className='font-medium'>{item.issue}</span>
                  </div>
                  {item.recommendation && (
                    <p className='mt-1 opacity-80 text-xs leading-relaxed'>{item.recommendation}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Old format / quickWins: simple string list */}
          {adviceItems.length === 0 && simpleItems.length > 0 && (
            <div className='mb-4'>
              <h4 className='text-sm font-semibold text-text-primary mb-2'>
                Improvement Opportunities
              </h4>
              <ul className='space-y-2'>
                {simpleItems.map((item, idx) => (
                  <li key={idx} className='flex items-start gap-2 text-sm text-text-secondary'>
                    <span className='shrink-0 mt-0.5 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold'>
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quick wins alongside advice items */}
          {adviceItems.length > 0 && simpleItems.length > 0 && (
            <div className='mb-4'>
              <h4 className='text-sm font-semibold text-text-primary mb-2'>
                Quick Wins
              </h4>
              <ul className='space-y-2'>
                {simpleItems.map((item, idx) => (
                  <li key={idx} className='flex items-start gap-2 text-sm text-text-secondary'>
                    <span className='shrink-0 mt-0.5 w-5 h-5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 flex items-center justify-center text-xs font-semibold'>
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className='text-sm text-text-secondary border-t border-border pt-3 mt-2'>
            Want to implement these improvements?{' '}
            <a
              href='https://wawaipartners.com'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:text-primary-hover font-medium'
            >
              Contact Wawai Partners →
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
