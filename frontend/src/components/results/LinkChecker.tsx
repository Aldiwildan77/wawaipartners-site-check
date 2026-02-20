import type { LinkItem } from '../../lib/api';

interface LinkCheckerProps {
  report: {
    total: number;
    ok: number;
    broken: LinkItem[];
    serverError: LinkItem[];
    blocked: LinkItem[];
    failed: LinkItem[];
  };
}

type IssueType = 'broken' | 'server_error' | 'blocked' | 'failed';

const SEVERITY_COLORS: Record<IssueType, string> = {
  broken: 'text-red-500',
  server_error: 'text-orange-500',
  blocked: 'text-yellow-500',
  failed: 'text-gray-500',
};

const BORDER_COLORS: Record<IssueType, string> = {
  broken: '#ef4444',
  server_error: '#f97316',
  blocked: '#eab308',
  failed: '#6b7280',
};

const TYPE_LABELS: Record<IssueType, string> = {
  broken: 'Broken',
  server_error: 'Server Error',
  blocked: 'Blocked',
  failed: 'Failed',
};

export function LinkChecker({ report }: LinkCheckerProps) {
  const issues: Array<LinkItem & { type: IssueType }> = [
    ...report.broken.map((item) => ({ ...item, type: 'broken' as const })),
    ...report.serverError.map((item) => ({ ...item, type: 'server_error' as const })),
    ...report.blocked.map((item) => ({ ...item, type: 'blocked' as const })),
    ...report.failed.map((item) => ({ ...item, type: 'failed' as const })),
  ];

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

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4'>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Total Links</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {report.total}
              </div>
            </div>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Working</div>
              <div className='text-2xl font-semibold text-green-500'>
                {report.ok}
              </div>
            </div>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Issues</div>
              <div className='text-2xl font-semibold text-red-500'>
                {issues.length}
              </div>
            </div>
          </div>

          {issues.length > 0 ? (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                Link Issues:
              </h4>
              <p className='text-xs text-text-secondary italic'>
                Note: Some of these links might be blocking our crawler and therefore falsely marked as broken.
              </p>
              <div className='space-y-2 max-h-96 overflow-y-auto'>
                {issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className='bg-background px-3 py-2.5 rounded-lg border-l-4'
                    style={{ borderLeftColor: BORDER_COLORS[issue.type] }}
                  >
                    <a
                      href={issue.url}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-primary hover:underline font-mono break-all mb-1 block'
                    >
                      {issue.url}
                    </a>
                    <div className='flex items-center gap-2 text-xs'>
                      <span className={`font-semibold ${SEVERITY_COLORS[issue.type]}`}>
                        {issue.httpCodeText || `HTTP ${issue.httpCode}`}
                      </span>
                      <span className='text-text-secondary'>•</span>
                      <span className='text-text-secondary'>
                        {TYPE_LABELS[issue.type]}
                      </span>
                    </div>
                    {issue.foundOn && (
                      <p className='text-xs text-text-secondary font-mono mt-1 break-all'>
                        Found on: {issue.foundOn}
                      </p>
                    )}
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
