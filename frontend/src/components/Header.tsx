import { useNavigate } from 'react-router-dom';

export function Header() {
  const navigate = useNavigate();

  return (
    <div className='fixed top-0 left-0 right-0 bg-primary backdrop-blur-sm z-20 animate-slide-down py-10'>
      <div className='max-w-6xl mx-auto px-4 flex items-center justify-between'>
        <button onClick={() => navigate('/')} className='cursor-pointer w-full'>
          <img
            src='/images/logo/WhiteTexture_02.png'
            alt='SiteCheck'
            className='h-8 align-middle mx-auto'
          />
        </button>
      </div>
    </div>
  );
}
