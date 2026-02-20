import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PdfReportModal } from '../../components/results/PdfReportModal';
import { ResultsView } from '../../components/results';
import type { CrawlResult } from '../../lib/api';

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
  const [showPdf, setShowPdf] = useState(false);

  useEffect(() => {
    fetchSubmissionDetail();
  }, [id, navigate]);

  const fetchSubmissionDetail = async () => {
    if (!id) return;

    try {
      setLoading(true);
      const response = await fetch(`/api/admin/submissions/${id}`, {
        credentials: 'include',
      });

      if (response.status === 401) {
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

  if (loading) {
    return (
      <div className='space-y-6'>
        <div className='flex items-center justify-between'>
          <div className='animate-pulse bg-border rounded h-4 w-36' />
          <div className='animate-pulse bg-border rounded h-4 w-32' />
        </div>
        <div className='bg-surface rounded-lg border border-border p-6 space-y-4'>
          <div className='animate-pulse bg-border rounded h-7 w-48' />
          <div className='animate-pulse bg-border rounded h-5 w-64' />
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-4'>
            <div className='space-y-2'>
              <div className='animate-pulse bg-border rounded h-3 w-12' />
              <div className='animate-pulse bg-border rounded h-4 w-40' />
            </div>
            <div className='space-y-2'>
              <div className='animate-pulse bg-border rounded h-3 w-20' />
              <div className='animate-pulse bg-border rounded h-4 w-44' />
            </div>
            <div className='md:col-span-2 space-y-2'>
              <div className='animate-pulse bg-border rounded h-3 w-28' />
              <div className='flex gap-2'>
                {[1, 2, 3].map((i) => <div key={i} className='animate-pulse bg-border rounded-lg h-7 w-24' />)}
              </div>
            </div>
          </div>
        </div>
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
              {new Date(submission.completedAt).toLocaleString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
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
        <>
          <ResultsView
            url={submission.url}
            result={submission.result}
            checks={submission.checks}
            completedAt={submission.completedAt}
            className='w-full space-y-6 md:space-y-8 animate-fade-in'
            onPdf={() => setShowPdf(true)}
            onQueue={() => navigate(`/admin/queues?queue=sitecheck-crawl&scanId=${id}`)}
          />
          {showPdf && (
            <PdfReportModal
              url={submission.url}
              scanId={submission.serial}
              result={submission.result}
              checks={submission.checks}
              completedAt={submission.completedAt}
              email={submission.email}
              onClose={() => setShowPdf(false)}
            />
          )}
        </>
      )}

      {!submission.result && submission.status === 'completed' && (
        <div className='bg-surface rounded-lg border border-border p-12 text-center'>
          <p className='text-text-secondary'>
            No results available for this submission
          </p>
        </div>
      )}

      {submission.status !== 'completed' && (
        <div className='bg-surface rounded-lg border border-border p-12 text-center space-y-4'>
          <p className='text-text-secondary'>
            {submission.status === 'running'
              ? 'Scan is still in progress...'
              : submission.status === 'pending'
                ? 'Scan is queued and will start shortly...'
                : 'The scan ran into an issue — this can happen when the worker restarts. Refresh to check if it recovered, or ask the user to try again.'}
          </p>
          <div className='flex items-center justify-center gap-3'>
            {submission.status === 'failed' && (
              <button
                onClick={fetchSubmissionDetail}
                className='text-sm text-primary hover:underline'
              >
                Refresh
              </button>
            )}
            <Link
              to={`/admin/queues?queue=sitecheck-crawl&scanId=${id}`}
              className='inline-flex items-center gap-1.5 px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors'
            >
              <span>⚙️</span>
              View in Queue
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
