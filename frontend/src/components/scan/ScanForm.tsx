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
  onSubmit: () => Promise<void>;
  availableChecks: Check[];
}

export function ScanForm({
  url,
  onUrlChange,
  email,
  onEmailChange,
  selectedChecks,
  onCheckToggle,
  onSubmit,
  availableChecks,
}: ScanFormProps) {
  const [urlTouched, setUrlTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [checksTouched, setChecksTouched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Validation states
  const urlValid = isValidUrl(url);
  const emailValid = isValidEmail(email);
  const urlError = urlTouched && !urlValid && url.length > 0;
  const emailError = emailTouched && !emailValid && email.length > 0;
  const checksError = checksTouched && selectedChecks.length === 0;

  // Form is valid if all required fields are filled and valid
  const isFormValid = urlValid && emailValid && selectedChecks.length > 0;

  const handleSubmit = async () => {
    setChecksTouched(true);
    if (!isFormValid) return;
    setIsLoading(true);
    try {
      await onSubmit();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className='w-full max-w-full md:max-w-2xl md:min-h-0 pb-10 space-y-2 md:space-y-6 flex flex-col justify-center animate-fade-in'>
      <div className='py-4' />

      {/* Header */}
      <div className='text-center space-y-2 md:space-y-4 animate-slide-down'>
        <h1 className='font-display text-2xl md:text-3xl lg:text-4xl font-bold text-background'>
          Web Page Counter & QA Assistant
        </h1>
        <div className='space-y-1 px-2'>
          <p className='text-background text-sm md:text-lg max-w-xl mx-auto px-2'>
            Get a comprehensive assessment of any website
          </p>
          <p className='text-background text-sm md:text-lg max-w-xl mx-auto px-2'>
            sent directly to your email.
          </p>
        </div>
      </div>

      {/* Input Container - Unified Clean Design */}
      <div className='relative animate-slide-up [animation-delay:100ms] max-w-2xl mx-auto w-full overflow-hidden'>
        <div className='p-4 md:p-5 transition-shadow duration-300'>
          <div className='flex flex-col gap-3'>
            {/* URL Input */}
            <div>
              <p className='text-background text-xs md:text-sm mb-2'>
                Website URL
              </p>
              <div
                className={`relative h-10 bg-background border-2 ${
                  urlError
                    ? 'border-accent'
                    : urlValid && url.length > 0
                      ? 'border-secondary'
                      : 'border-background'
                }`}
              >
                <input
                  id='field-url'
                  type='url'
                  placeholder='Enter your website URL'
                  value={url}
                  required
                  onChange={(e) => onUrlChange(e.target.value)}
                  onBlur={() => setUrlTouched(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && isFormValid) {
                      onSubmit();
                    }
                  }}
                  className='w-full h-full bg-background text-text-primary placeholder-text-secondary outline-none text-sm md:text-base px-3 pr-10 transition-colors'
                />
                {url.length > 0 && (
                  <div className='absolute right-3 top-1/2 -translate-y-1/2 flex items-center'>
                    {urlValid ? (
                      <svg
                        width='16'
                        height='16'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        className='text-secondary'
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
                          className='text-accent'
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
              <p className='text-xs text-accent -mt-2 px-1'>
                Please provide a valid URL (e.g., example.com)
              </p>
            )}

            {/* Email Input */}
            <div>
              <p className='text-background text-xs md:text-sm mb-2'>
                Email Address
              </p>
              <div
                className={`relative h-10 bg-background border-2 ${
                  emailError
                    ? 'border-accent'
                    : emailValid && email.length > 0
                      ? 'border-secondary'
                      : 'border-background'
                }`}
              >
                <input
                  id='field-email'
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
                  className='w-full h-full bg-background text-text-primary placeholder-text-secondary outline-none text-sm md:text-base px-3 pr-10 transition-colors'
                />
                {email.length > 0 && (
                  <div className='absolute right-3 top-1/2 -translate-y-1/2 flex items-center'>
                    {emailValid ? (
                      <svg
                        width='16'
                        height='16'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'
                        className='text-secondary'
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
                          className='text-accent'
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

            {/* Email Error Message */}
            {emailError && (
              <p className='text-xs text-accent -mt-2 px-1'>
                Please provide a valid email address
              </p>
            )}

            {/* Check Selection */}
            <div className='space-y-2 pt-1'>
              <p className='text-xs md:text-sm text-background px-1'>
                Select which reports you want done{' '}
                <span className='text-accent'>*</span>
              </p>
              <div className='flex flex-wrap gap-2'>
                {availableChecks.map((check) => {
                  const isActive = selectedChecks.includes(check.id);
                  return (
                    <button
                      key={check.id}
                      onClick={() => {
                        setChecksTouched(true);
                        onCheckToggle(check.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm border-2 transition-all duration-200 hover:scale-105 cursor-pointer ${
                        isActive
                          ? 'bg-background text-primary border-background font-semibold'
                          : 'bg-transparent text-background border-background/60 hover:border-background'
                      }`}
                    >
                      <span className='text-sm md:text-base'>
                        <img
                          src={check.icon}
                          alt={check.label}
                          className={`w-5 h-5 transition-all ${isActive ? 'icon-active' : ''}`}
                        />
                      </span>
                      <span className='font-medium'>{check.label}</span>
                    </button>
                  );
                })}
              </div>
              {checksError && (
                <p className='text-xs text-accent px-1'>
                  Please select at least one analysis
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              onClick={handleSubmit}
              disabled={!isFormValid || isLoading}
              className='w-full h-10 px-5 bg-background hover:bg-border text-primary font-semibold text-sm md:text-base border-2 border-background transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-1 cursor-pointer'
            >
              {isLoading ? (
                <span className='flex items-center justify-center gap-2'>
                  <svg
                    className='animate-spin h-4 w-4'
                    viewBox='0 0 24 24'
                    fill='none'
                  >
                    <circle
                      className='opacity-25'
                      cx='12'
                      cy='12'
                      r='10'
                      stroke='currentColor'
                      strokeWidth='4'
                    ></circle>
                    <path
                      className='opacity-75'
                      fill='currentColor'
                      d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                    ></path>
                  </svg>
                  Starting...
                </span>
              ) : (
                'Begin Scan'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Trust Indicators */}
      <div className='flex flex-wrap items-center justify-center gap-3 md:gap-6 text-[10px] md:text-xs text-background px-2'>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-secondary md:w-3.5 md:h-3.5'
          >
            <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'></path>
          </svg>
          No Sign-Up required
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-secondary md:w-3.5 md:h-3.5'
          >
            <polyline points='20 6 9 17 4 12'></polyline>
          </svg>
          Totally Free
        </span>
        <span className='flex items-center gap-1'>
          <svg
            width='12'
            height='12'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            className='text-secondary md:w-3.5 md:h-3.5'
          >
            <circle cx='12' cy='12' r='10'></circle>
            <polyline points='12 6 12 12 16 14'></polyline>
          </svg>
          Results In Minutes
        </span>
      </div>
    </div>
  );
}
