import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  accent?: 'default' | 'champagne' | 'success' | 'warning';
  progress?: number;
  progressLabel?: string;
  to?: string;
}

const ACCENT_BORDER = {
  default: 'border-border-light',
  champagne: 'border-champagne/55',
  success: 'border-success/35',
  warning: 'border-warning/40',
};

const PROGRESS_FILL = {
  default: 'bg-champagne',
  champagne: 'bg-champagne',
  success: 'bg-success',
  warning: 'bg-warning',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = 'default',
  progress,
  progressLabel,
  to,
}: StatCardProps) {
  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : null;

  const content = (
    <div
      className={cn(
        'min-w-0 rounded-md border bg-white p-3.5 shadow-editorial transition-colors sm:p-5',
        ACCENT_BORDER[accent],
        to && 'hover:border-champagne hover:bg-ivory/40',
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-[10px] font-semibold tracking-[0.12em] uppercase text-stone-gray sm:text-[11px] sm:tracking-[0.14em]">
          {label}
        </p>
        {icon && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-obsidian text-champagne sm:h-8 sm:w-8">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2.5 break-words font-display text-2xl font-semibold text-obsidian sm:mt-3 sm:text-3xl">
        {value}
      </p>
      {clampedProgress !== null && (
        <div className="mt-3 space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                PROGRESS_FILL[accent],
              )}
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
          {progressLabel && (
            <p className="text-[10px] font-medium text-stone-gray">
              {progressLabel}
            </p>
          )}
        </div>
      )}
      {hint && <p className="mt-1.5 text-[11px] text-stone-gray sm:text-xs">{hint}</p>}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block min-w-0">
        {content}
      </Link>
    );
  }

  return content;
}
