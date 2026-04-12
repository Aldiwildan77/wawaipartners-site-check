import { useEffect, useState } from 'react';
import { IoRefreshCircleOutline } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

interface AIUsageCredits {
  totalCredits: number;
  totalUsage: number;
  remaining: number;
}

interface AIUsageActivityItem {
  date: string;
  model: string;
  requests: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  costUsd: number;
}

interface AIUsageSummary {
  totalRequests: number;
  totalTokens: number;
  totalCostUsd: number;
}

interface AIUsageData {
  credits: AIUsageCredits;
  activity: AIUsageActivityItem[];
  summary: AIUsageSummary;
}

// Returns today's UTC date as YYYY-MM-DD
function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

// Adds `delta` days to a YYYY-MM-DD string
function shiftDate(d: string, delta: number): string {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export function AIUsagePage() {
  const navigate = useNavigate();
  const [data, setData] = useState<AIUsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(''); // '' = all 30 days

  // Boundaries: OpenRouter only includes completed UTC days
  const newestDate = shiftDate(todayUTC(), -1); // yesterday
  const oldestDate = shiftDate(todayUTC(), -30);

  const canGoPrev = date === '' ? false : date > oldestDate;
  const canGoNext = date !== '' && date < newestDate;

  const fetchUsage = async (filterDate?: string) => {
    try {
      setLoading(true);
      const url = new URL('/api/admin/ai-usage', window.location.origin);
      if (filterDate) url.searchParams.set('date', filterDate);

      const response = await fetch(url.toString(), {
        credentials: 'include',
      });

      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch AI usage data');
      }

      const result = await response.json();
      setData(result);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const goTo = (d: string) => {
    setDate(d);
    fetchUsage(d || undefined);
  };

  useEffect(() => {
    fetchUsage(undefined);
  }, []);

  const formatCost = (usd: number) => `$${usd.toFixed(4)}`;

  const formatTokens = (n: number) =>
    n >= 1_000_000
      ? `${(n / 1_000_000).toFixed(2)}M`
      : n >= 1_000
        ? `${(n / 1_000).toFixed(1)}K`
        : String(n);

  if (loading && !data) {
    return (
      <div className='space-y-6'>
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-2'>
            <div className='animate-pulse bg-border rounded h-8 w-32' />
            <div className='animate-pulse bg-border rounded h-4 w-48' />
          </div>
          <div className='animate-pulse bg-border rounded h-9 w-24' />
        </div>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-lg p-6 space-y-3'
            >
              <div className='animate-pulse bg-border rounded h-3 w-24' />
              <div className='animate-pulse bg-border rounded h-7 w-16' />
              <div className='animate-pulse bg-border rounded h-3 w-32' />
            </div>
          ))}
        </div>

        {/* Mobile skeleton */}
        <div className='md:hidden space-y-3'>
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-xl p-4 space-y-3'
            >
              <div className='flex items-center justify-between'>
                <div className='animate-pulse bg-border rounded h-3 w-20' />
                <div className='animate-pulse bg-border rounded h-5 w-32' />
              </div>
              <div className='flex gap-4'>
                <div className='animate-pulse bg-border rounded h-3 w-16' />
                <div className='animate-pulse bg-border rounded h-3 w-16' />
                <div className='animate-pulse bg-border rounded h-3 w-16' />
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-14' />
            </div>
          ))}
        </div>

        {/* Desktop skeleton */}
        <div className='hidden md:block bg-background rounded-lg border border-border overflow-hidden'>
          <div className='overflow-x-auto'>
            <table className='w-full'>
              <thead className='bg-primary border-b border-primary'>
                <tr>
                  {[
                    'Date',
                    'Model',
                    'Requests',
                    'Prompt Tokens',
                    'Completion Tokens',
                    'Cost',
                  ].map((h) => (
                    <th
                      key={h}
                      className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className='divide-y divide-border'>
                {Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {[20, 32, 16, 20, 20, 14].map((w, j) => (
                      <td key={j} className='px-6 py-4'>
                        <div
                          className={`animate-pulse bg-border rounded h-3 w-${w}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className='flex items-center justify-center h-64'>
        <div className='text-red-600 dark:text-red-400'>Error: {error}</div>
      </div>
    );
  }

  if (!data) return null;

  const { credits, activity, summary } = data;
  const creditsPercent =
    credits.totalCredits > 0
      ? ((credits.remaining / credits.totalCredits) * 100).toFixed(1)
      : '0';

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h1 className='font-display text-3xl font-bold text-text-primary'>
            AI Usage
          </h1>
          <p className='text-sm text-text-primary mt-1'>
            {date
              ? `Activity for ${date}`
              : 'OpenRouter usage stats · last 30 days'}
          </p>
        </div>

        {/* Paginator controls */}
        <div className='flex items-center gap-2 flex-wrap'>
          {/* Prev */}
          <button
            onClick={() =>
              goTo(shiftDate(date || shiftDate(todayUTC(), 0), -1))
            }
            disabled={!canGoPrev}
            className='flex items-center gap-1 px-3 py-2 text-sm rounded-lg border border-border bg-transparent text-text-primary hover:bg-background hover:text-text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed'
          >
            <svg
              className='w-4 h-4'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M15 19l-7-7 7-7'
              />
            </svg>
            <span className='hidden sm:inline'>Prev</span>
          </button>

          {/* Current label */}
          <span className='px-3 py-2 text-sm font-medium text-text-primary border border-border rounded-lg bg-background min-w-[100px] text-center'>
            {date || 'Last 30 days'}
          </span>

          {/* Next */}
          <button
            onClick={() => goTo(shiftDate(date || newestDate, 1))}
            disabled={!canGoNext}
            className='flex items-center gap-1 px-3 py-2 text-sm rounded-lg border border-border bg-transparent text-text-primary hover:bg-background hover:text-text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed'
          >
            <span className='hidden sm:inline'>Next</span>
            <svg
              className='w-4 h-4'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M9 5l7 7-7 7'
              />
            </svg>
          </button>

          {/* Jump to latest */}
          <button
            onClick={() => goTo(newestDate)}
            disabled={date === newestDate}
            className='px-3 py-2 text-sm rounded-lg border border-border bg-transparent text-text-primary hohover:bg-accent hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed'
          >
            Latest
          </button>

          {/* All 30 days */}
          {date && (
            <button
              onClick={() => goTo('')}
              className='px-3 py-2 text-sm rounded-lg border border-border bg-transparent text-text-primary hover:bg-accent hover:text-white transition-colors'
            >
              All
            </button>
          )}

          {/* Refresh */}
          <button
            onClick={() => fetchUsage(date || undefined)}
            className='px-3 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center cursor-pointer hover:bg-accent hover:text-white'
          >
            <IoRefreshCircleOutline className='w-4 h-4' />
          </button>
        </div>
      </div>

      {/* Inline error */}
      {error && (
        <div className='px-4 py-3 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800 text-sm text-red-600 dark:text-red-400'>
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
        <div className='bg-background border border-border rounded-lg p-6'>
          <p className='text-xs font-medium text-text-primary uppercase tracking-wider mb-2'>
            Credits Remaining
          </p>
          <p className='text-2xl font-bold text-text-primary'>
            {formatCost(credits.remaining)}
          </p>
          <p className='text-sm text-text-primary mt-1'>
            {creditsPercent}% of {formatCost(credits.totalCredits)}
          </p>
        </div>

        <div className='bg-background border border-border rounded-lg p-6'>
          <p className='text-xs font-medium text-text-primary uppercase tracking-wider mb-2'>
            Credits Used
          </p>
          <p className='text-2xl font-bold text-text-primary'>
            {formatCost(credits.totalUsage)}
          </p>
          <p className='text-sm text-text-primary mt-1'>total spend</p>
        </div>

        <div className='bg-background border border-border rounded-lg p-6'>
          <p className='text-xs font-medium text-text-primary uppercase tracking-wider mb-2'>
            Total Requests
          </p>
          <p className='text-2xl font-bold text-text-primary'>
            {summary.totalRequests.toLocaleString()}
          </p>
          <p className='text-sm text-text-primary mt-1'>
            {date ? date : 'last 30 days'}
          </p>
        </div>

        <div className='bg-background border border-border rounded-lg p-6'>
          <p className='text-xs font-medium text-text-primary uppercase tracking-wider mb-2'>
            Total Tokens
          </p>
          <p className='text-2xl font-bold text-text-primary'>
            {formatTokens(summary.totalTokens)}
          </p>
          <p className='text-sm text-text-primary mt-1'>prompt + completion</p>
        </div>
      </div>

      {/* Mobile — activity cards */}
      <div className='md:hidden space-y-3'>
        {activity.length === 0 ? (
          <div className='py-12 text-center text-text-primary text-sm'>
            No activity data found
          </div>
        ) : (
          activity.map((item, idx) => (
            <div
              key={`${item.date}-${item.model}-${idx}`}
              className='bg-background border border-border rounded-xl p-4 space-y-3'
            >
              <div className='flex items-start justify-between gap-2'>
                <span className='text-xs font-mono text-text-primary'>
                  {item.date}
                </span>
                <span className='px-2 py-1 bg-primary-subtle text-text-primary rounded text-xs font-mono truncate max-w-[60%] text-right'>
                  {item.model}
                </span>
              </div>
              <div className='grid grid-cols-3 gap-2 text-center'>
                <div>
                  <p className='text-xs text-text-primary mb-0.5'>Requests</p>
                  <p className='text-sm font-semibold text-text-primary'>
                    {item.requests.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className='text-xs text-text-primary mb-0.5'>Prompt</p>
                  <p className='text-sm font-semibold text-text-primary'>
                    {formatTokens(item.promptTokens)}
                  </p>
                </div>
                <div>
                  <p className='text-xs text-text-primary mb-0.5'>Completion</p>
                  <p className='text-sm font-semibold text-text-primary'>
                    {formatTokens(item.completionTokens)}
                  </p>
                </div>
              </div>
              <div className='flex items-center justify-between pt-1 border-t border-border'>
                <span className='text-xs text-text-primary'>Cost</span>
                <span className='text-sm font-mono font-medium text-text-primary'>
                  {formatCost(item.costUsd)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop — Activity Table */}
      <div className='hidden md:block bg-background rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-primary border-b border-primary'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Date
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Model
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Total Requests
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Prompt Tokens
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Completion Tokens
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Cost
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {activity.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className='px-6 py-12 text-center text-text-primary'
                  >
                    No activity data found
                  </td>
                </tr>
              ) : (
                activity.map((item, idx) => (
                  <tr
                    key={`${item.date}-${item.model}-${idx}`}
                    className='hover:bg-background transition-colors'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary font-mono'>
                      {item.date}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <span className='px-2 py-1 bg-primary-subtle text-text-primary rounded text-xs font-mono'>
                        {item.model}
                      </span>
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {item.requests.toLocaleString()}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {formatTokens(item.promptTokens)}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {formatTokens(item.completionTokens)}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary font-mono'>
                      {formatCost(item.costUsd)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className='text-sm text-text-primary'>
        {activity.length > 0
          ? `Showing ${activity.length} record${activity.length !== 1 ? 's' : ''} • Total cost: ${formatCost(summary.totalCostUsd)}`
          : 'Per-model activity data is not available for this API key tier. Credit balance shown above is sourced from /api/v1/credits.'}
      </div>
    </div>
  );
}
