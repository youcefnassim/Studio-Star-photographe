import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Camera, HeartHandshake, Lock, Quote } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { LightboxModal } from '@/components/gallery/LightboxModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { PackageCard } from '@/features/public/components/PackageCard';
import {
  getLocalizedBookingSteps,
  getLocalizedFallbackPackages,
  getLocalizedPortfolioItems,
  getLocalizedServices,
  getLocalizedTestimonials,
  PUBLIC_HERO_IMAGE,
  PUBLIC_STUDIO_IMAGE,
} from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';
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

  const featuredPortfolio = getLocalizedPortfolioItems(locale).filter(
    (item) => item.featured,
  );
  const services = getLocalizedServices(locale);
  const bookingSteps = getLocalizedBookingSteps(locale);
  const testimonials = getLocalizedTestimonials(locale);
  const displayedPackages =
    packagesResult?.source === 'preview_fallback'
      ? getLocalizedFallbackPackages(locale)
      : (packagesResult?.packages ?? []);

  return (
    <div>
      {/* Hero plein écran */}
      <section className="relative flex min-h-[88vh] items-end overflow-hidden bg-obsidian text-ivory">
        <img
          src={PUBLIC_HERO_IMAGE}
          alt={t.brand.name}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/45 to-obsidian/30"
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
      <section className="bg-ivory py-20 sm:py-28">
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
            <div className="relative overflow-hidden rounded-sm border border-border-light bg-obsidian p-2 shadow-editorial">
              <img
                src={PUBLIC_STUDIO_IMAGE}
                alt={t.brand.name}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-xs object-cover"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sélection de réalisations */}
      <section className="bg-obsidian py-20 text-ivory sm:py-28">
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

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredPortfolio.map((item, idx) => (
              <motion.button
                key={item.id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: idx * 0.05 }}
                onClick={() => setLightboxIndex(idx)}
                className="group relative overflow-hidden rounded-sm border border-border-dark bg-charcoal text-start focus-visible:ring-2 focus-visible:ring-champagne"
              >
                <div className="aspect-[4/5] w-full overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.alt}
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
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Services proposés */}
      <section className="bg-ivory py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              {t.home.servicesKicker}
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              {t.home.servicesTitle}
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex flex-col justify-between rounded-md border border-border-light bg-white p-7 shadow-editorial transition-colors hover:border-champagne/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-champagne-deep">
                      {service.subtitle}
                    </span>
                    {service.highlight && (
                      <Badge tone="champagne">{service.highlight}</Badge>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-obsidian">
                    {service.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-obsidian/75">
                    {service.description}
                  </p>
                </div>
                <div className="mt-6 border-t border-border-light pt-4">
                  <Link
                    to={`${ROUTES.SERVICES}#${encodeURIComponent(service.id)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] uppercase text-obsidian hover:text-champagne-deep"
                  >
                    {t.home.serviceDetails}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Processus de réservation */}
      <section className="border-y border-border-light bg-beige/30 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              {t.home.processKicker}
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              {t.home.processTitle}
            </h2>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {bookingSteps.map((item) => (
              <div
                key={item.step}
                className="rounded-md border border-border-light bg-white p-6"
              >
                <span className="font-display text-4xl font-semibold text-champagne">
                  {item.step}
                </span>
                <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-gray">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Formules */}
      <section className="bg-ivory py-20 sm:py-28">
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
                <div className="grid gap-6 lg:grid-cols-3">
                  {displayedPackages.slice(0, 3).map((pkg, idx) => (
                    <PackageCard
                      key={pkg.id}
                      item={pkg}
                      highlighted={idx === 1}
                    />
                  ))}
                </div>
              )}
          </div>
        </div>
      </section>

      {/* Témoignages */}
      <section className="border-t border-border-light bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              {t.home.testimonialsKicker}
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              {t.home.testimonialsTitle}
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((review) => (
              <blockquote
                key={review.id}
                className="flex flex-col justify-between rounded-md border border-border-light bg-ivory/70 p-7"
              >
                <div>
                  <Quote className="h-6 w-6 text-champagne" />
                  <p className="mt-4 text-sm leading-relaxed text-obsidian/85 italic">
                    “{review.quote}”
                  </p>
                </div>
                <footer className="mt-6 border-t border-border-light pt-4">
                  <p className="font-display text-xl font-semibold text-obsidian">
                    {review.coupleName}
                  </p>
                  <p className="text-xs text-stone-gray">
                    {review.eventLabel} · {review.location}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* CTA réservation */}
      <section className="relative overflow-hidden bg-obsidian py-24 text-ivory">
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

      <LightboxModal
        items={featuredPortfolio}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  );
}
