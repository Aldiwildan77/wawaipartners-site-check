import type { ContentIssue } from '../../lib/api';

interface ContentCheckerProps {
  report: {
    totalIssues: number;
    hasPlaceholder: boolean;
    summary: string;
    issues: ContentIssue[];
  };
}

export function ContentChecker({ report }: ContentCheckerProps) {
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

  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          📝
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-2'>
            Content Quality
          </h3>
          <p className='text-sm md:text-base text-text-secondary mb-4'>{report.summary}</p>

          {report.hasPlaceholder && (
            <div className='bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-4 py-3 mb-4'>
              <p className='text-sm text-yellow-600 dark:text-yellow-500 font-medium'>
                ⚠️ Placeholder content detected on this page
              </p>
            </div>
          )}

          {report.totalIssues > 0 && (
            <div className='bg-background px-4 py-3 rounded-lg mb-4 inline-block'>
              <div className='text-sm text-text-secondary'>Total Issues</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {report.totalIssues}
              </div>
            </div>
          )}

          {report.issues.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                Content Issues:
              </h4>
              <div className='space-y-2 max-h-96 overflow-y-auto'>
                {report.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className={`px-4 py-3 rounded-lg border ${getSeverityColor(issue.severity)}`}
                  >
                    <div className='flex items-start gap-2 mb-1'>
                      <span className='text-xs font-semibold uppercase'>
                        {issue.type}
                      </span>
                      {issue.severity && (
                        <>
                          <span className='text-xs'>•</span>
                          <span className='text-xs capitalize'>
                            {issue.severity} severity
                          </span>
                        </>
                      )}
                    </div>
                    {issue.message && (
                      <p className='text-sm font-medium mb-1'>{issue.message}</p>
                    )}
                    {issue.context && (
                      <p className='text-sm text-text-secondary italic'>
                        "{issue.context}"
                      </p>
                    )}
                    {issue.suggestion && (
                      <p className='text-sm text-green-600 dark:text-green-400 mt-1'>
                        Suggestion: "{issue.suggestion}"
                      </p>
                    )}
                    {issue.location && (
                      <p className='text-xs text-text-secondary mt-1 font-mono'>
                        Location: {issue.location}
                      </p>
                    )}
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
