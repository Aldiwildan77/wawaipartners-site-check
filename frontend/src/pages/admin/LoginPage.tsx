import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

export function LoginPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'method' | 'otp' | 'totp'>(
    'email',
  );
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to verify email');
      }

      setStep(data.hasTOTP ? 'method' : 'otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleChooseEmail = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to send email code');
      }

      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleChooseTOTP = () => {
    setStep('totp');
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to verify code');
      }

      navigate(adminPath('/'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/verify-totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, code }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to verify code');
      }

      navigate(adminPath('/'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToEmail = () => {
    setStep('email');
    setCode('');
    setError(null);
  };

  const stepSubtitle: Record<typeof step, string> = {
    email: 'Sign in with your admin email',
    method: 'Choose how you want to verify',
    otp: 'Check your email for a 6-digit code',
    totp: 'Open your authenticator app',
  };

  return (
    <div className='min-h-screen flex items-center justify-center bg-background px-4'>
      <div className='w-full max-w-md'>
        {/* Header */}
        <div className='text-center mb-8'>
          <div className='inline-flex items-center justify-center w-16 h-16 bg-primary rounded-md mb-4'>
            <span className='text-3xl'>🔐</span>
          </div>
          <h1 className='text-2xl font-bold text-text-primary mb-2'>
            Admin Access
          </h1>
          <p className='text-sm text-text-primary'>{stepSubtitle[step]}</p>
        </div>

        {/* Card */}
        <div className='bg-background border border-border rounded-xl p-6 shadow-sm'>
          {/* Error */}
          {error && (
            <div className='mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg'>
              <p className='text-sm text-red-600 dark:text-red-400'>{error}</p>
            </div>
          )}

          {/* Step 1 — Email */}
          {step === 'email' && (
            <form onSubmit={handleRequestCode} className='space-y-4'>
              <div>
                <label
                  htmlFor='email'
                  className='block text-sm font-medium text-text-primary mb-2'
                >
                  Email Address
                </label>
                <input
                  type='email'
                  id='email'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className='w-full px-4 py-2.5 bg-background border border-border rounded-lg text-text-primary placeholder-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all'
                  placeholder='admin@example.com'
                  disabled={loading}
                  autoFocus
                />
              </div>

              <button
                type='submit'
                disabled={loading}
                className='w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium'
              >
                {loading ? (
                  <span className='flex items-center justify-center gap-2'>
                    <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                    Checking...
                  </span>
                ) : (
                  'Continue with Email'
                )}
              </button>
            </form>
          )}

          {/* Step 2 — Method Picker (TOTP users only) */}
          {step === 'method' && (
            <div className='space-y-3'>
              <p className='text-sm text-text-primary mb-4'>
                Signed in as{' '}
                <strong className='text-text-primary'>{email}</strong>
              </p>

              <button
                type='button'
                onClick={handleChooseEmail}
                disabled={loading}
                className='w-full flex items-center gap-4 px-4 py-4 bg-background border border-border rounded-lg hover:border-primary hover:bg-primary-subtle transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left'
              >
                <span className='text-2xl'>📧</span>
                <div>
                  <div className='font-medium text-text-primary'>
                    Send email code
                  </div>
                  <div className='text-xs text-text-primary'>
                    We'll send a 6-digit code to your email
                  </div>
                </div>
                {loading && (
                  <span className='ml-auto w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin' />
                )}
              </button>

              <button
                type='button'
                onClick={handleChooseTOTP}
                disabled={loading}
                className='w-full flex items-center gap-4 px-4 py-4 bg-background border border-border rounded-lg hover:border-amber-500 hover:bg-amber-50/50 dark:hover:bg-amber-900/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left'
              >
                <span className='text-2xl'>📱</span>
                <div>
                  <div className='font-medium text-text-primary'>
                    Use authenticator app
                  </div>
                  <div className='text-xs text-text-primary'>
                    Enter the code from your authenticator app
                  </div>
                </div>
              </button>

              <button
                type='button'
                onClick={handleBackToEmail}
                disabled={loading}
                className='w-full px-4 py-2 text-sm text-text-primary hover:text-text-primary border border-primary/40 text-text-primary rounded-lg hover:bg-primary/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
              >
                Change Email
              </button>
            </div>
          )}

          {/* Step 3a — Email OTP */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOTP} className='space-y-4'>
              <div>
                <label
                  htmlFor='code'
                  className='block text-sm font-medium text-text-primary mb-2'
                >
                  Email Verification Code
                </label>
                <input
                  type='text'
                  id='code'
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  required
                  maxLength={6}
                  className='w-full px-4 py-3 bg-background border border-border rounded-lg text-text-primary text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all'
                  placeholder='000000'
                  disabled={loading}
                  autoComplete='off'
                  autoFocus
                />
                <p className='mt-2 text-xs text-text-primary'>
                  We sent a 6-digit code to <strong>{email}</strong>
                </p>
              </div>

              <button
                type='submit'
                disabled={loading || code.length !== 6}
                className='w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium'
              >
                {loading ? (
                  <span className='flex items-center justify-center gap-2'>
                    <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                    Verifying...
                  </span>
                ) : (
                  'Verify Code'
                )}
              </button>

              <button
                type='button'
                onClick={handleBackToEmail}
                disabled={loading}
                className='w-full px-4 py-2 text-sm text-text-primary hover:text-text-primary border border-primary/40 text-text-primary rounded-lg hover:bg-primary/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
              >
                Change Email
              </button>
            </form>
          )}

          {/* Step 3b — TOTP (amber accent) */}
          {step === 'totp' && (
            <form onSubmit={handleVerifyTOTP} className='space-y-4'>
              <div>
                <label
                  htmlFor='totpCode'
                  className='block text-sm font-medium text-text-primary mb-2'
                >
                  Authenticator Code
                </label>
                <div className='rounded-lg bg-amber-50 dark:bg-amber-900/10 p-1'>
                  <input
                    type='text'
                    id='totpCode'
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    required
                    maxLength={6}
                    className='w-full px-4 py-3 bg-background border border-amber-400 dark:border-amber-600 rounded-lg text-text-primary text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all'
                    placeholder='000000'
                    disabled={loading}
                    autoComplete='off'
                    autoFocus
                  />
                </div>
                <p className='mt-2 text-xs text-text-primary'>
                  Enter the current 6-digit code from your app
                </p>
              </div>

              <button
                type='submit'
                disabled={loading || code.length !== 6}
                className='w-full px-4 py-2.5 bg-accent hover:bg-accent/90 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium'
              >
                {loading ? (
                  <span className='flex items-center justify-center gap-2'>
                    <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                    Verifying...
                  </span>
                ) : (
                  'Verify Code'
                )}
              </button>

              <button
                type='button'
                onClick={handleBackToEmail}
                disabled={loading}
                className='w-full px-4 py-2 text-sm text-text-primary hover:text-text-primary border border-primary/40 text-text-primary rounded-lg hover:bg-primary/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
              >
                Start Over
              </button>
            </form>
          )}
        </div>

        {/* Footer help text */}
        <p className='text-center text-text-primary text-xs mt-6'>
          Only authorized admin emails can access the dashboard
        </p>
      </div>
    </div>
  );
}
