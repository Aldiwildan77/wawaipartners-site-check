'use client';

import { useState } from 'react';
import { isValidEmail, isValidUrl } from '../../utils/validation';

interface Check {
  id: string;
  label: string;
  description: string;
  icon: string;
}

interface ScanFormProps {
  url: string;
  onUrlChange: (url: string) => void;
  email: string;
  onEmailChange: (email: string) => void;
  selectedChecks: string[];
  onCheckToggle: (checkId: string) => void;
  onSubmit: () => void;
  availableChecks: Check[];
  showChecksMenu: boolean;
  onToggleChecksMenu: () => void;
}

// const FEATURES = [
//   {
//     icon: '📊',
//     title: 'Page Counter',
//     description:
//       'Crawl your domain and discover every internal page, including subdomains.',
//     color: 'border-blue-500/30 bg-blue-500/5',
//   },
//   {
//     icon: '🔗',
//     title: 'Link Checker',
//     description:
//       'Find broken links, server errors, and buttons that lead nowhere.',
//     color: 'border-orange-500/30 bg-orange-500/5',
//   },
//   {
//     icon: '📝',
//     title: 'Content Checker',
//     description:
//       'Detect spelling issues, grammar problems, and leftover placeholder text.',
//     color: 'border-green-500/30 bg-green-500/5',
//   },
//   {
//     icon: '🎨',
//     title: 'UI/UX Advice',
//     description:
//       'Get AI-powered recommendations for desktop, mobile, and tablet experience.',
//     color: 'border-purple-500/30 bg-purple-500/5',
//   },
// ];

