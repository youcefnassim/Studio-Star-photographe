import type { HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export type BadgeTone =
  | 'champagne'
  | 'obsidian'
  | 'ivory'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  champagne: 'bg-champagne/15 text-champagne-deep border-champagne/35',
  obsidian: 'bg-obsidian text-ivory border-obsidian',
  ivory: 'bg-beige/55 text-obsidian border-border-light',
  success: 'bg-success/12 text-success border-success/30',
  warning: 'bg-warning/12 text-warning border-warning/30',
  danger: 'bg-danger/12 text-danger border-danger/30',
  neutral: 'bg-stone-gray/15 text-obsidian/75 border-stone-gray/30',
};

export function Badge({
  tone = 'champagne',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.08em] uppercase',
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

