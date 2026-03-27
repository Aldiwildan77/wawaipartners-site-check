import { useCallback, useEffect, useRef, useState } from 'react';
import { IoDownloadOutline, IoRefreshCircleOutline } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

interface Submission {
  id: string;
  url: string;
  email: string;
  checks: string[];
  status: 'running' | 'completed' | 'failed';
  createdAt: string;
}

export function SubmissionsPage() {
  const navigate = useNavigate();

  // Mobile state (accumulated, infinite scroll)
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [mobileCursor, setMobileCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Desktop state (page-by-page)
  const [desktopSubmissions, setDesktopSubmissions] = useState<Submission[]>(
    [],
  );
  const [desktopNextCursor, setDesktopNextCursor] = useState<string | null>(
    null,
  );
  const [desktopCursors, setDesktopCursors] = useState<string[]>([]);
  const [desktopPage, setDesktopPage] = useState(1);
  const [desktopLoading, setDesktopLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState(false);
  const exportButtonRef = useRef<HTMLButtonElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const fetchSubmissions = useCallback(
    async (cursor?: string) => {
      if (!cursor) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      try {
        const url = new URL('/api/admin/submissions', window.location.origin);
        url.searchParams.set('limit', '20');
        if (cursor) url.searchParams.set('cursor', cursor);

        const response = await fetch(url.toString(), {
          credentials: 'include',
        });

        if (response.status === 401) {
          navigate(adminPath('/login'));
          return;
        }
        if (!response.ok) throw new Error('Failed to fetch submissions');

        const data = await response.json();
        if (!cursor) {
          // Initial load — populate both mobile and desktop
          setSubmissions(data.submissions);
          setMobileCursor(data.nextCursor);
          setDesktopSubmissions(data.submissions);
          setDesktopNextCursor(data.nextCursor);
          setDesktopCursors([]);
          setDesktopPage(1);
        } else {
          // Mobile load-more
          setSubmissions((prev) => [...prev, ...data.submissions]);
          setMobileCursor(data.nextCursor);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [navigate],
  );

  const fetchDesktopPage = async (cursor?: string) => {
    setDesktopLoading(true);
    try {
      const url = new URL('/api/admin/submissions', window.location.origin);
      url.searchParams.set('limit', '20');
      if (cursor) url.searchParams.set('cursor', cursor);

      const response = await fetch(url.toString(), { credentials: 'include' });
      if (response.status === 401) {
        navigate('/admin/login');
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch submissions');

      const data = await response.json();
      setDesktopSubmissions(data.submissions);
      setDesktopNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setDesktopLoading(false);
    }
  };

  const handleNextPage = async () => {
    if (!desktopNextCursor) return;
    const cursor = desktopNextCursor;
    await fetchDesktopPage(cursor);
    setDesktopCursors((prev) => [...prev, cursor]);
    setDesktopPage((p) => p + 1);
  };

  const handlePreviousPage = async () => {
    if (desktopPage <= 1) return;
    const newCursors = desktopCursors.slice(0, -1);
    const prevCursor = newCursors[newCursors.length - 1];
    await fetchDesktopPage(prevCursor);
    setDesktopCursors(newCursors);
    setDesktopPage((p) => p - 1);
  };

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && mobileCursor && !loadingMore && !loading) {
          fetchSubmissions(mobileCursor);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mobileCursor, loadingMore, loading, fetchSubmissions]);

  const handleExport = async () => {
    if (!startDate || !endDate) {
      alert('Please select both start and end dates');
      return;
    }
    try {
      setExporting(true);
      const url = new URL(
        '/api/admin/submissions/export',
        window.location.origin,
      );
      url.searchParams.set('startDate', startDate);
      url.searchParams.set('endDate', endDate);

      const response = await fetch(url.toString(), { credentials: 'include' });

      if (response.status === 401) {
        navigate('/admin/login');
        return;
      }
      if (!response.ok) throw new Error('Failed to export submissions');

      const data = await response.json();
      const csvContent = convertToCSV(data.submissions);
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `submissions_${startDate}_to_${endDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      setShowExportModal(false);
      setStartDate('');
      setEndDate('');
    } catch (err) {
      alert(
        err instanceof Error ? err.message : 'Failed to export submissions',
      );
    } finally {
      setExporting(false);
    }
  };

  const convertToCSV = (data: Submission[]) => {
    const headers = ['ID', 'URL', 'Email', 'Checks', 'Status', 'Created At'];
    const rows = data.map((submission) => [
      submission.id,
      submission.url,
      submission.email,
      submission.checks.join('; '),
      submission.status,
      submission.createdAt,
    ]);
    const csvRows = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      ),
    ];
    return csvRows.join('\n');
  };

  const getStatusBadge = (status: Submission['status']) => {
    const statusStyles = {
      running: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      completed:
        'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    };
    return (
      <span
        className={`px-2 py-1 rounded-md text-xs font-medium ${statusStyles[status]}`}
      >
        {status}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-3xl font-bold text-text-primary'>Submissions</h1>
          <p className='text-sm text-text-primary mt-1'>
            View and manage website submissions
          </p>
        </div>
        <div className='flex items-center gap-2 relative'>
          <button
            ref={exportButtonRef}
            onClick={() => setShowExportModal(!showExportModal)}
            className='px-4 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1 cursor-pointer hover:bg-accent hover:text-white'
          >
            <IoDownloadOutline className='w-4 h-4' />
          </button>
          <button
            onClick={() => fetchSubmissions()}
            className='px-4 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1 cursor-pointer hover:bg-accent hover:text-white'
          >
            <IoRefreshCircleOutline className='w-4 h-4' />
          </button>

          {/* Export Modal */}
          {showExportModal && (
            <>
              <div
                className='fixed inset-0 z-10'
                onClick={() => setShowExportModal(false)}
              />
              <div className='absolute top-12 right-0 z-20 bg-background border border-border rounded-lg shadow-lg p-4 w-80'>
                <h3 className='text-sm font-semibold text-text-primary mb-3'>
                  Export Submissions
                </h3>
                <div className='space-y-3'>
                  <div>
                    <label className='block text-xs text-text-primary mb-1'>
                      Start Date
                    </label>
                    <input
                      type='date'
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className='w-full px-3 py-2 bg-background border border-border rounded text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
                    />
                  </div>
                  <div>
                    <label className='block text-xs text-text-primary mb-1'>
                      End Date
                    </label>
                    <input
                      type='date'
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className='w-full px-3 py-2 bg-background border border-border rounded text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
                    />
                  </div>
                  <div className='flex gap-2 pt-2'>
                    <button
                      onClick={() => {
                        setShowExportModal(false);
                        setStartDate('');
                        setEndDate('');
                      }}
                      className='flex-1 px-3 py-2 text-sm text-text-primary border border-primary/40 text-text-primary rounded hover:bg-primary/10 transition-colors'
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleExport}
                      disabled={exporting || !startDate || !endDate}
                      className='flex-1 px-3 py-2 text-sm bg-primary text-white rounded hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                    >
                      {exporting ? 'Exporting...' : 'Export CSV'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Error */}
      {error && !loading && (
        <div className='p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg'>
          <p className='text-sm text-red-600 dark:text-red-400'>
            Error: {error}
          </p>
        </div>
      )}

      {/* Mobile — card list with infinite scroll */}
      <div className='md:hidden space-y-3'>
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-xl p-4 space-y-3'
            >
              <div className='flex items-center justify-between'>
                <div className='animate-pulse bg-border rounded h-4 w-48' />
                <div className='animate-pulse bg-border rounded-md h-5 w-20' />
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-32' />
              <div className='flex gap-2'>
                <div className='animate-pulse bg-border rounded h-5 w-20' />
                <div className='animate-pulse bg-border rounded h-5 w-20' />
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-40' />
            </div>
          ))
        ) : submissions.length === 0 ? (
          <div className='py-16 text-center text-text-primary'>
            No submissions found
          </div>
        ) : (
          submissions.map((submission) => (
            <div
              key={submission.id}
              onClick={() =>
                navigate(adminPath(`/submissions/${submission.id}`))
              }
              className='bg-background border border-border rounded-xl p-4 hover:border-primary hover:bg-background transition-all cursor-pointer'
            >
              <div className='flex items-start justify-between gap-3 mb-2'>
                <a
                  href={submission.url}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-text-primary hover:underline font-medium text-sm truncate'
                  onClick={(e) => e.stopPropagation()}
                >
                  {submission.url}
                </a>
                {getStatusBadge(submission.status)}
              </div>
              <p className='text-sm text-text-primary mb-2'>
                {submission.email}
              </p>
              <div className='flex flex-wrap gap-1 mb-3'>
                {submission.checks.map((check) => (
                  <span
                    key={check}
                    className='px-2 py-0.5 bg-primary-subtle text-text-primary rounded text-xs'
                  >
                    {check.replace('_', ' ')}
                  </span>
                ))}
              </div>
              <div className='flex items-center justify-between'>
                <span className='text-xs text-text-primary'>
                  {formatDate(submission.createdAt)}
                </span>
                <span className='text-text-primary text-sm'>→</span>
              </div>
            </div>
          ))
        )}

        {/* Loading more spinner */}
        {loadingMore && (
          <div className='flex justify-center py-4'>
            <span className='w-6 h-6 border-2 border-border border-t-primary rounded-full animate-spin' />
          </div>
        )}

        {/* Sentinel for infinite scroll (mobile only) */}
        <div ref={sentinelRef} />
      </div>

      {/* Desktop — table with pagination */}
      <div className='hidden md:block bg-background rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-primary border-b border-primary'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  URL
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Email
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Checks
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Status
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Created At
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {loading || desktopLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className='border-b border-border'>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-40' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-32' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded-md h-5 w-24' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded-md h-5 w-16' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-28' />
                    </td>
                  </tr>
                ))
              ) : desktopSubmissions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className='px-6 py-12 text-center text-text-primary'
                  >
                    No submissions found
                  </td>
                </tr>
              ) : (
                desktopSubmissions.map((submission) => (
                  <tr
                    key={submission.id}
                    onClick={() =>
                      navigate(adminPath(`/submissions/${submission.id}`))
                    }
                    className='hover:bg-background transition-colors cursor-pointer'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <a
                        href={submission.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-text-primary hover:underline'
                        onClick={(e) => e.stopPropagation()}
                      >
                        {submission.url}
                      </a>
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {submission.email}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <div className='flex flex-wrap gap-1'>
                        {submission.checks.map((check) => (
                          <span
                            key={check}
                            className='px-2 py-1 bg-primary-subtle text-text-primary rounded text-xs'
                          >
                            {check.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      {getStatusBadge(submission.status)}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {formatDate(submission.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Desktop pagination footer */}
        <div className='flex items-center justify-between px-6 py-3 border-t border-border'>
          <span className='text-sm text-text-primary'>
            Page {desktopPage} · Showing {desktopSubmissions.length} submissions
          </span>
          <div className='flex gap-2'>
            <button
              onClick={handlePreviousPage}
              disabled={desktopPage <= 1 || desktopLoading}
              className='px-3 py-1.5 text-sm border border-border rounded text-text-primary hover:bg-background transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
            >
              Previous
            </button>
            <button
              onClick={handleNextPage}
              disabled={!desktopNextCursor || desktopLoading}
              className='px-3 py-1.5 text-sm border border-border rounded text-text-primary hover:bg-background transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
