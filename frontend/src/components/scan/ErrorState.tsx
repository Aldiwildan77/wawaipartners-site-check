interface ErrorStateProps {
  error: string | null;
  onReset: () => void;
}

export function ErrorState({ error, onReset }: ErrorStateProps) {
  return (
    <div className='w-full max-w-md space-y-4 md:space-y-6 text-center px-4 animate-fade-in'>
      <div className='w-14 h-14 md:w-16 md:h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto animate-scale-in'>
        <svg
          width='28'
          height='28'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          className='text-red-500 md:w-8 md:h-8'
        >
          <circle cx='12' cy='12' r='10'></circle>
          <line x1='15' y1='9' x2='9' y2='15'></line>
          <line x1='9' y1='9' x2='15' y2='15'></line>
        </svg>
      </div>
      <div className='space-y-2 animate-slide-up [animation-delay:100ms]'>
        <h2 className='text-xl md:text-2xl font-semibold text-text-primary'>
          Oops! Something went wrong
        </h2>
        <p className='text-sm md:text-base text-text-secondary'>{error}</p>
      </div>
      <button
        onClick={onReset}
        className='bg-primary hover:bg-primary-hover text-white font-medium py-2.5 md:py-3 px-5 md:px-6 rounded-xl transition-all duration-300 hover:scale-105 text-sm md:text-base animate-slide-up [animation-delay:200ms]'
      >
        Try Again
      </button>
    </div>
  );
}
