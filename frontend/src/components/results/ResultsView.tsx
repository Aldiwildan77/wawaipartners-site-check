'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { CopyToClipboard } from 'react-copy-to-clipboard-ts';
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
  onReset?: () => void;
  className?: string;
  onPdf?: () => void;
  onQueue?: () => void;
  toolbarSlot?: ReactNode;
}

export function ResultsView({
  url,
  result,
  checks,
  completedAt,
  onReset,
  className,
  onPdf,
  onQueue,
  toolbarSlot,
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
  const [showRawJson, setShowRawJson] = useState(false);
  const [isRawResultCopied, setRawResultCopied] = useState(false);
  const [isResultURLCopied, setResultURLCopied] = useState(false);

  const handleRawResultCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(result, null, 2)).then(() => {
      setRawResultCopied(true);
      setTimeout(() => setRawResultCopied(false), 2000);
    });
  };

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const scrollToSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: true }));
    setTimeout(() => {
      document
        .getElementById(`section-${section}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  useEffect(() => {
    if (!isResultURLCopied) return;

    const timeoutCopied = setTimeout(() => {
      setResultURLCopied(false);
    }, 2000);

    return () => {
      clearTimeout(timeoutCopied);
    };
  }, [isResultURLCopied]);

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
    <div
      className={
        className ??
        'w-full max-w-full md:max-w-6xl py-8 md:py-12 space-y-6 md:space-y-8 animate-fade-in px-4'
      }
    >
      {/* Header */}
      <div className='mb-6 md:mb-8 animate-slide-down flex flex-col md:flex-row md:items-start md:justify-between gap-3 md:gap-x-4'>
        <div className='min-w-0 flex-1'>
          <h2 className='text-lg md:text-2xl font-semibold text-text-primary mb-2'>
            Quality Check Results
          </h2>
          <p className='text-xs md:text-sm text-text-secondary break-all'>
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
        <div className='flex flex-col items-start md:items-end gap-1.5 w-full md:w-auto shrink-0'>
          {/* Row 1: Queue, PDF, Raw */}
          <div className='flex items-center gap-1.5 w-full md:w-auto'>
            {onQueue && (
              <button
                onClick={onQueue}
                className='flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-border/50 text-text-secondary hover:text-text-primary transition-colors text-xs font-medium'
                title='View in Queue'
              >
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <circle cx='12' cy='12' r='3' />
                  <path d='M19.07 4.93a10 10 0 0 1 0 14.14' />
                  <path d='M4.93 4.93a10 10 0 0 0 0 14.14' />
                </svg>
                Queue
              </button>
            )}
            {onPdf && (
              <button
                onClick={onPdf}
                className='flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-border/50 text-text-secondary hover:text-text-primary transition-colors text-xs font-medium'
                title='Export as PDF'
              >
                <svg
                  width='13'
                  height='13'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <polyline points='6 9 6 2 18 2 18 9' />
                  <path d='M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' />
                  <rect x='6' y='14' width='12' height='8' />
                </svg>
                PDF
              </button>
            )}
            <CopyToClipboard
              text={window.location.href}
              onCopy={() => setResultURLCopied(true)}
            >
              <button
                disabled={isResultURLCopied}
                className={`flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-border/50 text-text-secondary hover:text-text-primary transition-colors text-xs font-medium ${isResultURLCopied ? 'cursor-default opacity-70' : 'cursor-pointer'}`}
              >
                <svg
                  xmlns='http://www.w3.org'
                  width='10'
                  height='10'
                  fill='currentColor'
                  viewBox='0 0 16 16'
                >
                  <path
                    fill-rule='evenodd'
                    d='M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V2Zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1H6ZM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1H2Z'
                  />
                </svg>
                {isResultURLCopied ? 'Result URL Copied!' : 'Share Results URL'}
              </button>
            </CopyToClipboard>
            <button
              onClick={() => setShowRawJson((v) => !v)}
              className='flex flex-1 md:flex-none items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-border/50 text-text-secondary hover:text-text-primary transition-colors text-xs font-medium cursor-pointer'
              title='Toggle raw JSON'
            >
              <svg
                width='13'
                height='13'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
                strokeLinecap='round'
                strokeLinejoin='round'
              >
                <polyline points='16 18 22 12 16 6' />
                <polyline points='8 6 2 12 8 18' />
              </svg>
              {showRawJson ? 'Hide' : 'Raw'}
            </button>
          </div>
          {/* Row 2: admin toolbar slot */}
          {toolbarSlot && (
            <div className='flex items-center gap-1.5 w-full md:w-auto'>
              {toolbarSlot}
            </div>
          )}
        </div>
      </div>

      {/* Raw JSON viewer */}
      {showRawJson && (
        <div className='rounded-xl border border-border bg-[#1a1a1a] overflow-auto max-h-[60vh] animate-scale-in'>
          <div className='flex justify-end px-3 pt-2.5'>
            <button
              onClick={handleRawResultCopy}
              className='flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors bg-white/10 hover:bg-white/20 text-green-300'
            >
              {isRawResultCopied ? (
                <>
                  <svg
                    width='12'
                    height='12'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='2.5'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  >
                    <polyline points='20 6 9 17 4 12' />
                  </svg>
                  Copied!
                </>
              ) : (
                <>
                  <svg
                    width='12'
                    height='12'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  >
                    <rect x='9' y='9' width='13' height='13' rx='2' ry='2' />
                    <path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' />
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>
          <pre className='px-4 pb-4 pt-2 text-[11px] leading-relaxed text-green-400 font-mono whitespace-pre'>
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}

      {/* Block / crawl-error banner */}
      {result.crawlError && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex gap-3 items-start ${
            result.isBlocked
              ? 'bg-yellow-50 border-yellow-300 text-yellow-800 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-300'
              : 'bg-red-50 border-red-300 text-red-800 dark:bg-red-900/20 dark:border-red-700 dark:text-red-300'
          }`}
        >
          <span className='text-lg leading-none mt-0.5'>
            {result.isBlocked ? '🚫' : '⚠️'}
          </span>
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
        <button
          onClick={() => scrollToSection('page_counter')}
          className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer'
        >
          <div className='text-lg md:text-xl font-bold text-primary'>
            {result.pageCount}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Pages
          </div>
        </button>
        <button
          onClick={() => scrollToSection('link_checker')}
          className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer'
        >
          <div className='text-lg md:text-xl font-bold text-green-500'>
            {result.linkReport?.ok || 0}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            Links OK
          </div>
        </button>
        <button
          onClick={() => scrollToSection('link_checker')}
          className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer'
        >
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
        </button>
        <button
          onClick={() => scrollToSection('content_checker')}
          className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer'
        >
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
        </button>
        <button
          onClick={() => scrollToSection('ui_advice')}
          className='bg-surface rounded-xl border border-border px-3 py-2.5 md:px-4 md:py-3 text-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer'
        >
          <div className='text-lg md:text-xl font-bold text-primary'>
            {result.uiAdviceReport?.improvements?.length ??
              result.uiAdviceReport?.advice?.length ??
              result.uiAdviceReport?.totalAdvice ??
              0}
          </div>
          <div className='text-[10px] md:text-xs text-text-secondary uppercase tracking-wide'>
            UI Tips
          </div>
        </button>
      </div>

      {/* Result sections */}
      <div className='grid gap-3 md:gap-6 animate-slide-up [animation-delay:200ms]'>
        {checks.includes('page_counter') && (
          <div id='section-page_counter' className='space-y-2'>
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
          <div id='section-link_checker' className='space-y-2'>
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
          <div id='section-content_checker' className='space-y-2'>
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
          <div id='section-ui_advice' className='space-y-2'>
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

      {onReset && (
        <button
          onClick={onReset}
          className='w-full h-10 px-5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm md:text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-sm cursor-pointer'
        >
          Start New Scan
        </button>
      )}
    </div>
  );
}
