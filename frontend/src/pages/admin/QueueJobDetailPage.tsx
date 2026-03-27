import { useEffect, useState } from 'react';
import { IoRefreshCircleOutline } from 'react-icons/io5';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb } from '../../components/admin/Breadcrumb';
import { adminPath } from '../../config/domains';

interface JobDetail {
  id: string | null;
  name: string;
  data: Record<string, unknown>;
  progress: number | Record<string, unknown>;
  attemptsMade: number;
  timestamp: number;
  processedOn: number | null;
  finishedOn: number | null;
  returnvalue: unknown;
  failedReason: string | null;
  stacktrace: string[] | null;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString();
}

function formatDuration(
  processedOn: number | null,
  finishedOn: number | null,
): string {
  if (!processedOn) return '—';
  const end = finishedOn ?? Date.now();
  const ms = end - processedOn;
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function StatusBadge({ job }: { job: JobDetail }) {
  if (job.failedReason) {
    return (
      <span className='px-3 py-1 rounded-md text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'>
        failed
      </span>
    );
  }
  if (job.finishedOn) {
    return (
      <span className='px-3 py-1 rounded-md text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'>
        completed
      </span>
    );
  }
  if (job.processedOn) {
    return (
      <span className='px-3 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'>
        active
      </span>
    );
  }
  return (
    <span className='px-3 py-1 rounded-md text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'>
      waiting
    </span>
  );
}

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-border rounded ${className ?? ''}`} />
  );
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className='flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-3 border-b border-border last:border-0'>
      <span className='text-xs font-medium text-text-primary uppercase tracking-wider sm:w-36 shrink-0'>
        {label}
      </span>
      <div className='text-sm text-text-primary font-mono break-all'>
        {children}
      </div>
    </div>
  );
}

export function QueueJobDetailPage() {
  const { queueName, jobId } = useParams<{
    queueName: string;
    jobId: string;
  }>();
  const navigate = useNavigate();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryMsg, setRetryMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stopMsg, setStopMsg] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const stopJob = async () => {
    if (!queueName || !jobId) return;
    setStopping(true);
    setStopMsg(null);
    try {
      const res = await fetch(
        `/api/admin/queues/${queueName}/jobs/${jobId}/cancel`,
        {
          method: 'POST',
          credentials: 'include',
        },
      );
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Stop failed');
      setStopMsg({ ok: true, text: data.message });
      setTimeout(() => fetchJob(), 1200);
    } catch (err) {
      setStopMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Stop failed',
      });
    } finally {
      setStopping(false);
    }
  };

  const retryJob = async () => {
    if (!queueName || !jobId) return;
    setRetrying(true);
    setRetryMsg(null);
    try {
      const res = await fetch(
        `/api/admin/queues/${queueName}/jobs/${jobId}/retry`,
        {
          method: 'POST',
          credentials: 'include',
        },
      );
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Retry failed');
      setRetryMsg({ ok: true, text: data.message });
      // Re-fetch job state after a short delay
      setTimeout(() => fetchJob(), 1200);
    } catch (err) {
      setRetryMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Retry failed',
      });
    } finally {
      setRetrying(false);
    }
  };

  const fetchJob = async () => {
    if (!queueName || !jobId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/queues/${queueName}/jobs/${jobId}`, {
        credentials: 'include',
      });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (res.status === 404) throw new Error('Job not found');
      if (!res.ok) throw new Error('Failed to fetch job');
      const data = await res.json();
      setJob(data.job);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error fetching job');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJob();
  }, [queueName, jobId]);

  const progress = typeof job?.progress === 'number' ? job.progress : 0;

  if (loading) {
    return (
      <div className='space-y-6'>
        <div className='flex items-center justify-between'>
          <SkeletonBlock className='h-4 w-64' />
          <SkeletonBlock className='h-8 w-20' />
        </div>
        <div className='bg-background border border-border rounded-lg p-6 space-y-4'>
          <SkeletonBlock className='h-6 w-48' />
          <SkeletonBlock className='h-4 w-32' />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className='py-3 border-b border-border flex gap-4'>
              <SkeletonBlock className='h-3 w-28 shrink-0' />
              <SkeletonBlock className='h-3 w-48' />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className='space-y-6'>
        <Breadcrumb
          crumbs={[
            { label: 'Queues', href: adminPath('/queues') },
            {
              label: queueName ?? '',
              href: adminPath(`/queues?queue=${queueName}`),
            },
            { label: 'Job Detail' },
          ]}
        />
        <div className='flex items-center justify-center h-64 text-red-600 dark:text-red-400'>
          {error ?? 'Job not found'}
        </div>
      </div>
    );
  }

  const scanId = (job.data?.scanId ?? job.data?.scan_id ?? job.data?.id) as
    | string
    | undefined;

  return (
    <div className='space-y-6'>
      {/* Breadcrumb */}
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'>
        <Breadcrumb
          crumbs={[
            { label: 'Queues', href: adminPath('/queues') },
            {
              label: queueName ?? '',
              href: adminPath(`/queues?queue=${queueName}`),
            },
            { label: jobId ?? '', mono: true },
          ]}
        />
        <div className='flex items-center gap-2 self-start sm:self-auto'>
          {!job?.finishedOn && !job?.failedReason && job?.id && (
            <button
              onClick={stopJob}
              disabled={stopping}
              className='flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
            >
              {stopping ? (
                <svg
                  className='w-4 h-4 animate-spin'
                  fill='none'
                  viewBox='0 0 24 24'
                >
                  <circle
                    className='opacity-25'
                    cx='12'
                    cy='12'
                    r='10'
                    stroke='currentColor'
                    strokeWidth='4'
                  />
                  <path
                    className='opacity-75'
                    fill='currentColor'
                    d='M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z'
                  />
                </svg>
              ) : (
                <svg
                  className='w-4 h-4'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  viewBox='0 0 24 24'
                >
                  <rect x='3' y='3' width='18' height='18' rx='2' ry='2' />
                </svg>
              )}
              {stopping ? 'Stopping…' : 'Stop Job'}
            </button>
          )}
          {job?.failedReason && (
            <button
              onClick={retryJob}
              disabled={retrying}
              className='flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
            >
              {retrying ? (
                <svg
                  className='w-4 h-4 animate-spin'
                  fill='none'
                  viewBox='0 0 24 24'
                >
                  <circle
                    className='opacity-25'
                    cx='12'
                    cy='12'
                    r='10'
                    stroke='currentColor'
                    strokeWidth='4'
                  />
                  <path
                    className='opacity-75'
                    fill='currentColor'
                    d='M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z'
                  />
                </svg>
              ) : (
                <svg
                  className='w-4 h-4'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  viewBox='0 0 24 24'
                >
                  <polyline points='1 4 1 10 7 10' />
                  <path d='M3.51 15a9 9 0 1 0 .49-3.5' />
                </svg>
              )}
              {retrying ? 'Retrying…' : 'Retry Job'}
            </button>
          )}
          <button
            onClick={fetchJob}
            className='flex items-center gap-1.5 px-3 py-2 text-sm text-text-primary rounded-lg border border-border bg-transparent hover:bg-background transition-colors'
          >
            <IoRefreshCircleOutline className='w-4 h-4' />
            Refresh
          </button>
        </div>
      </div>

      {/* Stop feedback */}
      {stopMsg && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            stopMsg.ok
              ? 'border-green-200 bg-green-50 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400'
              : 'border-red-200 bg-red-50 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400'
          }`}
        >
          {stopMsg.text}
        </div>
      )}

      {/* Retry feedback */}
      {retryMsg && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            retryMsg.ok
              ? 'border-green-200 bg-green-50 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400'
              : 'border-red-200 bg-red-50 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400'
          }`}
        >
          {retryMsg.text}
        </div>
      )}

      {/* Header card */}
      <div className='bg-background border border-border rounded-lg p-6'>
        <div className='flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6'>
          <div>
            <h1 className='text-2xl font-bold text-text-primary'>Job Detail</h1>
            <p className='text-sm text-text-primary mt-1 font-mono'>
              {job.name} · {queueName}
            </p>
          </div>
          <StatusBadge job={job} />
        </div>

        {/* Progress bar */}
        <div className='mb-6'>
          <div className='flex justify-between text-xs text-text-primary mb-1.5'>
            <span>Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className='h-2 bg-border rounded-md overflow-hidden'>
            <div
              className='h-full bg-primary rounded-md transition-all duration-500'
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>

        {/* Meta fields */}
        <div className='divide-y divide-border'>
          <FieldRow label='Job ID'>{job.id ?? '—'}</FieldRow>
          {scanId && (
            <FieldRow label='Scan ID'>
              <div className='flex items-center gap-2 flex-wrap'>
                <span>{scanId}</span>
                <Link
                  to={adminPath(`/submissions/${scanId}`)}
                  className='text-xs text-text-primary hover:underline'
                >
                  View submission →
                </Link>
              </div>
            </FieldRow>
          )}
          <FieldRow label='URL'>
            {((job.data?.url ?? job.data?.targetUrl) as string | undefined) ??
              '—'}
          </FieldRow>
          <FieldRow label='Attempts'>{job.attemptsMade}</FieldRow>
          <FieldRow label='Created'>{formatTime(job.timestamp)}</FieldRow>
          <FieldRow label='Started'>
            {job.processedOn ? formatTime(job.processedOn) : '—'}
          </FieldRow>
          <FieldRow label='Finished'>
            {job.finishedOn ? formatTime(job.finishedOn) : '—'}
          </FieldRow>
          <FieldRow label='Duration'>
            {formatDuration(job.processedOn, job.finishedOn)}
          </FieldRow>
        </div>
      </div>

      {/* Job data */}
      <div className='bg-background border border-border rounded-lg overflow-hidden'>
        <div className='px-6 py-4 border-b border-border flex items-center justify-between'>
          <h2 className='text-sm font-semibold text-text-primary'>Job Data</h2>
          <button
            onClick={() =>
              downloadJson(job.data, `job-${job.id ?? 'data'}.json`)
            }
            className='text-xs px-3 py-1.5 rounded-lg border border-border text-text-primary hover:bg-background transition-colors cursor-pointer'
          >
            Download JSON
          </button>
        </div>
      </div>

      {/* Return value */}
      {job.returnvalue != null && (
        <div className='bg-background border border-border rounded-lg overflow-hidden'>
          <div className='px-6 py-4 border-b border-border flex items-center justify-between'>
            <h2 className='text-sm font-semibold text-green-600 dark:text-green-400'>
              Return Value
            </h2>
            <button
              onClick={() =>
                downloadJson(
                  job.returnvalue,
                  `job-${job.id ?? 'returnvalue'}-result.json`,
                )
              }
              className='text-xs px-3 py-1.5 rounded-lg border border-border text-text-primary hover:bg-background transition-colors cursor-pointer'
            >
              Download JSON
            </button>
          </div>
        </div>
      )}

      {/* Failed reason */}
      {job.failedReason && (
        <div className='bg-background border border-red-200 dark:border-red-800 rounded-lg overflow-hidden'>
          <div className='px-6 py-4 border-b border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30'>
            <h2 className='text-sm font-semibold text-red-600 dark:text-red-400'>
              Failed Reason
            </h2>
          </div>
          <pre className='px-6 py-4 text-xs text-red-600 dark:text-red-400 overflow-x-auto leading-relaxed whitespace-pre-wrap'>
            {job.failedReason}
          </pre>
        </div>
      )}

      {/* Stacktrace */}
      {job.stacktrace && job.stacktrace.length > 0 && (
        <div className='bg-background border border-border rounded-lg overflow-hidden'>
          <div className='px-6 py-4 border-b border-border'>
            <h2 className='text-sm font-semibold text-red-500'>Stacktrace</h2>
          </div>
          <pre className='px-6 py-4 text-xs text-text-primary overflow-x-auto leading-relaxed whitespace-pre-wrap'>
            {job.stacktrace.join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
}
