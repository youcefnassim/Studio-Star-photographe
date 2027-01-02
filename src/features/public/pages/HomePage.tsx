import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Camera, HeartHandshake, Lock } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { LightboxModal } from '@/components/gallery/LightboxModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { ClientReviewsSection } from '@/features/public/components/ClientReviewsSection';
import { PackageCard } from '@/features/public/components/PackageCard';
import {
  getLocalizedFallbackPackages,
  getLocalizedPortfolioItems,
  getLocalizedServices,
} from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';
import { usePublicPortfolio } from '@/features/public/hooks/usePublicPortfolio';
import { useSiteMediaSlots } from '@/features/public/hooks/useSiteMediaSlots';
import { useI18n } from '@/hooks/useI18n';

export function HomePage() {
  const { locale, t } = useI18n();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const {
    data: packagesResult,
    isLoading: packagesLoading,
    isError: packagesError,
    error: packagesErrObj,
    refetch: refetchPackages,
  } = usePublicPackages();

  const { data: portfolioResult } = usePublicPortfolio(locale);
  const { getSlotUrl } = useSiteMediaSlots();
  const homeStudioImageUrl = getSlotUrl('home_studio_image');
  const allPortfolio =
    portfolioResult?.items ?? getLocalizedPortfolioItems(locale);
  const featuredItems = allPortfolio.filter((item) => item.featured);
  const featuredPortfolio =
    featuredItems.length > 0 ? featuredItems : allPortfolio.slice(0, 6);
  const services = getLocalizedServices(locale);
  const displayedPackages =
    packagesResult?.source === 'preview_fallback'
      ? getLocalizedFallbackPackages(locale)
      : (packagesResult?.packages ?? []);

  return (
    <div className="relative bg-obsidian">
      {/* Vidéo plein écran continue en arrière-plan de toute la page d'accueil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-obsidian"
      >
        <video
          src="/hero-background.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          className="h-full w-full object-cover object-center motion-reduce:hidden"
        />
        <div className="absolute inset-0 bg-obsidian/35" />
      </div>

      <div className="relative z-10">
      {/* Hero plein écran */}
      <section className="relative flex min-h-[88vh] items-end overflow-hidden bg-transparent text-ivory">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/20 to-obsidian/35"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="max-w-3xl"
          >
            <p className="text-xs font-semibold tracking-[0.28em] uppercase text-champagne">
              {t.home.heroKicker}
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[1.08] font-medium tracking-tight text-ivory sm:text-6xl lg:text-7xl">
              {t.home.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-beige/85 sm:text-lg">
              {t.home.heroDescription}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to={ROUTES.BOOKING}>
                <Button
                  variant="champagne"
                  size="lg"
                  rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                >
                  {t.home.heroPrimaryCta}
                </Button>
              </Link>
              <Link to={ROUTES.PORTFOLIO}>
                <Button variant="outline-light" size="lg">
                  {t.home.heroSecondaryCta}
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Présentation du studio */}
      <section className="bg-ivory/82 py-20 backdrop-blur-[2px] sm:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6"
          >
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              {t.home.studioKicker}
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              {t.home.studioTitle}
            </h2>
            <p className="mt-6 text-base leading-relaxed text-obsidian/75">
              {t.home.studioP1}
            </p>
            <p className="mt-4 text-base leading-relaxed text-obsidian/75">
              {t.home.studioP2}
            </p>

            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-border-light pt-8 sm:grid-cols-3">
              <div>
                <p className="font-display text-3xl font-semibold text-obsidian">
                  {t.home.stat1Title}
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  {t.home.stat1Sub}
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-obsidian">
                  {t.home.stat2Title}
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  {t.home.stat2Sub}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="font-display text-3xl font-semibold text-obsidian">
                  {t.home.stat3Title}
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  {t.home.stat3Sub}
                </p>
              </div>
            </div>

            <div className="mt-8">
              <Link to={ROUTES.ABOUT}>
                <Button
                  variant="outline"
                  rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                >
                  {t.home.studioCta}
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-sm border border-champagne/35 bg-black p-6 shadow-editorial sm:p-10">
              <img
                src={homeStudioImageUrl}
                alt={t.brand.name}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-xs object-contain"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sélection de réalisations — carrousel horizontal automatique */}
      <section className="overflow-hidden bg-obsidian/75 py-20 text-ivory backdrop-blur-[2px] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 border-b border-border-dark pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne">
                {t.home.portfolioKicker}
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-ivory sm:text-5xl">
                {t.home.portfolioTitle}
              </h2>
            </div>
            <Link to={ROUTES.PORTFOLIO}>
              <Button
                variant="outline-light"
                rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
              >
                {t.home.portfolioCta}
              </Button>
            </Link>
          </div>
        </div>

        <div className="portfolio-marquee relative mt-12 w-full overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-r from-obsidian/85 to-transparent rtl:bg-gradient-to-l sm:w-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-l from-obsidian/85 to-transparent rtl:bg-gradient-to-r sm:w-24"
          />

          <div className="portfolio-marquee-track">
            {[0, 1].map((loopIdx) => (
              <div
                key={loopIdx}
                aria-hidden={loopIdx === 1}
                className="flex shrink-0 gap-5 pe-5 sm:gap-6 sm:pe-6"
              >
                {featuredPortfolio.map((item, idx) => (
                  <button
                    key={`${loopIdx}-${item.id}`}
                    type="button"
                    tabIndex={loopIdx === 1 ? -1 : undefined}
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative w-[76vw] max-w-[320px] shrink-0 overflow-hidden rounded-sm border border-border-dark bg-charcoal text-start focus-visible:ring-2 focus-visible:ring-champagne cursor-pointer sm:w-[320px] lg:w-[360px]"
                  >
                    <div className="aspect-[4/5] w-full overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={loopIdx === 1 ? '' : item.alt}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian/95 via-obsidian/65 to-transparent p-5">
                      <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-champagne">
                        {item.categoryLabel}
                      </span>
                      <h3 className="mt-1 font-display text-2xl font-medium text-ivory">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-beige/75">{item.location}</p>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services proposés */}
      <section className="bg-ivory/82 py-20 backdrop-blur-[2px] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              {t.home.servicesKicker}
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              {t.home.servicesTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-6 lg:grid-cols-3">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex min-w-0 flex-col justify-between rounded-md border border-border-light bg-white/95 p-4 shadow-editorial transition-colors hover:border-champagne/60 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                    <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep sm:text-[11px] sm:tracking-[0.18em]">
                      {service.subtitle}
                    </span>
                    {service.highlight && (
                      <Badge tone="champagne" className="text-[10px]">
                        {service.highlight}
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-obsidian sm:mt-3 sm:text-2xl">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-obsidian/75 sm:mt-3 sm:text-sm">
                    {service.description}
                  </p>
                </div>
                <div className="mt-4 border-t border-border-light pt-3 sm:mt-6 sm:pt-4">
                  <Link
                    to={`${ROUTES.SERVICES}#${encodeURIComponent(service.id)}`}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.1em] uppercase text-obsidian hover:text-champagne-deep sm:gap-1.5 sm:text-xs sm:tracking-[0.12em]"
                  >
                    {t.home.serviceDetails}
                    <ArrowRight className="h-3 w-3 shrink-0 rtl:rotate-180 sm:h-3.5 sm:w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Formules */}
      <section className="border-t border-border-light bg-ivory/82 py-20 backdrop-blur-[2px] sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
                {t.home.packagesKicker}
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
                {t.home.packagesTitle}
              </h2>
            </div>
            <Link to={ROUTES.PACKAGES}>
              <Button
                variant="outline"
                rightIcon={<ArrowRight className="h-4 w-4 rtl:rotate-180" />}
              >
                {t.home.packagesCta}
              </Button>
            </Link>
          </div>

          {packagesResult?.source === 'preview_fallback' && (
            <p className="mt-4 text-xs text-stone-gray">
              {t.home.packagesPreviewNotice}
            </p>
          )}

          <div className="mt-10">
            {packagesLoading && <LoadingState rows={3} />}
            {packagesError && (
              <ErrorState
                description={
                  packagesErrObj instanceof Error
                    ? packagesErrObj.message
                    : t.common.errorTitle
                }
                onRetry={() => void refetchPackages()}
              />
            )}
            {!packagesLoading &&
              !packagesError &&
              displayedPackages.length === 0 && (
                <EmptyState
                  title={t.home.packagesEmptyTitle}
                  description={t.home.packagesEmptyDesc}
                  action={
                    <Link to={ROUTES.BOOKING}>
                      <Button variant="champagne">
                        {t.home.packagesEmptyCta}
                      </Button>
                    </Link>
                  }
                />
              )}
            {!packagesLoading &&
              !packagesError &&
              displayedPackages.length > 0 && (
                <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:pb-0">
                  {displayedPackages.slice(0, 3).map((pkg, idx) => (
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
          </div>
        </div>
      </section>

      {/* Avis clients */}
      <ClientReviewsSection translucent />

      {/* CTA réservation */}
      <section className="relative overflow-hidden bg-obsidian/70 py-24 text-ivory backdrop-blur-[2px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(201,169,110,0.18),transparent_65%)]"
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <Badge tone="champagne" className="mb-5">
            {t.home.ctaBadge}
          </Badge>
          <h2 className="font-display text-4xl font-medium text-ivory sm:text-6xl">
            {t.home.ctaTitle}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            {t.home.ctaDescription}
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link to={ROUTES.BOOKING}>
              <Button
                variant="champagne"
                size="lg"
                rightIcon={<Camera className="h-4 w-4" />}
              >
                {t.home.ctaPrimary}
              </Button>
            </Link>
            <Link to={routeBuilders.portfolioCategory('mariages')}>
              <Button
                variant="outline-light"
                size="lg"
                leftIcon={<HeartHandshake className="h-4 w-4" />}
              >
                {t.home.ctaSecondary}
              </Button>
            </Link>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-xs text-stone-gray">
            <Lock className="h-3.5 w-3.5 text-champagne" />
            {t.home.ctaPrivacy}
          </p>
        </div>
      </section>

      </div>

      <LightboxModal
        items={featuredPortfolio}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  );
}
