import { useState } from 'react';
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
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<ScanResult | null>(null);
  const [email, setEmail] = useState('');
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableChecks = [
    {
      id: 'page_counter',
      label: 'Page Counter',
      description: 'Count and list all pages',
    },
    {
      id: 'link_checker',
      label: 'Link Checker',
      description: 'Find broken links',
    },
    {
      id: 'content_checker',
      label: 'Content Checker',
      description: 'Check spelling & grammar',
    },
    { id: 'ui_advice', label: 'UI Advice', description: 'Get UX feedback' },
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

    try {
      setState('scanning');
      setError(null);
      const response = await startScan({ url, checks: selectedChecks });
      setScanId(response.scan_id);

      // Poll for status
      const pollInterval = setInterval(async () => {
        try {
          const status = await getScanStatus(response.scan_id);
          setProgress(status.progress);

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
    setProgress(0);
    setResults(null);
    setEmail('');
    setError(null);
  };

  return (
    <div className='min-h-screen bg-background'>
      <div className='container mx-auto px-4 py-8 max-w-4xl'>
        {/* Header */}
        <header className='text-center mb-12'>
          <h1 className='text-4xl font-bold text-text-primary mb-2'>
            Wawai SiteCheck
          </h1>
          <p className='text-text-secondary'>
            Free website quality checker — Find issues fast
          </p>
        </header>

        {/* Main Content */}
        {state === 'idle' && (
          <div className='space-y-6'>
            {/* URL Input */}
            <div className='bg-surface p-6 rounded-lg border border-border'>
              <label className='block text-sm font-medium text-text-primary mb-2'>
                Website URL
              </label>
              <input
                type='url'
                placeholder='https://example.com'
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className='w-full px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
              />
            </div>

            {/* Check Selector */}
            <div className='bg-surface p-6 rounded-lg border border-border'>
              <h2 className='text-lg font-semibold text-text-primary mb-4'>
                Select QA Checks
              </h2>
              <div className='space-y-3'>
                {availableChecks.map((check) => (
                  <label
                    key={check.id}
                    className='flex items-start space-x-3 cursor-pointer'
                  >
                    <input
                      type='checkbox'
                      checked={selectedChecks.includes(check.id)}
                      onChange={() => handleCheckToggle(check.id)}
                      className='mt-1 h-4 w-4 text-primary border-border rounded focus:ring-primary'
                    />
                    <div className='flex-1'>
                      <div className='text-text-primary font-medium'>
                        {check.label}
                      </div>
                      <div className='text-sm text-text-secondary'>
                        {check.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Submit Button */}
            <button
              onClick={handleStartScan}
              disabled={!url || selectedChecks.length === 0}
              className='w-full bg-primary hover:bg-primary-hover text-white font-medium py-3 px-6 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
            >
              Perform Website Check
            </button>
          </div>
        )}

        {/* Scanning State */}
        {state === 'scanning' && (
          <div className='bg-surface p-8 rounded-lg border border-border text-center'>
            <div className='mb-4'>
              <div className='inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary'></div>
            </div>
            <h2 className='text-xl font-semibold text-text-primary mb-2'>
              Scanning your website...
            </h2>
            <p className='text-text-secondary mb-4'>
              Progress: {Math.round(progress * 100)}%
            </p>
            <div className='w-full bg-border rounded-full h-2'>
              <div
                className='bg-primary h-2 rounded-full transition-all duration-300'
                style={{ width: `${progress * 100}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Email Dialog */}
        {showEmailDialog && (
          <div className='fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4'>
            <div className='bg-surface p-6 rounded-lg border border-border max-w-md w-full'>
              <h2 className='text-xl font-semibold text-text-primary mb-4'>
                Scan Complete!
              </h2>
              <p className='text-text-secondary mb-4'>
                Enter your email to view results and receive a copy
              </p>
              <input
                type='email'
                placeholder='your@email.com'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className='w-full px-4 py-2 mb-4 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary'
              />
              <button
                onClick={handleEmailSubmit}
                disabled={!email}
                className='w-full bg-primary hover:bg-primary-hover text-white font-medium py-2 px-4 rounded-lg disabled:opacity-50 transition-colors'
              >
                View Results
              </button>
            </div>
          </div>
        )}

        {/* Results */}
        {state === 'complete' && results && (
          <div className='space-y-6'>
            <div className='bg-surface p-6 rounded-lg border border-border'>
              <h2 className='text-2xl font-bold text-text-primary mb-4'>
                Scan Results
              </h2>
              <div className='space-y-4'>
                <div>
                  <span className='text-text-secondary'>URL:</span>{' '}
                  <span className='text-text-primary'>{results.url}</span>
                </div>
                <div>
                  <span className='text-text-secondary'>Status:</span>{' '}
                  <span className='text-text-primary capitalize'>
                    {results.status}
                  </span>
                </div>
                {results.page_counter && (
                  <div className='pt-4 border-t border-border'>
                    <h3 className='font-semibold text-text-primary mb-2'>
                      Page Counter
                    </h3>
                    <p className='text-text-secondary'>
                      Found {results.page_counter.total} pages
                    </p>
                  </div>
                )}
                {results.link_checker &&
                  results.link_checker.issues.length > 0 && (
                    <div className='pt-4 border-t border-border'>
                      <h3 className='font-semibold text-text-primary mb-2'>
                        Link Checker
                      </h3>
                      <p className='text-text-secondary'>
                        Found {results.link_checker.issues.length} issues
                      </p>
                    </div>
                  )}
              </div>
            </div>
            <button
              onClick={handleReset}
              className='w-full bg-surface hover:bg-border text-text-primary font-medium py-2 px-4 rounded-lg border border-border transition-colors'
            >
              Start New Scan
            </button>
          </div>
        )}

        {/* Error State */}
        {state === 'error' && (
          <div className='bg-surface p-6 rounded-lg border border-border'>
            <h2 className='text-xl font-semibold text-red-600 mb-2'>Error</h2>
            <p className='text-text-secondary mb-4'>{error}</p>
            <button
              onClick={handleReset}
              className='bg-primary hover:bg-primary-hover text-white font-medium py-2 px-4 rounded-lg transition-colors'
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
