export function ScanningState() {
  return (
    <div className='w-full max-w-md space-y-4 md:space-y-6 text-center px-4'>
      <div className='space-y-4'>
        <div className='flex justify-center'>
          <div className='relative w-16 h-16 md:w-20 md:h-20'>
            <div className='absolute inset-0 border-4 border-border rounded-full'></div>
            <div
              className='absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin'
              style={{ animationDuration: '1s' }}
            ></div>
          </div>
        </div>
        <div className='space-y-2'>
          <h2 className='text-xl md:text-2xl font-medium text-text-primary'>
            Scanning your website
          </h2>
          <p className='text-sm md:text-base text-text-secondary'>This may take a few moments...</p>
        </div>
      </div>
    </div>
  );
}
