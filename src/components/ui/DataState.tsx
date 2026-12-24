import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { Button } from './Button';
import { cn } from '@/utils/cn';

interface LoadingStateProps {
  label?: string;
  rows?: number;
  variant?: 'skeleton' | 'fullscreen';
  className?: string;
}

export function LoadingState({
  label,
  rows = 3,
  variant = 'skeleton',
  className,
}: LoadingStateProps) {
  const { t } = useI18n();
  const displayLabel = label ?? t.common.loading;

  if (variant === 'fullscreen') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex min-h-[55vh] flex-col items-center justify-center gap-4 px-6 text-center',
          className,
        )}
      >
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-champagne/25 border-t-champagne" />
        <p className="font-display text-xl tracking-wide text-obsidian">
          {displayLabel}
        </p>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('space-y-3 rounded-md border border-border-light bg-white p-6', className)}
    >
      <span className="sr-only">{displayLabel}</span>
      <div className="h-5 w-1/3 animate-pulse rounded-sm bg-beige/60" />
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-12 w-full animate-pulse rounded-sm bg-surface-muted"
        />
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-dashed border-border-light bg-white/70 px-4 py-8 text-center sm:px-6 sm:py-14',
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-champagne/30 bg-champagne/10 text-champagne-deep">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="font-display text-2xl font-medium text-obsidian">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-stone-gray">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  description,
  onRetry,
  className,
}: ErrorStateProps) {
  const { t } = useI18n();
  const displayTitle = title ?? t.common.errorTitle;

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-danger/25 bg-danger/5 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-danger/12 text-danger">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="font-display text-2xl font-medium text-obsidian">
        {displayTitle}
      </h3>
      <p className="mt-2 max-w-md text-sm text-obsidian/75">{description}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-5"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          {t.common.retry}
        </Button>
      )}
    </div>
  );
}

