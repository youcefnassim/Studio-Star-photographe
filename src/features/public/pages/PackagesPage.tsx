import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { PackageCard } from '@/features/public/components/PackageCard';
import { getLocalizedFallbackPackages } from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';
import { useI18n } from '@/hooks/useI18n';

export function PackagesPage() {
  const { locale, t } = useI18n();
  const { data, isLoading, isError, error, refetch } = usePublicPackages();
  const displayedPackages =
    data?.source === 'preview_fallback'
      ? getLocalizedFallbackPackages(locale)
      : (data?.packages ?? []);

  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">{t.packages.badge}</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            {t.packages.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            {t.packages.description}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        {data?.source === 'preview_fallback' && (
          <div className="mb-8 flex items-start gap-3 rounded-md border border-champagne/35 bg-champagne/10 px-4 py-3.5 text-xs text-obsidian">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne-deep" />
            <p>
              <strong>{t.packages.previewBannerPrefix}</strong>{' '}
              {t.packages.previewBannerText}
            </p>
          </div>
        )}

        {isLoading && <LoadingState rows={4} />}

        {isError && (
          <ErrorState
            description={
              error instanceof Error
                ? error.message
                : t.common.errorTitle
            }
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading && !isError && data && displayedPackages.length === 0 && (
          <EmptyState
            title={t.packages.emptyTitle}
            description={t.packages.emptyDesc}
            action={
              <Link to={ROUTES.BOOKING}>
                <Button variant="champagne">{t.packages.emptyCta}</Button>
              </Link>
            }
          />
        )}

        {!isLoading && !isError && displayedPackages.length > 0 && (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:pb-0">
            {displayedPackages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className="w-[84vw] max-w-[340px] shrink-0 snap-center lg:w-auto lg:max-w-none"
              >
                <PackageCard
                  item={pkg}
                  highlighted={idx === 1}
                />
              </div>
            ))}
          </div>
        )}

        <div className="mt-14 rounded-md border border-border-light bg-white p-8 text-center sm:p-10">
          <h2 className="font-display text-3xl font-medium text-obsidian">
            {t.packages.customTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-stone-gray">
            {t.packages.customDesc}
          </p>
          <div className="mt-6">
            <Link to={`${ROUTES.BOOKING}?service=Custom%20Package`}>
              <Button variant="obsidian">{t.packages.customCta}</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

