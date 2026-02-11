import type { ScanResult } from '../../lib/api';
import { ContentChecker } from './ContentChecker';
import { EmailsFound } from './EmailsFound';
import { LinkChecker } from './LinkChecker';
import { PageCounter } from './PageCounter';
import { UIAdvice } from './UIAdvice';

interface ResultsViewProps {
  url: string;
  results: ScanResult;
  onReset: () => void;
}

export function ResultsView({ url, results, onReset }: ResultsViewProps) {
  return (
    <div className='w-full max-w-4xl space-y-6'>
      <div className='text-center mb-8'>
        <h2 className='text-3xl font-semibold text-text-primary mb-2'>
          Quality Check Results
        </h2>
        <p className='text-text-secondary break-all'>{url}</p>
      </div>

      <div className='grid gap-6'>
        {results.page_counter && <PageCounter data={results.page_counter} />}

        {results.emails && <EmailsFound emails={results.emails} />}

        {results.link_checker && <LinkChecker data={results.link_checker} />}

        {results.content_checker && (
          <ContentChecker data={results.content_checker} />
        )}

        {results.ui_advice && <UIAdvice data={results.ui_advice} />}
      </div>

      <button
        onClick={onReset}
        className='w-full bg-surface hover:bg-border text-text-primary font-medium py-3 px-6 rounded-xl border border-border transition-colors'
      >
        Start New Scan
      </button>
    </div>
  );
}
