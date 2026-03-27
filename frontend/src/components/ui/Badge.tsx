import type { HTMLAttributes } from 'react';

type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  default: 'bg-border text-text-primary border border-border',
  primary: 'bg-primary/15 text-primary border border-primary/30',
  success: 'bg-secondary/15 text-secondary border border-secondary/30',
  danger: 'bg-accent/15 text-accent border border-accent/30',
  warning: 'bg-accent/10 text-accent border border-accent/20',
  info: 'bg-primary/10 text-primary border border-primary/20',
};

export function Badge({
  children,
  variant = 'default',
  className = '',
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold ${VARIANT_STYLES[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  className = '',
}: {
  status: string;
  className?: string;
}) {
  const variantMap: Record<string, BadgeVariant> = {
    completed: 'success',
    running: 'info',
    active: 'info',
    pending: 'warning',
    waiting: 'warning',
    delayed: 'default',
    failed: 'danger',
    error: 'danger',
    private: 'default',
    unlisted: 'info',
    public: 'success',
  };
  return (
    <Badge variant={variantMap[status] ?? 'default'} className={className}>
      {status}
    </Badge>
  );
}
