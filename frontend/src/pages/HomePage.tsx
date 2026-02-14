import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { ResultsView } from '../components/results';
import {
  EmailDialog,
  ErrorState,
  ScanForm,
  ScanningState,
} from '../components/scan';
import { useTheme } from '../hooks/useTheme';
import {
  cancelScan,
  EmailRequiredError,
  getScanResult,
  getScanStatus,
  startScan,
  submitEmail,
  type CrawlResult,
  type StatusResponse,
} from '../lib/api';

type AppState = 'idle' | 'scanning' | 'email-gate' | 'complete' | 'error';

const AVAILABLE_CHECKS = [
  {
    id: 'page_counter',
    label: 'Page Counter',
    description: 'Crawl domain, count/list internal pages',
    icon: '📊',
  },
  {
    id: 'link_checker',
    label: 'Link Checker',
    description: 'Find broken links (4xx/5xx)',
    icon: '🔗',
  },
  {
    id: 'content_checker',
    label: 'Content Checker',
    description: 'Detect spelling & placeholder content',
    icon: '📝',
  },
  {
    id: 'ui_advice',
    label: 'UI Advice',
    description: 'UX feedback for desktop, mobile, tablet',
    icon: '🎨',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [state, setState] = useState<AppState>('idle');
  const [url, setUrl] = useState('');
  const [selectedChecks, setSelectedChecks] = useState<string[]>([
    'page_counter',
    'link_checker',
    'content_checker',
    'ui_advice',
  ]);
  const [scanId, setScanId] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<CrawlResult | null>(null);
  const [scanChecks, setScanChecks] = useState<string[]>([]);
  const [completedAt, setCompletedAt] = useState<string>('');
  const [email, setEmail] = useState('');
  const [showChecksMenu, setShowChecksMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [scanStatus, setScanStatus] =
    useState<StatusResponse['status']>('pending');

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
    if (!url || selectedChecks.length === 0) return;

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

    try {
      setState('scanning');
      setError(null);
      setShowChecksMenu(false);
      setProgress(0);
      setScanStatus('pending');

      const response = await startScan({
        url: processedUrl,
        checks: selectedChecks,
      });
      setScanId(response.scanId);

      pollRef.current = setInterval(async () => {
        try {
          const status = await getScanStatus(response.scanId);
          setScanStatus(status.status);
          setProgress(status.progress ?? 0);

          if (status.status === 'completed') {
            stopPolling();
            // Handle scan completion with email submission
            await handleScanComplete(response.scanId);
          } else if (status.status === 'failed') {
            stopPolling();
            setState('error');
            setError(
              'Scan failed. The website may be unreachable or took too long to respond.',
            );
          }
        } catch (err) {
          stopPolling();
          setState('error');
          setError(err instanceof Error ? err.message : 'Connection error');
        }
      }, 2000);
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Failed to start scan');
    }
  };

  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSubmitting, setEmailSubmitting] = useState(false);

  const handleScanComplete = async (completedScanId: string) => {
    // Try to get results, if email not provided, we'll handle it
    try {
      await getScanResult(completedScanId);
      // If we got results without error, redirect to result page
      navigate(`/result/${completedScanId}`);
    } catch (resultErr) {
      if (resultErr instanceof EmailRequiredError) {
        // Email required - show email modal dialog
        setState('email-gate');
      } else {
        // Some other error occurred
        setState('error');
        setError(
          resultErr instanceof Error
            ? resultErr.message
            : 'Failed to fetch results',
        );
      }
    }
  };

  const handleEmailSubmit = async () => {
    if (!scanId || !email) return;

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
    setShowChecksMenu(false);
  };

  return (
    <div className='min-h-screen bg-background text-text-primary flex flex-col px-4 md:px-6 lg:px-8'>
      <Header theme={theme} onToggleTheme={toggleTheme} />

      <div className='grow flex flex-col items-center justify-center'>
        {state === 'idle' && (
          <ScanForm
            url={url}
            onUrlChange={setUrl}
            selectedChecks={selectedChecks}
            onCheckToggle={handleCheckToggle}
            onSubmit={handleStartScan}
            availableChecks={AVAILABLE_CHECKS}
            showChecksMenu={showChecksMenu}
            onToggleChecksMenu={() => setShowChecksMenu(!showChecksMenu)}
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

        {state === 'error' && <ErrorState error={error} onReset={handleReset} />}
      </div>

      {/* Show footer only in idle, complete, and error states */}
      {(state === 'idle' || state === 'complete' || state === 'error') && <Footer />}
    </div>
  );
}
