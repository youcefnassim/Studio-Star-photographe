import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  accent?: 'default' | 'champagne' | 'success' | 'warning';
}

const ACCENT_BORDER = {
  default: 'border-border-light',
  champagne: 'border-champagne/50',
  success: 'border-success/35',
  warning: 'border-warning/40',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = 'default',
}: StatCardProps) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-md border bg-white p-3.5 shadow-editorial sm:p-5',
        ACCENT_BORDER[accent],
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
      {hint && <p className="mt-1 text-[11px] text-stone-gray sm:text-xs">{hint}</p>}
    </div>
  );
}

