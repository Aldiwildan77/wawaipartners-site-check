interface EmailsFoundProps {
  emails: string[];
}

export function EmailsFound({ emails }: EmailsFoundProps) {
  if (!emails || emails.length === 0) return null;

  return (
    <div className='bg-surface rounded-xl border border-border p-6'>
      <div className='flex items-start gap-4'>
        <div className='shrink-0 w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-2xl'>
          📧
        </div>
        <div className='flex-1'>
          <h3 className='text-lg font-semibold text-text-primary mb-2'>
            Email Addresses Found
          </h3>
          <p className='text-text-secondary mb-4'>
            Found {emails.length} email address(es) on the website
          </p>
          <div className='flex flex-wrap gap-2'>
            {emails.map((email, idx) => (
              <span
                key={idx}
                className='inline-flex items-center px-3 py-1.5 bg-background border border-border rounded-lg text-sm text-text-primary font-mono'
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
