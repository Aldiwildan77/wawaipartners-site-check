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

const HTTP_CODE_DESCRIPTIONS: Record<number, string> = {
  400: 'Bad Request — the link address is malformed or invalid.',
  401: 'Unauthorized — the page requires a login to access.',
  403: 'Forbidden — the server is refusing to show this page (often blocks automated tools).',
  404: 'Not Found — the page does not exist. This link needs to be fixed or removed.',
  410: 'Gone — the page was permanently removed. Update or remove this link.',
  429: 'Too Many Requests — the server is rate-limiting our checker. The link may still work for visitors.',
  500: 'Internal Server Error — the linked website has a technical problem on their end.',
  502: 'Bad Gateway — the server received an invalid response. Usually temporary.',
  503: 'Service Unavailable — the linked website is temporarily down for maintenance.',
  504: 'Gateway Timeout — the server took too long to respond. Usually temporary.',
};

function getHttpDescription(code: number): string | null {
  return HTTP_CODE_DESCRIPTIONS[code] ?? null;
}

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
              <div className='text-sm text-text-secondary'>Potential Issues</div>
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

              <div className='bg-background rounded-lg p-3 border border-border space-y-3 mb-2'>
                <p className='text-xs font-semibold text-text-primary'>What do these errors mean?</p>
                <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
                  <div className='flex items-start gap-2.5'>
                    <span className='mt-1 w-2.5 h-2.5 rounded-full bg-red-500 shrink-0' />
                    <div>
                      <p className='text-xs font-semibold text-red-500 mb-0.5'>Broken Link</p>
                      <p className='text-xs text-text-secondary leading-relaxed'>
                        This link leads to a page that no longer exists. When a visitor clicks it, they will see a "Page Not Found" error. This is a real problem that needs to be fixed — either update the link to the correct address or remove it entirely.
                      </p>
                    </div>
                  </div>
                  <div className='flex items-start gap-2.5'>
                    <span className='mt-1 w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0' />
                    <div>
                      <p className='text-xs font-semibold text-orange-500 mb-0.5'>Server Error</p>
                      <p className='text-xs text-text-secondary leading-relaxed'>
                        The linked website is having technical problems on their end. When visitors click this link, they may see an error page. This is usually temporary, but if it keeps happening, consider replacing the link with a more reliable source.
                      </p>
                    </div>
                  </div>
                  <div className='flex items-start gap-2.5'>
                    <span className='mt-1 w-2.5 h-2.5 rounded-full bg-yellow-500 shrink-0' />
                    <div>
                      <p className='text-xs font-semibold text-yellow-500 mb-0.5'>Blocked</p>
                      <p className='text-xs text-text-secondary leading-relaxed'>
                        This link works fine for regular visitors, but the website actively blocked our automated checker. This is common for large platforms like Facebook, LinkedIn, or banking sites. You can safely ignore these — no action needed.
                      </p>
                    </div>
                  </div>
                  <div className='flex items-start gap-2.5'>
                    <span className='mt-1 w-2.5 h-2.5 rounded-full bg-gray-500 shrink-0' />
                    <div>
                      <p className='text-xs font-semibold text-gray-500 mb-0.5'>Failed to Load</p>
                      <p className='text-xs text-text-secondary leading-relaxed'>
                        Our checker could not reach this link at all — it may be temporarily down, very slow, or the address might be mistyped. Try clicking the link yourself to see if it opens. If it does not, it should be fixed or removed.
                      </p>
                    </div>
                  </div>
                </div>
                <div className='pt-2 border-t border-border space-y-2'>
                  <p className='text-xs text-text-secondary leading-relaxed'>
                    <span className='font-medium text-text-primary'>Tip:</span> Focus on fixing <span className='text-red-500 font-medium'>Broken</span> links first — these directly impact your visitors. <span className='text-yellow-500 font-medium'>Blocked</span> links can usually be ignored as they are a limitation of automated checking, not a real issue on your site.
                  </p>
                  <div className='bg-yellow-500/10 border border-yellow-500/30 rounded-md p-2.5'>
                    <p className='text-xs font-semibold text-yellow-600 dark:text-yellow-400 mb-1'>Why the numbers might not be 100% accurate</p>
                    <p className='text-xs text-text-secondary leading-relaxed'>
                      Our checker works like an automated visitor browsing your site. Some websites — especially large platforms like Instagram, Facebook, LinkedIn, Google, or e-commerce sites — are designed to block automated tools. This means:
                    </p>
                    <ul className='mt-1.5 space-y-1 text-xs text-text-secondary list-none'>
                      <li className='flex items-start gap-1.5'><span className='shrink-0 mt-0.5'>•</span><span>Links that are perfectly fine for your real visitors may still appear as <span className='text-yellow-500 font-medium'>Blocked</span> or <span className='text-gray-500 font-medium'>Failed</span> in this report.</span></li>
                      <li className='flex items-start gap-1.5'><span className='shrink-0 mt-0.5'>•</span><span>The total "Issues" count may be slightly inflated as a result. The actual number of real broken links is likely lower.</span></li>
                      <li className='flex items-start gap-1.5'><span className='shrink-0 mt-0.5'>•</span><span>We recommend manually clicking any <span className='text-yellow-500 font-medium'>Blocked</span> or <span className='text-gray-500 font-medium'>Failed</span> links yourself to confirm whether they are truly broken before making changes.</span></li>
                    </ul>
                  </div>
                </div>
              </div>
              <div className='space-y-2 max-h-80 overflow-y-auto'>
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
                    {getHttpDescription(issue.httpCode) && (
                      <p className='text-xs text-text-secondary mt-1 leading-relaxed'>
                        {getHttpDescription(issue.httpCode)}
                      </p>
                    )}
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
