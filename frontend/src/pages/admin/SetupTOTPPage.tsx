import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

type ScanData = {
  qrCodeDataUrl: string;
  secret: string;
};

type Step = 'loading' | 'choice' | 'fresh' | 'scan' | 'done' | 'removed';

export function SetupTOTPPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('loading');
  const [scanData, setScanData] = useState<ScanData | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/totp/setup', {
        credentials: 'include',
      });
      if (res.status === 401) {
        navigate(adminPath('/login'));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to check status');
      setStep(data.alreadySetup ? 'choice' : 'fresh');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setStep('fresh');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/totp/setup', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to generate setup');
      setScanData(data);
      setStep('scan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/totp/setup', {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || 'Failed to remove authenticator');
      setStep('removed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/totp/setup/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: confirmCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to confirm setup');
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setConfirmCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleCopySecret = () => {
    if (scanData?.secret) {
      navigator.clipboard.writeText(scanData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const stepSubtitle: Partial<Record<Step, string>> = {
    loading: 'Checking your setup...',
    choice: 'Authenticator already configured',
    fresh: 'Set up two-factor authentication',
    scan: 'Scan the QR code with your authenticator app',
    done: 'Your authenticator is configured',
    removed: 'Authenticator removed',
  };

  return (
    <div className='min-h-screen flex items-center justify-center bg-background px-4'>
      <div className='w-full max-w-md'>
        {/* Header */}
        <div className='text-center mb-8'>
          <div className='inline-flex items-center justify-center w-16 h-16 bg-primary rounded-full mb-4'>
            <span className='text-3xl'>🔑</span>
          </div>
          <h1 className='text-2xl font-bold text-text-primary mb-2'>
            Authenticator Setup
          </h1>
          <p className='text-sm text-text-secondary'>{stepSubtitle[step]}</p>
        </div>

        {/* Card */}
        <div className='bg-surface border border-border rounded-xl p-6 shadow-sm'>
          {/* Error */}
          {error && (
            <div className='mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg'>
              <p className='text-sm text-red-600 dark:text-red-400'>{error}</p>
            </div>
          )}

          {/* Loading */}
          {step === 'loading' && (
            <div className='flex justify-center py-8'>
              <span className='w-8 h-8 border-2 border-border border-t-primary rounded-full animate-spin' />
            </div>
          )}

          {/* Choice — already has TOTP */}
          {step === 'choice' && (
            <div className='space-y-4'>
              <div className='p-4 bg-amber-50 dark:bg-amber-900/15 border border-amber-300 dark:border-amber-700 rounded-lg'>
                <p className='text-sm font-medium text-amber-800 dark:text-amber-300 mb-1'>
                  Authenticator already active
                </p>
                <p className='text-sm text-amber-700 dark:text-amber-400'>
                  You already have an authenticator app set up. If you replace
                  it or scan a new QR code,
                  <strong>
                    {' '}
                    your current authenticator app will stop working immediately
                  </strong>{' '}
                  and you will need to re-scan with the new code.
                </p>
              </div>

              <p className='text-sm text-text-secondary'>
                What would you like to do?
              </p>

              <div className='space-y-2'>
                <button
                  type='button'
                  onClick={handleGenerate}
                  disabled={loading}
                  className='w-full flex items-center gap-4 px-4 py-4 bg-background border border-border rounded-lg hover:border-primary hover:bg-primary-subtle transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left'
                >
                  <span className='text-2xl'>🔄</span>
                  <div>
                    <div className='font-medium text-text-primary'>
                      Replace with a new setup
                    </div>
                    <div className='text-xs text-text-secondary'>
                      Generate a new QR code — your current app will need to be
                      re-configured
                    </div>
                  </div>
                  {loading && (
                    <span className='ml-auto w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin' />
                  )}
                </button>

                <button
                  type='button'
                  onClick={handleRemove}
                  disabled={loading}
                  className='w-full flex items-center gap-4 px-4 py-4 bg-background border border-red-300 dark:border-red-800 rounded-lg hover:border-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left'
                >
                  <span className='text-2xl'>🗑️</span>
                  <div>
                    <div className='font-medium text-red-600 dark:text-red-400'>
                      Remove authenticator
                    </div>
                    <div className='text-xs text-text-secondary'>
                      Disable 2FA — you will sign in with email code only
                    </div>
                  </div>
                </button>
              </div>

              <Link
                to='/admin'
                className='block text-center text-sm text-text-secondary hover:text-text-primary transition-colors'
              >
                Cancel
              </Link>
            </div>
          )}

          {/* Fresh — no TOTP yet */}
          {step === 'fresh' && (
            <div className='space-y-4 text-center'>
              <p className='text-sm text-text-secondary'>
                Protect your admin account with an authenticator app (Google
                Authenticator, Authy, etc.).
              </p>
              <button
                type='button'
                onClick={handleGenerate}
                disabled={loading}
                className='w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium'
              >
                {loading ? (
                  <span className='flex items-center justify-center gap-2'>
                    <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                    Generating...
                  </span>
                ) : (
                  'Set Up Authenticator'
                )}
              </button>
              <Link
                to='/admin'
                className='block text-sm text-text-secondary hover:text-text-primary transition-colors'
              >
                Skip for now
              </Link>
            </div>
          )}

          {/* Scan & Confirm */}
          {step === 'scan' && scanData && (
            <div className='space-y-5'>
              {/* QR Code */}
              <div className='flex flex-col items-center gap-3'>
                <p className='text-sm text-text-secondary text-center'>
                  Scan this QR code with Google Authenticator, Authy, or any
                  TOTP app:
                </p>
                <div className='p-3 bg-white rounded-xl border border-border inline-block'>
                  <img
                    src={scanData.qrCodeDataUrl}
                    alt='TOTP QR Code'
                    className='w-48 h-48'
                  />
                </div>
              </div>

              {/* Manual Secret */}
              <div>
                <p className='text-xs text-text-secondary mb-1'>
                  Or enter the secret manually:
                </p>
                <div className='flex items-center gap-2'>
                  <code className='flex-1 px-3 py-2 bg-background border border-border rounded-lg text-xs font-mono text-text-primary break-all'>
                    {scanData.secret}
                  </code>
                  <button
                    type='button'
                    onClick={handleCopySecret}
                    className='px-3 py-2 text-xs text-text-secondary hover:text-text-primary border border-border rounded-lg hover:bg-background transition-colors whitespace-nowrap'
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Confirm Code */}
              <form onSubmit={handleConfirm} className='space-y-3'>
                <div>
                  <label
                    htmlFor='confirmCode'
                    className='block text-sm font-medium text-text-primary mb-2'
                  >
                    Enter the 6-digit code to confirm
                  </label>
                  <input
                    type='text'
                    id='confirmCode'
                    value={confirmCode}
                    onChange={(e) =>
                      setConfirmCode(
                        e.target.value.replace(/\D/g, '').slice(0, 6),
                      )
                    }
                    required
                    maxLength={6}
                    className='w-full px-4 py-3 bg-background border border-border rounded-lg text-text-primary text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all'
                    placeholder='000000'
                    disabled={loading}
                    autoComplete='off'
                    autoFocus
                  />
                </div>

                <button
                  type='submit'
                  disabled={loading || confirmCode.length !== 6}
                  className='w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium'
                >
                  {loading ? (
                    <span className='flex items-center justify-center gap-2'>
                      <span className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin' />
                      Confirming...
                    </span>
                  ) : (
                    'Confirm Setup'
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Done */}
          {step === 'done' && (
            <div className='space-y-4 text-center'>
              <div className='inline-flex items-center justify-center w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full'>
                <span className='text-3xl'>✅</span>
              </div>
              <div>
                <h2 className='text-lg font-semibold text-text-primary mb-1'>
                  Setup Complete!
                </h2>
                <p className='text-sm text-text-secondary'>
                  Your authenticator app is now configured. It will be required
                  on future logins.
                </p>
              </div>
              <Link
                to='/admin'
                className='block w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors font-medium text-center'
              >
                Back to Dashboard
              </Link>
            </div>
          )}

          {/* Removed */}
          {step === 'removed' && (
            <div className='space-y-4 text-center'>
              <div className='inline-flex items-center justify-center w-16 h-16 bg-text-secondary/10 rounded-full'>
                <span className='text-3xl'>🔓</span>
              </div>
              <div>
                <h2 className='text-lg font-semibold text-text-primary mb-1'>
                  Authenticator Removed
                </h2>
                <p className='text-sm text-text-secondary'>
                  Two-factor authentication has been disabled. You will sign in
                  with email code only.
                </p>
              </div>
              <Link
                to='/admin'
                className='block w-full px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors font-medium text-center'
              >
                Back to Dashboard
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
