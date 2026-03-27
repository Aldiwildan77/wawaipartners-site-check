function Tooltip({ text }: { text: string }) {
  return (
    <div className='relative group'>
      <span className='cursor-default text-primary/50 text-xs leading-none select-none'>
        ⓘ
      </span>
      <div className='absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10 w-52 rounded-lg bg-background border border-border px-3 py-2 text-xs text-text-primary shadow-lg pointer-events-none'>
        {text}
        <div className='absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-border' />
      </div>
    </div>
  );
}

interface PageCounterProps {
  pageCount: number;
  pages: string[];
  subdomainPageCount: number;
  subdomainPages: string[];
  sitemapUrlsFound?: number;
  sitemapOnlyPages?: string[];
}

export function PageCounter({
  pages,
  subdomainPageCount,
  subdomainPages,
  sitemapUrlsFound,
  sitemapOnlyPages,
}: PageCounterProps) {
  const allPages = [...pages, ...subdomainPages, ...(sitemapOnlyPages ?? [])];

  return (
    <div className='bg-background handy-border border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 handy-border flex items-center justify-center text-xl md:text-2xl'>
          📊
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-3 md:mb-4'>
            Page Counter
          </h3>

          <div className='grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4'>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='flex items-center gap-1 text-sm text-text-primary'>
                Total Unique Pages
                <Tooltip text='All unique pages found across the main domain and any subdomains.' />
              </div>
              <div className='text-2xl font-semibold text-text-primary'>
                {allPages.length}
              </div>
            </div>
            {subdomainPageCount > 0 && (
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='flex items-center gap-1 text-sm text-text-primary'>
                  Subdomain Pages
                  <Tooltip text='Pages found on subdomains. Already counted in Total Pages.' />
                </div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {subdomainPageCount}
                </div>
              </div>
            )}
            {sitemapUrlsFound != null && sitemapUrlsFound > 0 && (
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='flex items-center gap-1 text-sm text-text-primary'>
                  Sitemap URLs
                  <Tooltip text='URLs discovered via sitemap.xml. Already included in Total Pages.' />
                </div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {sitemapUrlsFound}
                </div>
              </div>
            )}
          </div>

          {allPages.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                All Pages
              </h4>
              <div className='space-y-1 max-h-80 overflow-y-auto'>
                {allPages.map((page, idx) => (
                  <div
                    key={idx}
                    className='bg-background px-3 py-2 rounded-lg flex items-start gap-2'
                  >
                    <span className='text-xs text-text-primary shrink-0 w-6 text-right pt-0.5'>
                      {idx + 1}.
                    </span>
                    <a
                      href={page}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-text-primary hover:underline break-all'
                    >
                      {page}
                    </a>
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
