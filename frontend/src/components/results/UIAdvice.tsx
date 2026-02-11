interface UIAdviceItem {
  device?: string;
  category?: string;
  severity?: string;
  issue?: string;
  recommendation?: string;
}

interface UIAdviceProps {
  data: {
    summary: string;
    total_advice?: number;
    desktop_issues?: number;
    mobile_issues?: number;
    tablet_issues?: number;
    advice: UIAdviceItem[];
  };
}

export function UIAdvice({ data }: UIAdviceProps) {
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
          <p className='text-sm md:text-base text-text-secondary mb-4'>{data.summary}</p>

          {(data.desktop_issues !== undefined ||
            data.mobile_issues !== undefined ||
            data.tablet_issues !== undefined) && (
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4'>
              {data.desktop_issues !== undefined && (
                <div className='bg-background px-4 py-3 rounded-lg'>
                  <div className='text-sm text-text-secondary'>Desktop</div>
                  <div className='text-2xl font-semibold text-text-primary'>
                    {data.desktop_issues}
                  </div>
                </div>
              )}
              {data.mobile_issues !== undefined && (
                <div className='bg-background px-4 py-3 rounded-lg'>
                  <div className='text-sm text-text-secondary'>Mobile</div>
                  <div className='text-2xl font-semibold text-text-primary'>
                    {data.mobile_issues}
                  </div>
                </div>
              )}
              {data.tablet_issues !== undefined && (
                <div className='bg-background px-4 py-3 rounded-lg'>
                  <div className='text-sm text-text-secondary'>Tablet</div>
                  <div className='text-2xl font-semibold text-text-primary'>
                    {data.tablet_issues}
                  </div>
                </div>
              )}
            </div>
          )}

          {data.advice && data.advice.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                Recommendations:
              </h4>
              <div className='space-y-3 max-h-96 overflow-y-auto'>
                {data.advice.map((item, idx) => (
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
                        {item.recommendation && (
                          <p className='text-sm text-text-secondary'>
                            💡 {item.recommendation}
                          </p>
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
