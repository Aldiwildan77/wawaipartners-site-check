import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResultsView } from '../components/results';
import {
  EmailDialog,
  ErrorState,
  ScanForm,
  ScanningState,
} from '../components/scan';
import {
  cancelScan,
  EmailRequiredError,
  startScan,
  submitEmail,
  type CrawlResult,
  type StatusResponse,
} from '../lib/api';
import { isValidEmail } from '../utils/validation';

type AppState = 'idle' | 'scanning' | 'email-gate' | 'complete' | 'error';

const AVAILABLE_CHECKS = [
  {
    id: 'page_counter',
    label: 'Page Counter',
    description: 'Crawl domain, count/list internal pages',
    icon: '',
  },
  {
    id: 'link_checker',
    label: 'Link Checker',
    description: 'Find broken links (4xx/5xx)',
    icon: '',
  },
  {
    id: 'content_checker',
    label: 'Content Checker',
    description: 'Detect spelling & placeholder content',
    icon: '',
  },
  {
    id: 'ui_advice',
    label: 'UI Advice',
    description: 'UX feedback for desktop, mobile, tablet',
    icon: '',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [state, setState] = useState<AppState>('idle');
  const [url, setUrl] = useState('');
  const [selectedChecks, setSelectedChecks] = useState<string[]>([]);
  const [scanId, setScanId] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<CrawlResult | null>(null);
  const [scanChecks, setScanChecks] = useState<string[]>([]);
  const [completedAt, setCompletedAt] = useState<string>('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [scanStatus, setScanStatus] =
    useState<StatusResponse['status']>('pending');
  const [showToast, setShowToast] = useState(false);
  const [toastScanId, setToastScanId] = useState<string | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanIdRef = useRef<string | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  // Cancel scan on tab close
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (scanIdRef.current) {
        cancelScan(scanIdRef.current);
      }
    };

    if (state === 'scanning' && scanId) {
      scanIdRef.current = scanId;
      window.addEventListener('beforeunload', handleBeforeUnload);
    } else {
      scanIdRef.current = null;
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [state, scanId]);

  const handleCheckToggle = (checkId: string) => {
    setSelectedChecks((prev) =>
      prev.includes(checkId)
        ? prev.filter((id) => id !== checkId)
        : [...prev, checkId],
    );
  };

  const handleStartScan = async () => {
    if (!url || !email || selectedChecks.length === 0) return;

    let processedUrl = url.trim();
    const protocolMatch = processedUrl.match(/^(\w+):\/\//i);

    if (protocolMatch) {
      const protocol = protocolMatch[1].toLowerCase();
      if (protocol !== 'http' && protocol !== 'https') {
        setState('error');
        setError(
          `Invalid protocol "${protocol}://". Only HTTP and HTTPS are supported.`,
        );
        return;
      }
    } else {
      processedUrl = `https://${processedUrl}`;
    }

    setUrl(processedUrl);

    // Validate email format
    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setEmailError(null);
    setEmailSubmitting(true);

    try {
      // Start the scan with email
      const response = await startScan({
        url: processedUrl,
        checks: selectedChecks,
        email, // Include email in the initial request
      });

      // Reset state and show toast
      setEmailSubmitting(false);
      setState('idle');
      setToastScanId(response.scanId);
      setShowToast(true);

      // Clear form
      setUrl('');
      setEmail('');
    } catch (err) {
      setEmailSubmitting(false);
      setState('error');
      setError(err instanceof Error ? err.message : 'Failed to start scan');
    }
  };

  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSubmitting, setEmailSubmitting] = useState(false);

  const handleEmailSubmit = async () => {
    if (!scanId || !email) return;

    // Validate email format
    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setEmailError(null);
    setEmailSubmitting(true);

    try {
      await submitEmail(scanId, email);
      // After email submitted successfully, redirect to result page
      navigate(`/result/${scanId}`);
    } catch (err) {
      if (err instanceof EmailRequiredError) {
        // Email still not accepted — stay on dialog
        setEmailError('Please provide a valid email to view your results.');
      } else {
        setEmailError(
          err instanceof Error
            ? err.message
            : 'Something went wrong. Please try again.',
        );
      }
    } finally {
      setEmailSubmitting(false);
    }
  };

  const handleReset = () => {
    stopPolling();
    setState('idle');
    setUrl('');
    setScanId(null);
    setScanResult(null);
    setScanChecks([]);
    setCompletedAt('');
    setEmail('');
    setEmailError(null);
    setEmailSubmitting(false);
    setError(null);
    setProgress(0);
    setScanStatus('pending');
  };

  return (
    <div className='min-h-screen bg-primary text-text-primary flex flex-col px-4 md:px-6 lg:px-8'>
      {/* <Header /> */}

      <div className='grow flex flex-col items-center justify-center'>
        {state === 'idle' && (
          <ScanForm
            url={url}
            onUrlChange={setUrl}
            email={email}
            onEmailChange={setEmail}
            selectedChecks={selectedChecks}
            onCheckToggle={handleCheckToggle}
            onSubmit={handleStartScan}
            availableChecks={AVAILABLE_CHECKS}
          />
        )}

        {state === 'scanning' && (
          <ScanningState
            url={url}
            progress={progress}
            status={scanStatus}
            checks={selectedChecks}
          />
        )}

        {state === 'email-gate' && (
          <EmailDialog
            email={email}
            onEmailChange={setEmail}
            onSubmit={handleEmailSubmit}
            url={url}
            error={emailError}
            submitting={emailSubmitting}
          />
        )}

        {state === 'complete' && scanResult && (
          <ResultsView
            url={url}
            result={scanResult}
            checks={scanChecks}
            completedAt={completedAt}
            onReset={handleReset}
          />
        )}

        {state === 'error' && (
          <ErrorState error={error} onReset={handleReset} />
        )}
      </div>

      {/* Show footer only in idle, complete, and error states */}
      {(state === 'idle' || state === 'complete' || state === 'error') && (
        // <Footer />
        <div className='flex flex-1 w-full h-full items-start justify-center -mt-10 mb-4 opacity-90 hover:opacity-100 transition-opacity'>
          <img
            src='/images/logo/WhiteTexture_01.png'
            alt='Wawai Partners Icon'
            className='w-18 h-14 opacity-90 hover:opacity-100 transition-opacity'
          />
        </div>
      )}

      {/* Scan started modal */}
      {showToast && toastScanId && (
        <div className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm'>
          <div className='relative bg-background border border-border shadow-2xl p-8 max-w-md w-full text-center space-y-6 animate-scale-in'>
            {/* Close button */}
            <button
              onClick={() => {
                setShowToast(false);
                setToastScanId(null);
              }}
              className='absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-border transition-colors cursor-pointer'
              aria-label='Close'
            >
              <svg
                width='16'
                height='16'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2.5'
                strokeLinecap='round'
                strokeLinejoin='round'
              >
                <line x1='18' y1='6' x2='6' y2='18' />
                <line x1='6' y1='6' x2='18' y2='18' />
              </svg>
            </button>

            <div className='flex items-center justify-center'>
              <div className='w-16 h-16 bg-secondary/20 border-2 border-secondary flex items-center justify-center'>
                <svg
                  width='32'
                  height='32'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  className='text-secondary'
                >
                  <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
                  <polyline points='22 4 12 14.01 9 11.01'></polyline>
                </svg>
              </div>
            </div>
            <div className='space-y-2'>
              <h2 className='text-2xl font-bold text-text-primary'>
                Scan Started!
              </h2>
              <p className='text-text-primary'>
                We'll email you the results when the scan is complete. You can
                also watch the live progress.
              </p>
            </div>
            <div className='space-y-3'>
              <button
                onClick={() => {
                  navigate(`/result/${toastScanId}`);
                  setShowToast(false);
                }}
                className='w-full h-11 px-5 bg-primary hover:bg-primary-hover text-background border-2 border-text-primary font-semibold text-sm md:text-base transition-colors cursor-pointer handy-border'
              >
                View Live Progress
              </button>
              <button
                onClick={() => {
                  setShowToast(false);
                  setToastScanId(null);
                }}
                className='w-full h-11 px-5 bg-background hover:bg-border border-2 border-text-primary text-text-primary font-semibold text-sm md:text-base transition-colors cursor-pointer handy-border'
              >
                Scan Another Website
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
