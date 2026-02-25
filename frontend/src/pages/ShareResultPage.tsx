import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { ResultsView } from '../components/results';
import { useTheme } from '../hooks/useTheme';
import type { CrawlResult } from '../lib/api';

type ShareState =
  | { kind: 'loading' }
  | { kind: 'forbidden' }
  | { kind: 'notFound' }
  | { kind: 'error' }
  | {
      kind: 'loaded';
      url: string;
      checks: string[];
      completedAt: string;
      shareVisibility: 'unlisted' | 'public';
      result: CrawlResult;
    };

export function ShareResultPage() {
  const { id } = useParams<{ id: string }>();
  const { theme, toggleTheme } = useTheme();
  const [state, setState] = useState<ShareState>(() => id ? { kind: 'loading' } : { kind: 'notFound' });

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    fetch(`/api/scan/${id}/share`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 403) {
          setState({ kind: 'forbidden' });
          return;
        }
        if (res.status === 404) {
          setState({ kind: 'notFound' });
          return;
        }
        if (!res.ok) {
          setState({ kind: 'error' });
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setState({
          kind: 'loaded',
          url: data.url,
          checks: data.checks,
          completedAt: data.completedAt,
          shareVisibility: data.shareVisibility,
          result: data.result,
        });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.kind === 'loading') {
    return (
      <div className='min-h-screen bg-background text-text-primary flex flex-col'>
        <Header theme={theme} onToggleTheme={toggleTheme} />
        <div className='grow flex items-center justify-center pt-24 pb-8'>
          <div className='w-full max-w-4xl space-y-6 px-4'>
            {[1, 2, 3].map((i) => (
              <div key={i} className='bg-surface rounded-lg border border-border p-6'>
                <div className='animate-pulse bg-border rounded h-4 w-48 mb-4' />
                <div className='animate-pulse bg-border rounded h-4 w-full mb-2' />
                <div className='animate-pulse bg-border rounded h-4 w-3/4' />
              </div>
            ))}
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (state.kind === 'forbidden') {
    return (
      <div className='min-h-screen bg-background text-text-primary flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <Header theme={theme} onToggleTheme={toggleTheme} />
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>🔒</div>
            <h2 className='text-2xl font-bold text-text-primary mb-2'>This report is private</h2>
            <p className='text-text-secondary mb-8'>
              The owner of this report has not made it publicly accessible.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl hover:bg-primary-hover transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (state.kind === 'notFound') {
    return (
      <div className='min-h-screen bg-background text-text-primary flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <Header theme={theme} onToggleTheme={toggleTheme} />
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>🔍</div>
            <h2 className='text-2xl font-bold text-text-primary mb-2'>Scan not found</h2>
            <p className='text-text-secondary mb-8'>
              This report may have expired or does not exist.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl hover:bg-primary-hover transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (state.kind === 'error') {
    return (
      <div className='min-h-screen bg-background text-text-primary flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <Header theme={theme} onToggleTheme={toggleTheme} />
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>⚠️</div>
            <h2 className='text-2xl font-bold text-text-primary mb-2'>Something went wrong</h2>
            <p className='text-text-secondary mb-8'>
              We could not load this report. Please try again.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl hover:bg-primary-hover transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const { url, checks, completedAt, shareVisibility, result } = state;

  return (
    <div className='min-h-screen bg-background text-text-primary flex flex-col px-4 md:px-6 lg:px-8'>
      {shareVisibility === 'public' ? (
        <Helmet>
          <title>QA Report: {url} | SiteCheck</title>
          <meta name='description' content={`Website quality report for ${url}.`} />
          <meta property='og:title' content={`QA Report: ${url}`} />
          <meta property='og:url' content={window.location.href} />
          <link rel='canonical' href={window.location.href} />
        </Helmet>
      ) : (
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
      )}

      <Header theme={theme} onToggleTheme={toggleTheme} />

      <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-primary/5 via-accent/3 to-transparent pointer-events-none' />
      <div className='fixed bottom-0 right-0 w-96 h-96 bg-linear-to-tl from-orange-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none' />

      <div className='grow flex flex-col items-center justify-center pt-24 pb-8'>
        <ResultsView
          url={url}
          result={result}
          checks={checks}
          completedAt={completedAt}
        />
      </div>

      <Footer />
    </div>
  );
}
