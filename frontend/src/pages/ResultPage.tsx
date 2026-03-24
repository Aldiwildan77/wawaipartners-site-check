import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { ResultsView } from '../components/results';
import { ScanningState } from '../components/scan';
import { Toast } from '../components/Toast';
import { useTheme } from '../hooks/useTheme';
import {
  getScanResult,
  getScanStatus,
  type ScanResultResponse,
  type StatusResponse,
} from '../lib/api';

export function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [scanning, setScanning] = useState(true);
  const [progress, setProgress] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [scanStatus, setScanStatus] =
    useState<StatusResponse['status']>('pending');
  const [queueLength, setQueueLength] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [resultData, setResultData] = useState<ScanResultResponse | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [isResultURLCopied, setResultURLCopied] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Keep latest backend progress in a ref so the animation interval
  // can read it without being in the dependency array — preventing the
  // interval from tearing down and restarting on every poll update.
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (!isResultURLCopied) return;

    const timeoutCopied = setTimeout(() => {
      setResultURLCopied(false);
    }, 2000);

    return () => {
      clearTimeout(timeoutCopied);
    };
  }, [isResultURLCopied]);

  useEffect(() => {
    if (!scanning) {
      setDisplayProgress(100);
      return;
    }

    const tick = setInterval(() => {
      setDisplayProgress((prev) => {
        const target = progressRef.current;
        if (prev >= target) return prev;
        const step = Math.max((target - prev) * 0.15, 0.3);
        return Math.min(prev + step, target);
      });
    }, 100);

    return () => clearInterval(tick);
  }, [scanning]); // stable — never recreated mid-scan

  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }

    if (typeof id !== 'string' || id.length === 0) {
      navigate('/');
      return;
    }

    const email = searchParams.get('email');
    if (email) {
      setShowToast(true);
    }

    let cancelled = false;

    const checkStatus = async (): Promise<boolean> => {
      try {
        const status = await getScanStatus(id);
        if (cancelled) return true;

        setScanStatus(status.status);
        setProgress(status.progress ?? 0);
        setQueueLength(status.queueLength);

        if (status.status === 'completed') {
          if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
          const data = await getScanResult(id);
          if (cancelled) return true;
          if (!data.result) throw new Error('No result data available');
          setResultData(data);
          setScanning(false);
          return true;
        } else if (status.status === 'failed') {
          if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
          setScanning(false);
          setError(
            'The scan ran into a hiccup on our end — this sometimes happens when our servers restart. Please try scanning again in a moment.',
          );
          return true;
        }
        return false;
      } catch {
        if (cancelled) return true;
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
        setScanning(false);
        setError(
          'We lost connection to our servers. Please refresh the page or try again shortly.',
        );
        return true;
      }
    };

    // Check immediately on mount, then poll every 2s if not done
    checkStatus().then((done) => {
      if (!done && !cancelled) {
        pollRef.current = setInterval(() => {
          checkStatus();
        }, 2000);
      }
    });

    return () => {
      cancelled = true;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [id, navigate, searchParams]);

  const handleReset = () => {
    navigate('/');
  };

  // Show scanning state with progress bar
  if (scanning) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center relative overflow-hidden'>
        <Header theme={theme} onToggleTheme={toggleTheme} />

        {/* Decorative gradient backgrounds */}
        <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-primary/5 via-accent/3 to-transparent pointer-events-none' />
        <div className='fixed bottom-0 right-0 w-96 h-96 bg-linear-to-tl from-orange-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none' />

        <div className='relative z-10'>
          <ScanningState
            url={searchParams.get('url') || resultData?.url || 'Scanning...'}
            progress={displayProgress}
            status={scanStatus}
            checks={searchParams.get('checks')?.split(',') || []}
            queueLength={queueLength}
          />
        </div>

        {/* Toast notification */}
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

  if (error || !resultData) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center px-4 relative overflow-hidden'>
        <Header theme={theme} onToggleTheme={toggleTheme} />

        {/* Decorative gradient backgrounds */}
        <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-red-500/5 via-orange-500/3 to-transparent pointer-events-none' />
        <div className='fixed bottom-0 left-0 w-96 h-96 bg-linear-to-tr from-red-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none' />

        <div className='text-center max-w-md animate-fade-in relative z-10'>
          <div className='relative w-20 h-20 mx-auto mb-6'>
            <div className='absolute inset-0 bg-red-500/10 rounded-full animate-pulse'></div>
            <div className='absolute inset-0 flex items-center justify-center'>
              <div className='w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center animate-scale-in'>
                <svg
                  width='32'
                  height='32'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  className='text-red-400'
                >
                  <circle cx='12' cy='12' r='10'></circle>
                  <line x1='15' y1='9' x2='9' y2='15'></line>
                  <line x1='9' y1='9' x2='15' y2='15'></line>
                </svg>
              </div>
            </div>
          </div>
          <h2 className='text-2xl font-bold text-text-primary mb-2 animate-slide-down'>
            {error ? 'Scan Interrupted' : 'Result Not Found'}
          </h2>
          <p className='text-sm text-text-secondary mb-8 animate-slide-up [animation-delay:100ms]'>
            {error || 'This scan result may have expired or does not exist.'}
          </p>
          <div className='flex flex-col sm:flex-row gap-3 justify-center animate-slide-up [animation-delay:200ms]'>
            {error && (
              <button
                onClick={() => window.location.reload()}
                className='border border-border text-text-primary hover:bg-surface font-medium py-2.5 px-5 rounded-xl transition-all duration-200 text-sm'
              >
                Refresh
              </button>
            )}
            <Button onClick={handleReset}>
              ← {error ? 'Try Again' : 'Go Home'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!resultData.result) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center px-4 relative overflow-hidden'>
        <Header theme={theme} onToggleTheme={toggleTheme} />

        {/* Decorative gradient backgrounds */}
        <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-primary/5 via-accent/3 to-transparent pointer-events-none' />
        <div className='fixed bottom-0 right-0 w-96 h-96 bg-linear-to-tl from-orange-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none' />

        <div className='text-center max-w-md animate-fade-in relative z-10'>
          <div className='w-20 h-20 mx-auto mb-6 relative'>
            <div className='absolute inset-0 bg-primary/10 rounded-full animate-pulse'></div>
            <div className='absolute inset-0 flex items-center justify-center'>
              <div className='text-4xl animate-bounce'>⏳</div>
            </div>
          </div>
          <h2 className='text-2xl font-bold text-text-primary mb-2 animate-slide-down'>
            No Results Available
          </h2>
          <p className='text-sm text-text-secondary mb-8 animate-slide-up [animation-delay:100ms]'>
            This scan has not completed yet or the results are not available.
          </p>
          <Button
            onClick={handleReset}
            className='animate-slide-up [animation-delay:200ms]'
          >
            ← Go Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-background text-text-primary flex flex-col px-4 md:px-6 lg:px-8'>
      <Header theme={theme} onToggleTheme={toggleTheme} />

      {/* Decorative gradient blur */}
      <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-primary/5 via-accent/3 to-transparent pointer-events-none animate-fade-in' />
      <div className='fixed bottom-0 right-0 w-96 h-96 bg-linear-to-tl from-orange-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none animate-fade-in' />

      <div className='grow flex flex-col items-center justify-center pt-24 pb-8'>
        <ResultsView
          url={resultData.url}
          result={resultData.result}
          checks={resultData.checks}
          completedAt={resultData.completedAt}
          onReset={handleReset}
          sharedEvent={{
            onShare: () => setResultURLCopied(true),
            isShared: isResultURLCopied,
          }}
        />
      </div>

      <Footer />
    </div>
  );
}
