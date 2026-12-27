import type { HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: 'light' | 'dark' | 'ivory';
}

const SURFACE_CLASSES = {
  light: 'bg-surface-light border-border-light text-obsidian shadow-editorial',
  ivory: 'bg-ivory border-border-light text-obsidian',
  dark: 'bg-charcoal border-border-dark text-ivory shadow-dark',
};

export function Card({
  surface = 'light',
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'min-w-0 max-w-full rounded-md border transition-colors',
        SURFACE_CLASSES[surface],
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 border-b border-current/10 px-4 py-4 sm:px-6 sm:py-5',
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('font-display text-xl font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-sm opacity-70', className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-4 py-4 sm:px-6 sm:py-5', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-center justify-between gap-3 border-t border-current/10 px-6 py-4', className)}
      {...props}
    />
  );
}

