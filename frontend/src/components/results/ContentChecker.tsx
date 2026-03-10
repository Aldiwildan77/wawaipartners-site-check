import type { ContentIssue } from '../../lib/api';

interface ContentCheckerProps {
  report: {
    totalIssues: number;
    hasPlaceholder: boolean;
    summary: string;
    issues: ContentIssue[];
    pagesChecked?: number;
  };
}

const TYPE_LABEL: Record<string, string> = {
  spelling: 'Spelling Error',
  grammar: 'Grammar Issue',
  placeholder: 'Placeholder Content',
};

const TYPE_BADGE: Record<string, string> = {
  spelling: 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30',
  grammar: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/30',
  placeholder: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/30',
};

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30',
  medium: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/30',
  low: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30',
};

function getSeverityBorder(severity?: string) {
  switch (severity) {
    case 'high':
      return 'border-red-500/20 bg-red-500/5';
    case 'medium':
      return 'border-yellow-500/20 bg-yellow-500/5';
    case 'low':
      return 'border-blue-500/20 bg-blue-500/5';
    default:
      return 'border-border bg-background';
  }
}

function truncateUrl(url: string, maxLen = 60): string {
  if (url.length <= maxLen) return url;
  try {
    const u = new URL(url);
    const path = u.pathname + u.search;
    if (path.length > maxLen - u.host.length - 3) {
      return u.host + '/…' + path.slice(-(maxLen - u.host.length - 3));
    }
    return u.host + path;
  } catch {
    return url.slice(0, maxLen - 1) + '…';
  }
}

interface IssueGroup {
  pageUrl: string;
  issues: ContentIssue[];
}

export function ContentChecker({ report }: ContentCheckerProps) {
  // Group issues by pageUrl; issues without a pageUrl go into an "Unknown page" bucket
  const groups: IssueGroup[] = [];
  const pageMap = new Map<string, ContentIssue[]>();

  for (const issue of report.issues) {
    const key = issue.pageUrl ?? '';
    if (!pageMap.has(key)) pageMap.set(key, []);
    pageMap.get(key)!.push(issue);
  }

  // Sort: start URL first (shortest path), then alphabetically
  for (const [pageUrl, issues] of pageMap.entries()) {
    groups.push({ pageUrl, issues });
  }
  groups.sort((a, b) => a.pageUrl.length - b.pageUrl.length || a.pageUrl.localeCompare(b.pageUrl));

  const high = report.issues.filter((i) => i.severity === 'high').length;
  const medium = report.issues.filter((i) => i.severity === 'medium').length;
  const low = report.issues.filter((i) => i.severity === 'low').length;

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

          {report.pagesChecked !== undefined && (
            <p className='text-xs text-text-secondary mb-4'>
              Checked {report.pagesChecked} page{report.pagesChecked !== 1 ? 's' : ''}
            </p>
          )}

          {report.hasPlaceholder && (
            <div className='bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-4 py-3 mb-4'>
              <p className='text-sm text-yellow-600 dark:text-yellow-500 font-medium'>
                ⚠️ Placeholder content detected on this page
              </p>
            </div>
          )}

          {report.totalIssues > 0 && (
            <div className='flex flex-wrap items-center gap-3 mb-4'>
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>Total Issues</div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {report.totalIssues}
                </div>
              </div>
              <div className='flex items-center gap-2 text-sm'>
                {high > 0 && (
                  <span className='bg-red-500/10 text-red-500 px-2 py-1 rounded text-xs font-semibold'>
                    High {high}
                  </span>
                )}
                {medium > 0 && (
                  <span className='bg-yellow-500/10 text-yellow-500 px-2 py-1 rounded text-xs font-semibold'>
                    Medium {medium}
                  </span>
                )}
                {low > 0 && (
                  <span className='bg-blue-500/10 text-blue-500 px-2 py-1 rounded text-xs font-semibold'>
                    Low {low}
                  </span>
                )}
              </div>
            </div>
          )}

          {groups.length > 0 && (
            <div className='space-y-4'>
              <h4 className='text-sm font-medium text-text-primary'>Content Issues:</h4>
              <div className='space-y-4 max-h-[36rem] overflow-y-auto pr-1'>
                {groups.map((group) => (
                  <div key={group.pageUrl} className='space-y-2'>
                    {/* Page URL header */}
                    <div className='flex items-center gap-2'>
                      <span className='text-text-secondary text-xs'>Page:</span>
                      {group.pageUrl ? (
                        <a
                          href={group.pageUrl}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-xs text-primary hover:underline font-mono break-all'
                          title={group.pageUrl}
                        >
                          {truncateUrl(group.pageUrl)}
                        </a>
                      ) : (
                        <span className='text-xs text-text-secondary font-mono'>Unknown page</span>
                      )}
                      <span className='text-xs text-text-secondary shrink-0'>
                        ({group.issues.length} issue{group.issues.length !== 1 ? 's' : ''})
                      </span>
                    </div>

                    {/* Issues for this page */}
                    <div className='space-y-2 pl-3 border-l-2 border-border'>
                      {group.issues.map((issue, idx) => (
                        <div
                          key={idx}
                          className={`px-4 py-3 rounded-lg border ${getSeverityBorder(issue.severity)}`}
                        >
                          <div className='flex flex-wrap items-center gap-1.5 mb-2'>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded ${TYPE_BADGE[issue.type] ?? 'bg-gray-500/10 text-gray-500 border border-gray-500/30'}`}
                            >
                              {TYPE_LABEL[issue.type] ?? issue.type}
                            </span>
                            {issue.severity && (
                              <span
                                className={`text-xs font-semibold px-2 py-0.5 rounded capitalize ${SEVERITY_BADGE[issue.severity] ?? 'bg-gray-500/10 text-gray-500 border border-gray-500/30'}`}
                              >
                                {issue.severity} severity
                              </span>
                            )}
                          </div>
                          {issue.message && (
                            <p className='text-sm font-medium text-text-primary mb-1'>
                              {issue.message}
                            </p>
                          )}
                          {issue.context && (
                            <p className='text-sm text-text-secondary italic mb-1'>
                              "{issue.context}"
                            </p>
                          )}
                          {issue.suggestion && (
                            <p className='text-sm text-green-600 dark:text-green-400 mt-1'>
                              Suggestion: {issue.suggestion}
                            </p>
                          )}
                          {issue.location && (
                            <p className='text-xs text-text-secondary mt-1 font-mono break-all'>
                              Location: {issue.location}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.totalIssues === 0 && (
            <p className='text-green-500 flex items-center gap-2'>
              <span>✓</span>
              <span>No content issues found</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
