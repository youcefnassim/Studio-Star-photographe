import { Link } from 'react-router-dom';
import { Check, Clock, Film, Images } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { PublicPackageItem } from '@/features/public/types/public.types';
import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';
import { formatHours, formatPriceDZD } from '@/utils/format';

interface PackageCardProps {
  item: PublicPackageItem;
  highlighted?: boolean;
}

export function PackageCard({ item, highlighted = false }: PackageCardProps) {
  const { locale, t } = useI18n();

  return (
    <article
      className={cn(
        'flex h-full min-w-0 flex-col justify-between rounded-md border p-5 transition-all duration-300 sm:p-7',
        highlighted
          ? 'border-champagne bg-obsidian text-ivory shadow-dark'
          : 'border-border-light bg-white text-obsidian shadow-editorial hover:border-champagne/60',
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <Badge tone={highlighted ? 'champagne' : 'ivory'}>
            {item.includes_video ? t.packages.photoAndVideo : t.packages.photoOnly}
          </Badge>
          {highlighted && (
            <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-champagne">
              {t.packages.signature}
            </span>
          )}
        </div>

        <h3
          className={cn(
            'mt-5 font-display text-3xl font-medium',
            highlighted ? 'text-ivory' : 'text-obsidian',
          )}
        >
          {item.name}
        </h3>

        <p
          className={cn(
            'mt-3 text-sm leading-relaxed',
            highlighted ? 'text-beige/75' : 'text-stone-gray',
          )}
        >
          {item.description}
        </p>

        <div
          className={cn(
            'mt-6 border-y py-5',
            highlighted ? 'border-border-dark' : 'border-border-light',
          )}
        >
          <p className="text-[11px] font-medium tracking-[0.18em] uppercase text-champagne-deep">
            {t.packages.startingFrom}
          </p>
          <p
            className={cn(
              'mt-1 font-display text-3xl font-semibold',
              highlighted ? 'text-champagne' : 'text-obsidian',
            )}
          >
            {formatPriceDZD(item.indicative_price, locale)}
          </p>

          <div
            className={cn(
              'mt-4 flex flex-wrap gap-4 text-xs',
              highlighted ? 'text-beige/80' : 'text-obsidian/75',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-champagne" />
              {formatHours(item.duration_hours, locale)} {t.packages.coverageSuffix}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Images className="h-3.5 w-3.5 text-champagne" />
              ~{item.estimated_photos} {t.packages.photosApprox}
            </span>
            {item.includes_video && (
              <span className="inline-flex items-center gap-1.5">
                <Film className="h-3.5 w-3.5 text-champagne" />
                {t.packages.filmIncluded}
              </span>
            )}
          </div>
        </div>

        <ul className="mt-6 space-y-3">
          {item.features.map((feature) => (
            <li
              key={feature}
              className={cn(
                'flex items-start gap-2.5 text-sm',
                highlighted ? 'text-beige/85' : 'text-obsidian/80',
              )}
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 pt-2">
        <Link to={`${ROUTES.BOOKING}?package=${encodeURIComponent(item.id)}`}>
          <Button
            variant={highlighted ? 'champagne' : 'obsidian'}
            className="w-full"
          >
            {t.packages.choosePackage}
          </Button>
        </Link>
      </div>
    </article>
  );
}
