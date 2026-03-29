interface EmailsFoundProps {
  emails: string[];
}

export function EmailsFound({ emails }: EmailsFoundProps) {
  if (!emails || emails.length === 0) return null;

  return (
    <div className='bg-background handy-border border border-border p-4 md:p-6'>
      <div className='flex items-start gap-3 md:gap-4'>
        <div className='shrink-0 w-10 h-10 md:w-12 md:h-12 bg-primary/10 handy-border flex items-center justify-center text-xl md:text-2xl'>
          📧
        </div>
        <div className='flex-1'>
          <h3 className='text-base md:text-lg font-semibold text-text-primary mb-2'>
            Email Addresses Found
          </h3>
          <p className='text-sm md:text-base text-text-primary mb-4'>
            Found {emails.length} email address(es) on the website
          </p>
          <div className='flex flex-wrap gap-2'>
            {emails.map((email, idx) => (
              <span
                key={idx}
                className='inline-flex items-center px-3 py-1.5 bg-background border border-border handy-border text-sm text-text-primary font-mono '
              >
                {email}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
