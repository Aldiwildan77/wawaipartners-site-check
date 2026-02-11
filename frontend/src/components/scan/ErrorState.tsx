interface ErrorStateProps {
  error: string | null;
  onReset: () => void;
}

export function ErrorState({ error, onReset }: ErrorStateProps) {
  return (
    <div className='w-full max-w-md space-y-6 text-center'>
      <div className='w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto'>
        <svg
          width='32'
          height='32'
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
      </div>
      <div className='space-y-2'>
        <h2 className='text-2xl font-semibold text-text-primary'>
          Oops! Something went wrong
        </h2>
        <p className='text-text-secondary'>{error}</p>
      </div>
      <button
        onClick={onReset}
        className='bg-primary hover:bg-primary-hover text-white font-medium py-3 px-6 rounded-xl transition-colors'
      >
        Try Again
      </button>
    </div>
  );
}
