import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  tone = 'dark',
  showTagline = false,
  className,
}: BrandLogoProps) {
  const { t } = useI18n();
  const textColor = tone === 'light' ? 'text-ivory' : 'text-obsidian';
  const subColor = tone === 'light' ? 'text-beige/70' : 'text-stone-gray';

  return (
    <span className={cn('inline-flex items-center gap-3 select-none', className)}>
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-champagne/45 bg-obsidian text-champagne"
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <path
            d="M16 4L18.6 13.4L28 16L18.6 18.6L16 28L13.4 18.6L4 16L13.4 13.4L16 4Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-xl font-semibold tracking-[0.14em] uppercase',
            textColor,
          )}
        >
          {t.brand.name}
        </span>
        {showTagline && (
          <span
            className={cn(
              'mt-1 text-[10px] font-medium tracking-[0.26em] uppercase',
              subColor,
            )}
          >
            {t.brand.tagline}
          </span>
        )}
      </span>
    </span>
  );
}

