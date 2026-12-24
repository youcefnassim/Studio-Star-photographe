import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { STUDIO_SERVICES } from '@/features/public/data/publicEditorialContent';

export function ServicesPage() {
  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">Prestations</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            Services &amp; Savoir-Faire
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            Du reportage photographique intégral au film cinématographique, chaque
            prestation est conçue sur mesure et livrée dans un espace couple
            privé.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-8 md:grid-cols-2">
          {STUDIO_SERVICES.map((service) => (
            <article
              key={service.id}
              id={service.id}
              className="flex flex-col justify-between rounded-md border border-border-light bg-white p-8 shadow-editorial"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-[0.18em] uppercase text-champagne-deep">
                    {service.subtitle}
                  </span>
                  {service.highlight && (
                    <Badge tone="champagne">{service.highlight}</Badge>
                  )}
                </div>

                <h2 className="mt-3 font-display text-3xl font-medium text-obsidian">
                  {service.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-obsidian/75 sm:text-base">
                  {service.description}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-border-light pt-5">
                  {service.deliverables.map((deliverable) => (
                    <li
                      key={deliverable}
                      className="flex items-start gap-2.5 text-sm text-obsidian/80"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-champagne-deep" />
                      <span>{deliverable}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={`${ROUTES.BOOKING}?service=${encodeURIComponent(service.slug)}`}
                >
                  <Button
                    variant="champagne"
                    size="sm"
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    Demander ce service
                  </Button>
                </Link>
                <Link to={ROUTES.PACKAGES}>
                  <Button variant="ghost" size="sm">
                    Voir les formules
                  </Button>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

