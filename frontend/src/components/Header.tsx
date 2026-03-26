import { useNavigate } from 'react-router-dom';

export function Header() {
  const navigate = useNavigate();

  return (
    <div className='fixed top-0 left-0 right-0 bg-primary backdrop-blur-sm border-b border-border py-3 z-20 animate-slide-down'>
      <div className='max-w-6xl mx-auto px-4 flex items-center justify-between'>
        <button onClick={() => navigate('/')} className='cursor-pointer'>
          <img
            src='/images/logo/WhiteTexture_02.png'
            alt='SiteCheck'
            className='h-8'
          />
        </button>

        <a
          href='https://wawaipartners.com'
          target='_blank'
          rel='noopener noreferrer'
          className='text-sm text-white/80 hover:text-white transition-colors'
        >
          About Us
        </a>
      </div>
    </div>
  );
}
