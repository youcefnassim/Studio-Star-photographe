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
        'rounded-md border bg-white p-5 shadow-editorial',
        ACCENT_BORDER[accent],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-stone-gray">
          {label}
        </p>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-obsidian text-champagne">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl font-semibold text-obsidian">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-stone-gray">{hint}</p>}
    </div>
  );
}

