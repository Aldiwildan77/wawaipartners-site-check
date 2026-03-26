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
  spelling: 'bg-accent/10 text-accent border border-accent/30',
  grammar: 'bg-accent/10 text-accent/80 border border-accent/20',
  placeholder: 'bg-primary/10 text-text-primary border border-primary/30',
};

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-accent/10 text-accent border border-accent/30',
  medium: 'bg-accent/10 text-accent/70 border border-accent/20',
  low: 'bg-primary/10 text-text-primary border border-primary/30',
};

function getSeverityBorder(severity?: string) {
  switch (severity) {
    case 'high':
      return 'border-accent/20 bg-accent/5';
    case 'medium':
      return 'border-accent/10 bg-accent/5';
    case 'low':
      return 'border-primary/20 bg-primary/5';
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
          <p className='text-sm md:text-base text-text-primary mb-4'>{report.summary}</p>

          {report.pagesChecked !== undefined && (
            <p className='text-xs text-text-primary mb-4'>
              Checked {report.pagesChecked} page{report.pagesChecked !== 1 ? 's' : ''}
            </p>
          )}

          {report.hasPlaceholder && (
            <div className='bg-accent/10 border border-accent/20 rounded-lg px-4 py-3 mb-4'>
              <p className='text-sm text-accent font-medium'>
                ⚠️ Placeholder content detected on this page
              </p>
            </div>
          )}

          {report.totalIssues > 0 && (
            <div className='flex flex-wrap items-center gap-3 mb-4'>
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-primary'>Total Issues</div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {report.totalIssues}
                </div>
              </div>
              <div className='flex items-center gap-2 text-sm'>
                {high > 0 && (
                  <span className='bg-accent/10 text-accent px-2 py-1 rounded text-xs font-semibold'>
                    High {high}
                  </span>
                )}
                {medium > 0 && (
                  <span className='bg-accent/10 text-accent/70 px-2 py-1 rounded text-xs font-semibold'>
                    Medium {medium}
                  </span>
                )}
                {low > 0 && (
                  <span className='bg-primary/10 text-text-primary px-2 py-1 rounded text-xs font-semibold'>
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
                      <span className='text-text-primary text-xs'>Page:</span>
                      {group.pageUrl ? (
                        <a
                          href={group.pageUrl}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-xs text-text-primary hover:underline font-mono break-all'
                          title={group.pageUrl}
                        >
                          {truncateUrl(group.pageUrl)}
                        </a>
                      ) : (
                        <span className='text-xs text-text-primary font-mono'>Unknown page</span>
                      )}
                      <span className='text-xs text-text-primary shrink-0'>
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
                            <p className='text-sm text-text-primary italic mb-1'>
                              "{issue.context}"
                            </p>
                          )}
                          {issue.suggestion && (
                            <p className='text-sm text-secondary mt-1'>
                              Suggestion: {issue.suggestion}
                            </p>
                          )}
                          {issue.location && (
                            <p className='text-xs text-text-primary mt-1 font-mono break-all'>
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
            <p className='text-secondary flex items-center gap-2'>
              <span>✓</span>
              <span>No content issues found</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
