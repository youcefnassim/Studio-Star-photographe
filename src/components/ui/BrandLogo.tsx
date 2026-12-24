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
    <span className={cn('inline-flex items-center gap-3 select-none', className)}>
      <span
        aria-hidden="true"
        className="flex h-10 w-[3.75rem] shrink-0 items-center justify-center overflow-hidden rounded-sm border border-champagne/45 bg-black p-0.5 shadow-xs"
      >
        <img
          src={photostarLogo}
          alt=""
          className="h-full w-full object-contain"
        />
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

