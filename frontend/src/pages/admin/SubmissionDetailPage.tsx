import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb } from '../../components/admin/Breadcrumb';
import { PdfReportModal } from '../../components/results/PdfReportModal';
import { ResultsView } from '../../components/results';
import type { CrawlResult } from '../../lib/api';

interface SubmissionMeta {
  serial: string;
  url: string;
  email: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  completedAt: string;
  checks: string[];
}

export function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [meta, setMeta] = useState<SubmissionMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [result, setResult] = useState<CrawlResult | null>(null);
  const [resultLoading, setResultLoading] = useState(true);

  const [showPdf, setShowPdf] = useState(false);

  const fetchMeta = useCallback(async () => {
    if (!id) return;
    try {
      setMetaLoading(true);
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

      const data: SubmissionMeta = await response.json();
      setMeta(data);
      setMetaError(null);
    } catch (err) {
      setMetaError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setMetaLoading(false);
    }
  }, [id, navigate]);

  const fetchResult = useCallback(async () => {
    if (!id) return;
    try {
      setResultLoading(true);
      const response = await fetch(`/api/admin/submissions/${id}/result`, {
        credentials: 'include',
      });

      if (response.status === 401) {
        navigate('/admin/login');
        return;
      }

      if (!response.ok) {
        // Non-fatal — result section will show gracefully
        return;
      }

      const data: { result: CrawlResult | null } = await response.json();
      setResult(data.result);
    } catch {
      // Non-fatal — result section will show gracefully
    } finally {
      setResultLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchMeta();
    fetchResult();
  }, [fetchMeta, fetchResult]);

  const getStatusBadge = (status: SubmissionMeta['status']) => {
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

  if (metaLoading) {
    return (
      <div className='space-y-6'>
        <div className='animate-pulse bg-border rounded h-4 w-48' />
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

  if (metaError || !meta) {
    return (
      <div className='space-y-6'>
        <Breadcrumb crumbs={[
          { label: 'Submissions', href: '/admin' },
          { label: 'Submission Details' },
        ]} />
        <div className='flex items-center justify-center h-64'>
          <div className='text-red-600 dark:text-red-400'>
            Error: {metaError || 'Submission not found'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <Breadcrumb crumbs={[
        { label: 'Submissions', href: '/admin' },
        { label: meta.serial, mono: true, truncate: true },
      ]} />

      {/* Header */}
      <div className='bg-surface rounded-lg border border-border p-6'>
        <div className='flex items-start justify-between mb-4'>
          <div className='flex-1'>
            <h1 className='text-3xl font-bold text-text-primary mb-2'>
              Submission Details
            </h1>
            <a
              href={meta.url}
              target='_blank'
              rel='noopener noreferrer'
              className='text-lg text-primary hover:underline'
            >
              {meta.url}
            </a>
          </div>
          {getStatusBadge(meta.status)}
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-6'>
          <div>
            <p className='text-sm text-text-secondary mb-1'>Email</p>
            <p className='text-text-primary font-medium'>{meta.email}</p>
          </div>
          <div>
            <p className='text-sm text-text-secondary mb-1'>Completed At</p>
            <p className='text-text-primary font-medium'>
              {new Date(meta.completedAt).toLocaleString('en-US', {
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
              {meta.checks.map((check) => (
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
      {resultLoading ? (
        <div className='bg-surface rounded-lg border border-border p-12'>
          <div className='space-y-3'>
            {[1, 2, 3].map((i) => (
              <div key={i} className='animate-pulse bg-border rounded h-4' />
            ))}
          </div>
        </div>
      ) : (
        <>
          {result && (
            <>
              <ResultsView
                url={meta.url}
                result={result}
                checks={meta.checks}
                completedAt={meta.completedAt}
                className='w-full space-y-6 md:space-y-8 animate-fade-in'
                onPdf={() => setShowPdf(true)}
                onQueue={() => navigate(`/admin/queues?queue=sitecheck-crawl&scanId=${id}`)}
              />
              {showPdf && (
                <PdfReportModal
                  url={meta.url}
                  scanId={meta.serial}
                  result={result}
                  checks={meta.checks}
                  completedAt={meta.completedAt}
                  email={meta.email}
                  onClose={() => setShowPdf(false)}
                />
              )}
            </>
          )}

          {!result && meta.status === 'completed' && (
            <div className='bg-surface rounded-lg border border-border p-12 text-center'>
              <p className='text-text-secondary'>
                No results available for this submission
              </p>
            </div>
          )}

          {meta.status !== 'completed' && (
            <div className='bg-surface rounded-lg border border-border p-12 text-center space-y-4'>
              <p className='text-text-secondary'>
                {meta.status === 'running'
                  ? 'Scan is still in progress...'
                  : meta.status === 'pending'
                    ? 'Scan is queued and will start shortly...'
                    : 'The scan ran into an issue — this can happen when the worker restarts. Refresh to check if it recovered, or ask the user to try again.'}
              </p>
              <div className='flex items-center justify-center gap-3'>
                {meta.status === 'failed' && (
                  <button
                    onClick={() => { fetchMeta(); fetchResult(); }}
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
        </>
      )}
    </div>
  );
}
