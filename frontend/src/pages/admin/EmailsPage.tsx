import { useEffect, useRef, useState } from 'react';
import { IoRefreshCircleOutline, IoDownloadOutline } from 'react-icons/io5';
import { useNavigate, useSearchParams } from 'react-router-dom';

interface EmailItem {
  email: string;
  count: number;
  lastSubmitted: string;
}

export function EmailsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursors, setCursors] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showExportModal, setShowExportModal] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exporting, setExporting] = useState(false);
  const exportButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Read cursor from URL query params
    const cursorFromUrl = searchParams.get('cursor');
    const pageFromUrl = searchParams.get('page');

    if (cursorFromUrl || pageFromUrl) {
      // If URL has cursor/page, fetch with that cursor
      const page = pageFromUrl ? parseInt(pageFromUrl, 10) : 1;
      setCurrentPage(page);
      fetchEmails(cursorFromUrl || undefined, true);
    } else {
      // Otherwise fetch first page
      fetchEmails();
    }
  }, [navigate, searchParams]);

  const fetchEmails = async (cursor?: string, isNext: boolean = true) => {
    try {
      setLoading(true);
      const url = new URL('/api/admin/emails', window.location.origin);
      url.searchParams.set('limit', '10');
      if (cursor) {
        url.searchParams.set('cursor', cursor);
      }

      const response = await fetch(url.toString(), {
        credentials: 'include',
      });

      if (response.status === 401) {
        navigate('/admin/login');
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch emails');
      }

      const data = await response.json();
      setEmails(data.emails);
      setNextCursor(data.nextCursor);
      setError(null);

      // Update page tracking
      if (isNext && cursor) {
        setCursors([...cursors, cursor]);
        setCurrentPage(currentPage + 1);
      } else if (!cursor) {
        // Reset to first page
        setCursors([]);
        setCurrentPage(1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleNextPage = () => {
    if (nextCursor) {
      const newPage = currentPage + 1;
      setSearchParams({ cursor: nextCursor, page: newPage.toString() });
      fetchEmails(nextCursor, true);
    }
  };

  const handlePreviousPage = () => {
    if (cursors.length > 0) {
      const newCursors = [...cursors];
      newCursors.pop(); // Remove last cursor
      const previousCursor = newCursors[newCursors.length - 1];

      setCursors(newCursors);
      const newPage = currentPage - 1;
      setCurrentPage(newPage);

      if (previousCursor) {
        setSearchParams({ cursor: previousCursor, page: newPage.toString() });
      } else {
        setSearchParams({ page: newPage.toString() });
      }

      fetchEmails(previousCursor, false);
    } else {
      // Go back to first page
      setSearchParams({});
      fetchEmails(undefined, false);
    }
  };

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

      const response = await fetch(url.toString(), {
        credentials: 'include',
      });

      if (response.status === 401) {
        navigate('/admin/login');
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to export emails');
      }

      const data = await response.json();

      // Convert to CSV
      const csvContent = convertToCSV(data.emails);

      // Download file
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
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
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

  if (error && !loading) {
    return (
      <div className='flex items-center justify-center h-64'>
        <div className='text-red-600 dark:text-red-400'>Error: {error}</div>
      </div>
    );
  }

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-3xl font-bold text-text-primary'>Email List</h1>
          <p className='text-sm text-text-secondary mt-1'>
            Unique emails from all submissions
          </p>
        </div>
        <div className='flex items-center gap-2 relative'>
          <button
            ref={exportButtonRef}
            onClick={() => setShowExportModal(!showExportModal)}
            className='px-4 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1 cursor-pointer hover:bg-background'
          >
            <IoDownloadOutline className='w-4 h-4' />
          </button>
          <button
            onClick={() => fetchEmails(undefined, false)}
            className='px-4 py-2 text-text-primary rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1 cursor-pointer hover:bg-background'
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
              <div className='absolute top-12 right-0 z-20 bg-surface border border-border rounded-lg shadow-lg p-4 w-80'>
                <h3 className='text-sm font-semibold text-text-primary mb-3'>
                  Export Emails
                </h3>
                <div className='space-y-3'>
                  <div>
                    <label className='block text-xs text-text-secondary mb-1'>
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
                    <label className='block text-xs text-text-secondary mb-1'>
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
                      className='flex-1 px-3 py-2 text-sm text-text-secondary border border-border rounded hover:bg-background transition-colors'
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

      {/* Stats Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        <div className='bg-surface rounded-lg border border-border p-4'>
          <p className='text-sm text-text-secondary mb-1'>
            Total Unique Emails
          </p>
          {loading
            ? <div className='animate-pulse bg-border rounded h-7 w-16 mt-1' />
            : <p className='text-2xl font-bold text-text-primary'>{emails.length}</p>
          }
        </div>
        <div className='bg-surface rounded-lg border border-border p-4'>
          <p className='text-sm text-text-secondary mb-1'>Total Submissions</p>
          {loading
            ? <div className='animate-pulse bg-border rounded h-7 w-16 mt-1' />
            : <p className='text-2xl font-bold text-text-primary'>
                {emails.reduce((sum, item) => sum + item.count, 0)}
              </p>
          }
        </div>
      </div>

      {/* Email Table */}
      <div className='bg-surface rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-background border-b border-border'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Email Address
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Submissions
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Last Submitted
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className='border-b border-border'>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-40' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded-full h-5 w-20' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-28' /></td>
                  </tr>
                ))
              ) : emails.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className='px-6 py-12 text-center text-text-secondary'
                  >
                    No emails found
                  </td>
                </tr>
              ) : (
                emails.map((item) => (
                  <tr
                    key={item.email}
                    className='hover:bg-background transition-colors'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <span className='font-medium'>{item.email}</span>
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-subtle text-primary'>
                        {item.count}{' '}
                        {item.count === 1 ? 'submission' : 'submissions'}
                      </span>
                    </td>
                    <td className='px-6 py-4 text-sm text-text-secondary'>
                      {formatDate(item.lastSubmitted)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <div className='flex items-center justify-between'>
        <div className='text-sm text-text-secondary'>
          Page {currentPage} • Showing {emails.length} email{emails.length === 1 ? '' : 's'}
        </div>
        <div className='flex gap-2'>
          <button
            onClick={handlePreviousPage}
            disabled={currentPage === 1}
            className='px-4 py-2 bg-surface text-text-primary border border-border rounded-lg hover:bg-background transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
          >
            ← Previous
          </button>
          <button
            onClick={handleNextPage}
            disabled={!nextCursor}
            className='px-4 py-2 bg-surface text-text-primary border border-border rounded-lg hover:bg-background transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
