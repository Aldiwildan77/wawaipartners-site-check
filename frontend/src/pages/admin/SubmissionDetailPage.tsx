import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb } from '../../components/admin/Breadcrumb';
import { ResultsView } from '../../components/results';
import { PdfReportModal } from '../../components/results/PdfReportModal';
import { adminPath } from '../../config/domains';
import type { CrawlResult } from '../../lib/api';

interface SubmissionMeta {
  serial: string;
  url: string;
  email: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  completedAt: string;
  checks: string[];
  shareVisibility: 'private' | 'unlisted' | 'public';
}

// ─── Share Modal ──────────────────────────────────────────────────────────────

const VISIBILITY_OPTIONS = [
  {
    value: 'private' as const,
    label: 'Private',
    desc: 'Only accessible to admins',
    icon: (
      <svg
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <rect x='3' y='11' width='18' height='11' rx='2' ry='2' />
        <path d='M7 11V7a5 5 0 0 1 10 0v4' />
      </svg>
    ),
  },
  {
    value: 'unlisted' as const,
    label: 'Unlisted',
    desc: 'Anyone with the link can view — not indexed',
    icon: (
      <svg
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
        <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
      </svg>
    ),
  },
  {
    value: 'public' as const,
    label: 'Public',
    desc: 'Publicly accessible and indexed by search engines',
    icon: (
      <svg
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <circle cx='12' cy='12' r='10' />
        <line x1='2' y1='12' x2='22' y2='12' />
        <path d='M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' />
      </svg>
    ),
  },
] as const;

interface ShareModalProps {
  id: string;
  visibility: 'private' | 'unlisted' | 'public';
  onVisibilityChange: (v: 'private' | 'unlisted' | 'public') => Promise<void>;
  onClose: () => void;
}

