import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface LuxurySelectOption<T extends string = string> {
  value: T;
  label: string;
  searchText?: string;
  dotClassName?: string;
}

interface LuxurySelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: ReadonlyArray<LuxurySelectOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  noResultsLabel?: string;
  className?: string;
  menuClassName?: string;
  pill?: boolean;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function LuxurySelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  placeholder,
  searchable = false,
  searchPlaceholder = 'Rechercher...',
  noResultsLabel = 'Aucun résultat',
  className,
  menuClassName,
  pill = false,
}: LuxurySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selected =
    options.find((opt) => opt.value === value) ??
    (placeholder !== undefined ? undefined : options[0]);

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const needle = normalizeSearch(query);
    return options.filter((opt) =>
      normalizeSearch(`${opt.label} ${opt.searchText ?? ''}`).includes(needle),
    );
  }, [options, query, searchable]);

  useEffect(() => {
    if (!open || !searchable) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setQuery('');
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
    <div ref={rootRef} className={cn('relative w-full min-w-0 max-w-full', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => {
            if (prev) setQuery('');
            return !prev;
          });
        }}
        className={cn(
          'flex min-h-[42px] w-full min-w-0 max-w-full items-center justify-between gap-3 border bg-white px-4 py-2.5 text-sm text-obsidian shadow-[0_6px_18px_-14px_rgba(17,17,17,0.35)] transition-all duration-200 cursor-pointer',
          pill ? 'rounded-full' : 'rounded-md',
          open
            ? 'border-champagne ring-2 ring-champagne/20'
            : 'border-border-light hover:border-champagne/65',
          disabled && 'cursor-not-allowed bg-surface-muted opacity-60',
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden text-start">
          {selected?.dotClassName && (
            <span
              aria-hidden="true"
              className={cn('h-2 w-2 shrink-0 rounded-full', selected.dotClassName)}
            />
          )}
          <span
            className={cn(
              'block truncate',
              selected ? 'font-medium text-obsidian' : 'text-stone-gray/80',
            )}
          >
            {selected ? selected.label : (placeholder ?? '')}
          </span>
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
              'absolute start-0 z-50 mt-2 w-full min-w-0 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-champagne/30 bg-white p-1.5 shadow-[0_22px_50px_-14px_rgba(17,17,17,0.22)]',
              menuClassName,
            )}
          >
            {searchable && (
              <div className="mb-1.5 border-b border-border-light/80 px-1.5 pb-1.5">
                <div className="relative flex items-center">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute start-2.5 h-3.5 w-3.5 text-stone-gray"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border border-border-light bg-ivory/60 py-1.5 ps-8 pe-3 text-xs text-obsidian placeholder:text-stone-gray/75 focus:border-champagne focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="max-h-64 overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-stone-gray">
                  {noResultsLabel}
                </p>
              ) : (
                filteredOptions.map((opt) => {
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
                        setQuery('');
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
                            className={cn(
                              'h-2 w-2 shrink-0 rounded-full',
                              opt.dotClassName,
                            )}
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
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