export function ScanForm({
  url,
  onUrlChange,
  email,
  onEmailChange,
  selectedChecks,
  onCheckToggle,
  onSubmit,
  availableChecks,
  showChecksMenu,
  onToggleChecksMenu,
}: ScanFormProps) {
  const [urlTouched, setUrlTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);

  // Validation states
  const urlValid = isValidUrl(url);
  const emailValid = isValidEmail(email);
  const urlError = urlTouched && !urlValid && url.length > 0;
  const emailError = emailTouched && !emailValid && email.length > 0;

  // Form is valid if all required fields are filled and valid
  const isFormValid = urlValid && emailValid && selectedChecks.length > 0;

  return (
    <div className='w-full max-w-full md:max-w-2xl min-h-screen md:min-h-0 py-12 md:py-10 pb-20 space-y-8 md:space-y-10 flex flex-col justify-center animate-fade-in'>
      {/* Header */}
      <div className='text-center space-y-2 md:space-y-4 animate-slide-down'>
        <h1 className='text-2xl md:text-4xl lg:text-5xl font-bold'>
          <span className='bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent'>
            Website Quality Check
          </span>
        </h1>
        <p className='text-text-secondary text-sm md:text-lg max-w-2xl mx-auto px-2 mb-7 md:mb-0'>
          Get a free, comprehensive quality report for your website. Find broken
          links, content issues, and UX improvements in minutes.
        </p>
      </div>

      {/* Input Container - Unified Clean Design */}
      <div className='relative animate-slide-up [animation-delay:100ms]'>
        <div className='bg-surface rounded-xl border border-border p-4 md:p-5 shadow-sm hover:shadow-md transition-shadow duration-300'>
          <div className='flex flex-col gap-3'>
            {/* URL Input Row */}
            <div className='flex items-stretch gap-2'>
              <button
                onClick={onToggleChecksMenu}
                className='shrink-0 w-10 h-10 rounded-lg bg-background hover:bg-border border border-border flex items-center justify-center transition-colors'
                aria-label='Select checks'
              >
                <svg
                  width='16'
                  height='16'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <line x1='12' y1='5' x2='12' y2='19'></line>
                  <line x1='5' y1='12' x2='19' y2='12'></line>
                </svg>
              </button>

              <div className='flex-1 relative'>
                <input
                  type='url'
                  placeholder='Enter website URL...'
                  value={url}
                  required
                  onChange={(e) => onUrlChange(e.target.value)}
                  onBlur={() => setUrlTouched(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && isFormValid) {
                      onSubmit();
                    }
                  }}
                  className={`w-full h-10 bg-background border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 text-sm md:text-base px-3 pr-10 transition-colors ${
                    urlError
                      ? 'border-red-500 focus:ring-red-500/50'
                      : urlValid && url.length > 0
                        ? 'border-green-500 focus:ring-green-500/50'
                        : 'border-border focus:ring-primary/50'
                  }`}
                />
                {url.length > 0 && (
                  <div className='absolute right-3 top-1/2 -translate-y-1/2'>
                    {urlValid ? (
                      <svg
                        width='16'
                        height='16'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        className='text-green-500'
                      >
                        <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
                        <polyline points='22 4 12 14.01 9 11.01'></polyline>
                      </svg>
                    ) : (
                      urlTouched && (
                        <svg
                          width='16'
                          height='16'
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
                      )
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* URL Error Message */}
            {urlError && (
              <p className='text-xs text-red-400 -mt-2 px-1'>
                Please enter a valid URL (e.g., example.com)
              </p>
            )}

            {/* Email Input */}
            <div className='relative'>
              <input
                type='email'
                required
                placeholder='your@email.com'
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                onBlur={() => setEmailTouched(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && isFormValid) {
                    onSubmit();
                  }
                }}
                className={`w-full h-10 bg-background border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 text-sm md:text-base px-3 pr-10 transition-colors ${
                  emailError
                    ? 'border-red-500 focus:ring-red-500/50'
                    : emailValid && email.length > 0
                      ? 'border-green-500 focus:ring-green-500/50'
                      : 'border-border focus:ring-primary/50'
                }`}
              />
              {email.length > 0 && (
                <div className='absolute right-3 top-1/2 -translate-y-1/2'>
                  {emailValid ? (
                    <svg
                      width='16'
                      height='16'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      className='text-green-500'
                    >
                      <path d='M22 11.08V12a10 10 0 1 1-5.93-9.14'></path>
                      <polyline points='22 4 12 14.01 9 11.01'></polyline>
                    </svg>
                  ) : (
                    emailTouched && (
                      <svg
                        width='16'
                        height='16'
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
                    )
                  )}
                </div>
              )}
            </div>

            {/* Email Error Message */}
            {emailError && (
              <p className='text-xs text-red-400 -mt-2 px-1'>
                Please enter a valid email address
              </p>
            )}

            {/* Submit Button */}
            <button
              onClick={onSubmit}
              disabled={!isFormValid}
              className='w-full h-10 px-5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm md:text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-sm'
            >
              Check Now
            </button>
          </div>
        </div>

        {/* Checks Dropdown Menu */}
        {showChecksMenu && (
          <div className='absolute top-full mt-2 left-0 right-0 md:left-0 md:right-auto md:w-96 bg-surface rounded-xl border border-border shadow-lg p-2 z-10 animate-scale-in'>
            <div className='p-2 border-b border-border'>
              <h3 className='text-xs md:text-sm font-medium text-text-primary'>
                Select Quality Checks
              </h3>
            </div>
            <div className='p-1.5 space-y-1'>
              {availableChecks.map((check) => (
                <button
                  key={check.id}
                  onClick={() => onCheckToggle(check.id)}
                  className='w-full flex items-start gap-3 p-2.5 md:p-3 rounded-lg hover:bg-background transition-colors text-left'
                >
                  <div className='shrink-0 w-8 h-8 rounded-lg bg-background border border-border flex items-center justify-center text-base'>
                    {selectedChecks.includes(check.id) ? '✓' : check.icon}
                  </div>
                  <div className='flex-1 min-w-0'>
                    <div className='text-xs md:text-sm font-medium text-text-primary mb-0.5'>
                      {check.label}
                    </div>
                    <div className='text-[10px] md:text-xs text-text-secondary'>
                      {check.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Checks Display */}
      <div className='flex flex-wrap gap-2 md:gap-3 justify-center px-2 animate-slide-up [animation-delay:200ms]'>
        {availableChecks.map((check) => {
          const isActive = selectedChecks.includes(check.id);
          return (
            <button
              key={check.id}
              onClick={() => onCheckToggle(check.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs md:text-sm border transition-all duration-200 hover:scale-105 cursor-pointer ${
                isActive
                  ? 'bg-primary/10 hover:bg-primary/15 text-primary border-primary/30'
                  : 'bg-surface hover:bg-border/50 text-text-secondary border-border opacity-60'
              }`}
            >
              <span className='text-sm md:text-base'>{check.icon}</span>
              <span className='font-medium'>{check.label}</span>
            </button>
          );
        })}
      </div>

      {/* Feature Cards - Collapsible */}
      {/* <div className='space-y-4 animate-slide-up [animation-delay:200ms]'>
        <button
          onClick={() => setShowFeatures(!showFeatures)}
          className='w-full flex items-center justify-center gap-2 py-3 text-text-secondary hover:text-text-primary transition-all duration-300 hover:scale-105'
        >
          <span className='text-sm md:text-base'>
            {showFeatures ? 'Our Features' : 'Show Features'}
          </span>
          <svg
            width='16'
            height='16'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            className={`transition-transform ${showFeatures ? 'rotate-180' : ''}`}
          >
            <polyline points='6 9 12 15 18 9'></polyline>
          </svg>
        </button>

        {showFeatures && (
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-4 px-2 animate-scale-in'>
            {FEATURES.map((feature, index) => (
              <div
                key={feature.title}
                className={`rounded-xl border p-3 md:p-5 ${feature.color} transition-all duration-300 hover:scale-105 hover:shadow-md animate-slide-up`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className='text-xl md:text-2xl mb-1.5 md:mb-2'>
                  {feature.icon}
                </div>
                <h3 className='text-xs md:text-sm font-semibold text-text-primary mb-1'>
                  {feature.title}
                </h3>
                <p className='text-[10px] md:text-xs text-text-secondary leading-relaxed'>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div> */}

      {/* Trust Indicators */}
      <div className='flex flex-wrap items-center justify-center gap-3 md:gap-6 text-[10px] md:text-xs text-text-secondary px-2'>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'></path>
          </svg>
          No account required
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <polyline points='20 6 9 17 4 12'></polyline>
          </svg>
          100% free
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-green-500 md:w-3.5 md:h-3.5'
          >
            <circle cx='12' cy='12' r='10'></circle>
            <polyline points='12 6 12 12 16 14'></polyline>
          </svg>
          Results in minutes
        </span>
      </div>
    </div>
  );
}
