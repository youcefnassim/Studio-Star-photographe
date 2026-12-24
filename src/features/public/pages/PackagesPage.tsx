import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { PackageCard } from '@/features/public/components/PackageCard';
import { usePublicPackages } from '@/features/public/hooks/usePublicPackages';

export function PackagesPage() {
  const { data, isLoading, isError, error, refetch } = usePublicPackages();

  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">Formules</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            Formules &amp; Prestations
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            Chaque formule sert de base à votre accompagnement. Lors de la
            confirmation d’un événement, le tarif convenu est figé dans votre
            contrat client.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        {data?.source === 'preview_fallback' && (
          <div className="mb-8 flex items-start gap-3 rounded-md border border-champagne/35 bg-champagne/10 px-4 py-3.5 text-xs text-obsidian">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne-deep" />
            <p>
              <strong>Mode aperçu :</strong> ces formules de référence
              proviennent du catalogue indicatif local en attendant l’activation
              de la table <code>packages</code> sur Supabase (Phase 4).
            </p>
          </div>
        )}

        {isLoading && <LoadingState rows={4} />}

        {isError && (
          <ErrorState
            description={
              error instanceof Error
                ? error.message
                : 'Impossible de charger les formules du studio.'
            }
            onRetry={() => void refetch()}
          />
        )}

        {!isLoading && !isError && data && data.packages.length === 0 && (
          <EmptyState
            title="Aucune formule active disponible"
            description="Les formules sont gérées depuis l’administration du studio. Contactez-nous pour obtenir une proposition personnalisée."
            action={
              <Link to={ROUTES.BOOKING}>
                <Button variant="champagne">Demander un devis sur mesure</Button>
              </Link>
            }
          />
        )}

        {!isLoading && !isError && data && data.packages.length > 0 && (
          <div className="grid gap-6 lg:grid-cols-3">
            {data.packages.map((pkg, idx) => (
              <PackageCard
                key={pkg.id}
                item={pkg}
                highlighted={idx === 1}
              />
            ))}
          </div>
        )}

        <div className="mt-14 rounded-md border border-border-light bg-white p-8 text-center sm:p-10">
          <h2 className="font-display text-3xl font-medium text-obsidian">
            Un mariage multi-jours ou une demande particulière ?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-stone-gray">
            Nous composons des formules personnalisées adaptées au nombre de
            cérémonies, aux déplacements et à la taille de l’équipe requise.
          </p>
          <div className="mt-6">
            <Link to={`${ROUTES.BOOKING}?service=Custom%20Package`}>
              <Button variant="obsidian">Composer une prestation sur mesure</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

