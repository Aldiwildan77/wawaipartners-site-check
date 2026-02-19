interface PageCounterProps {
  pageCount: number;
  pages: string[];
  subdomainPageCount: number;
  subdomainPages: string[];
  sitemapUrlsFound?: number;
  sitemapOnlyPages?: string[];
}

export function PageCounter({
  pageCount,
  pages,
  subdomainPageCount,
  subdomainPages,
  sitemapUrlsFound,
  sitemapOnlyPages,
}: PageCounterProps) {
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

          <div className='grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4'>
            <div className='bg-background px-4 py-3 rounded-lg'>
              <div className='text-sm text-text-secondary'>Total Pages</div>
              <div className='text-2xl font-semibold text-text-primary'>
                {pageCount}
              </div>
            </div>
            {subdomainPageCount > 0 && (
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>
                  Subdomain Pages
                </div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {subdomainPageCount}
                </div>
              </div>
            )}
            {sitemapUrlsFound != null && sitemapUrlsFound > 0 && (
              <div className='bg-background px-4 py-3 rounded-lg'>
                <div className='text-sm text-text-secondary'>Sitemap URLs</div>
                <div className='text-2xl font-semibold text-text-primary'>
                  {sitemapUrlsFound}
                </div>
              </div>
            )}
          </div>

          {pages.length > 0 && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium text-text-primary'>
                All Pages:
              </h4>
              <div className='space-y-1 max-h-80 overflow-y-auto'>
                {pages.map((page, idx) => (
                  <div key={idx} className='bg-background px-3 py-2 rounded-lg'>
                    <a
                      href={page}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-primary hover:underline break-all block'
                    >
                      {page}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subdomainPages.length > 0 && (
            <div className='space-y-2 mt-4'>
              <h4 className='text-sm font-medium text-text-primary'>
                Subdomain Pages:
              </h4>
              <div className='space-y-1 max-h-60 overflow-y-auto'>
                {subdomainPages.map((page, idx) => (
                  <div key={idx} className='bg-background px-3 py-2 rounded-lg'>
                    <a
                      href={page}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-primary hover:underline break-all block cursor-pointer'
                    >
                      {page}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sitemapOnlyPages && sitemapOnlyPages.length > 0 && (
            <div className='space-y-2 mt-4'>
              <h4 className='text-sm font-medium text-text-primary'>
                Sitemap-only Pages ({sitemapOnlyPages.length}):
              </h4>
              <p className='text-xs text-text-secondary'>
                These URLs appear in the sitemap but were not crawled.
              </p>
              <div className='space-y-1 max-h-60 overflow-y-auto'>
                {sitemapOnlyPages.map((page, idx) => (
                  <div key={idx} className='bg-background px-3 py-2 rounded-lg'>
                    <a
                      href={page}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-sm text-primary hover:underline break-all block cursor-pointer'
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
