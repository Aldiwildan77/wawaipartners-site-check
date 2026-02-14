import { useNavigate } from 'react-router-dom';

interface HeaderProps {
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  const navigate = useNavigate();

  return (
    <div className='fixed top-0 left-0 right-0 bg-background/80 backdrop-blur-sm border-b border-border py-3 z-20 animate-slide-down'>
      <div className='max-w-7xl mx-auto px-4 flex items-center justify-between'>
        <button
          onClick={() => navigate('/')}
          className='text-text-primary hover:text-orange-400 transition-colors font-medium cursor-pointer'
        >
          SiteCheck
        </button>

        <div className='flex items-center gap-4'>
          <a
            href='https://wawaipartners.com'
            target='_blank'
            rel='noopener noreferrer'
            className='text-sm text-text-secondary hover:text-orange-400 transition-colors'
          >
            About Us
          </a>
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className='text-text-secondary hover:text-orange-400 transition-colors'
              aria-label='Toggle theme'
            >
              {theme === 'dark' ? (
                <svg
                  width='18'
                  height='18'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <circle cx='12' cy='12' r='5'></circle>
                  <line x1='12' y1='1' x2='12' y2='3'></line>
                  <line x1='12' y1='21' x2='12' y2='23'></line>
                  <line x1='4.22' y1='4.22' x2='5.64' y2='5.64'></line>
                  <line x1='18.36' y1='18.36' x2='19.78' y2='19.78'></line>
                  <line x1='1' y1='12' x2='3' y2='12'></line>
                  <line x1='21' y1='12' x2='23' y2='12'></line>
                  <line x1='4.22' y1='19.78' x2='5.64' y2='18.36'></line>
                  <line x1='18.36' y1='5.64' x2='19.78' y2='4.22'></line>
                </svg>
              ) : (
                <svg
                  width='18'
                  height='18'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                >
                  <path d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'></path>
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
