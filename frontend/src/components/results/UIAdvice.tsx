interface UIAdviceProps {
  report: {
    summary: string;
    improvements: string[];
  };
}

export function UIAdvice({ report }: UIAdviceProps) {
  return (
    <div className='bg-surface rounded-xl border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 rounded-xl flex items-center justify-center text-xl md:text-2xl'>
          🎨
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-3'>
            UI/UX Recommendations
          </h3>

          {report.summary && (
            <p className='text-sm md:text-base text-text-secondary mb-4 leading-relaxed'>
              {report.summary}
            </p>
          )}

          {report.improvements.length > 0 && (
            <div className='mb-4'>
              <h4 className='text-sm font-semibold text-text-primary mb-2'>
                Improvement Opportunities
              </h4>
              <ul className='space-y-2'>
                {report.improvements.map((item, idx) => (
                  <li key={idx} className='flex items-start gap-2 text-sm text-text-secondary'>
                    <span className='shrink-0 mt-0.5 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold'>
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className='text-sm text-text-secondary border-t border-border pt-3 mt-2'>
            Want to implement these improvements?{' '}
            <a
              href='https://wawaipartners.com'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:text-primary-hover font-medium'
            >
              Contact Wawai Partners →
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
