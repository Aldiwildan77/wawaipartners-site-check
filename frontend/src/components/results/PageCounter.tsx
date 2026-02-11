interface PageCounterProps {
  data: {
    total: number;
    pages: string[];
    subdomain_count?: number;
    subdomain_pages?: string[];
  };
}

export function PageCounter({ data }: PageCounterProps) {
  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          📊
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-3 md:mb-4'>
            Page Counter
          </h3>

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4'>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Total Pages</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {data.total}
              </div>
            </div>
            {data.subdomain_count !== undefined && data.subdomain_count > 0 && (
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>
                  Subdomain Pages
                </div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {data.subdomain_count}
                </div>
              </div>
            )}
          </div>

          {data.pages && data.pages.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                All Pages:
              </h4>
              <div className='space-y-1 max-h-80 overflow-y-auto'>
                {data.pages.map((page, idx) => (
                  <div
                    key={idx}
                    className='text-sm text-text-secondary bg-background px-3 py-2 rounded-lg break-all hover:text-text-primary transition-colors'
                  >
                    {page}
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.subdomain_pages && data.subdomain_pages.length > 0 && (
            <div className='space-y-2 mt-4'>
              <h4 className='text-sm font-medium text-text-primary'>
                Subdomain Pages:
              </h4>
              <div className='space-y-1 max-h-60 overflow-y-auto'>
                {data.subdomain_pages.map((page, idx) => (
                  <div
                    key={idx}
                    className='text-sm text-text-secondary bg-background px-3 py-2 rounded-lg break-all hover:text-text-primary transition-colors'
                  >
                    {page}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
