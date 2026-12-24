import { Globe } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { LOCALE_META, SUPPORTED_LOCALES } from '@/i18n/types';
import { cn } from '@/utils/cn';

interface LanguageSwitcherProps {
  tone?: 'light' | 'dark';
  className?: string;
}

export function LanguageSwitcher({
  tone = 'dark',
  className,
}: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.common.languageLabel}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border p-0.5',
        tone === 'light'
          ? 'border-border-dark bg-charcoal/80'
          : 'border-border-light bg-white/85',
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
              'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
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

