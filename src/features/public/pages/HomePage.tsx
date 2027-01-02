import { useRef, useState } from 'react';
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
  const ambientVideoRef = useRef<HTMLVideoElement | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);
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
      {/* Vidéo plein écran continue en arrière-plan de toute la page d'accueil (720×1280 portrait) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-14 bottom-0 z-0 overflow-hidden bg-obsidian sm:top-15"
      >
        {/* Aura ambiante assortie sur grand écran (évite les bandes noires sur PC) */}
        <video
          ref={ambientVideoRef}
          src="/hero-background.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          className="hidden h-full w-full scale-125 object-cover object-center opacity-40 blur-3xl md:block motion-reduce:hidden"
        />
        {/* Vidéo principale nette : plein écran sur téléphone, cadre complet sans rognage sur PC/tablette */}
        <video
          ref={mainVideoRef}
          src="/hero-background.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          onTimeUpdate={() => {
            const main = mainVideoRef.current;
            const ambient = ambientVideoRef.current;
            if (!main || !ambient) return;
            if (Math.abs(ambient.currentTime - main.currentTime) > 0.35) {
              ambient.currentTime = main.currentTime;
            }
          }}
          className="absolute inset-0 h-full w-full object-cover object-center md:object-contain motion-reduce:hidden"
        />
        <div className="absolute inset-0 bg-obsidian/15" />
      </div>

      <div className="relative z-10">
      {/* Hero plein écran */}
      <section className="relative flex min-h-[calc(100svh-3.75rem)] items-center justify-center overflow-hidden bg-transparent text-ivory sm:min-h-[calc(100svh-4.25rem)]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian/65 via-obsidian/10 to-obsidian/15"
        />

        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-12 text-center sm:px-6 sm:py-16 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="flex flex-col items-center"
          >
            <h1 className="font-display text-3xl leading-[1.14] font-bold tracking-[0.06em] uppercase text-ivory drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)] sm:text-5xl lg:text-6xl">
              {t.home.heroKicker}
            </h1>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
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
      <section className="bg-ivory/65 py-20 sm:py-28">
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
      <section className="overflow-hidden bg-obsidian/55 py-20 text-ivory sm:py-28">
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
            className="pointer-events-none absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-r from-obsidian/70 to-transparent rtl:bg-gradient-to-l sm:w-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-l from-obsidian/70 to-transparent rtl:bg-gradient-to-r sm:w-24"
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
      <section className="bg-ivory/65 py-20 sm:py-28">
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
                className="flex min-w-0 flex-col justify-between rounded-md border border-border-light bg-white/90 p-4 shadow-editorial transition-colors hover:border-champagne/60 sm:p-7"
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
      <section className="border-t border-border-light bg-ivory/65 py-20 sm:py-28">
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
      <section className="relative overflow-hidden bg-obsidian/55 py-24 text-ivory">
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
