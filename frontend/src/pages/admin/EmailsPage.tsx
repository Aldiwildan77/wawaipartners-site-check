import { useEffect, useState } from 'react';
import { IoRefreshCircleOutline } from 'react-icons/io5';
import { useNavigate } from 'react-router-dom';

interface EmailItem {
  email: string;
  count: number;
  lastSubmitted: string;
}

export function EmailsPage() {
  const navigate = useNavigate();
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursors, setCursors] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    fetchEmails();
  }, [navigate]);

  const fetchEmails = async (cursor?: string, isNext: boolean = true) => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    try {
      setLoading(true);
      const url = new URL('/api/admin/emails', window.location.origin);
      url.searchParams.set('limit', '10');
      if (cursor) {
        url.searchParams.set('cursor', cursor);
      }

      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        localStorage.removeItem('adminToken');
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
      fetchEmails(nextCursor, true);
    }
  };

  const handlePreviousPage = () => {
    if (cursors.length > 0) {
      const newCursors = [...cursors];
      newCursors.pop(); // Remove last cursor
      const previousCursor = newCursors[newCursors.length - 1];

      setCursors(newCursors);
      setCurrentPage(currentPage - 1);
      fetchEmails(previousCursor, false);
    } else {
      // Go back to first page
      fetchEmails(undefined, false);
    }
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

  if (loading) {
    return (
      <div className='flex items-center justify-center h-64'>
        <div className='text-text-secondary'>Loading emails...</div>
      </div>
    );
  }

  if (error) {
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
        <button
          onClick={() => fetchEmails(undefined, false)}
          className='px-4 py-2 text-black rounded-lg transition-colors border border-border bg-transparent flex items-center gap-1 cursor-pointer '
        >
          <IoRefreshCircleOutline className='w-4 h-4' />
        </button>
      </div>

      {/* Stats Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        <div className='bg-surface rounded-lg border border-border p-4'>
          <p className='text-sm text-text-secondary mb-1'>
            Total Unique Emails
          </p>
          <p className='text-2xl font-bold text-text-primary'>
            {emails.length}
          </p>
        </div>
        <div className='bg-surface rounded-lg border border-border p-4'>
          <p className='text-sm text-text-secondary mb-1'>Total Submissions</p>
          <p className='text-2xl font-bold text-text-primary'>
            {emails.reduce((sum, item) => sum + item.count, 0)}
          </p>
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
              {emails.length === 0 ? (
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
