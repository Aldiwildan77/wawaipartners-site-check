import type { UIAdviceItem } from '../../lib/api';

interface UIAdviceProps {
  report: {
    totalAdvice: number;
    desktopIssues: number;
    mobileIssues: number;
    tabletIssues: number;
    summary: string;
    executiveSummary?: string;
    quickWins?: string[];
    advice: UIAdviceItem[];
  };
}

export function UIAdvice({ report }: UIAdviceProps) {
  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'medium':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'low':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  const getDeviceIcon = (device?: string) => {
    switch (device) {
      case 'desktop':
        return '🖥️';
      case 'mobile':
        return '📱';
      case 'tablet':
        return '📲';
      default:
        return '💡';
    }
  };

  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          🎨
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-2'>
            UI/UX Recommendations
          </h3>
          <p className='text-sm md:text-base text-text-secondary mb-4'>{report.summary}</p>

          {report.executiveSummary && (
            <div className='bg-primary/5 border border-primary/20 rounded-lg px-4 py-3 mb-4'>
              <p className='text-xs font-semibold text-primary uppercase tracking-wide mb-1'>
                Executive Summary
              </p>
              <p className='text-sm text-text-primary'>{report.executiveSummary}</p>
            </div>
          )}

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4'>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Desktop</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {report.desktopIssues}
              </div>
            </div>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Mobile</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {report.mobileIssues}
              </div>
            </div>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Tablet</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {report.tabletIssues}
              </div>
            </div>
          </div>

          {report.quickWins && report.quickWins.length > 0 && (
            <div className='bg-green-500/5 border border-green-500/20 rounded-lg px-4 py-3 mb-4'>
              <p className='text-xs font-semibold text-green-600 dark:text-green-400 uppercase tracking-wide mb-2'>
                Quick Wins
              </p>
              <ol className='space-y-1 list-decimal list-inside'>
                {report.quickWins.map((win, idx) => (
                  <li key={idx} className='text-sm text-text-primary'>{win}</li>
                ))}
              </ol>
            </div>
          )}

          {report.advice.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                Recommendations:
              </h4>
              <div className='space-y-3 max-h-96 overflow-y-auto'>
                {report.advice.map((item, idx) => (
                  <div
                    key={idx}
                    className={`px-4 py-3 rounded-lg border ${getSeverityColor(item.severity)}`}
                  >
                    <div className='flex items-start gap-2 mb-2'>
                      <span className='text-lg'>
                        {getDeviceIcon(item.device)}
                      </span>
                      <div className='flex-1'>
                        <div className='flex items-center gap-2 mb-1'>
                          <span className='text-xs font-semibold uppercase'>
                            {item.device || 'General'}
                          </span>
                          {item.category && (
                            <>
                              <span className='text-xs'>•</span>
                              <span className='text-xs capitalize'>
                                {item.category}
                              </span>
                            </>
                          )}
                          {item.severity && (
                            <>
                              <span className='text-xs'>•</span>
                              <span className='text-xs capitalize'>
                                {item.severity}
                              </span>
                            </>
                          )}
                        </div>
                        {item.issue && (
                          <p className='text-sm font-medium mb-1'>
                            {item.issue}
                          </p>
                        )}
                        {item.detail && (
                          <p className='text-sm text-text-secondary mb-1'>
                            {item.detail}
                          </p>
                        )}
                        {item.recommendation && (
                          <p className='text-sm text-text-secondary mb-2'>
                            💡 {item.recommendation}
                          </p>
                        )}
                        {item.codeExample && (
                          <pre className='text-xs font-mono bg-black/80 text-green-400 rounded-md px-3 py-2.5 overflow-x-auto whitespace-pre-wrap break-all mt-1'>
                            {item.codeExample}
                          </pre>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
