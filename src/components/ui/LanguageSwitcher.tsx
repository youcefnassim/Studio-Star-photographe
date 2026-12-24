import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { LOCALE_META, SUPPORTED_LOCALES } from '@/i18n/types';
import { cn } from '@/utils/cn';

interface LanguageSwitcherProps {
  tone?: 'light' | 'dark';
  variant?: 'dropdown' | 'inline';
  className?: string;
}

export function LanguageSwitcher({
  tone = 'dark',
  variant = 'dropdown',
  className,
}: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || variant !== 'dropdown') return;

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
  }, [open, variant]);

  if (variant === 'inline') {
    return (
      <div
        role="group"
        aria-label={t.common.languageLabel}
        className={cn(
          'inline-flex items-center gap-1 rounded-full border p-1',
          tone === 'light'
            ? 'border-champagne/25 bg-charcoal/70'
            : 'border-border-light bg-white/90',
          className,
        )}
      >
        <Globe
          aria-hidden="true"
          className={cn(
            'mx-1.5 h-3.5 w-3.5 shrink-0',
            tone === 'light' ? 'text-champagne' : 'text-champagne-deep',
          )}
        />
        {SUPPORTED_LOCALES.map((code) => {
          const meta = LOCALE_META[code];
          const active = locale === code;
          return (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={active}
              title={meta.nativeLabel}
              onClick={() => setLocale(code)}
              className={cn(
                'flex-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                active
                  ? 'bg-champagne text-obsidian'
                  : tone === 'light'
                    ? 'text-beige/80 hover:text-ivory'
                    : 'text-obsidian/70 hover:text-obsidian',
              )}
            >
              {meta.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  const currentMeta = LOCALE_META[locale];

  return (
    <div ref={rootRef} className={cn('relative inline-block', className)}>
      <button
        type="button"
        aria-label={t.common.languageLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-colors cursor-pointer',
          tone === 'light'
            ? 'border-champagne/30 bg-charcoal/65 text-ivory hover:border-champagne'
            : 'border-border-light bg-white/90 text-obsidian hover:border-champagne',
        )}
      >
        <Globe
          aria-hidden="true"
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            tone === 'light' ? 'text-champagne' : 'text-champagne-deep',
          )}
        />
        <span lang={locale}>{currentMeta.shortLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-3 w-3 shrink-0 transition-transform duration-200',
            open && 'rotate-180',
            tone === 'light' ? 'text-beige/70' : 'text-stone-gray',
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.common.languageLabel}
          className={cn(
            'absolute end-0 z-50 mt-2 w-40 overflow-hidden rounded-xl border p-1.5 shadow-dark backdrop-blur-xl',
            tone === 'light'
              ? 'border-champagne/25 bg-obsidian/96 text-ivory'
              : 'border-border-light bg-white text-obsidian shadow-editorial',
          )}
        >
          {SUPPORTED_LOCALES.map((code) => {
            const meta = LOCALE_META[code];
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                role="option"
                lang={code}
                aria-selected={active}
                onClick={() => {
                  setLocale(code);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? tone === 'light'
                      ? 'bg-champagne/18 text-champagne-soft'
                      : 'bg-champagne/15 text-obsidian'
                    : tone === 'light'
                      ? 'text-beige/80 hover:bg-charcoal hover:text-ivory'
                      : 'text-obsidian/80 hover:bg-ivory',
                )}
              >
                <span>{meta.nativeLabel}</span>
                {active && (
                  <Check
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      tone === 'light' ? 'text-champagne' : 'text-champagne-deep',
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

