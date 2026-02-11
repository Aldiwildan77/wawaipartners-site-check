interface LinkIssue {
  link: string;
  status: number;
  status_text?: string;
  type?: 'broken' | 'server_error' | 'blocked' | 'failed';
}

interface LinkCheckerProps {
  data: {
    total?: number;
    ok?: number;
    issues: LinkIssue[];
  };
}

export function LinkChecker({ data }: LinkCheckerProps) {
  const getSeverityColor = (type?: string) => {
    switch (type) {
      case 'broken':
        return 'text-red-500';
      case 'server_error':
        return 'text-orange-500';
      case 'blocked':
        return 'text-yellow-500';
      case 'failed':
        return 'text-gray-500';
      default:
        return 'text-text-secondary';
    }
  };

  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          🔗
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-3 md:mb-4'>
            Link Checker
          </h3>

          {data.total !== undefined && (
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4'>
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>Total Links</div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {data.total}
                </div>
              </div>
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>Working</div>
                <div className='text-2xl font-semibold text-green-500'>
                  {data.ok || 0}
                </div>
              </div>
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>Issues</div>
                <div className='text-2xl font-semibold text-red-500'>
                  {data.issues?.length || 0}
                </div>
              </div>
            </div>
          )}

          {data.issues && data.issues.length > 0 ? (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                Broken Links:
              </h4>
              <div className='space-y-2 max-h-96 overflow-y-auto'>
                {data.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className='bg-background px-3 py-2.5 rounded-lg border-l-4'
                    style={{
                      borderLeftColor:
                        issue.type === 'broken'
                          ? '#ef4444'
                          : issue.type === 'server_error'
                            ? '#f97316'
                            : issue.type === 'blocked'
                              ? '#eab308'
                              : '#6b7280',
                    }}
                  >
                    <p className='text-sm text-text-primary font-mono break-all mb-1'>
                      {issue.link}
                    </p>
                    <div className='flex items-center gap-2 text-xs'>
                      <span className={`font-semibold ${getSeverityColor(issue.type)}`}>
                        {issue.status_text || `HTTP ${issue.status}`}
                      </span>
                      <span className='text-text-secondary'>•</span>
                      <span className='text-text-secondary capitalize'>
                        {issue.type?.replace('_', ' ') || 'Error'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className='text-green-500 flex items-center gap-2'>
              <span>✓</span>
              <span>No broken links found</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
