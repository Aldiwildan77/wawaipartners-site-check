import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ResultsView } from '../components/results';
import { getScanResult, type ScanResultResponse } from '../lib/api';
import { ThemeToggle } from '../components/ThemeToggle';
import { useTheme } from '../hooks/useTheme';

export function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resultData, setResultData] = useState<ScanResultResponse | null>(null);

  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }

    const fetchResult = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getScanResult(id);

        if (!data.result) {
          throw new Error('No result data available');
        }

        setResultData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load results');
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [id, navigate]);

  const handleReset = () => {
    navigate('/');
  };

  if (loading) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center'>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <div className='text-center animate-fade-in'>
          <div className='w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4'></div>
          <p className='text-text-secondary'>Loading results...</p>
        </div>
      </div>
    );
  }

  if (error || !resultData) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center px-4'>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <div className='text-center max-w-md animate-fade-in'>
          <div className='w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4'>
            <svg
              width='32'
              height='32'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              className='text-red-500'
            >
              <circle cx='12' cy='12' r='10'></circle>
              <line x1='15' y1='9' x2='9' y2='15'></line>
              <line x1='9' y1='9' x2='15' y2='15'></line>
            </svg>
          </div>
          <h2 className='text-xl font-semibold text-text-primary mb-2'>
            Result Not Found
          </h2>
          <p className='text-sm text-text-secondary mb-6'>
            {error || 'This scan result may have expired or does not exist.'}
          </p>
          <button
            onClick={handleReset}
            className='bg-primary hover:bg-primary-hover text-white font-medium py-2.5 px-6 rounded-xl transition-colors'
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (!resultData.result) {
    return (
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center px-4'>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <div className='text-center max-w-md animate-fade-in'>
          <h2 className='text-xl font-semibold text-text-primary mb-2'>
            No Results Available
          </h2>
          <p className='text-sm text-text-secondary mb-6'>
            This scan has not completed yet or the results are not available.
          </p>
          <button
            onClick={handleReset}
            className='bg-primary hover:bg-primary-hover text-white font-medium py-2.5 px-6 rounded-xl transition-colors'
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className='min-h-screen bg-background text-text-primary flex flex-col items-center justify-center px-4 md:px-6 lg:px-8 py-8'>
      <ThemeToggle theme={theme} onToggle={toggleTheme} />
      <ResultsView
        url={resultData.url}
        result={resultData.result}
        checks={resultData.checks}
        completedAt={resultData.completedAt}
        onReset={handleReset}
      />
    </div>
  );
}
