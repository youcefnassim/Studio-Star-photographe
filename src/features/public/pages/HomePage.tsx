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
  BOOKING_PROCESS_STEPS,
  PUBLIC_HERO_IMAGE,
  PUBLIC_PORTFOLIO_ITEMS,
  PUBLIC_STUDIO_IMAGE,
  PUBLIC_TESTIMONIALS,
  STUDIO_SERVICES,
} from '@/features/public/data/publicEditorialContent';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';

export function HomePage() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const {
    data: packagesResult,
    isLoading: packagesLoading,
    isError: packagesError,
    error: packagesErrObj,
    refetch: refetchPackages,
  } = usePublicPackages();

  const featuredPortfolio = PUBLIC_PORTFOLIO_ITEMS.filter((item) => item.featured);

  return (
    <div>
      {/* 2. Hero section plein écran */}
      <section className="relative flex min-h-[88vh] items-end overflow-hidden bg-obsidian text-ivory">
        <img
          src={PUBLIC_HERO_IMAGE}
          alt="Mariés Studio Photostar sous les colonnades dorées"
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
              Photographie &amp; Cinématographie de Mariage
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[1.03] font-medium tracking-tight text-ivory sm:text-6xl lg:text-7xl">
              Sublimer l’instant, préserver l’émotion pour toujours.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-beige/85 sm:text-lg">
              Studio Photostar accompagne les couples exigeants avec un regard
              éditorial intemporel, une réalisation cinématographique et un espace
              privé dédié à la livraison de vos souvenirs.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to={ROUTES.BOOKING}>
                <Button variant="champagne" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Demander une réservation
                </Button>
              </Link>
              <Link to={ROUTES.PORTFOLIO}>
                <Button variant="outline-light" size="lg">
                  Découvrir le portfolio
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. Présentation du studio */}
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
              La Maison Studio Photostar
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              Une écriture visuelle entre documentaire sincère et esthétique éditoriale.
            </h2>
            <p className="mt-6 text-base leading-relaxed text-obsidian/75">
              Chaque mariage possède son propre rythme, sa lumière et ses silences.
              Nos photographes et réalisateurs travaillent en toute discrétion pour
              capter les regards vrais, les détails précieux et la grandeur des lieux.
            </p>
            <p className="mt-4 text-base leading-relaxed text-obsidian/75">
              Au-delà de la prise de vue, chaque couple bénéficie d’un coffre-fort
              privé sur invitation où consulter ses albums, visionner ses films et
              composer sa sélection de favoris à deux.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-border-light pt-8 sm:grid-cols-3">
              <div>
                <p className="font-display text-3xl font-semibold text-obsidian">
                  Photo &amp; Film
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  Équipe coordonnée
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-obsidian">
                  Privé R2
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  Livraison chiffrée
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="font-display text-3xl font-semibold text-obsidian">
                  Sur-mesure
                </p>
                <p className="mt-1 text-xs tracking-wide uppercase text-stone-gray">
                  Mariages &amp; Galas
                </p>
              </div>
            </div>

            <div className="mt-8">
              <Link to={ROUTES.ABOUT}>
                <Button variant="outline" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  En savoir plus sur le studio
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
                alt="Photographe Studio Photostar dans l'atelier lumineux"
                loading="lazy"
                className="aspect-[4/3] w-full rounded-xs object-cover"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4. Sélection de réalisations */}
      <section className="bg-obsidian py-20 text-ivory sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 border-b border-border-dark pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne">
                Sélection de réalisations
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-ivory sm:text-5xl">
                Portraits, Cérémonies &amp; Lumière
              </h2>
            </div>
            <Link to={ROUTES.PORTFOLIO}>
              <Button variant="outline-light" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Voir tout le portfolio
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
                className="group relative overflow-hidden rounded-sm border border-border-dark bg-charcoal text-left focus-visible:ring-2 focus-visible:ring-champagne"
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

      {/* 5. Services proposés */}
      <section className="bg-ivory py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              Prestations &amp; Savoir-faire
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              Des services pensés pour chaque chapitre de votre histoire
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {STUDIO_SERVICES.map((service) => (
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
                    Détails de la prestation
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Processus de réservation */}
      <section className="border-y border-border-light bg-beige/30 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              Accompagnement Sur-Mesure
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              Le processus de réservation
            </h2>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {BOOKING_PROCESS_STEPS.map((item) => (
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

      {/* 7. Formules et prestations */}
      <section className="bg-ivory py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
                Tarification Transparente
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
                Formules &amp; Prestations
              </h2>
            </div>
            <Link to={ROUTES.PACKAGES}>
              <Button variant="outline" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Comparer les formules
              </Button>
            </Link>
          </div>

          {packagesResult?.source === 'preview_fallback' && (
            <p className="mt-4 text-xs text-stone-gray">
              Tarifs indicatifs affichés en aperçu — administrables depuis la console
              studio dès l’activation de la base Supabase (Phase 4).
            </p>
          )}

          <div className="mt-10">
            {packagesLoading && <LoadingState rows={3} />}
            {packagesError && (
              <ErrorState
                description={
                  packagesErrObj instanceof Error
                    ? packagesErrObj.message
                    : 'Impossible de récupérer les formules.'
                }
                onRetry={() => void refetchPackages()}
              />
            )}
            {!packagesLoading &&
              !packagesError &&
              packagesResult &&
              packagesResult.packages.length === 0 && (
                <EmptyState
                  title="Aucune formule publiée pour le moment"
                  description="Contactez directement le studio pour recevoir une proposition sur mesure."
                  action={
                    <Link to={ROUTES.BOOKING}>
                      <Button variant="champagne">Demander un devis</Button>
                    </Link>
                  }
                />
              )}
            {!packagesLoading &&
              !packagesError &&
              packagesResult &&
              packagesResult.packages.length > 0 && (
                <div className="grid gap-6 lg:grid-cols-3">
                  {packagesResult.packages.slice(0, 3).map((pkg, idx) => (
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

      {/* 8. Témoignages clients */}
      <section className="border-t border-border-light bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-champagne-deep">
              Paroles de Couples
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-5xl">
              Ils nous ont confié leur histoire
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {PUBLIC_TESTIMONIALS.map((review) => (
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

      {/* 9. CTA de réservation */}
      <section className="relative overflow-hidden bg-obsidian py-24 text-ivory">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(201,169,110,0.18),transparent_65%)]"
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <Badge tone="champagne" className="mb-5">
            Saison 2026 / 2027 ouverte
          </Badge>
          <h2 className="font-display text-4xl font-medium text-ivory sm:text-6xl">
            Réservez votre date avec Studio Photostar
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            Afin de garantir une attention éditoriale irréprochable à chaque
            couple, le studio accepte un nombre limité de mariages par saison.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link to={ROUTES.BOOKING}>
              <Button variant="champagne" size="lg" rightIcon={<Camera className="h-4 w-4" />}>
                Vérifier une disponibilité
              </Button>
            </Link>
            <Link to={routeBuilders.portfolioCategory('mariages')}>
              <Button variant="outline-light" size="lg" leftIcon={<HeartHandshake className="h-4 w-4" />}>
                Voir les mariages
              </Button>
            </Link>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-xs text-stone-gray">
            <Lock className="h-3.5 w-3.5 text-champagne" />
            Toutes les galeries privées des mariés sont protégées par invitation et URLs signées.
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