function ShareModal({
  id,
  visibility,
  onVisibilityChange,
  onClose,
}: ShareModalProps) {
  const [current, setCurrent] = useState(visibility);
  const [saving, setSaving] = useState(false);
  const [copyDone, setCopyDone] = useState(false);
  const shareUrl = `${window.location.origin}/share/${id}`;

  const handleSelect = async (v: 'private' | 'unlisted' | 'public') => {
    if (v === current || saving) return;
    setSaving(true);
    await onVisibilityChange(v);
    setCurrent(v);
    setSaving(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopyDone(true);
      setTimeout(() => setCopyDone(false), 2000);
    });
  };

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center p-4'>
      <div
        className='absolute inset-0 bg-black/50 backdrop-blur-sm'
        onClick={onClose}
      />
      <div className='relative w-full max-w-sm bg-background border border-border rounded-2xl shadow-2xl overflow-hidden'>
        {/* Header */}
        <div className='flex items-center justify-between px-5 py-4 border-b border-border'>
          <h2 className='text-sm font-semibold text-text-primary'>
            Share Report
          </h2>
          <button
            onClick={onClose}
            className='text-text-primary hover:text-text-primary transition-colors'
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <line x1='18' y1='6' x2='6' y2='18' />
              <line x1='6' y1='6' x2='18' y2='18' />
            </svg>
          </button>
        </div>

        {/* Visibility options */}
        <div className='p-4 space-y-2'>
          {VISIBILITY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              disabled={saving}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors text-left ${
                current === opt.value
                  ? 'border-primary bg-primary-subtle text-text-primary'
                  : 'border-border bg-background text-text-primary hover:bg-border/50 hover:text-text-primary'
              } disabled:opacity-60`}
            >
              <span
                className={
                  current === opt.value
                    ? 'text-text-primary'
                    : 'text-text-primary'
                }
              >
                {opt.icon}
              </span>
              <div className='min-w-0 flex-1'>
                <p className='text-sm font-medium'>{opt.label}</p>
                <p className='text-xs opacity-70 mt-0.5'>{opt.desc}</p>
              </div>
              {current === opt.value && (
                <svg
                  width='14'
                  height='14'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2.5'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  className='text-text-primary shrink-0'
                >
                  <polyline points='20 6 9 17 4 12' />
                </svg>
              )}
            </button>
          ))}
        </div>

        {/* Copy link */}
        {(current === 'unlisted' || current === 'public') && (
          <div className='px-4 pb-4'>
            <div className='flex items-center gap-2 p-2 bg-background border border-border rounded-xl'>
              <span className='flex-1 text-xs text-text-primary font-mono truncate px-1'>
                {shareUrl}
              </span>
              <button
                onClick={handleCopy}
                className='flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary-hover transition-colors shrink-0'
              >
                {copyDone ? (
                  <>
                    <svg
                      width='12'
                      height='12'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2.5'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    >
                      <polyline points='20 6 9 17 4 12' />
                    </svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg
                      width='12'
                      height='12'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    >
                      <rect x='9' y='9' width='13' height='13' rx='2' ry='2' />
                      <path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' />
                    </svg>
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Resend Modal ─────────────────────────────────────────────────────────────

interface ResendModalProps {
  id: string;
  defaultEmail: string;
  onClose: () => void;
}

function ResendModal({ id, defaultEmail, onClose }: ResendModalProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleSend = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/submissions/${id}/resend-email`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setDone(true);
        timerRef.current = setTimeout(onClose, 2000);
      } else {
        setError(data.message || 'Something went wrong');
      }
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center p-4'>
      <div
        className='absolute inset-0 bg-black/50 backdrop-blur-sm'
        onClick={onClose}
      />
      <div className='relative w-full max-w-sm bg-background border border-border rounded-2xl shadow-2xl overflow-hidden'>
        {/* Header */}
        <div className='flex items-center justify-between px-5 py-4 border-b border-border'>
          <h2 className='text-sm font-semibold text-text-primary'>
            Resend Results Email
          </h2>
          <button
            onClick={onClose}
            className='text-text-primary hover:text-text-primary transition-colors'
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <line x1='18' y1='6' x2='6' y2='18' />
              <line x1='6' y1='6' x2='18' y2='18' />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className='p-5'>
          {done ? (
            <div className='flex flex-col items-center gap-3 py-4'>
              <div className='w-10 h-10 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center'>
                <svg
                  width='18'
                  height='18'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2.5'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  className='text-green-600 dark:text-green-400'
                >
                  <polyline points='20 6 9 17 4 12' />
                </svg>
              </div>
              <p className='text-sm font-medium text-text-primary'>
                Email queued!
              </p>
              <p className='text-xs text-text-primary'>
                Closing automatically…
              </p>
            </div>
          ) : (
            <div className='space-y-4'>
              <div className='space-y-1.5'>
                <label className='text-xs font-medium text-text-primary'>
                  Send to
                </label>
                <input
                  type='email'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder='email@example.com'
                  className='w-full px-3 py-2 text-sm border border-border rounded-xl bg-background text-text-primary placeholder:text-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/30'
                />
              </div>

              {error && (
                <p className='text-xs text-red-600 dark:text-red-400'>
                  {error}
                </p>
              )}

              <div className='flex items-center gap-2'>
                <button
                  onClick={handleSend}
                  disabled={loading}
                  className='flex-1 py-2 text-sm font-medium bg-primary text-white rounded-xl hover:bg-primary-hover transition-colors disabled:opacity-60'
                >
                  {loading ? 'Sending…' : 'Send'}
                </button>
                <button
                  onClick={onClose}
                  className='flex-1 py-2 text-sm font-medium border border-border text-text-primary rounded-xl hover:bg-border/50 transition-colors'
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function SubmissionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [meta, setMeta] = useState<SubmissionMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [result, setResult] = useState<CrawlResult | null>(null);
  const [resultLoading, setResultLoading] = useState(true);

  const [showPdf, setShowPdf] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showResend, setShowResend] = useState(false);

  const [visibility, setVisibility] = useState<
    'private' | 'unlisted' | 'public'
  >('private');

  const fetchMeta = useCallback(async () => {
    if (!id) return;
    try {
      setMetaLoading(true);
      const response = await fetch(`/api/admin/submissions/${id}`, {
        credentials: 'include',
      });
      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch submission details');
      const data: SubmissionMeta = await response.json();
      setMeta(data);
      setVisibility(data.shareVisibility ?? 'private');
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
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) return;
      const data: { result: CrawlResult | null } = await response.json();
      setResult(data.result);
    } catch {
      /* non-fatal */
    } finally {
      setResultLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchMeta();
    fetchResult();
  }, [fetchMeta, fetchResult]);

  const handleVisibilityChange = async (
    v: 'private' | 'unlisted' | 'public',
  ) => {
    if (!id) return;
    await fetch(`/api/admin/submissions/${id}/visibility`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility: v }),
    });
    setVisibility(v);
  };

  const getStatusBadge = (status: SubmissionMeta['status']) => {
    const styles = {
      pending:
        'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      running: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      completed:
        'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    };
    return (
      <span
        className={`px-3 py-1 rounded-md text-sm font-medium ${styles[status]}`}
      >
        {status}
      </span>
    );
  };

  // Admin toolbar buttons — injected into ResultsView row 2
  const adminToolbar = meta ? (
    <>
      <button
        onClick={() => setShowShare(true)}
        title='Share settings'
        className='flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-border/50 text-text-primary hover:text-text-primary transition-colors text-xs font-medium'
      >
        <svg
          width='13'
          height='13'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <circle cx='18' cy='5' r='3' />
          <circle cx='6' cy='12' r='3' />
          <circle cx='18' cy='19' r='3' />
          <line x1='8.59' y1='13.51' x2='15.42' y2='17.49' />
          <line x1='15.41' y1='6.51' x2='8.59' y2='10.49' />
        </svg>
        Share
      </button>

      {meta.status === 'completed' && (
        <button
          onClick={() => setShowResend(true)}
          title='Resend results email'
          className='flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-border/50 text-text-primary hover:text-text-primary transition-colors text-xs font-medium'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
          >
            <path d='M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z' />
            <polyline points='22,6 12,13 2,6' />
          </svg>
          Resend
        </button>
      )}
    </>
  ) : null;

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (metaLoading) {
    return (
      <div className='space-y-6'>
        <div className='animate-pulse bg-border rounded h-4 w-48' />
        <div className='bg-background rounded-lg border border-border p-6 space-y-4'>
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
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className='animate-pulse bg-border rounded-lg h-7 w-24'
                  />
                ))}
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
        <Breadcrumb
          crumbs={[
            { label: 'Submissions', href: adminPath('/') },
            { label: 'Submission Details' },
          ]}
        />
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
      <Breadcrumb
        crumbs={[
          { label: 'Submissions', href: adminPath('/') },
          { label: meta.serial, mono: true, truncate: true },
        ]}
      />

      {/* Header card */}
      <div className='bg-background rounded-lg border border-border p-6'>
        <div className='flex items-start justify-between mb-4'>
          <div className='flex-1'>
            <h1 className='text-3xl font-bold text-text-primary mb-2'>
              Submission Details
            </h1>
            <a
              href={meta.url}
              target='_blank'
              rel='noopener noreferrer'
              className='text-lg text-text-primary hover:underline'
            >
              {meta.url}
            </a>
          </div>
          {getStatusBadge(meta.status)}
        </div>

        <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-6'>
          <div>
            <p className='text-sm text-text-primary mb-1'>Email</p>
            <p className='text-text-primary font-medium'>{meta.email}</p>
          </div>
          <div>
            <p className='text-sm text-text-primary mb-1'>Completed At</p>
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
            <p className='text-sm text-text-primary mb-2'>Checks Performed</p>
            <div className='flex flex-wrap gap-2'>
              {meta.checks.map((check) => (
                <span
                  key={check}
                  className='px-3 py-1 bg-primary-subtle text-text-primary rounded-lg text-sm font-medium'
                >
                  {check.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* AI Token Metrics */}
      {!resultLoading && result?.aiMetrics && (
        <div className='bg-background rounded-lg border border-border p-6'>
          <h2 className='text-base font-semibold text-text-primary mb-4'>
            AI Token Usage
          </h2>
          <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
            <div className='bg-background rounded-lg border border-border px-4 py-3'>
              <p className='text-xs text-text-primary uppercase tracking-wide mb-1'>
                Total Prompt
              </p>
              <p className='text-xl font-bold text-text-primary'>
                {result.aiMetrics.totalPromptTokens.toLocaleString()}
              </p>
            </div>
            <div className='bg-background rounded-lg border border-border px-4 py-3'>
              <p className='text-xs text-text-primary uppercase tracking-wide mb-1'>
                Total Completion
              </p>
              <p className='text-xl font-bold text-text-primary'>
                {result.aiMetrics.totalCompletionTokens.toLocaleString()}
              </p>
            </div>
            <div className='bg-background rounded-lg border border-border px-4 py-3'>
              <p className='text-xs text-text-primary uppercase tracking-wide mb-1'>
                Total Tokens
              </p>
              <p className='text-xl font-bold text-text-primary'>
                {result.aiMetrics.totalTokens.toLocaleString()}
              </p>
            </div>
            <div className='bg-background rounded-lg border border-border px-4 py-3'>
              <p className='text-xs text-text-primary uppercase tracking-wide mb-1'>
                Checks with AI
              </p>
              <p className='text-xl font-bold text-text-primary'>
                {
                  [
                    result.aiMetrics.contentChecker,
                    result.aiMetrics.uiAdvice,
                  ].filter(Boolean).length
                }
              </p>
            </div>
          </div>

          {(result.aiMetrics.contentChecker || result.aiMetrics.uiAdvice) && (
            <div className='mt-4 space-y-2'>
              {result.aiMetrics.contentChecker && (
                <div className='flex flex-wrap items-center gap-x-6 gap-y-1 text-sm border-t border-border pt-3'>
                  <span className='font-medium text-text-primary w-36 shrink-0'>
                    Content Checker
                  </span>
                  <span className='text-text-primary'>
                    Model:{' '}
                    <span className='text-text-primary font-mono text-xs'>
                      {result.aiMetrics.contentChecker.model}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Prompt:{' '}
                    <span className='text-text-primary'>
                      {result.aiMetrics.contentChecker.promptTokens.toLocaleString()}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Completion:{' '}
                    <span className='text-text-primary'>
                      {result.aiMetrics.contentChecker.completionTokens.toLocaleString()}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Total:{' '}
                    <span className='text-text-primary font-semibold'>
                      {result.aiMetrics.contentChecker.totalTokens.toLocaleString()}
                    </span>
                  </span>
                </div>
              )}
              {result.aiMetrics.uiAdvice && (
                <div className='flex flex-wrap items-center gap-x-6 gap-y-1 text-sm border-t border-border pt-3'>
                  <span className='font-medium text-text-primary w-36 shrink-0'>
                    UI/UX Advice
                  </span>
                  <span className='text-text-primary'>
                    Model:{' '}
                    <span className='text-text-primary font-mono text-xs'>
                      {result.aiMetrics.uiAdvice.model}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Prompt:{' '}
                    <span className='text-text-primary'>
                      {result.aiMetrics.uiAdvice.promptTokens.toLocaleString()}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Completion:{' '}
                    <span className='text-text-primary'>
                      {result.aiMetrics.uiAdvice.completionTokens.toLocaleString()}
                    </span>
                  </span>
                  <span className='text-text-primary'>
                    Total:{' '}
                    <span className='text-text-primary font-semibold'>
                      {result.aiMetrics.uiAdvice.totalTokens.toLocaleString()}
                    </span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {resultLoading ? (
        <div className='bg-background rounded-lg border border-border p-12'>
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
                onQueue={() =>
                  navigate(
                    adminPath(`/queues?queue=sitecheck-crawl&scanId=${id}`),
                  )
                }
                toolbarSlot={adminToolbar}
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
            <div className='bg-background rounded-lg border border-border p-8 flex items-start gap-4'>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className='text-text-primary shrink-0 mt-0.5'
              >
                <circle cx='12' cy='12' r='10' />
                <line x1='12' y1='8' x2='12' y2='12' />
                <line x1='12' y1='16' x2='12.01' y2='16' />
              </svg>
              <div>
                <p className='text-sm font-medium text-text-primary'>
                  Raw result data has been cleaned up
                </p>
                <p className='text-sm text-text-primary mt-1'>
                  Scans older than 3 days are automatically purged to free
                  storage. The results were emailed to the user at the time of
                  completion.
                </p>
              </div>
            </div>
          )}

          {meta.status !== 'completed' && (
            <div className='bg-background rounded-lg border border-border p-12 text-center space-y-4'>
              <p className='text-text-primary'>
                {meta.status === 'running'
                  ? 'Scan is still in progress...'
                  : meta.status === 'pending'
                    ? 'Scan is queued and will start shortly...'
                    : 'The scan ran into an issue — this can happen when the worker restarts. Refresh to check if it recovered, or ask the user to try again.'}
              </p>
              <div className='flex items-center justify-center gap-3'>
                {meta.status === 'failed' && (
                  <button
                    onClick={() => {
                      fetchMeta();
                      fetchResult();
                    }}
                    className='text-sm text-text-primary hover:underline'
                  >
                    Refresh
                  </button>
                )}
                <Link
                  to={adminPath(`/queues?queue=sitecheck-crawl&scanId=${id}`)}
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

      {/* Modals */}
      {showShare && id && (
        <ShareModal
          id={id}
          visibility={visibility}
          onVisibilityChange={handleVisibilityChange}
          onClose={() => setShowShare(false)}
        />
      )}
      {showResend && id && (
        <ResendModal
          id={id}
          defaultEmail={meta.email}
          onClose={() => setShowResend(false)}
        />
      )}
    </div>
  );
}
