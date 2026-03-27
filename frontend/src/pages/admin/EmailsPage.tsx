import { useCallback, useEffect, useRef, useState } from 'react';
import { IoDownloadOutline, IoRefreshCircleOutline } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

interface EmailItem {
  email: string;
  count: number;
  lastSubmitted: string;
}

export function EmailsPage() {
  const navigate = useNavigate();

  // Mobile state (accumulated, infinite scroll)
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [mobileCursor, setMobileCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Desktop state (page-by-page)
  const [desktopEmails, setDesktopEmails] = useState<EmailItem[]>([]);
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

  const fetchEmails = useCallback(
    async (cursor?: string) => {
      if (!cursor) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      try {
        const url = new URL('/api/admin/emails', window.location.origin);
        url.searchParams.set('limit', '20');
        if (cursor) url.searchParams.set('cursor', cursor);

        const response = await fetch(url.toString(), {
          credentials: 'include',
        });

        if (response.status === 401) {
          navigate(adminPath('/login'));
          return;
        }
        if (!response.ok) throw new Error('Failed to fetch emails');

        const data = await response.json();
        if (!cursor) {
          // Initial load — populate both mobile and desktop
          setEmails(data.emails);
          setMobileCursor(data.nextCursor);
          setDesktopEmails(data.emails);
          setDesktopNextCursor(data.nextCursor);
          setDesktopCursors([]);
          setDesktopPage(1);
        } else {
          // Mobile load-more
          setEmails((prev) => [...prev, ...data.emails]);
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
      const url = new URL('/api/admin/emails', window.location.origin);
      url.searchParams.set('limit', '20');
      if (cursor) url.searchParams.set('cursor', cursor);

      const response = await fetch(url.toString(), { credentials: 'include' });
      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch emails');

      const data = await response.json();
      setDesktopEmails(data.emails);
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
    fetchEmails();
  }, [fetchEmails]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && mobileCursor && !loadingMore && !loading) {
          fetchEmails(mobileCursor);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mobileCursor, loadingMore, loading, fetchEmails]);

  const handleExport = async () => {
    if (!startDate || !endDate) {
      alert('Please select both start and end dates');
      return;
    }
    try {
      setExporting(true);
      const url = new URL('/api/admin/emails/export', window.location.origin);
      url.searchParams.set('startDate', startDate);
      url.searchParams.set('endDate', endDate);

      const response = await fetch(url.toString(), { credentials: 'include' });

      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) throw new Error('Failed to export emails');

      const data = await response.json();
      const csvContent = convertToCSV(data.emails);
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `emails_${startDate}_to_${endDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      setShowExportModal(false);
      setStartDate('');
      setEndDate('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to export emails');
    } finally {
      setExporting(false);
    }
  };

  const convertToCSV = (data: EmailItem[]) => {
    const headers = ['Email', 'Submission Count', 'Last Submitted'];
    const rows = data.map((item) => [
      item.email,
      item.count.toString(),
      item.lastSubmitted,
    ]);
    const csvRows = [
      headers.join(','),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      ),
    ];
    return csvRows.join('\n');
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
          <h1 className='text-3xl font-bold text-text-primary'>Email List</h1>
          <p className='text-sm text-text-primary mt-1'>
            Unique emails from all submissions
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
            onClick={() => fetchEmails()}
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
                  Export Emails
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

      {/* Stats Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        <div className='bg-background rounded-lg border border-border p-4'>
          <p className='text-sm text-text-primary mb-1'>Total Unique Emails</p>
          {loading ? (
            <div className='animate-pulse bg-border rounded h-7 w-16 mt-1' />
          ) : (
            <p className='text-2xl font-bold text-text-primary'>
              {emails.length}
            </p>
          )}
        </div>
        <div className='bg-background rounded-lg border border-border p-4'>
          <p className='text-sm text-text-primary mb-1'>Total Submissions</p>
          {loading ? (
            <div className='animate-pulse bg-border rounded h-7 w-16 mt-1' />
          ) : (
            <p className='text-2xl font-bold text-text-primary'>
              {emails.reduce((sum, item) => sum + item.count, 0)}
            </p>
          )}
        </div>
      </div>

      {/* Mobile — card list with infinite scroll */}
      <div className='md:hidden space-y-3'>
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-xl p-4 space-y-2'
            >
              <div className='flex items-center justify-between'>
                <div className='animate-pulse bg-border rounded h-4 w-48' />
                <div className='animate-pulse bg-border rounded-md h-5 w-24' />
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-40' />
            </div>
          ))
        ) : emails.length === 0 ? (
          <div className='py-16 text-center text-text-primary'>
            No emails found
          </div>
        ) : (
          emails.map((item) => (
            <div
              key={item.email}
              className='bg-background border border-border rounded-xl p-4 hover:bg-background transition-colors'
            >
              <div className='flex items-center justify-between gap-3'>
                <span className='font-medium text-sm text-text-primary'>
                  {item.email}
                </span>
                <span className='shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-primary-subtle text-text-primary'>
                  {item.count} {item.count === 1 ? 'submission' : 'submissions'}
                </span>
              </div>
              <p className='text-xs text-text-primary mt-1'>
                Last submitted: {formatDate(item.lastSubmitted)}
              </p>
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
                  Email Address
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Submissions
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Last Submitted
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
                      <div className='animate-pulse bg-border rounded-md h-5 w-20' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-28' />
                    </td>
                  </tr>
                ))
              ) : desktopEmails.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className='px-6 py-12 text-center text-text-primary'
                  >
                    No emails found
                  </td>
                </tr>
              ) : (
                desktopEmails.map((item) => (
                  <tr
                    key={item.email}
                    className='hover:bg-background transition-colors'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <span className='font-medium'>{item.email}</span>
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      <span className='inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-primary-subtle text-text-primary'>
                        {item.count}{' '}
                        {item.count === 1 ? 'submission' : 'submissions'}
                      </span>
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {formatDate(item.lastSubmitted)}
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
            Page {desktopPage} · Showing {desktopEmails.length} emails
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
