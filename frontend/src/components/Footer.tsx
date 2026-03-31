import { LogoTexture } from './ui/LogoTexture';

export function Footer() {
  return (
    <div className='w-full'>
      <div className='max-w-6xl mx-auto px-4 py-4 flex items-center justify-center'>
        <a
          href='https://wawaipartners.com'
          target='_blank'
          rel='noopener noreferrer'
        >
          <LogoTexture />
        </a>
      </div>
    </div>
  );
}
