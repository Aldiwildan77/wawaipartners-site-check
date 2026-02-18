import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

interface ContentIssue {
  type: 'spelling' | 'grammar' | 'placeholder' | 'quality';
  severity: 'low' | 'medium' | 'high';
  message: string;
  context?: string;
  suggestion?: string;
  location?: string;
}

interface ContentCheckReport {
  url: string;
  issues: ContentIssue[];
  totalIssues: number;
  hasPlaceholder: boolean;
  summary: string;
}

interface UIAdviceItem {
  device: 'desktop' | 'mobile' | 'tablet' | 'general';
  category:
    | 'layout'
    | 'navigation'
    | 'typography'
    | 'accessibility'
    | 'performance'
    | 'responsive'
    | 'ux';
  severity: 'low' | 'medium' | 'high';
  issue: string;
  recommendation: string;
}

interface UIAdviceReport {
  url: string;
  advice: UIAdviceItem[];
  totalAdvice: number;
  desktopIssues: number;
  mobileIssues: number;
  tabletIssues: number;
  summary: string;
}

interface LinkReport {
  total: number;
  ok: number;
  broken: Array<{
    url: string;
    httpCode: number;
    httpCodeText?: string;
    foundOn?: string;
  }>;
  serverError: Array<{
    url: string;
    httpCode: number;
    httpCodeText?: string;
    foundOn?: string;
  }>;
  blocked: Array<{
    url: string;
    httpCode: number;
    httpCodeText?: string;
    foundOn?: string;
  }>;
  failed: Array<{
    url: string;
    httpCode: number;
    httpCodeText?: string;
    foundOn?: string;
  }>;
}

interface CrawledPage {
  url: string;
  html: string;
  links: string[];
}

interface CrawlResult {
  pages: CrawledPage[];
  visited: number;
  pageCount: number;
  pageUrls: string[];
  subdomainPageCount: number;
  subdomainPageUrls: string[];
  emails: string[];
  sitemapUrlsFound?: number;
  contentReport: ContentCheckReport | null;
  uiAdviceReport: UIAdviceReport | null;
  linkReport: LinkReport;
}

interface SubmissionDetail {
  serial: string;
  url: string;
  email: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  completedAt: string;
  checks: string[];
  result: CrawlResult | null;
}

