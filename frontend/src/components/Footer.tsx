export function Footer() {
  return (
    <div className='w-full bg-background/80 backdrop-blur-sm border-t border-border py-3 mt-8'>
      <p className='text-xs text-text-secondary text-center'>
        Made with love by{' '}
        <a
          href='https://wawaipartners.com'
          target='_blank'
          rel='noopener noreferrer'
          className='text-orange-400 hover:text-orange-300 transition-colors font-medium'
        >
          Wawai Partners
        </a>
        {' • '}
        <span className='text-text-secondary/60'>
          Free Website Quality Check
        </span>
      </p>
    </div>
  );
}
