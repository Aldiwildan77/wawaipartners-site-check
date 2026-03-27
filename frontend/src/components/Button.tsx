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
    'font-semibold py-3 px-8 border-2 transition-all duration-200 handy-border';

  const variantStyles = {
    primary: 'bg-primary hover:bg-primary-hover text-background border-background',
    secondary:
      'bg-background hover:bg-border text-text-primary border-text-primary',
    outline:
      'bg-transparent hover:bg-border/30 text-background border-background',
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
