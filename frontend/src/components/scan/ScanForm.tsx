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

  // Validation states
  const urlValid = isValidUrl(url);
  const emailValid = isValidEmail(email);
  const urlError = urlTouched && !urlValid && url.length > 0;
  const emailError = emailTouched && !emailValid && email.length > 0;
  const checksError = checksTouched && selectedChecks.length === 0;

  // Form is valid if all required fields are filled and valid
  const isFormValid = urlValid && emailValid && selectedChecks.length > 0;

  const handleSubmit = () => {
    setChecksTouched(true);
    if (isFormValid) onSubmit();
  };

  return (
    <div className='w-full max-w-full md:max-w-2xl min-h-screen md:min-h-0 py-12 md:py-10 pb-20 space-y-8 md:space-y-10 flex flex-col justify-center animate-fade-in'>
      {/* Header */}
      <div className='text-center space-y-2 md:space-y-4 animate-slide-down'>
        <h1 className='text-2xl md:text-3xl lg:text-4xl font-bold'>
          <span className='bg-linear-to-r from-primary via-accent to-primary bg-clip-text text-transparent'>
            Websites Page Counter & QA Assistant
          </span>
        </h1>
        <p className='text-text-secondary text-sm md:text-lg max-w-2xl mx-auto px-2 mb-7 md:mb-0'>
          Get a comprehensive assessment of any website send directly to your
          email. Just add the website and your email and the results will be
          sent to you in a few minutes!
        </p>
      </div>

      {/* Input Container - Unified Clean Design */}
      <div className='relative animate-slide-up [animation-delay:100ms]'>
        <div className='bg-surface rounded-xl border border-border p-4 md:p-5 shadow-sm hover:shadow-md transition-shadow duration-300'>
          <div className='flex flex-col gap-3'>
            {/* URL Input */}
            <div>
              <p className='text-text-secondary text-xs md:text-sm mb-2'>
                Website URL
              </p>
              <div className='relative'>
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
                  className={`w-full h-10 bg-background border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 text-sm md:text-base px-3 pr-10 transition-colors ${
                    urlError
                      ? 'border-red-500 focus:ring-red-500/50'
                      : urlValid && url.length > 0
                        ? 'border-green-500 focus:ring-green-500/50'
                        : 'border-border focus:ring-primary/50'
                  }`}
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
                Please provide a valid URL (e.g., example.com)
              </p>
            )}

            {/* Email Input */}
            <div>
              <p className='text-text-secondary text-xs md:text-sm mb-2'>
                Email Address
              </p>
              <div className='relative'>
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
                  className={`w-full h-10 bg-background border rounded-lg text-text-primary placeholder-text-secondary outline-none focus:ring-2 text-sm md:text-base px-3 pr-10 transition-colors ${
                    emailError
                      ? 'border-red-500 focus:ring-red-500/50'
                      : emailValid && email.length > 0
                        ? 'border-green-500 focus:ring-green-500/50'
                        : 'border-border focus:ring-primary/50'
                  }`}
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
            </div>

            {/* Email Error Message */}
            {emailError && (
              <p className='text-xs text-red-400 -mt-2 px-1'>
                Please provide a valid email address
              </p>
            )}

            {/* Check Selection */}
            <div className='space-y-2 pt-1'>
              <p className='text-xs text-text-secondary px-1'>
                Select which reports you want done{' '}
                <span className='text-red-400'>*</span>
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs md:text-sm border transition-all duration-200 hover:scale-105 cursor-pointer ${
                        isActive
                          ? 'bg-primary/10 hover:bg-primary/15 text-primary border-primary/30'
                          : 'bg-background hover:bg-border/50 text-text-secondary border-border'
                      }`}
                    >
                      <span className='text-sm md:text-base'>{check.icon}</span>
                      <span className='font-medium'>{check.label}</span>
                    </button>
                  );
                })}
              </div>
              {checksError && (
                <p className='text-xs text-red-400 px-1'>
                  Please select at least one analysis
                </p>
              )}
            </div>

            {/* Submit Button */}
            <button
              onClick={handleSubmit}
              disabled={!isFormValid}
              className='w-full h-10 px-5 bg-linear-to-r from-primary to-accent hover:opacity-90 text-white rounded-lg font-semibold text-sm md:text-base transition-opacity disabled:opacity-50 disabled:cursor-not-allowed shadow-sm mt-1 cursor-pointer'
            >
              Begin Scan
            </button>
          </div>
        </div>
      </div>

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
            className='text-green-500 md:w-3.5 md:h-3.5'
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
            className='text-green-500 md:w-3.5 md:h-3.5'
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
