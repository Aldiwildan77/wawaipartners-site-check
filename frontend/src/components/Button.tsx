import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  // On cream/white bg — teal button (for modals, admin pages)
  primary:
    'bg-primary hover:bg-primary-hover text-background border-text-primary',
  // On cream/white bg — subtle secondary
  secondary:
    'bg-background hover:bg-border text-text-primary border-text-primary',
  // On teal bg — cream button (for main landing page)
  outline:
    'bg-background hover:bg-border text-primary border-background',
  // Destructive action
  danger:
    'bg-accent hover:bg-accent/90 text-background border-text-primary',
  // Minimal, no fill
  ghost:
    'bg-transparent hover:bg-border text-text-primary border-border',
};

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: ButtonProps) {
  const baseStyles =
    'font-semibold py-3 px-8 border-2 transition-all duration-200 handy-border disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <button
      className={`${baseStyles} ${VARIANT_STYLES[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
