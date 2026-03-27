import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { adminPath } from '../../config/domains';

interface URLListEntry {
  id: number;
  type: 'whitelist' | 'blacklist';
  matchType: 'domain' | 'exact';
  value: string;
  note: string | null;
  createdAt: string;
}

type FilterType = 'all' | 'whitelist' | 'blacklist';

interface AddFormState {
  type: 'whitelist' | 'blacklist';
  matchType: 'domain' | 'exact';
  value: string;
  note: string;
}

const LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 400;

export function URLListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Derive current state from URL
  const filterParam = searchParams.get('type');
  const filter: FilterType =
    filterParam === 'whitelist' || filterParam === 'blacklist'
      ? filterParam
      : 'all';
  const search = searchParams.get('search') || '';
  const cursorParam = searchParams.get('cursor') || undefined;
  const currentPage = Math.max(1, Number(searchParams.get('page') || 1));

  // Desktop state (URL-driven, page-by-page)
  const [entries, setEntries] = useState<URLListEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursors, setCursors] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Mobile state (accumulated, infinite scroll)
  const [mobileEntries, setMobileEntries] = useState<URLListEntry[]>([]);
  const [mobileCursor, setMobileCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const [searchInput, setSearchInput] = useState(search);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState<AddFormState>({
    type: 'whitelist',
    matchType: 'domain',
    value: '',
    note: '',
  });
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Desktop fetch — driven by URL params (unchanged original logic)
  useEffect(() => {
    async function doFetch() {
      try {
        setLoading(true);
        const apiUrl = new URL('/api/admin/url-lists', window.location.origin);
        apiUrl.searchParams.set('limit', String(LIMIT));
        if (filter !== 'all') apiUrl.searchParams.set('type', filter);
        if (cursorParam) apiUrl.searchParams.set('cursor', cursorParam);
        if (search.trim()) apiUrl.searchParams.set('search', search.trim());

        const response = await fetch(apiUrl.toString(), {
          credentials: 'include',
        });

        if (response.status === 401) {
          navigate(adminPath('/login'));
          return;
        }
        if (!response.ok) throw new Error('Failed to fetch URL lists');

        const data = await response.json();
        setEntries(data.entries);
        setNextCursor(data.nextCursor);
        setError(null);

        // Initialise mobile list on first page load (no cursor = page 1)
        if (!cursorParam) {
          setMobileEntries(data.entries);
          setMobileCursor(data.nextCursor);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }

    doFetch();
  }, [filter, search, cursorParam, navigate, refreshKey]);

  // Mobile load-more fetch (appends)
  const fetchMobileMore = async (cursor: string) => {
    setLoadingMore(true);
    try {
      const apiUrl = new URL('/api/admin/url-lists', window.location.origin);
      apiUrl.searchParams.set('limit', String(LIMIT));
      if (filter !== 'all') apiUrl.searchParams.set('type', filter);
      apiUrl.searchParams.set('cursor', cursor);
      if (search.trim()) apiUrl.searchParams.set('search', search.trim());

      const response = await fetch(apiUrl.toString(), {
        credentials: 'include',
      });
      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) throw new Error('Failed to fetch URL lists');

      const data = await response.json();
      setMobileEntries((prev) => [...prev, ...data.entries]);
      setMobileCursor(data.nextCursor);
    } catch {
      // silently fail; user can scroll again to retry
    } finally {
      setLoadingMore(false);
    }
  };

  // Infinite scroll sentinel (mobile only — sentinel has md:hidden)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && mobileCursor && !loadingMore && !loading) {
          fetchMobileMore(mobileCursor);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mobileCursor, loadingMore, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setCursors([]);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (!value.trim()) next.delete('search');
        else next.set('search', value.trim());
        next.delete('cursor');
        next.delete('page');
        return next;
      });
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleFilterChange = (tab: FilterType) => {
    setCursors([]);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === 'all') next.delete('type');
      else next.set('type', tab);
      next.delete('cursor');
      next.delete('page');
      return next;
    });
  };

  const handleNextPage = () => {
    if (!nextCursor) return;
    setCursors((prev) => [...prev, nextCursor]);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('cursor', nextCursor);
      next.set('page', String(currentPage + 1));
      return next;
    });
  };

  const handlePreviousPage = () => {
    if (currentPage <= 1) return;
    const newCursors = cursors.slice(0, -1);
    const prevCursor = newCursors[newCursors.length - 1];
    setCursors(newCursors);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (prevCursor) next.set('cursor', prevCursor);
      else next.delete('cursor');
      const newPage = currentPage - 1;
      if (newPage <= 1) next.delete('page');
      else next.set('page', String(newPage));
      return next;
    });
  };

  const handleAdd = async () => {
    if (!addForm.value.trim()) {
      setAddError('Value is required');
      return;
    }

    try {
      setAdding(true);
      setAddError(null);

      const response = await fetch('/api/admin/url-lists', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: addForm.type,
          matchType: addForm.matchType,
          value: addForm.value.trim(),
          note: addForm.note.trim() || undefined,
        }),
      });

      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (response.status === 409) {
        setAddError('Entry already exists');
        return;
      }
      if (!response.ok) throw new Error('Failed to create entry');

      setShowAddModal(false);
      setAddForm({
        type: 'whitelist',
        matchType: 'domain',
        value: '',
        note: '',
      });

      // Reset to page 1 and force refetch (resets both desktop + mobile)
      setCursors([]);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('cursor');
        next.delete('page');
        return next;
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : 'Failed to create entry',
      );
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const response = await fetch(`/api/admin/url-lists/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      if (!response.ok) throw new Error('Failed to delete entry');

      setEntries((prev) => prev.filter((e) => e.id !== id));
      setMobileEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  };

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const typeBadge = (type: 'whitelist' | 'blacklist') => {
    const styles =
      type === 'whitelist'
        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    return (
      <span className={`px-2 py-1 rounded-md text-xs font-medium ${styles}`}>
        {type}
      </span>
    );
  };

  const matchTypeBadge = (matchType: 'domain' | 'exact') => (
    <span className='px-2 py-1 rounded-md text-xs font-medium bg-primary-subtle text-text-primary'>
      {matchType}
    </span>
  );

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-3xl font-bold text-text-primary'>URL Lists</h1>
          <p className='text-sm text-text-primary mt-1'>
            Manage whitelist and blacklist entries for automatic scan results
          </p>
        </div>
        <button
          onClick={() => {
            setAddError(null);
            setShowAddModal(true);
          }}
          className='cursor-pointer px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors text-sm font-medium'
        >
          + Add Entry
        </button>
      </div>

      {/* Filter + Search row */}
      <div className='flex flex-wrap items-center gap-3 justify-between'>
        {/* Search */}
        <div className='relative flex-1 min-w-48 max-w-sm'>
          <input
            type='text'
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder='Search by value...'
            className='w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary placeholder:text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
          />
          <svg
            className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-primary pointer-events-none'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
            />
          </svg>
        </div>

        {/* Filter tabs */}
        <div className='flex gap-1 bg-background border border-border rounded-lg p-1'>
          {(['all', 'whitelist', 'blacklist'] as FilterType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => handleFilterChange(tab)}
              className={`cursor-pointer px-4 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
                filter === tab
                  ? 'bg-primary text-white'
                  : 'text-secondary hover:text-text-primary hover:bg-background'
              }`}
            >
              {tab}
            </button>
          ))}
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

      {/* Mobile — cards with infinite scroll */}
      <div className='md:hidden space-y-3'>
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className='bg-background border border-border rounded-xl p-4 space-y-3'
            >
              <div className='flex items-center justify-between'>
                <div className='animate-pulse bg-border rounded h-3 w-48' />
                <div className='flex gap-2'>
                  <div className='animate-pulse bg-border rounded-md h-5 w-20' />
                  <div className='animate-pulse bg-border rounded-md h-5 w-16' />
                </div>
              </div>
              <div className='animate-pulse bg-border rounded h-3 w-32' />
              <div className='animate-pulse bg-border rounded h-3 w-28' />
            </div>
          ))
        ) : mobileEntries.length === 0 ? (
          <div className='py-12 text-center text-text-primary text-sm'>
            {search ? `No entries matching "${search}"` : 'No entries found'}
          </div>
        ) : (
          mobileEntries.map((entry) => (
            <div
              key={entry.id}
              className='bg-background border border-border rounded-xl p-4 space-y-2'
            >
              <div className='flex items-start justify-between gap-2'>
                <span className='font-mono text-sm text-text-primary break-all'>
                  {entry.value}
                </span>
                <button
                  onClick={() => handleDelete(entry.id)}
                  className='cursor-pointer shrink-0 px-2 py-1 text-xs text-accent border border-accent/30 rounded hover:bg-accent/10 transition-colors'
                >
                  Delete
                </button>
              </div>
              <div className='flex items-center gap-2 flex-wrap'>
                {typeBadge(entry.type)}
                {matchTypeBadge(entry.matchType)}
              </div>
              {entry.note && (
                <p className='text-xs text-text-primary'>{entry.note}</p>
              )}
              <p className='text-xs text-text-primary'>
                {formatDate(entry.createdAt)}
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

        {/* Sentinel — mobile only */}
        <div ref={sentinelRef} />
      </div>

      {/* Desktop — Table */}
      <div className='hidden md:block bg-background rounded-lg border border-border overflow-hidden'>
        <div className='overflow-x-auto'>
          <table className='w-full'>
            <thead className='bg-primary border-b border-primary'>
              <tr>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Value
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Type
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Match
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Note
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Created At
                </th>
                <th className='px-6 py-4 text-left text-xs font-medium text-white/90 uppercase tracking-wider'>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className='border-b border-border'>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-48' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded-md h-5 w-20' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded-md h-5 w-16' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-32' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-3 w-28' />
                    </td>
                    <td className='px-6 py-4'>
                      <div className='animate-pulse bg-border rounded h-7 w-16' />
                    </td>
                  </tr>
                ))
              ) : entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className='px-6 py-12 text-center text-text-primary'
                  >
                    {search
                      ? `No entries matching "${search}"`
                      : 'No entries found'}
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className='hover:bg-background transition-colors'
                  >
                    <td className='px-6 py-4 text-sm text-text-primary font-mono'>
                      {entry.value}
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      {typeBadge(entry.type)}
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      {matchTypeBadge(entry.matchType)}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {entry.note || (
                        <span className='italic text-border'>—</span>
                      )}
                    </td>
                    <td className='px-6 py-4 text-sm text-text-primary'>
                      {formatDate(entry.createdAt)}
                    </td>
                    <td className='px-6 py-4 text-sm'>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        className='cursor-pointer px-3 py-1 text-xs text-accent border border-accent/30 rounded hover:bg-accent/10 transition-colors'
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Desktop pagination footer */}
        <div className='hidden md:flex items-center justify-between px-6 py-3 border-t border-border'>
          <span className='text-sm text-text-primary'>
            Page {currentPage} · Showing {entries.length} entries
          </span>
          <div className='flex gap-2'>
            <button
              onClick={handlePreviousPage}
              disabled={currentPage === 1 || loading}
              className='px-3 py-1.5 text-sm border border-border rounded text-text-primary hover:bg-background transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
            >
              Previous
            </button>
            <button
              onClick={handleNextPage}
              disabled={!nextCursor || loading}
              className='px-3 py-1.5 text-sm border border-border rounded text-text-primary hover:bg-background transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add Entry Modal */}
      {showAddModal && (
        <>
          <div
            className='fixed inset-0 bg-black/50 z-40 backdrop-blur-sm cursor-pointer'
            onClick={() => setShowAddModal(false)}
          />
          <div className='fixed inset-0 z-50 flex items-center justify-center p-4'>
            <div className='bg-background border border-border rounded-xl shadow-xl w-full max-w-md p-6'>
              <h2 className='text-lg font-semibold text-text-primary mb-4'>
                Add URL List Entry
              </h2>

              <div className='space-y-4'>
                <div>
                  <label className='block text-xs font-medium text-text-primary mb-1'>
                    Type
                  </label>
                  <select
                    value={addForm.type}
                    onChange={(e) =>
                      setAddForm((f) => ({
                        ...f,
                        type: e.target.value as 'whitelist' | 'blacklist',
                      }))
                    }
                    className='cursor-pointer w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
                  >
                    <option value='whitelist'>Whitelist (auto-pass)</option>
                    <option value='blacklist'>Blacklist (auto-fail)</option>
                  </select>
                </div>

                <div>
                  <label className='block text-xs font-medium text-text-primary mb-1'>
                    Match Type
                  </label>
                  <select
                    value={addForm.matchType}
                    onChange={(e) =>
                      setAddForm((f) => ({
                        ...f,
                        matchType: e.target.value as 'domain' | 'exact',
                      }))
                    }
                    className='cursor-pointer w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
                  >
                    <option value='domain'>
                      Domain (matches hostname + subdomains)
                    </option>
                    <option value='exact'>Exact URL</option>
                  </select>
                </div>

                <div>
                  <label className='block text-xs font-medium text-text-primary mb-1'>
                    {addForm.matchType === 'domain'
                      ? 'Domain (e.g. example.com)'
                      : 'URL (e.g. https://example.com/page)'}
                  </label>
                  <input
                    type='text'
                    value={addForm.value}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, value: e.target.value }))
                    }
                    placeholder={
                      addForm.matchType === 'domain'
                        ? 'example.com'
                        : 'https://example.com/page'
                    }
                    className='w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
                  />
                </div>

                <div>
                  <label className='block text-xs font-medium text-text-primary mb-1'>
                    Note (optional)
                  </label>
                  <textarea
                    value={addForm.note}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, note: e.target.value }))
                    }
                    placeholder='Reason for this entry...'
                    rows={2}
                    className='w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary resize-none'
                  />
                </div>

                {addError && (
                  <p className='text-xs text-red-600 dark:text-red-400'>
                    {addError}
                  </p>
                )}
              </div>

              <div className='flex gap-3 mt-6'>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setAddForm({
                      type: 'whitelist',
                      matchType: 'domain',
                      value: '',
                      note: '',
                    });
                    setAddError(null);
                  }}
                  className='cursor-pointer flex-1 px-4 py-2 text-sm text-text-primary border border-primary/40 text-text-primary rounded-lg hover:bg-primary/10 transition-colors'
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdd}
                  disabled={adding}
                  className='cursor-pointer flex-1 px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
                >
                  {adding ? 'Adding...' : 'Add Entry'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
