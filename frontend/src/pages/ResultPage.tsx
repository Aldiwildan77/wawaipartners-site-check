import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { PdfReportModal, ResultsView } from '../components/results';
import { ScanningState } from '../components/scan';
import { Toast } from '../components/Toast';
import { LogoTexture } from '../components/ui/LogoTexture';
import {
  getScanMeta,
  getScanResult,
  getScanStatus,
  ScanNotFoundError,
  startScan,
  type CrawlResult,
  type ScanResultResponse,
} from '../lib/api';

type PageState =
  | { phase: 'initializing' }
  | {
      phase: 'scanning';
      url: string;
      checks: string[];
      scanStatus: 'pending' | 'running';
      progress: number;
      queueLength?: number;
    }
  | { phase: 'loading-results' }
  | { phase: 'ready'; result: ScanResultResponse & { result: CrawlResult } }
  | { phase: 'expired'; url: string; checks: string[]; email?: string }
  | { phase: 'error'; message: string };

export function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const emailParam = searchParams.get('email');

  const [state, setState] = useState<PageState>({ phase: 'initializing' });
  const [displayProgress, setDisplayProgress] = useState(0);
  const [showLoadingHomeButton, setShowLoadingHomeButton] = useState(false);
  const [showToast, setShowToast] = useState(() => Boolean(emailParam));
  const [isResultURLCopied, setResultURLCopied] = useState(false);
  const [showPdf, setShowPdf] = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef(0);

  // Sync backend progress into ref so the animation tick can read it
  // without being in the dependency array.
  useEffect(() => {
    if (state.phase === 'scanning') {
      progressRef.current = state.progress;
    }
  }, [state]);

  // Animation tick — only active while in scanning phase.
  // Cleanup resets displayProgress to 100 when scanning ends.
  const isScanning = state.phase === 'scanning';
  useEffect(() => {
    if (!isScanning) return;

    const tick = setInterval(() => {
      setDisplayProgress((prev) => {
        const target = progressRef.current;
        if (prev >= target) return prev;
        const step = Math.max((target - prev) * 0.15, 0.3);
        return Math.min(prev + step, target);
      });
    }, 100);

    return () => {
      clearInterval(tick);
      setDisplayProgress(100);
    };
  }, [isScanning]); // stable — never recreated mid-scan

  // Show "back to home" button after 5s in loading-results phase.
  // Cleanup resets the flag when leaving that phase.
  useEffect(() => {
    if (state.phase !== 'loading-results') return;
    const t = setTimeout(() => setShowLoadingHomeButton(true), 5000);
    return () => {
      clearTimeout(t);
      setShowLoadingHomeButton(false);
    };
  }, [state.phase]);

  // Reset URL-copied indicator after 2s
  useEffect(() => {
    if (!isResultURLCopied) return;
    const t = setTimeout(() => setResultURLCopied(false), 2000);
    return () => clearTimeout(t);
  }, [isResultURLCopied]);

  // Main effect: initialize page state from scan ID
  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }

    let cancelled = false;

    type ScanOrigin = { url: string; checks: string[]; email?: string };

    const loadResult = async (origin: ScanOrigin) => {
      const data = await getScanResult(id);
      if (cancelled) return;
      if (!data.result) {
        setState({ phase: 'expired', ...origin });
        return;
      }
      setState({
        phase: 'ready',
        result: data as ScanResultResponse & { result: CrawlResult },
      });
    };

    const pollStatus = async (origin: ScanOrigin): Promise<boolean> => {
      try {
        const status = await getScanStatus(id);
        if (cancelled) return true;

        if (status.status === 'completed') {
          setState({ phase: 'loading-results' });
          if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
          await loadResult(origin);
          return true;
        }

        if (status.status === 'failed') {
          if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
          setState({
            phase: 'error',
            message:
              'The scan ran into a hiccup on our end — this sometimes happens when our servers restart. Please try scanning again in a moment.',
          });
          return true;
        }

        setState((prev) =>
          prev.phase === 'scanning'
            ? {
                ...prev,
                scanStatus: status.status as 'pending' | 'running',
                progress: status.progress ?? prev.progress,
                queueLength: status.queueLength,
              }
            : prev,
        );
        return false;
      } catch (err) {
        if (cancelled) return true;
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
        setState({
          phase: 'error',
          message:
            err instanceof ScanNotFoundError
              ? 'This scan result could not be found. The link may be invalid or the result has expired.'
              : 'We lost connection to our servers. Please refresh the page or try again shortly.',
        });
        return true;
      }
    };

    const init = async () => {
      try {
        const meta = await getScanMeta(id);
        if (cancelled) return;

        const origin: ScanOrigin = {
          url: meta.url,
          checks: meta.checks,
          email: meta.email,
        };

        if (meta.status === 'completed') {
          setState({ phase: 'loading-results' });
          await loadResult(origin);
        } else if (meta.status === 'failed') {
          setState({
            phase: 'error',
            message:
              'The scan ran into a hiccup on our end — this sometimes happens when our servers restart. Please try scanning again in a moment.',
          });
        } else {
          setState({
            phase: 'scanning',
            url: origin.url,
            checks: origin.checks,
            scanStatus: meta.status,
            progress: meta.progress ?? 0,
            queueLength: meta.queueLength,
          });
          const done = await pollStatus(origin);
          if (!done && !cancelled) {
            pollRef.current = setInterval(() => pollStatus(origin), 2000);
          }
        }
      } catch (err) {
        if (cancelled) return;
        setState({
          phase: 'error',
          message:
            err instanceof ScanNotFoundError
              ? 'This scan result could not be found. The link may be invalid or the result has expired.'
              : 'We lost connection to our servers. Please refresh the page or try again shortly.',
        });
      }
    };

    init();

    return () => {
      cancelled = true;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [id, navigate, emailParam]);

  const handleReset = () => navigate('/');

  const [isRerunning, setIsRerunning] = useState(false);
  const [rerunError, setRerunError] = useState<string | null>(null);

  const handleRunAgain = async (
    url: string,
    checks: string[],
    email?: string,
  ) => {
    setIsRerunning(true);
    setRerunError(null);
    try {
      const res = await startScan({ url, checks, ...(email ? { email } : {}) });
      navigate(`/result/${res.scanId}`);
    } catch (err) {
      setRerunError(
        err instanceof Error
          ? err.message
          : 'Failed to start scan. Please try again.',
      );
      setIsRerunning(false);
    }
  };

  if (state.phase === 'initializing') {
    return (
      <div className='min-h-screen bg-primary flex items-center justify-center relative overflow-hidden'>
        <div className='relative z-10 w-full max-w-lg space-y-6 text-center px-4 animate-fade-in'>
          <div className='flex justify-center animate-scale-in'>
            <div className='relative w-20 h-20'>
              <div className='absolute inset-0 border-4 border-background/30 rounded-full'></div>
              <div
                className='absolute inset-0 border-4 border-background border-t-transparent rounded-full animate-spin'
                style={{ animationDuration: '1s' }}
              ></div>
            </div>
          </div>
          <div className='space-y-2 animate-slide-down [animation-delay:100ms]'>
            <h2 className='font-display text-xl md:text-2xl font-medium text-background'>
              Checking your scan...
            </h2>
            <p className='text-sm text-background/70'>
              Just a moment while we look up your request.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (state.phase === 'loading-results') {
    return (
      <div className='min-h-screen bg-primary flex items-center justify-center relative overflow-hidden'>
        <div className='relative z-10 w-full max-w-lg space-y-6 text-center px-4 animate-fade-in'>
          <div className='flex justify-center animate-scale-in'>
            <div className='relative w-20 h-20'>
              <div className='absolute inset-0 border-4 border-background/30 rounded-full'></div>
              <div
                className='absolute inset-0 border-4 border-background border-t-transparent rounded-full animate-spin'
                style={{ animationDuration: '1s' }}
              ></div>
            </div>
          </div>
          <div className='space-y-2 animate-slide-down [animation-delay:100ms]'>
            <h2 className='font-display text-xl md:text-2xl font-medium text-background'>
              Loading your results...
            </h2>
            <p className='text-sm text-background/70'>
              Hang tight, we're fetching your report.
            </p>
          </div>
          {showLoadingHomeButton && (
            <button
              className='w-full h-10 px-5 bg-background hover:bg-border text-primary border-2 border-background font-semibold text-sm transition-colors cursor-pointer animate-fade-in'
              onClick={handleReset}
            >
              ← Back to Home
            </button>
          )}
        </div>
      </div>
    );
  }

  if (state.phase === 'scanning') {
    return (
      <div className='min-h-screen bg-primary flex items-center justify-center relative overflow-hidden'>
        <div className='relative z-10 pt-20'>
          <ScanningState
            url={state.url}
            progress={displayProgress}
            status={state.scanStatus}
            checks={state.checks}
            queueLength={state.queueLength}
          />
        </div>

        {showToast && (
          <Toast
            message="We're scanning your website! Results will be sent to your email shortly. ✨"
            type='info'
            duration={6000}
            onClose={() => setShowToast(false)}
          />
        )}
      </div>
    );
  }

  if (state.phase === 'expired') {
    return (
      <div className='min-h-screen bg-primary flex items-center justify-center px-4'>
        <div className='text-center max-w-md animate-fade-in'>
          <div className='text-4xl animate-bounce mb-6'>⏳</div>
          <h2 className='font-display text-2xl font-bold text-background mb-2 animate-slide-down'>
            Results Expired
          </h2>
          <p className='text-sm text-background/80 mb-8 animate-slide-up [animation-delay:100ms]'>
            Your previous results have expired. Please rerun the site to
            generate your fresh report.
          </p>
          {rerunError && (
            <p className='text-sm text-red-400 mb-4 animate-fade-in'>
              {rerunError}
            </p>
          )}
          <div className='flex flex-col sm:flex-row gap-3 justify-center animate-slide-up [animation-delay:200ms]'>
            <button
              onClick={handleReset}
              disabled={isRerunning}
              className='text-background hover:bg-background/10 font-medium py-2.5 px-5 transition-all duration-200 text-sm disabled:opacity-50 cursor-pointer'
            >
              Start New Scan
            </button>
            <button
              onClick={() =>
                handleRunAgain(state.url, state.checks, state.email)
              }
              disabled={isRerunning}
              className='border-2 border-background text-background hover:bg-background/10 font-medium py-2.5 px-5 transition-all duration-200 text-sm disabled:opacity-50 cursor-pointer'
            >
              {isRerunning ? 'Starting scan...' : 'Run Again'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.phase === 'error') {
    return (
      <div className='min-h-screen bg-primary flex items-center justify-center px-4'>
        <div className='text-center max-w-md animate-fade-in'>
          <div className='w-16 h-16 bg-accent/30 border-2 border-accent flex items-center justify-center mx-auto mb-6 animate-scale-in'>
            <svg
              width='32'
              height='32'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              className='text-background'
            >
              <circle cx='12' cy='12' r='10'></circle>
              <line x1='15' y1='9' x2='9' y2='15'></line>
              <line x1='9' y1='9' x2='15' y2='15'></line>
            </svg>
          </div>
          <h2 className='font-display text-2xl font-bold text-background mb-2 animate-slide-down'>
            Scan Interrupted
          </h2>
          <p className='text-sm text-background/80 mb-8 animate-slide-up [animation-delay:100ms]'>
            {state.message}
          </p>
          <div className='flex flex-col sm:flex-row gap-3 justify-center animate-slide-up [animation-delay:200ms]'>
            <button
              onClick={() => window.location.reload()}
              className='border-2 border-background text-background hover:bg-background/10 font-medium py-2.5 px-5 transition-all duration-200 text-sm cursor-pointer'
            >
              Refresh
            </button>
            <Button onClick={handleReset} className='cursor-pointer'>
              ← Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // state.phase === 'ready'
  return (
    <div className='min-h-screen bg-primary flex flex-col px-4 md:px-6 lg:px-8'>
      <div className='grow flex flex-col items-center justify-center'>
        <ResultsView
          url={state.result.url}
          result={state.result.result}
          checks={state.result.checks}
          completedAt={state.result.completedAt}
          onReset={handleReset}
          onPdf={() => setShowPdf(true)}
          sharedEvent={{
            onShare: () => setResultURLCopied(true),
            isShared: isResultURLCopied,
          }}
        />

        {showPdf && (
          <PdfReportModal
            url={state.result.url}
            scanId={state.result.serial}
            result={state.result.result}
            checks={state.result.checks}
            completedAt={state.result.completedAt}
            email={state.result.email}
            onClose={() => setShowPdf(false)}
          />
        )}
      </div>

      <div className='flex flex-1 w-full h-full items-start justify-center py-4'>
        <LogoTexture />
      </div>
    </div>
  );
}
