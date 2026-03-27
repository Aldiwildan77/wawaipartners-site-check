import React, { useEffect, useRef, useState } from 'react';
import { IoRefreshCircleOutline } from 'react-icons/io5';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { adminPath } from '../../config/domains';

// ─── Types ────────────────────────────────────────────────────────────────────

interface QueueCounts {
  active: number;
  waiting: number;
  completed: number;
  failed: number;
  delayed: number;
}

interface QueueStats {
  name: string;
  counts: QueueCounts;
  isPaused: boolean;
}

interface JobItem {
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

type QueueName = 'sitecheck-crawl' | 'sitecheck-email';
type JobStatus = 'active' | 'waiting' | 'completed' | 'failed' | 'delayed';

// ─── Skeleton helpers ─────────────────────────────────────────────────────────

function SkeletonBox({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-border rounded ${className ?? ''}`} />
  );
}

function StatCardSkeleton() {
  return (
    <div className='bg-background border border-border rounded-lg p-6 space-y-3'>
      <SkeletonBox className='h-3 w-20' />
      <SkeletonBox className='h-7 w-16' />
      <SkeletonBox className='h-3 w-28' />
    </div>
  );
}

function TableRowSkeleton() {
  return (
    <tr className='border-b border-border'>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-3 w-24' />
      </td>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-3 w-20' />
      </td>
      <td className='px-6 py-4 hidden md:table-cell'>
        <SkeletonBox className='h-3 w-36' />
      </td>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-2 w-16 rounded-md' />
      </td>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-3 w-6' />
      </td>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-3 w-24' />
      </td>
      <td className='px-6 py-4'>
        <SkeletonBox className='h-3 w-16' />
      </td>
    </tr>
  );
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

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
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}

function extractScanId(data: Record<string, unknown>): string {
  const scanId = data?.scanId ?? data?.scan_id ?? data?.id;
  if (typeof scanId === 'string') return scanId.slice(0, 8) + '…';
  return '—';
}

function extractUrl(data: Record<string, unknown>): string {
  const url = data?.url ?? data?.targetUrl;
  if (typeof url === 'string') return url;
  return '—';
}

// ─── Download helper ──────────────────────────────────────────────────────────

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

// ─── Retry button (inline) ────────────────────────────────────────────────────

function RetryButton({
  queueName,
  jobId,
  onRetried,
}: {
  queueName: string;
  jobId: string;
  onRetried: () => void;
}) {
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const retry = async () => {
    setRetrying(true);
    setMsg(null);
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
      setMsg({ ok: true, text: data.message });
      setTimeout(onRetried, 1200);
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Retry failed',
      });
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className='flex items-center gap-3 flex-wrap'>
      <button
        onClick={retry}
        disabled={retrying}
        className='flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
      >
        <svg
          className={`w-3 h-3 ${retrying ? 'animate-spin' : ''}`}
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          viewBox='0 0 24 24'
        >
          {retrying ? (
            <>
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
            </>
          ) : (
            <>
              <polyline points='1 4 1 10 7 10' />
              <path d='M3.51 15a9 9 0 1 0 .49-3.5' />
            </>
          )}
        </svg>
        {retrying ? 'Retrying…' : 'Retry Job'}
      </button>
      {msg && (
        <span
          className={`text-xs ${msg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {msg.text}
        </span>
      )}
    </div>
  );
}

// ─── Stop All Waiting button ──────────────────────────────────────────────────

function StopAllWaitingButton({
  queueName,
  waitingCount,
  onStopped,
}: {
  queueName: string;
  waitingCount: number;
  onStopped: () => void;
}) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const stopAll = async () => {
    setStopping(true);
    setConfirming(false);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/queues/${queueName}/drain`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Stop all failed');
      setMsg({ ok: true, text: data.message });
      setTimeout(() => {
        onStopped();
        setMsg(null);
      }, 1500);
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Stop all failed',
      });
    } finally {
      setStopping(false);
    }
  };

  if (confirming) {
    return (
      <div className='flex items-center gap-2'>
        <span className='text-xs text-text-primary'>
          Remove {waitingCount} waiting job{waitingCount !== 1 ? 's' : ''}?
        </span>
        <button
          onClick={stopAll}
          className='px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors cursor-pointer'
        >
          Confirm
        </button>
        <button
          onClick={() => setConfirming(false)}
          className='px-3 py-1.5 text-xs font-medium text-text-primary border border-border hover:bg-background rounded-lg transition-colors cursor-pointer'
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className='flex items-center gap-3'>
      <button
        onClick={() => setConfirming(true)}
        disabled={stopping || waitingCount === 0}
        className='flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
      >
        <svg
          className={`w-3 h-3 ${stopping ? 'animate-spin' : ''}`}
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          viewBox='0 0 24 24'
        >
          {stopping ? (
            <>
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
            </>
          ) : (
            <rect x='3' y='3' width='18' height='18' rx='2' ry='2' />
          )}
        </svg>
        {stopping ? 'Stopping…' : `Stop All Waiting (${waitingCount})`}
      </button>
      {msg && (
        <span
          className={`text-xs ${msg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {msg.text}
        </span>
      )}
    </div>
  );
}

