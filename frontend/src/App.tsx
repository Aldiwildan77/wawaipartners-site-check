import { useState } from 'react';
import { ResultsView } from './components/results';
import {
  EmailDialog,
  ErrorState,
  ScanForm,
  ScanningState,
} from './components/scan';
import './index.css';
import {
  getResults,
  getScanStatus,
  startScan,
  type ScanResult,
} from './lib/api';

type AppState = 'idle' | 'scanning' | 'complete' | 'error';

function App() {
  const [state, setState] = useState<AppState>('idle');
  const [url, setUrl] = useState('');
  const [selectedChecks, setSelectedChecks] = useState<string[]>([
    'page_counter',
    'link_checker',
    'content_checker',
    'ui_advice',
  ]);
  const [scanId, setScanId] = useState<string | null>(null);
  const [results, setResults] = useState<ScanResult | null>(null);
  const [email, setEmail] = useState('');
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showChecksMenu, setShowChecksMenu] = useState(false);

  const availableChecks = [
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

    // Check if URL has a protocol
    const protocolMatch = processedUrl.match(/^(\w+):\/\//i);

    if (protocolMatch) {
      // Has a protocol - check if it's http or https
      const protocol = protocolMatch[1].toLowerCase();
      if (protocol !== 'http' && protocol !== 'https') {
        setState('error');
        setError(`Invalid protocol "${protocol}://". Only HTTP and HTTPS are supported.`);
        return;
      }
    } else {
      // No protocol - add https://
      processedUrl = `https://${processedUrl}`;
    }

    // Update the URL state to show the full URL
    setUrl(processedUrl);

    try {
      setState('scanning');
      setError(null);
      setShowChecksMenu(false);

      const response = await startScan({ url: processedUrl, checks: selectedChecks });
      setScanId(response.scan_id);

      // Poll for status
      const pollInterval = setInterval(async () => {
        try {
          const status = await getScanStatus(response.scan_id);

          if (status.status === 'completed') {
            clearInterval(pollInterval);
            setShowEmailDialog(true);
          } else if (status.status === 'failed') {
            clearInterval(pollInterval);
            setState('error');
            setError('Scan failed. Please try again.');
          }
        } catch (err) {
          clearInterval(pollInterval);
          setState('error');
          setError(err instanceof Error ? err.message : 'Unknown error');
        }
      }, 2000);
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Failed to start scan');
    }
  };

  const handleEmailSubmit = async () => {
    if (!scanId || !email) return;

    try {
      const response = await getResults(scanId, email);
      setResults(response.results);
      setShowEmailDialog(false);
      setState('complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get results');
    }
  };

  const handleReset = () => {
    setState('idle');
    setUrl('');
    setScanId(null);
    setResults(null);
    setEmail('');
    setError(null);
    setShowChecksMenu(false);
  };

  return (
    <div className='dark min-h-screen bg-background text-text-primary flex flex-col items-center justify-center px-4 md:px-6 lg:px-8 py-8 md:py-0'>
      {state === 'idle' && (
        <ScanForm
          url={url}
          onUrlChange={setUrl}
          selectedChecks={selectedChecks}
          onCheckToggle={handleCheckToggle}
          onSubmit={handleStartScan}
          availableChecks={availableChecks}
          showChecksMenu={showChecksMenu}
          onToggleChecksMenu={() => setShowChecksMenu(!showChecksMenu)}
        />
      )}

      {state === 'scanning' && <ScanningState />}

      {showEmailDialog && (
        <EmailDialog
          email={email}
          onEmailChange={setEmail}
          onSubmit={handleEmailSubmit}
        />
      )}

      {state === 'complete' && results && (
        <ResultsView url={url} results={results} onReset={handleReset} />
      )}

      {state === 'error' && <ErrorState error={error} onReset={handleReset} />}
    </div>
  );
}

export default App;
