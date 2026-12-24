import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface LuxurySelectOption<T extends string = string> {
  value: T;
  label: string;
  dotClassName?: string;
}

interface LuxurySelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: ReadonlyArray<LuxurySelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  menuClassName?: string;
  pill?: boolean;
}

export function LuxurySelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  className,
  menuClassName,
  pill = false,
}: LuxurySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={cn(
          'flex w-full items-center justify-between gap-3 border bg-white px-4 py-2.5 text-sm text-obsidian shadow-[0_6px_18px_-14px_rgba(17,17,17,0.35)] transition-all duration-200 cursor-pointer',
          pill ? 'rounded-full' : 'rounded-md',
          open
            ? 'border-champagne ring-2 ring-champagne/20'
            : 'border-border-light hover:border-champagne/65',
          disabled && 'cursor-not-allowed bg-surface-muted opacity-60',
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5 truncate">
          {selected?.dotClassName && (
            <span
              aria-hidden="true"
              className={cn('h-2 w-2 shrink-0 rounded-full', selected.dotClassName)}
            />
          )}
          <span className="truncate font-medium">{selected?.label}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-4 w-4 shrink-0 text-champagne-deep transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={cn(
              'absolute end-0 z-50 mt-2 w-full min-w-[210px] overflow-hidden rounded-xl border border-champagne/30 bg-white p-1.5 shadow-[0_22px_50px_-14px_rgba(17,17,17,0.22)]',
              menuClassName,
            )}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm transition-colors cursor-pointer',
                    active
                      ? 'bg-champagne/15 font-semibold text-obsidian'
                      : 'text-obsidian/80 hover:bg-ivory hover:text-obsidian',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5 truncate">
                    {opt.dotClassName && (
                      <span
                        aria-hidden="true"
                        className={cn('h-2 w-2 shrink-0 rounded-full', opt.dotClassName)}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {active && (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-champagne-deep"
                    />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

