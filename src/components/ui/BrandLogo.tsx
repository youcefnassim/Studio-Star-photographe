import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

export function BrandLogo({
  tone = 'dark',
  showTagline = false,
  compact = false,
  className,
}: BrandLogoProps) {
  const { t } = useI18n();
  const textColor = tone === 'light' ? 'text-ivory' : 'text-obsidian';
  const subColor = tone === 'light' ? 'text-beige/70' : 'text-stone-gray';

  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center select-none',
        compact ? 'gap-2.5' : 'gap-2.5 sm:gap-3',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-champagne/55 bg-black p-0.5 shadow-xs',
          compact ? 'h-9 w-9' : 'h-10 w-10 sm:h-11 sm:w-11',
        )}
      >
        <img
          src={photostarLogo}
          alt=""
          className="h-full w-full scale-105 object-contain"
        />
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            'truncate font-display font-semibold uppercase',
            compact
              ? 'text-[14px] tracking-[0.08em]'
              : 'text-base tracking-[0.14em] sm:text-xl',
            textColor,
          )}
        >
          {t.brand.name}
        </span>
        {showTagline && (
          <span
            className={cn(
              'mt-1 hidden truncate text-[10px] font-medium tracking-[0.26em] uppercase sm:block',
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

