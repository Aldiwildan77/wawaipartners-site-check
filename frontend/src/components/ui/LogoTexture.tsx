// i dont get the merged textured image, so i use this hahaha
function LogoTexture() {
  return (
    <a
      href='https://wawaipartners.com'
      target='_blank'
      rel='noopener noreferrer'
      aria-label='Visit Wawai Partners website'
    >
      <div className='flex flex-col items-center justify-center w-32'>
        <img
          src='/images/logo/webp/White/Wawai Textured Stack Logo White.webp'
          alt='Wawai Partners Icon'
          className='w-full h-full'
        />
      </div>
    </a>
  );
}

export { LogoTexture };
