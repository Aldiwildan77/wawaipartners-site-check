import type { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline';
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: ButtonProps) {
  const baseStyles =
    'font-semibold py-3 px-8 rounded-xl transition-all duration-200';

  const variantStyles = {
    primary: 'bg-primary hover:bg-primary-hover text-white',
    secondary:
      'bg-surface hover:bg-border text-text-primary border border-border',
    outline:
      'bg-transparent hover:bg-border text-text-primary border border-border',
  };

  return (
    <button
      className={`${baseStyles} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
