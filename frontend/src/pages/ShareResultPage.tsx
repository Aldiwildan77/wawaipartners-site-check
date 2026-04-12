import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { ResultsView } from '../components/results';
import { LogoTexture } from '../components/ui/LogoTexture';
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

function FooterSimple() {
  return (
    <div className='flex flex-1 w-full h-full items-start justify-center -mt-10 mb-4'>
      <LogoTexture />
    </div>
  );
}

export function ShareResultPage() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<ShareState>(() =>
    id ? { kind: 'loading' } : { kind: 'notFound' },
  );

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
      <div className='min-h-screen bg-primary text-background flex flex-col'>
        <div className='grow flex items-center justify-center pt-24 pb-8'>
          <div className='w-full max-w-4xl space-y-6 px-4'>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className='bg-background/10 border border-background/30 p-6'
              >
                <div className='animate-pulse bg-background/20 h-4 w-48 mb-4' />
                <div className='animate-pulse bg-background/20 h-4 w-full mb-2' />
                <div className='animate-pulse bg-background/20 h-4 w-3/4' />
              </div>
            ))}
          </div>
        </div>
        <FooterSimple />
      </div>
    );
  }

  if (state.kind === 'forbidden') {
    return (
      <div className='min-h-screen bg-primary text-background flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>🔒</div>
            <h2 className='font-display text-2xl font-bold text-background mb-2'>
              This report is private
            </h2>
            <p className='text-background/80 mb-8'>
              The owner of this report has not made it publicly accessible.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-background text-primary border-2 border-background hover:bg-border transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <FooterSimple />
      </div>
    );
  }

  if (state.kind === 'notFound') {
    return (
      <div className='min-h-screen bg-primary text-background flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>🔍</div>
            <h2 className='text-2xl font-bold text-background mb-2'>
              Scan not found
            </h2>
            <p className='text-background/80 mb-8'>
              This report may have expired or does not exist.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-background text-primary border-2 border-background hover:bg-border transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <FooterSimple />
      </div>
    );
  }

  if (state.kind === 'error') {
    return (
      <div className='min-h-screen bg-primary text-background flex flex-col'>
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
        <div className='grow flex items-center justify-center px-4'>
          <div className='text-center max-w-md'>
            <div className='text-5xl mb-6'>⚠️</div>
            <h2 className='text-2xl font-bold text-background mb-2'>
              Something went wrong
            </h2>
            <p className='text-background/80 mb-8'>
              We could not load this report. Please try again.
            </p>
            <Link
              to='/'
              className='inline-flex items-center gap-2 px-5 py-2.5 bg-background text-primary border-2 border-background hover:bg-border transition-colors text-sm font-medium'
            >
              ← Go Home
            </Link>
          </div>
        </div>
        <FooterSimple />
      </div>
    );
  }

  const { url, checks, completedAt, shareVisibility, result } = state;

  return (
    <div className='min-h-screen bg-primary text-background flex flex-col px-4 md:px-6 lg:px-8'>
      {shareVisibility === 'public' ? (
        <Helmet>
          <title>QA Report: {url} | SiteCheck</title>
          <meta
            name='description'
            content={`Website quality report for ${url}.`}
          />
          <meta property='og:title' content={`QA Report: ${url}`} />
          <meta property='og:url' content={window.location.href} />
          <link rel='canonical' href={window.location.href} />
        </Helmet>
      ) : (
        <Helmet>
          <meta name='robots' content='noindex, nofollow' />
        </Helmet>
      )}

      <div className='grow flex flex-col items-center justify-center pt-24 pb-8'>
        <ResultsView
          url={url}
          result={result}
          checks={checks}
          completedAt={completedAt}
        />
      </div>

      <FooterSimple />
    </div>
  );
}
