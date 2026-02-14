import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { ResultsView } from '../components/results';
import { useTheme } from '../hooks/useTheme';
import { getScanResult, type ScanResultResponse } from '../lib/api';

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

    if (typeof id !== 'string' || id.length === 0) {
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
      <div className='min-h-screen bg-background text-text-primary flex items-center justify-center relative overflow-hidden'>
        <Header theme={theme} onToggleTheme={toggleTheme} />

        {/* Decorative gradient backgrounds */}
        <div className='fixed top-0 left-0 w-full h-64 bg-linear-to-b from-primary/5 via-accent/3 to-transparent pointer-events-none' />
        <div className='fixed bottom-0 right-0 w-96 h-96 bg-linear-to-tl from-orange-500/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none' />

        <div className='text-center animate-fade-in relative z-10'>
          <div className='relative w-20 h-20 mx-auto mb-6'>
            <div className='absolute inset-0 border-4 border-border rounded-full'></div>
            <div className='absolute inset-0 border-4 border-orange-400 border-t-transparent rounded-full animate-spin'></div>
            <div className='absolute inset-0 flex items-center justify-center'>
              <div className='w-3 h-3 bg-orange-400 rounded-full animate-pulse'></div>
            </div>
          </div>
          <p className='text-lg font-medium bg-linear-to-r from-primary via-orange-400 to-primary bg-clip-text text-transparent animate-pulse'>
            Loading results...
          </p>
          <p className='text-sm text-text-secondary mt-2'>Please wait</p>
        </div>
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
            Result Not Found
          </h2>
          <p className='text-sm text-text-secondary mb-8 animate-slide-up [animation-delay:100ms]'>
            {error || 'This scan result may have expired or does not exist.'}
          </p>
          <Button onClick={handleReset} className='animate-slide-up [animation-delay:200ms]'>
            ← Go Home
          </Button>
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
          <Button onClick={handleReset} className='animate-slide-up [animation-delay:200ms]'>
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
        />
      </div>

      <Footer />
    </div>
  );
}
