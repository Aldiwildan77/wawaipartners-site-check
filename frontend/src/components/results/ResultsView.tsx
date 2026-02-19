'use client';

import { useState } from 'react';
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

export function ResultsView({
  url,
  result,
  checks,
  completedAt,
  onReset,
}: ResultsViewProps) {
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    page_counter: false,
    emails: false,
    link_checker: false,
    content_checker: false,
    ui_advice: false,
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const totalIssues =
    (result.linkReport?.broken?.length || 0) +
    (result.linkReport?.serverError?.length || 0) +
    (result.linkReport?.blocked?.length || 0) +
    (result.linkReport?.failed?.length || 0);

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
    <div className='w-full max-w-full md:max-w-6xl py-8 md:py-12 space-y-6 md:space-y-8 animate-fade-in px-4'>
      {/* Header */}
      <div className='text-center mb-6 md:mb-8 animate-slide-down'>
        <h2 className='text-lg md:text-2xl font-semibold text-text-primary mb-2'>
          Quality Check Results
        </h2>
        <p className='text-xs md:text-sm text-text-secondary break-all px-2'>
          {url}
          {result.emails && result.emails.length > 0 && (
            <span className='ml-2 text-xs text-text-secondary'>
              • {result.emails.length} email
              {result.emails.length !== 1 ? 's' : ''} found
            </span>
          )}
        </p>
        {formattedDate && (
          <p className='text-[10px] md:text-xs text-text-secondary mt-1'>
            Scanned on {formattedDate}
          </p>
        )}
      </div>

      {/* Block / crawl-error banner */}
      {result.crawlError && (
        <div className={`rounded-xl border px-4 py-3 text-sm flex gap-3 items-start ${
          result.isBlocked
            ? 'bg-yellow-50 border-yellow-300 text-yellow-800 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-300'
            : 'bg-red-50 border-red-300 text-red-800 dark:bg-red-900/20 dark:border-red-700 dark:text-red-300'
        }`}>
          <span className='text-lg leading-none mt-0.5'>{result.isBlocked ? '🚫' : '⚠️'}</span>
          <div>
            <p className='font-semibold mb-0.5'>
              {result.isBlocked
                ? 'This site blocked our crawler'
                : 'Could not fully crawl this site'}
            </p>
            <p className='text-xs opacity-80'>
              {result.isBlocked
                ? 'The website actively rejected our requests (likely Cloudflare or a WAF protecting against bots). Results below may be incomplete or empty.'
                : `Crawl error: ${result.crawlError}`}
            </p>
          </div>
        </div>
      )}

      {/* Summary stats */}
      <div className='grid grid-cols-2 sm:grid-cols-5 gap-2 md:gap-4 animate-slide-up [animation-delay:100ms]'>
        <div className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md'>
          <div className='text-lg md:text-xl font-bold text-primary'>
            {result.pageCount}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Pages
          </div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md'>
          <div className='text-lg md:text-xl font-bold text-green-500'>
            {result.linkReport?.ok || 0}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Links OK
          </div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md'>
          <div
            className={`text-lg md:text-xl font-bold ${
              totalIssues > 0 ? 'text-red-400' : 'text-green-500'
            }`}
          >
            {totalIssues}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Link Issues
          </div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md'>
          <div
            className={`text-lg md:text-xl font-bold ${
              (result.contentReport?.totalIssues || 0) > 0
                ? 'text-yellow-500'
                : 'text-green-500'
            }`}
          >
            {result.contentReport?.totalIssues || 0}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Content Issues
          </div>
        </div>
        <div className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md'>
          <div className='text-lg md:text-xl font-bold text-primary'>
            {result.uiAdviceReport?.totalAdvice || 0}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            UI Tips
          </div>
        </div>
      </div>

      {/* Result sections */}
      <div className='grid gap-3 md:gap-6 animate-slide-up [animation-delay:200ms]'>
        {checks.includes('page_counter') && (
          <div className='space-y-2'>
            <button
              onClick={() => toggleSection('page_counter')}
              className='w-full flex items-center justify-between p-3 md:p-4 bg-surface rounded-xl border border-border hover:bg-border/50 transition-all duration-300'
            >
              <h3 className='text-sm md:text-base font-semibold text-text-primary flex items-center gap-2'>
                <span>📊</span>
                <span>Page Counter</span>
              </h3>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className={`transition-transform ${
                  expandedSections.page_counter ? 'rotate-180' : ''
                }`}
              >
                <polyline points='6 9 12 15 18 9'></polyline>
              </svg>
            </button>
            {expandedSections.page_counter && (
              <div className='animate-scale-in'>
                <PageCounter
                  pageCount={result.pageCount}
                  pages={
                    result.pageUrls || result.pages?.map((p) => p.url) || []
                  }
                  subdomainPageCount={result.subdomainPageCount}
                  subdomainPages={result.subdomainPageUrls || []}
                  sitemapUrlsFound={result.sitemapUrlsFound}
                  sitemapOnlyPages={result.sitemapOnlyPages}
                />
              </div>
            )}
          </div>
        )}

        {result.emails && result.emails.length > 0 && (
          <div className='space-y-2'>
            <button
              onClick={() => toggleSection('emails')}
              className='w-full flex items-center justify-between p-3 md:p-4 bg-surface rounded-xl border border-border hover:bg-border/50 transition-all duration-300'
            >
              <h3 className='text-sm md:text-base font-semibold text-text-primary flex items-center gap-2'>
                <span>📧</span>
                <span>Emails Found</span>
              </h3>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className={`transition-transform ${
                  expandedSections.emails ? 'rotate-180' : ''
                }`}
              >
                <polyline points='6 9 12 15 18 9'></polyline>
              </svg>
            </button>
            {expandedSections.emails && (
              <div className='animate-scale-in'>
                <EmailsFound emails={result.emails} />
              </div>
            )}
          </div>
        )}

        {checks.includes('link_checker') && result.linkReport && (
          <div className='space-y-2'>
            <button
              onClick={() => toggleSection('link_checker')}
              className='w-full flex items-center justify-between p-3 md:p-4 bg-surface rounded-xl border border-border hover:bg-border/50 transition-all duration-300'
            >
              <h3 className='text-sm md:text-base font-semibold text-text-primary flex items-center gap-2'>
                <span>🔗</span>
                <span>Link Checker</span>
              </h3>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className={`transition-transform ${
                  expandedSections.link_checker ? 'rotate-180' : ''
                }`}
              >
                <polyline points='6 9 12 15 18 9'></polyline>
              </svg>
            </button>
            {expandedSections.link_checker && (
              <div className='animate-scale-in'>
                <LinkChecker report={result.linkReport} />
              </div>
            )}
          </div>
        )}

        {checks.includes('content_checker') && result.contentReport && (
          <div className='space-y-2'>
            <button
              onClick={() => toggleSection('content_checker')}
              className='w-full flex items-center justify-between p-3 md:p-4 bg-surface rounded-xl border border-border hover:bg-border/50 transition-all duration-300'
            >
              <h3 className='text-sm md:text-base font-semibold text-text-primary flex items-center gap-2'>
                <span>📝</span>
                <span>Content Checker</span>
              </h3>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className={`transition-transform ${
                  expandedSections.content_checker ? 'rotate-180' : ''
                }`}
              >
                <polyline points='6 9 12 15 18 9'></polyline>
              </svg>
            </button>
            {expandedSections.content_checker && (
              <div className='animate-scale-in'>
                <ContentChecker report={result.contentReport} />
              </div>
            )}
          </div>
        )}

        {checks.includes('ui_advice') && result.uiAdviceReport && (
          <div className='space-y-2'>
            <button
              onClick={() => toggleSection('ui_advice')}
              className='w-full flex items-center justify-between p-3 md:p-4 bg-surface rounded-xl border border-border hover:bg-border/50 transition-all duration-300'
            >
              <h3 className='text-sm md:text-base font-semibold text-text-primary flex items-center gap-2'>
                <span>🎨</span>
                <span>UI/UX Advice</span>
              </h3>
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
                className={`transition-transform ${
                  expandedSections.ui_advice ? 'rotate-180' : ''
                }`}
              >
                <polyline points='6 9 12 15 18 9'></polyline>
              </svg>
            </button>
            {expandedSections.ui_advice && (
              <div className='animate-scale-in'>
                <UIAdvice report={result.uiAdviceReport} />
              </div>
            )}
          </div>
        )}
      </div>

      <button
        onClick={onReset}
        className='w-full h-10 px-5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm md:text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer'
      >
        Start New Scan
      </button>
    </div>
  );
}