// ─── Stop button (inline) ─────────────────────────────────────────────────────

function StopButton({
  queueName,
  jobId,
  onStopped,
}: {
  queueName: string;
  jobId: string;
  onStopped: () => void;
}) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const stop = async () => {
    setStopping(true);
    setConfirming(false);
    setMsg(null);
    try {
      const res = await fetch(
        `/api/admin/queues/${queueName}/jobs/${jobId}/cancel`,
        { method: 'POST', credentials: 'include' },
      );
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Stop failed');
      setMsg({ ok: true, text: data.message });
      setTimeout(onStopped, 1200);
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Stop failed',
      });
    } finally {
      setStopping(false);
    }
  };

  if (confirming) {
    return (
      <div className='flex items-center gap-2 flex-wrap'>
        <span className='text-xs text-text-primary'>Stop this job?</span>
        <button
          onClick={stop}
          className='px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors cursor-pointer'
        >
          Confirm
        </button>
        <button
          onClick={() => setConfirming(false)}
          className='px-3 py-1.5 text-xs font-medium text-text-primary border border-border hover:bg-background rounded-lg transition-colors cursor-pointer'
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className='flex items-center gap-3 flex-wrap'>
      <button
        onClick={() => setConfirming(true)}
        disabled={stopping}
        className='flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
      >
        <svg
          className={`w-3 h-3 ${stopping ? 'animate-spin' : ''}`}
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          viewBox='0 0 24 24'
        >
          {stopping ? (
            <>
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
            </>
          ) : (
            <rect x='3' y='3' width='18' height='18' rx='2' ry='2' />
          )}
        </svg>
        {stopping ? 'Stopping…' : 'Stop Job'}
      </button>
      {msg && (
        <span
          className={`text-xs ${msg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {msg.text}
        </span>
      )}
    </div>
  );
}

// ─── Expanded job details (shared by card and table row) ──────────────────────

function JobDetails({
  job,
  queueName,
  onRetried,
}: {
  job: JobItem;
  queueName: string;
  onRetried: () => void;
}) {
  return (
    <div className='space-y-4'>
      {!job.finishedOn && !job.failedReason && job.id && (
        <StopButton
          queueName={queueName}
          jobId={job.id}
          onStopped={onRetried}
        />
      )}
      {job.failedReason && job.id && (
        <RetryButton
          queueName={queueName}
          jobId={job.id}
          onRetried={onRetried}
        />
      )}
      <div>
        <div className='flex items-center justify-between mb-2'>
          <p className='text-xs font-medium text-text-primary uppercase tracking-wider'>
            Job Data
          </p>
          <button
            onClick={() =>
              downloadJson(job.data, `job-${job.id ?? 'data'}.json`)
            }
            className='text-xs px-2 py-1 rounded border border-border text-text-primary hover:bg-background transition-colors cursor-pointer'
          >
            Download JSON
          </button>
        </div>
      </div>
      {job.returnvalue != null && (
        <div>
          <div className='flex items-center justify-between mb-2'>
            <p className='text-xs font-medium text-text-primary uppercase tracking-wider'>
              Return Value
            </p>
            <button
              onClick={() =>
                downloadJson(
                  job.returnvalue,
                  `job-${job.id ?? 'returnvalue'}-result.json`,
                )
              }
              className='text-xs px-2 py-1 rounded border border-border text-text-primary hover:bg-background transition-colors cursor-pointer'
            >
              Download JSON
            </button>
          </div>
        </div>
      )}
      {job.failedReason && (
        <div>
          <p className='text-xs font-medium text-red-500 uppercase tracking-wider mb-2'>
            Failed Reason
          </p>
          <pre className='text-xs text-red-600 dark:text-red-400 bg-background border border-red-200 dark:border-red-800 rounded-lg p-4 overflow-x-auto'>
            {job.failedReason}
          </pre>
        </div>
      )}
      {job.stacktrace && job.stacktrace.length > 0 && (
        <div>
          <p className='text-xs font-medium text-red-500 uppercase tracking-wider mb-2'>
            Stacktrace
          </p>
          <pre className='text-xs text-text-primary bg-background border border-border rounded-lg p-4 overflow-x-auto whitespace-pre-wrap'>
            {job.stacktrace.join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─── Settings card ────────────────────────────────────────────────────────────

function SettingsCard() {
  const navigate = useNavigate();
  const [maxQueueLength, setMaxQueueLength] = useState<number | null>(null);
  const [defaultValue, setDefaultValue] = useState<number | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings', { credentials: 'include' })
      .then(async (res) => {
        if (res.status === 401) {
          navigate(adminPath('/login'));
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        setMaxQueueLength(data.maxQueueLength);
        setDefaultValue(data.maxQueueLengthDefault);
        setInputValue(String(data.maxQueueLength));
      })
      .catch(() => {});
  }, [navigate]);

  const save = async () => {
    const n = parseInt(inputValue, 10);
    if (isNaN(n) || n < 1 || n > 1_000_000) {
      setMsg({ ok: false, text: 'Must be a number between 1 and 1000' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxQueueLength: n }),
      });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Failed to save');
      setMaxQueueLength(n);
      setMsg({
        ok: true,
        text: 'Saved — takes effect immediately across all instances',
      });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  };

  const isChanged = inputValue !== String(maxQueueLength);

  return (
    <div className='bg-background border border-border rounded-xl p-5 space-y-4'>
      <div className='flex items-center gap-2'>
        <svg
          className='w-4 h-4 text-text-primary'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          viewBox='0 0 24 24'
        >
          <circle cx='12' cy='12' r='3' />
          <path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z' />
        </svg>
        <h2 className='text-sm font-semibold text-text-primary'>
          Queue Settings
        </h2>
      </div>

      <div className='flex items-end gap-3 flex-wrap'>
        <div className='space-y-1'>
          <label className='block text-xs text-text-primary'>
            Max queue length
            {defaultValue !== null && (
              <span className='ml-1.5 text-primary/60'>
                (env default: {defaultValue})
              </span>
            )}
          </label>
          <input
            type='number'
            min={1}
            max={1000}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={maxQueueLength === null}
            className='w-full px-3 py-1.5 rounded-lg border border-border bg-background text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50'
          />
        </div>

        <button
          onClick={save}
          disabled={saving || !isChanged || maxQueueLength === null}
          className='px-4 py-1.5 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
        >
          {saving ? 'Saving…' : 'Save'}
        </button>

        {msg && (
          <span
            className={`text-xs ${msg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
          >
            {msg.text}
          </span>
        )}
      </div>

      <p className='text-xs text-text-primary'>
        Limits how many scans can be queued (waiting + active + delayed). Stored
        in Redis — takes effect immediately without restarting. Set to{' '}
        <code className='bg-border px-1 rounded'>0</code> to reset to the env
        default.
      </p>
    </div>
  );
}

// ─── Maintenance card ─────────────────────────────────────────────────────────

function MaintenanceCard() {
  const navigate = useNavigate();
  const [olderThanDays, setOlderThanDays] = useState('3');
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async () => {
    const n = parseInt(olderThanDays, 10);
    if (isNaN(n) || n < 1 || n > 365) {
      setMsg({ ok: false, text: 'Must be a number between 1 and 365' });
      return;
    }
    setRunning(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/maintenance/truncate-results', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThanDays: n }),
      });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Cleanup failed');
      setMsg({ ok: true, text: `Cleaned ${data.truncated} record(s)` });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Cleanup failed',
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className='bg-background border border-border rounded-xl p-5 space-y-4'>
      <div className='flex items-center gap-2'>
        <svg
          className='w-4 h-4 text-text-primary'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          viewBox='0 0 24 24'
        >
          <polyline points='3 6 5 6 21 6' />
          <path d='M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' />
          <path d='M10 11v6' />
          <path d='M14 11v6' />
          <path d='M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' />
        </svg>
        <h2 className='text-sm font-semibold text-text-primary'>Maintenance</h2>
      </div>

      <div className='flex items-end gap-3 flex-wrap'>
        <div className='space-y-1'>
          <label className='block text-xs text-text-primary'>
            Older than (days)
          </label>
          <input
            type='number'
            min={1}
            max={365}
            value={olderThanDays}
            onChange={(e) => setOlderThanDays(e.target.value)}
            className='w-24 px-3 py-1.5 rounded-lg border border-border bg-background text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary/50'
          />
        </div>

        <button
          onClick={run}
          disabled={running}
          className='px-4 py-1.5 rounded-lg bg-primary text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
        >
          {running ? 'Running…' : 'Run Cleanup Now'}
        </button>

        {msg && (
          <span
            className={`text-xs ${msg.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
          >
            {msg.text}
          </span>
        )}
      </div>

      <p className='text-xs text-text-primary'>
        NULLs the <code className='bg-border px-1 rounded'>result</code> field
        for completed scans older than N days to free storage. Metadata (URL,
        email, status, checks) is preserved. Also runs automatically every 24
        hours via a scheduled job.
      </p>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QueuesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // URL params: ?queue=sitecheck-crawl&scanId=xxx
  const queueParam = searchParams.get('queue') as QueueName | null;
  const scanIdParam = searchParams.get('scanId');

  const [selectedQueue, setSelectedQueue] = useState<QueueName>(
    queueParam === 'sitecheck-email' ? 'sitecheck-email' : 'sitecheck-crawl',
  );
  const [selectedStatus, setSelectedStatus] = useState<JobStatus>('active');
  const [counts, setCounts] = useState<QueueStats[]>([]);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [loadingMoreJobs, setLoadingMoreJobs] = useState(false);
  const [hasMoreJobs, setHasMoreJobs] = useState(false);
  const [loadedJobsEnd, setLoadedJobsEnd] = useState(49);
  const [error, setError] = useState<string | null>(null);

  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mobileSentinelRef = useRef<HTMLDivElement>(null);

  // ── Fetch queue stats ────────────────────────────────────────────────────

  const fetchCounts = async () => {
    try {
      const res = await fetch('/api/admin/queues', { credentials: 'include' });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch queue stats');
      const data = await res.json();
      setCounts(data.queues);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error fetching queue stats',
      );
    }
  };

  // ── Fetch jobs ───────────────────────────────────────────────────────────

  const fetchJobs = async (
    queue: QueueName,
    status: JobStatus,
    start = 0,
    end = 49,
    append = false,
  ) => {
    if (append) setLoadingMoreJobs(true);
    else setJobsLoading(true);
    try {
      const url = new URL(
        `/api/admin/queues/${queue}/jobs`,
        window.location.origin,
      );
      url.searchParams.set('status', status);
      url.searchParams.set('start', String(start));
      url.searchParams.set('end', String(end));
      const res = await fetch(url.toString(), { credentials: 'include' });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch jobs');
      const data = await res.json();
      const fetched: JobItem[] = data.jobs;
      if (append) setJobs((prev) => [...prev, ...fetched]);
      else setJobs(fetched);
      setHasMoreJobs(fetched.length === end - start + 1);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error fetching jobs');
    } finally {
      setLoadingMoreJobs(false);
      setJobsLoading(false);
    }
  };

  // ── Refresh all ──────────────────────────────────────────────────────────

  const refresh = async () => {
    await Promise.all([
      fetchCounts(),
      fetchJobs(selectedQueue, selectedStatus),
    ]);
  };

  // ── Initial load ─────────────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([
        fetchCounts(),
        fetchJobs(selectedQueue, selectedStatus),
      ]);
      setLoading(false);
    })();
  }, []);

  // ── Re-fetch jobs when queue or status changes ───────────────────────────

  useEffect(() => {
    setExpandedJobId(null);
    setLoadedJobsEnd(49);
    setHasMoreJobs(false);
    fetchJobs(selectedQueue, selectedStatus, 0, 49);
  }, [selectedQueue, selectedStatus]);

  // ── Auto-refresh every 10s when viewing active jobs ──────────────────────

  useEffect(() => {
    if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);

    if (selectedStatus === 'active') {
      autoRefreshRef.current = setInterval(() => {
        fetchCounts();
        fetchJobs(selectedQueue, 'active');
      }, 10_000);
    }

    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  }, [selectedStatus, selectedQueue]);

  // ── Mobile infinite scroll (offset-based) ───────────────────────────────

  useEffect(() => {
    const el = mobileSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          hasMoreJobs &&
          !loadingMoreJobs &&
          !jobsLoading
        ) {
          const newStart = loadedJobsEnd + 1;
          const newEnd = loadedJobsEnd + 50;
          setLoadedJobsEnd(newEnd);
          fetchJobs(selectedQueue, selectedStatus, newStart, newEnd, true);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    hasMoreJobs,
    loadingMoreJobs,
    jobsLoading,
    loadedJobsEnd,
    selectedQueue,
    selectedStatus,
  ]);

  // ─── Derived stats + filtered jobs ──────────────────────────────────────

  const selectedQueueStats = counts.find((q) => q.name === selectedQueue);

  const filteredJobs = scanIdParam
    ? jobs.filter((job) => {
        const data = job.data as Record<string, unknown>;
        const id = data?.scanId ?? data?.scan_id ?? data?.id;
        return typeof id === 'string' && id.includes(scanIdParam);
      })
    : jobs;

  const statCards: { label: string; key: keyof QueueCounts; color: string }[] =
    [
      { label: 'Active', key: 'active', color: 'text-blue-500' },
      { label: 'Waiting', key: 'waiting', color: 'text-yellow-500' },
      { label: 'Completed', key: 'completed', color: 'text-green-500' },
      { label: 'Failed', key: 'failed', color: 'text-red-500' },
    ];

  const statusTabs: JobStatus[] = [
    'active',
    'waiting',
    'completed',
    'failed',
    'delayed',
  ];

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h1 className='text-3xl font-bold text-text-primary'>
            Queue Monitor
          </h1>
          <p className='text-sm text-text-primary mt-1'>
            BullMQ job health ·{' '}
            {selectedStatus === 'active'
              ? 'auto-refreshes every 10s'
              : 'manual refresh'}
          </p>
        </div>
        <button
          onClick={refresh}
          className='self-start sm:self-auto px-3 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1.5 cursor-pointer hover:bg-accent hover:text-white'
          title='Refresh'
        >
          <IoRefreshCircleOutline className='w-4 h-4' />
          <span className='text-sm'>Refresh</span>
        </button>
      </div>

      {/* ScanId filter banner */}
      {scanIdParam && (
        <div className='flex items-center gap-3 px-4 py-3 rounded-lg border border-primary bg-primary-subtle text-sm text-text-primary'>
          <span>
            🔍 Filtering by scan ID:{' '}
            <span className='font-mono font-medium'>{scanIdParam}</span>
          </span>
          <button
            onClick={() => navigate(adminPath('/queues'))}
            className='ml-auto text-xs underline hover:no-underline cursor-pointer'
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Inline error */}
      {error && (
        <div className='px-4 py-3 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800 text-sm text-red-600 dark:text-red-400'>
          {error}
        </div>
      )}

      {/* Stats cards */}
      <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))
          : statCards.map(({ label, key, color }) => (
              <div
                key={key}
                className='bg-background border border-border rounded-lg p-6 cursor-pointer hover:border-primary transition-colors'
                onClick={() => setSelectedStatus(key as JobStatus)}
              >
                <p className='text-xs font-medium text-text-primary uppercase tracking-wider mb-2'>
                  {label}
                </p>
                <p className={`text-2xl font-bold ${color}`}>
                  {selectedQueueStats?.counts[key] ?? 0}
                </p>
                <p className='text-sm text-text-primary mt-1'>
                  {selectedQueue === 'sitecheck-crawl' ? 'crawl' : 'email'}{' '}
                  queue
                </p>
              </div>
            ))}
      </div>

      {/* Runtime settings */}
      <SettingsCard />

      {/* Maintenance */}
      <MaintenanceCard />

      {/* Queue tab selector */}
      <div className='flex items-center justify-between gap-2 flex-wrap'>
        <div className='flex gap-2'>
          {(['sitecheck-crawl', 'sitecheck-email'] as const).map((q) => (
            <button
              key={q}
              onClick={() => setSelectedQueue(q)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors border cursor-pointer ${
                selectedQueue === q
                  ? 'bg-primary text-white rounded-md'
                  : 'border-border text-text-primary hover:bg-background hover:text-text-primary'
              }`}
            >
              {q === 'sitecheck-crawl' ? '🕷️ Crawl' : '📧 Email'}
            </button>
          ))}
        </div>
        {selectedStatus === 'waiting' && (
          <StopAllWaitingButton
            queueName={selectedQueue}
            waitingCount={selectedQueueStats?.counts.waiting ?? 0}
            onStopped={refresh}
          />
        )}
      </div>

      {/* Status filter tabs */}
      <div className='flex gap-1 flex-wrap'>
        {statusTabs.map((status) => {
          const count =
            selectedQueueStats?.counts[status as keyof QueueCounts] ?? null;
          return (
            <button
              key={status}
              onClick={() => setSelectedStatus(status)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                selectedStatus === status
                  ? 'bg-primary text-white'
                  : 'text-text-primary hover:bg-background hover:text-text-primary'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
              {count !== null && (
                <span
                  className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-md ${
                    selectedStatus === status
                      ? 'bg-white/20 text-white'
                      : 'bg-border text-text-primary'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile — job cards */}
      <div className='md:hidden space-y-3'>
        {jobsLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-xl p-4 space-y-3'
            >
              <div className='flex items-center justify-between'>
                <div className='animate-pulse bg-border rounded h-3 w-24' />
                <div className='animate-pulse bg-border rounded h-3 w-16' />
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-40' />
              <div className='animate-pulse bg-border rounded-md h-2 w-full' />
              <div className='animate-pulse bg-border rounded h-3 w-28' />
            </div>
          ))
        ) : filteredJobs.length === 0 ? (
          <div className='py-12 text-center text-text-primary text-sm'>
            {scanIdParam
              ? `No ${selectedStatus} jobs found for scan ${scanIdParam} in ${selectedQueue}`
              : `No ${selectedStatus} jobs in ${selectedQueue}`}
          </div>
        ) : (
          filteredJobs.map((job) => {
            const isExpanded = expandedJobId === job.id;
            const progress =
              typeof job.progress === 'number' ? job.progress : 0;
            const rowKey = job.id ?? String(job.timestamp);
            return (
              <div
                key={rowKey}
                className='bg-background border border-border rounded-xl overflow-hidden'
              >
                {/* Card header — tap to expand */}
                <div
                  className='p-4 cursor-pointer hover:bg-background transition-colors'
                  onClick={() =>
                    setExpandedJobId(isExpanded ? null : (job.id ?? null))
                  }
                >
                  <div className='flex items-start justify-between gap-2 mb-2'>
                    <div className='flex items-center gap-2 min-w-0'>
                      {job.id ? (
                        <Link
                          to={adminPath(
                            `/queues/${selectedQueue}/jobs/${job.id}`,
                          )}
                          onClick={(e) => e.stopPropagation()}
                          className='font-mono text-xs text-text-primary hover:underline truncate'
                        >
                          {job.id}
                        </Link>
                      ) : (
                        <span className='font-mono text-xs text-text-primary'>
                          —
                        </span>
                      )}
                    </div>
                    <span className='text-xs text-text-primary flex-shrink-0'>
                      {isExpanded ? '▲' : '▼'}
                    </span>
                  </div>

                  <p className='text-xs text-text-primary mb-2 truncate'>
                    {extractUrl(job.data)}
                  </p>

                  {/* Progress bar */}
                  <div className='flex items-center gap-2 mb-3'>
                    <div className='flex-1 h-1.5 bg-border rounded-md overflow-hidden'>
                      <div
                        className='h-full bg-primary rounded-md transition-all'
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                    <span className='text-xs text-text-primary flex-shrink-0'>
                      {Math.round(progress)}%
                    </span>
                  </div>

                  <div className='flex items-center gap-3 text-xs text-text-primary'>
                    <span>
                      Scan:{' '}
                      <span className='font-mono'>
                        {extractScanId(job.data)}
                      </span>
                    </span>
                    <span>·</span>
                    <span>{job.attemptsMade} attempts</span>
                    <span>·</span>
                    <span>
                      {formatDuration(job.processedOn, job.finishedOn)}
                    </span>
                  </div>
                </div>

                {/* Expanded details */}
                {isExpanded && (
                  <div className='border-t border-border px-4 py-4 bg-background'>
                    <JobDetails
                      job={job}
                      queueName={selectedQueue}
                      onRetried={refresh}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Loading more spinner (mobile) */}
        {loadingMoreJobs && (
          <div className='flex justify-center py-4'>
            <span className='w-6 h-6 border-2 border-border border-t-primary rounded-full animate-spin' />
          </div>
        )}

        {/* Sentinel for mobile infinite scroll */}
        <div ref={mobileSentinelRef} />
      </div>

      {/* Desktop — Jobs table */}
      <div className='hidden md:block bg-background rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-primary border-b border-primary'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Job ID
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Scan ID
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider hidden md:table-cell'>
                  URL
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Progress
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Attempts
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Created
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Duration
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {jobsLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRowSkeleton key={i} />
                ))
              ) : filteredJobs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className='px-6 py-12 text-center text-text-primary'
                  >
                    {scanIdParam
                      ? `No ${selectedStatus} jobs found for scan ${scanIdParam} in ${selectedQueue}`
                      : `No ${selectedStatus} jobs in ${selectedQueue}`}
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => {
                  const isExpanded = expandedJobId === job.id;
                  const progress =
                    typeof job.progress === 'number' ? job.progress : 0;
                  const rowKey = job.id ?? String(job.timestamp);
                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        className='hover:bg-background transition-colors cursor-pointer'
                        onClick={() =>
                          setExpandedJobId(isExpanded ? null : (job.id ?? null))
                        }
                      >
                        {/* Job ID */}
                        <td className='px-6 py-4'>
                          {job.id ? (
                            <Link
                              to={adminPath(
                                `/queues/${selectedQueue}/jobs/${job.id}`,
                              )}
                              onClick={(e) => e.stopPropagation()}
                              className='font-mono text-xs text-text-primary hover:underline truncate max-w-[80px] inline-block'
                            >
                              {job.id}
                            </Link>
                          ) : (
                            <span className='font-mono text-xs text-text-primary'>
                              —
                            </span>
                          )}
                        </td>
                        {/* Scan ID */}
                        <td className='px-6 py-4 text-sm text-text-primary font-mono'>
                          {extractScanId(job.data)}
                        </td>
                        {/* URL (hidden on mobile) */}
                        <td className='px-6 py-4 text-sm text-text-primary hidden md:table-cell max-w-[200px]'>
                          <span
                            className='truncate block'
                            title={extractUrl(job.data)}
                          >
                            {extractUrl(job.data)}
                          </span>
                        </td>
                        {/* Progress bar */}
                        <td className='px-6 py-4'>
                          <div className='flex items-center gap-2'>
                            <div className='w-16 h-1.5 bg-border rounded-md overflow-hidden'>
                              <div
                                className='h-full bg-primary rounded-md transition-all'
                                style={{ width: `${Math.min(progress, 100)}%` }}
                              />
                            </div>
                            <span className='text-xs text-text-primary'>
                              {Math.round(progress)}%
                            </span>
                          </div>
                        </td>
                        {/* Attempts */}
                        <td className='px-6 py-4 text-sm text-text-primary'>
                          {job.attemptsMade}
                        </td>
                        {/* Created */}
                        <td className='px-6 py-4 text-xs text-text-primary font-mono whitespace-nowrap'>
                          {formatTime(job.timestamp)}
                        </td>
                        {/* Duration */}
                        <td className='px-6 py-4 text-xs text-text-primary font-mono'>
                          {formatDuration(job.processedOn, job.finishedOn)}
                        </td>
                      </tr>

                      {/* Expanded row */}
                      {isExpanded && (
                        <tr className='bg-background'>
                          <td colSpan={7} className='px-6 py-4'>
                            <JobDetails
                              job={job}
                              queueName={selectedQueue}
                              onRetried={refresh}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Desktop status footer */}
        <div className='hidden md:flex items-center justify-between px-6 py-3 border-t border-border'>
          <span className='text-sm text-text-primary'>
            {scanIdParam
              ? `Showing ${filteredJobs.length} of ${jobs.length} ${selectedStatus} jobs matching scan filter · ${selectedQueue}`
              : `Showing up to 50 ${selectedStatus} jobs · ${selectedQueue}`}
            {selectedQueueStats?.isPaused ? ' · ⏸ Queue paused' : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
