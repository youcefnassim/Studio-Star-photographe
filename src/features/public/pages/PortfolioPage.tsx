import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Maximize2 } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { LightboxModal } from '@/components/gallery/LightboxModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/DataState';
import {
  getLocalizedPortfolioCategories,
  getLocalizedPortfolioItems,
} from '@/features/public/data/publicEditorialContent';
import { usePublicPortfolio } from '@/features/public/hooks/usePublicPortfolio';
import type { PortfolioCategorySlug } from '@/features/public/types/public.types';
import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';

export function PortfolioPage() {
  const { category } = useParams<{ category?: string }>();
  const { locale, t } = useI18n();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const categories = useMemo(
    () => getLocalizedPortfolioCategories(locale),
    [locale],
  );
  const { data: portfolioResult } = usePublicPortfolio(locale);
  const allItems = useMemo(
    () => portfolioResult?.items ?? getLocalizedPortfolioItems(locale),
    [locale, portfolioResult?.items],
  );
  const validSlugs = useMemo(
    () => new Set<string>(categories.map((c) => c.slug)),
    [categories],
  );

  const activeCategory: PortfolioCategorySlug | 'all' =
    category && validSlugs.has(category)
      ? (category as PortfolioCategorySlug)
      : 'all';

  const activeMeta = categories.find((c) => c.slug === activeCategory);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return allItems;
    return allItems.filter((item) => item.category === activeCategory);
  }, [activeCategory, allItems]);

  return (
    <div className="bg-ivory">
      {/* En-tête éditorial */}
      <section className="border-b border-border-light bg-obsidian py-16 text-ivory sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">{t.portfolio.badge}</Badge>
          <h1 className="mt-4 font-display text-4xl font-medium text-ivory sm:text-6xl">
            {activeMeta ? activeMeta.label : t.portfolio.allTitle}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-beige/80">
            {activeMeta ? activeMeta.description : t.portfolio.allDescription}
          </p>

          {/* Filtres catégories */}
          <nav
            aria-label={t.portfolio.badge}
            className="mt-8 flex flex-wrap gap-2.5"
          >
            <Link
              to={ROUTES.PORTFOLIO}
              onClick={() => setLightboxIndex(null)}
              className={cn(
                'rounded-sm border px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors',
                activeCategory === 'all'
                  ? 'border-champagne bg-champagne text-obsidian'
                  : 'border-border-dark text-beige/80 hover:border-champagne hover:text-champagne',
              )}
            >
              {t.portfolio.allFilter}
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                to={routeBuilders.portfolioCategory(cat.slug)}
                onClick={() => setLightboxIndex(null)}
                className={cn(
                  'rounded-sm border px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors',
                  activeCategory === cat.slug
                    ? 'border-champagne bg-champagne text-obsidian'
                    : 'border-border-dark text-beige/80 hover:border-champagne hover:text-champagne',
                )}
              >
                {cat.label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      {/* Grille / Masonry responsive */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {category && !validSlugs.has(category) ? (
          <EmptyState
            title={t.portfolio.unknownCategoryTitle}
            description={t.portfolio.unknownCategoryDesc}
            action={
              <Link to={ROUTES.PORTFOLIO}>
                <Button variant="champagne">{t.portfolio.allFilter}</Button>
              </Link>
            }
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title={t.portfolio.emptyTitle}
            description={t.portfolio.emptyDesc}
            action={
              <Link to={ROUTES.PORTFOLIO}>
                <Button variant="outline">{t.portfolio.resetFilter}</Button>
              </Link>
            }
          />
        ) : (
          <div className="columns-1 gap-6 space-y-6 sm:columns-2 lg:columns-3">
            {filteredItems.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className="break-inside-avoid overflow-hidden rounded-sm border border-border-light bg-white shadow-editorial"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative block w-full cursor-zoom-in overflow-hidden text-start"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.alt}
                    loading="lazy"
                    decoding="async"
                    className={cn(
                      'w-full object-cover transition-transform duration-700 group-hover:scale-105',
                      item.aspect === 'portrait' ? 'aspect-[3/4]' : 'aspect-[4/3]',
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-3 end-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-obsidian/70 text-ivory opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-champagne-deep">
                      {item.categoryLabel}
                    </p>
                    <h2 className="font-display text-xl font-medium text-obsidian">
                      {item.title}
                    </h2>
                  </div>
                  <span className="text-xs text-stone-gray">{item.location}</span>
                </div>
              </motion.article>
            ))}
          </div>
        )}

        {/* Note de confidentialité */}
        <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-md border border-border-light bg-white p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-champagne-deep" />
            <div>
              <p className="text-sm font-semibold text-obsidian">
                {t.portfolio.privacyTitle}
              </p>
              <p className="mt-0.5 text-xs text-stone-gray">
                {t.portfolio.privacyDesc}
              </p>
            </div>
          </div>
          <Link to={ROUTES.BOOKING}>
            <Button variant="champagne" size="sm">
              {t.portfolio.privacyCta}
            </Button>
          </Link>
        </div>
      </section>

      <LightboxModal
        items={filteredItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  );
}