export function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    fetchSubmissionDetail();
  }, [id, navigate]);

  const fetchSubmissionDetail = async () => {
    const token = localStorage.getItem('adminToken');
    if (!token || !id) {
      navigate('/admin/login');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/admin/submissions/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        localStorage.removeItem('adminToken');
        navigate('/admin/login');
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch submission details');
      }

      const data = await response.json();
      setSubmission(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: SubmissionDetail['status']) => {
    const statusStyles = {
      pending:
        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      running: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      completed:
        'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    };

    return (
      <span
        className={`px-3 py-1 rounded-full text-sm font-medium ${statusStyles[status]}`}
      >
        {status}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className='flex items-center justify-center h-64'>
        <div className='text-text-secondary'>Loading submission details...</div>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className='space-y-6'>
        <Link
          to='/admin'
          className='inline-flex items-center text-black hover:underline'
        >
          ← Back to Submissions
        </Link>
        <div className='flex items-center justify-center h-64'>
          <div className='text-red-600 dark:text-red-400'>
            Error: {error || 'Submission not found'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between'>
        <Link
          to='/admin'
          className='inline-flex items-center text-black hover:underline'
        >
          ← Back to Submissions
        </Link>
        <div className='text-sm text-text-secondary'>
          ID: <span className='font-mono'>{submission.serial}</span>
        </div>
      </div>

      {/* Header */}
      <div className='bg-surface rounded-lg border border-border p-6'>
        <div className='flex items-start justify-between mb-4'>
          <div className='flex-1'>
            <h1 className='text-3xl font-bold text-text-primary mb-2'>
              Submission Details
            </h1>
            <a
              href={submission.url}
              target='_blank'
              rel='noopener noreferrer'
              className='text-lg text-primary hover:underline'
            >
              {submission.url}
            </a>
          </div>
          {getStatusBadge(submission.status)}
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-6'>
          <div>
            <p className='text-sm text-text-secondary mb-1'>Email</p>
            <p className='text-text-primary font-medium'>{submission.email}</p>
          </div>
          <div>
            <p className='text-sm text-text-secondary mb-1'>Completed At</p>
            <p className='text-text-primary font-medium'>
              {formatDate(submission.completedAt)}
            </p>
          </div>
          <div className='md:col-span-2'>
            <p className='text-sm text-text-secondary mb-2'>Checks Performed</p>
            <div className='flex flex-wrap gap-2'>
              {submission.checks.map((check) => (
                <span
                  key={check}
                  className='px-3 py-1 bg-primary-subtle text-primary rounded-lg text-sm font-medium'
                >
                  {check.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {submission.result && (
        <div className='space-y-6'>
          {/* Overview Stats */}
          <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
            <div className='bg-surface rounded-lg border border-border p-4'>
              <p className='text-sm text-text-secondary mb-1'>Pages Found</p>
              <p className='text-2xl font-bold text-text-primary'>
                {submission.result.pageCount || 0}
              </p>
              <p className='text-xs text-text-secondary mt-1'>
                {submission.result.visited || 0} visited
              </p>
            </div>
            <div className='bg-surface rounded-lg border border-border p-4'>
              <p className='text-sm text-text-secondary mb-1'>Links Checked</p>
              <p className='text-2xl font-bold text-text-primary'>
                {submission.result.linkReport?.total || 0}
              </p>
              <p className='text-xs text-text-secondary mt-1'>
                {submission.result.linkReport?.ok || 0} OK
              </p>
            </div>
            <div className='bg-surface rounded-lg border border-border p-4'>
              <p className='text-sm text-text-secondary mb-1'>Emails Found</p>
              <p className='text-2xl font-bold text-text-primary'>
                {submission.result.emails?.length || 0}
              </p>
            </div>
          </div>

          {/* Page URLs */}
          <div className='bg-surface rounded-lg border border-border p-6'>
            <h2 className='text-xl font-bold text-text-primary mb-4'>
              Discovered Pages
            </h2>
            {submission.result.pageUrls &&
            submission.result.pageUrls.length > 0 ? (
              <div className='max-h-96 overflow-y-auto space-y-2'>
                {submission.result.pageUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className='p-3 bg-background rounded border border-border'
                  >
                    <a
                      href={url}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-primary hover:underline break-all'
                    >
                      {url}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className='text-sm text-text-secondary'>No pages found</p>
            )}
          </div>

          {/* Link Report */}
          <div className='bg-surface rounded-lg border border-border p-6'>
            <h2 className='text-xl font-bold text-text-primary mb-4'>
              Link Check Report
            </h2>
            {submission.result.linkReport ? (
              <div className='space-y-4'>
                {/* Broken Links (4xx) */}
                {submission.result.linkReport.broken &&
                  submission.result.linkReport.broken.length > 0 && (
                    <div>
                      <h3 className='font-semibold text-text-primary mb-2'>
                        Broken Links (4xx):{' '}
                        {submission.result.linkReport.broken.length}
                      </h3>
                      <div className='space-y-2'>
                        {submission.result.linkReport.broken.map(
                          (link, idx) => (
                            <div
                              key={idx}
                              className='p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded'
                            >
                              <div className='flex items-start justify-between gap-2'>
                                <a
                                  href={link.url}
                                  target='_blank'
                                  rel='noopener noreferrer'
                                  className='text-sm text-primary hover:underline break-all flex-1'
                                >
                                  {link.url}
                                </a>
                                <span className='px-2 py-1 bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded text-xs font-medium whitespace-nowrap'>
                                  {link.httpCode} {link.httpCodeText}
                                </span>
                              </div>
                              {link.foundOn && (
                                <p className='text-xs text-text-secondary mt-1'>
                                  Found on:{' '}
                                  <a
                                    href={link.foundOn}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='text-primary hover:underline'
                                  >
                                    {link.foundOn}
                                  </a>
                                </p>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                {/* Server Errors (5xx) */}
                {submission.result.linkReport.serverError &&
                  submission.result.linkReport.serverError.length > 0 && (
                    <div>
                      <h3 className='font-semibold text-text-primary mb-2'>
                        Server Errors (5xx):{' '}
                        {submission.result.linkReport.serverError.length}
                      </h3>
                      <div className='space-y-2'>
                        {submission.result.linkReport.serverError.map(
                          (link, idx) => (
                            <div
                              key={idx}
                              className='p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded'
                            >
                              <div className='flex items-start justify-between gap-2'>
                                <a
                                  href={link.url}
                                  target='_blank'
                                  rel='noopener noreferrer'
                                  className='text-sm text-primary  hover:underline break-all flex-1'
                                >
                                  {link.url}
                                </a>
                                <span className='px-2 py-1 bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded text-xs font-medium whitespace-nowrap'>
                                  {link.httpCode} {link.httpCodeText}
                                </span>
                              </div>
                              {link.foundOn && (
                                <p className='text-xs text-text-secondary mt-1'>
                                  Found on:{' '}
                                  <a
                                    href={link.foundOn}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='text-primary hover:underline'
                                  >
                                    {link.foundOn}
                                  </a>
                                </p>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                {/* Failed Links */}
                {submission.result.linkReport.failed &&
                  submission.result.linkReport.failed.length > 0 && (
                    <div>
                      <h3 className='font-semibold text-text-primary mb-2'>
                        Failed Links:{' '}
                        {submission.result.linkReport.failed.length}
                      </h3>
                      <div className='space-y-2'>
                        {submission.result.linkReport.failed.map(
                          (link, idx) => (
                            <div
                              key={idx}
                              className='p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded'
                            >
                              <div className='flex items-start justify-between gap-2'>
                                <a
                                  href={link.url}
                                  target='_blank'
                                  rel='noopener noreferrer'
                                  className='text-sm text-primary  hover:underline break-all flex-1'
                                >
                                  {link.url}
                                </a>
                                <span className='px-2 py-1 bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 rounded text-xs font-medium whitespace-nowrap'>
                                  {link.httpCode} {link.httpCodeText}
                                </span>
                              </div>
                              {link.foundOn && (
                                <p className='text-xs text-text-secondary mt-1'>
                                  Found on:{' '}
                                  <a
                                    href={link.foundOn}
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='text-primary hover:underline'
                                  >
                                    {link.foundOn}
                                  </a>
                                </p>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                {/* Summary if no issues */}
                {(!submission.result.linkReport.broken ||
                  submission.result.linkReport.broken.length === 0) &&
                  (!submission.result.linkReport.serverError ||
                    submission.result.linkReport.serverError.length === 0) &&
                  (!submission.result.linkReport.failed ||
                    submission.result.linkReport.failed.length === 0) && (
                    <p className='text-sm text-green-600 dark:text-green-400'>
                      All links are working! {submission.result.linkReport.ok}{' '}
                      links checked successfully.
                    </p>
                  )}
              </div>
            ) : (
              <p className='text-sm text-text-secondary'>
                No link report available
              </p>
            )}
          </div>

          {/* Content Issues */}
          <div className='bg-surface rounded-lg border border-border p-6'>
            <h2 className='text-xl font-bold text-text-primary mb-4'>
              Content Check Report
            </h2>
            {submission.result.contentReport ? (
              <div className='space-y-4'>
                <div className='p-3 bg-background rounded border border-border'>
                  <p className='text-sm text-text-secondary mb-1'>Summary</p>
                  <p className='text-sm text-text-primary'>
                    {submission.result.contentReport.summary}
                  </p>
                  <div className='mt-2 flex items-center gap-4'>
                    <span className='text-xs text-text-secondary'>
                      Total Issues:{' '}
                      {submission.result.contentReport.totalIssues}
                    </span>
                    {submission.result.contentReport.hasPlaceholder && (
                      <span className='text-xs px-2 py-1 bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 rounded'>
                        Has Placeholder Content
                      </span>
                    )}
                  </div>
                </div>

                {submission.result.contentReport.issues &&
                submission.result.contentReport.issues.length > 0 ? (
                  <div className='space-y-2'>
                    {submission.result.contentReport.issues.map(
                      (issue, idx) => (
                        <div
                          key={idx}
                          className='p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded'
                        >
                          <div className='flex items-start justify-between gap-2 mb-1'>
                            <span className='text-sm font-medium text-text-primary capitalize'>
                              {issue.type}
                            </span>
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                issue.severity === 'high'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                  : issue.severity === 'medium'
                                    ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                              }`}
                            >
                              {issue.severity}
                            </span>
                          </div>
                          <p className='text-sm text-text-secondary'>
                            {issue.message}
                          </p>
                          {issue.context && (
                            <p className='text-xs text-text-secondary mt-1 italic'>
                              "{issue.context}"
                            </p>
                          )}
                          {issue.suggestion && (
                            <p className='text-xs text-green-600 dark:text-green-400 mt-1'>
                              Suggestion: "{issue.suggestion}"
                            </p>
                          )}
                          {issue.location && (
                            <p className='text-xs text-text-secondary mt-1 font-mono'>
                              Location: {issue.location}
                            </p>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                ) : (
                  <p className='text-sm text-green-600 dark:text-green-400'>
                    No content issues found!
                  </p>
                )}
              </div>
            ) : (
              <p className='text-sm text-text-secondary'>
                No content report available
              </p>
            )}
          </div>

          {/* UI/UX Advice */}
          <div className='bg-surface rounded-lg border border-border p-6'>
            <h2 className='text-xl font-bold text-text-primary mb-4'>
              UI/UX Advice Report
            </h2>
            {submission.result.uiAdviceReport ? (
              <div className='space-y-4'>
                <div className='p-3 bg-background rounded border border-border'>
                  <p className='text-sm text-text-secondary mb-1'>Summary</p>
                  <p className='text-sm text-text-primary'>
                    {submission.result.uiAdviceReport.summary}
                  </p>
                  <div className='mt-2 flex items-center gap-3 flex-wrap'>
                    <span className='text-xs text-text-secondary'>
                      Total Advice:{' '}
                      {submission.result.uiAdviceReport.totalAdvice}
                    </span>
                    <span className='text-xs text-text-secondary'>
                      Desktop: {submission.result.uiAdviceReport.desktopIssues}
                    </span>
                    <span className='text-xs text-text-secondary'>
                      Mobile: {submission.result.uiAdviceReport.mobileIssues}
                    </span>
                    <span className='text-xs text-text-secondary'>
                      Tablet: {submission.result.uiAdviceReport.tabletIssues}
                    </span>
                  </div>
                </div>

                {submission.result.uiAdviceReport.advice &&
                submission.result.uiAdviceReport.advice.length > 0 ? (
                  <div className='space-y-2'>
                    {submission.result.uiAdviceReport.advice.map(
                      (item, idx) => (
                        <div
                          key={idx}
                          className='p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded'
                        >
                          <div className='flex items-start justify-between gap-2 mb-2'>
                            <div className='flex items-center gap-2'>
                              <span className='px-2 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded text-xs font-medium capitalize'>
                                {item.device}
                              </span>
                              <span className='px-2 py-1 bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 rounded text-xs font-medium capitalize'>
                                {item.category}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-1 rounded text-xs font-medium ${
                                item.severity === 'high'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                  : item.severity === 'medium'
                                    ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                    : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              }`}
                            >
                              {item.severity}
                            </span>
                          </div>
                          <p className='text-sm font-medium text-text-primary mb-1'>
                            {item.issue}
                          </p>
                          <p className='text-sm text-text-secondary'>
                            {item.recommendation}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                ) : (
                  <p className='text-sm text-green-600 dark:text-green-400'>
                    No UI/UX issues found!
                  </p>
                )}
              </div>
            ) : (
              <p className='text-sm text-text-secondary'>
                No UI/UX advice available
              </p>
            )}
          </div>
        </div>
      )}

      {!submission.result && submission.status === 'completed' && (
        <div className='bg-surface rounded-lg border border-border p-12 text-center'>
          <p className='text-text-secondary'>
            No results available for this submission
          </p>
        </div>
      )}

      {submission.status !== 'completed' && (
        <div className='bg-surface rounded-lg border border-border p-12 text-center'>
          <p className='text-text-secondary'>
            {submission.status === 'running'
              ? 'Scan is still in progress...'
              : submission.status === 'pending'
                ? 'Scan is pending...'
                : 'Scan failed'}
          </p>
        </div>
      )}
    </div>
  );
}
