import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

interface CrawlResult {
  totalPages: number;
  pages: Array<{
    url: string;
    status: number;
    title?: string;
  }>;
  brokenLinks?: Array<{
    url: string;
    status: number;
    foundOn: string[];
  }>;
  contentIssues?: Array<{
    type: string;
    description: string;
    location: string;
  }>;
  uiAdvice?: {
    homepage?: string;
    general?: string;
  };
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
          {/* Page Counter */}
          <div className='bg-surface rounded-lg border border-border p-6'>
            <h2 className='text-xl font-bold text-text-primary mb-4'>
              Pages Found: {submission.result.totalPages}
            </h2>
            <div className='max-h-96 overflow-y-auto'>
              <table className='w-full'>
                <thead className='sticky top-0 bg-background border-b border-border'>
                  <tr>
                    <th className='px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase'>
                      URL
                    </th>
                    <th className='px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase'>
                      Status
                    </th>
                    <th className='px-4 py-3 text-left text-xs font-medium text-text-secondary uppercase'>
                      Title
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {submission.result.pages.map((page, idx) => (
                    <tr key={idx} className='hover:bg-background'>
                      <td className='px-4 py-3 text-sm text-text-primary truncate max-w-md'>
                        <a
                          href={page.url}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-primary hover:underline'
                        >
                          {page.url}
                        </a>
                      </td>
                      <td className='px-4 py-3 text-sm'>
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            page.status === 200
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                          }`}
                        >
                          {page.status}
                        </span>
                      </td>
                      <td className='px-4 py-3 text-sm text-text-secondary truncate max-w-xs'>
                        {page.title || 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Broken Links */}
          {submission.result.brokenLinks &&
            submission.result.brokenLinks.length > 0 && (
              <div className='bg-surface rounded-lg border border-border p-6'>
                <h2 className='text-xl font-bold text-text-primary mb-4'>
                  🔗 Broken Links: {submission.result.brokenLinks.length}
                </h2>
                <div className='space-y-3'>
                  {submission.result.brokenLinks.map((link, idx) => (
                    <div
                      key={idx}
                      className='p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg'
                    >
                      <div className='flex items-start justify-between mb-2'>
                        <a
                          href={link.url}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-text-primary hover:underline font-medium'
                        >
                          {link.url}
                        </a>
                        <span className='px-2 py-1 bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded text-xs font-medium ml-2'>
                          {link.status}
                        </span>
                      </div>
                      <p className='text-sm text-text-secondary'>
                        Found on: {link.foundOn.slice(0, 3).join(', ')}
                        {link.foundOn.length > 3 &&
                          ` +${link.foundOn.length - 3} more`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Content Issues */}
          {submission.result.contentIssues &&
            submission.result.contentIssues.length > 0 && (
              <div className='bg-surface rounded-lg border border-border p-6'>
                <h2 className='text-xl font-bold text-text-primary mb-4'>
                  ✏️ Content Issues: {submission.result.contentIssues.length}
                </h2>
                <div className='space-y-3'>
                  {submission.result.contentIssues.map((issue, idx) => (
                    <div
                      key={idx}
                      className='p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg'
                    >
                      <p className='text-sm font-medium text-text-primary mb-1'>
                        {issue.type}
                      </p>
                      <p className='text-sm text-text-secondary mb-2'>
                        {issue.description}
                      </p>
                      <p className='text-xs text-text-secondary'>
                        Location: {issue.location}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* UI Advice */}
          {submission.result.uiAdvice && (
            <div className='bg-surface rounded-lg border border-border p-6'>
              <h2 className='text-xl font-bold text-text-primary mb-4'>
                💡 UI/UX Advice
              </h2>
              {submission.result.uiAdvice.homepage && (
                <div className='mb-4'>
                  <h3 className='font-semibold text-text-primary mb-2'>
                    Homepage
                  </h3>
                  <p className='text-sm text-text-secondary whitespace-pre-wrap'>
                    {submission.result.uiAdvice.homepage}
                  </p>
                </div>
              )}
              {submission.result.uiAdvice.general && (
                <div>
                  <h3 className='font-semibold text-text-primary mb-2'>
                    General
                  </h3>
                  <p className='text-sm text-text-secondary whitespace-pre-wrap'>
                    {submission.result.uiAdvice.general}
                  </p>
                </div>
              )}
            </div>
          )}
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
