import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ButtonVariant =
  | 'champagne'
  | 'obsidian'
  | 'outline'
  | 'outline-light'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  champagne:
    'bg-champagne text-obsidian hover:bg-champagne-soft active:bg-champagne-deep border border-champagne/80 shadow-sm',
  obsidian:
    'bg-obsidian text-ivory hover:bg-charcoal border border-obsidian',
  outline:
    'bg-transparent text-obsidian border border-obsidian/25 hover:border-champagne hover:text-obsidian',
  'outline-light':
    'bg-transparent text-ivory border border-beige/30 hover:border-champagne hover:text-champagne',
  ghost:
    'bg-transparent text-obsidian hover:bg-beige/40 border border-transparent',
  danger:
    'bg-danger text-ivory hover:bg-danger/90 border border-danger',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs tracking-[0.08em]',
  md: 'h-11 px-5 text-xs tracking-[0.12em]',
  lg: 'h-12 px-7 text-xs tracking-[0.14em]',
};

export function Button({
  variant = 'champagne',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-sm font-medium uppercase transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
}

