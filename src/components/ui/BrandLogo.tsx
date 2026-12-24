import photostarLogo from '@/assets/brand/photostar-logo.jpg';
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
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-2.5 select-none sm:gap-3',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-champagne/55 bg-black p-0.5 shadow-xs sm:h-11 sm:w-11"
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
            'truncate font-display text-base font-semibold tracking-[0.14em] uppercase sm:text-xl',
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

