import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: string;
}

export function Card({
  children,
  padding = 'p-4 md:p-6',
  className = '',
  ...props
}: CardProps) {
  return (
    <div
      className={`bg-background border border-border ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
