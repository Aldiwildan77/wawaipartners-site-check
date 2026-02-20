import { useEffect, useRef, useState } from 'react';
import { IoRefreshCircleOutline, IoDownloadOutline } from 'react-icons/io5';
import { useNavigate, useSearchParams } from 'react-router-dom';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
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
      fetchSubmissions(cursorFromUrl || undefined, true);
    } else {
      // Otherwise fetch first page
      fetchSubmissions();
    }
  }, [navigate, searchParams]);

  const fetchSubmissions = async (cursor?: string, isNext: boolean = true) => {
    try {
      setLoading(true);
      const url = new URL('/api/admin/submissions', window.location.origin);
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
        throw new Error('Failed to fetch submissions');
      }

      const data = await response.json();
      setSubmissions(data.submissions);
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
      fetchSubmissions(nextCursor, true);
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

      fetchSubmissions(previousCursor, false);
    } else {
      // Go back to first page
      setSearchParams({});
      fetchSubmissions(undefined, false);
    }
  };

  const handleExport = async () => {
    if (!startDate || !endDate) {
      alert('Please select both start and end dates');
      return;
    }

    try {
      setExporting(true);
      const url = new URL('/api/admin/submissions/export', window.location.origin);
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
        throw new Error('Failed to export submissions');
      }

      const data = await response.json();

      // Convert to CSV
      const csvContent = convertToCSV(data.submissions);

      // Download file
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
      alert(err instanceof Error ? err.message : 'Failed to export submissions');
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
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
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
        className={`px-2 py-1 rounded-full text-xs font-medium ${statusStyles[status]}`}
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
          <h1 className='text-3xl font-bold text-text-primary'>Submissions</h1>
          <p className='text-sm text-text-secondary mt-1'>
            View and manage website submissions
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
            onClick={() => fetchSubmissions()}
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
                  Export Submissions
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
      <div className='bg-surface rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-background border-b border-border'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  ID
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  URL
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Email
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Checks
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Status
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-text-secondary uppercase tracking-wider'>
                  Created At
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className='border-b border-border'>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-20' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-40' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-32' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-5 w-24 rounded-full' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-5 w-16 rounded-full' /></td>
                    <td className='px-6 py-4'><div className='animate-pulse bg-border rounded h-3 w-28' /></td>
                  </tr>
                ))
              ) : submissions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className='px-6 py-12 text-center text-text-secondary'
                  >
                    No submissions found
                  </td>
                </tr>
              ) : (
                submissions.map((submission) => (
                  <tr
                    key={submission.id}
                    onClick={() =>
                      navigate(`/admin/submissions/${submission.id}`)
                    }
                    className='hover:bg-background transition-colors cursor-pointer'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary font-mono'>
                      {submission.id.substring(0, 8)}...
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      <a
                        href={submission.url}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-primary hover:underline'
                        onClick={(e) => e.stopPropagation()}
                      >
                        {submission.url}
                      </a>
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {submission.email}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-secondary'>
                      <div className='flex flex-wrap gap-1'>
                        {submission.checks.map((check) => (
                          <span
                            key={check}
                            className='px-2 py-1 bg-primary-subtle text-primary rounded text-xs'
                          >
                            {check.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      {getStatusBadge(submission.status)}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-secondary'>
                      {formatDate(submission.createdAt)}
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
          Page {currentPage} • Showing {submissions.length} submissions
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
