import type { CrawlResult } from '../../lib/api';
import { ContentChecker } from './ContentChecker';
import { EmailsFound } from './EmailsFound';
import { LinkChecker } from './LinkChecker';
import { PageCounter } from './PageCounter';
import { UIAdvice } from './UIAdvice';

interface ResultsViewProps {
  url: string;
  result: CrawlResult;
  checks: string[];
  completedAt: string;
  onReset: () => void;
}

export function ResultsView({ url, result, checks, completedAt, onReset }: ResultsViewProps) {
  const totalIssues =
    (result.linkReport?.broken?.length || 0) +
    (result.linkReport?.serverError?.length || 0) +
    (result.linkReport?.failed?.length || 0) +
    (result.contentReport?.totalIssues || 0);

  const formattedDate = completedAt
    ? new Date(completedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className='w-full max-w-4xl space-y-4 md:space-y-6'>
      {/* Header */}
      <div className='text-center mb-6 md:mb-8'>
        <h2 className='text-2xl md:text-3xl font-semibold text-text-primary mb-2'>
          Quality Check Results
        </h2>
        <p className='text-sm md:text-base text-text-secondary break-all px-4'>{url}</p>
        {formattedDate && (
          <p className='text-xs text-text-secondary mt-1'>Scanned on {formattedDate}</p>
        )}
      </div>

      {/* Summary stats */}
      <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
        <div className='bg-surface rounded-xl border border-border px-4 py-3 text-center'>
          <div className='text-2xl font-bold text-primary'>{result.pageCount}</div>
          <div className='text-xs text-text-secondary uppercase tracking-wide'>Pages</div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-4 py-3 text-center'>
          <div className='text-2xl font-bold text-green-500'>{result.linkReport?.ok || 0}</div>
          <div className='text-xs text-text-secondary uppercase tracking-wide'>Links OK</div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-4 py-3 text-center'>
          <div className={`text-2xl font-bold ${totalIssues > 0 ? 'text-red-400' : 'text-green-500'}`}>
            {totalIssues}
          </div>
          <div className='text-xs text-text-secondary uppercase tracking-wide'>Issues</div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-4 py-3 text-center'>
          <div className='text-2xl font-bold text-primary'>{result.uiAdviceReport?.totalAdvice || 0}</div>
          <div className='text-xs text-text-secondary uppercase tracking-wide'>Tips</div>
        </div>
      </div>

      {/* Result sections */}
      <div className='grid gap-4 md:gap-6'>
        {checks.includes('page_counter') && (
          <PageCounter
            pageCount={result.pageCount}
            pages={result.pageUrls || result.pages?.map((p) => p.url) || []}
            subdomainPageCount={result.subdomainPageCount}
            subdomainPages={result.subdomainPageUrls || []}
          />
        )}

        {result.emails && result.emails.length > 0 && (
          <EmailsFound emails={result.emails} />
        )}

        {checks.includes('link_checker') && result.linkReport && (
          <LinkChecker report={result.linkReport} />
        )}

        {checks.includes('content_checker') && result.contentReport && (
          <ContentChecker report={result.contentReport} />
        )}

        {checks.includes('ui_advice') && result.uiAdviceReport && (
          <UIAdvice report={result.uiAdviceReport} />
        )}
      </div>

      <button
        onClick={onReset}
        className='w-full bg-surface hover:bg-border text-text-primary font-medium py-2.5 md:py-3 px-4 md:px-6 rounded-xl border border-border transition-colors text-sm md:text-base'
      >
        Start New Scan
      </button>
    </div>
  );
}
