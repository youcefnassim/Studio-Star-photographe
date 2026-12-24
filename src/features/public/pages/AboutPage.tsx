import { Link } from 'react-router-dom';
import { Award, Camera, ShieldCheck, Users } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  PUBLIC_STUDIO_IMAGE,
  PUBLIC_TESTIMONIALS,
} from '@/features/public/data/publicEditorialContent';

export function AboutPage() {
  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">À Propos</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            Une maison de photographie guidée par la lumière et la discrétion.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            Fondé pour offrir aux mariages et aux événements privés un regard
            cinématographique pérenne, Studio Photostar réunit photographes,
            réalisateurs et éditeurs au sein d’un même atelier créatif.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-sm border border-border-light bg-white p-2 shadow-editorial">
              <img
                src={PUBLIC_STUDIO_IMAGE}
                alt="L'atelier Studio Photostar"
                className="aspect-[4/3] w-full rounded-xs object-cover"
              />
            </div>
          </div>
          <div className="space-y-5 lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
              Philosophie éditoriale
            </p>
            <h2 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              L’élégance des émotions sincères, sans mise en scène artificielle.
            </h2>
            <p className="text-sm leading-relaxed text-obsidian/75 sm:text-base">
              Nous privilégions la lumière naturelle, la composition architecturale
              et l’attention portée aux gestes fugaces : une main posée sur une
              épaule, l’éclat d’un rire discret, la texture de la soie au crépuscule.
            </p>
            <p className="text-sm leading-relaxed text-obsidian/75 sm:text-base">
              Notre workflow numérique a été pensé avec le même niveau d’exigence :
              sauvegarde redondante des originaux, développement colorimétrique
              soigné et livraison dans un espace couple personnel sécurisé.
            </p>
            <div className="pt-3">
              <Link to={ROUTES.BOOKING}>
                <Button variant="champagne">Rencontrer l’équipe</Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          <div className="rounded-md border border-border-light bg-white p-7">
            <Camera className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              Matériel Haute Résolution
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              Boîtiers plein format et optiques lumineuses doublés sur chaque
              événement pour une fiabilité sans compromis.
            </p>
          </div>
          <div className="rounded-md border border-border-light bg-white p-7">
            <Users className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              Équipe Intégrée
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              Photographes, vidéastes et monteurs collaborent directement sur
              votre dossier pour garantir une signature visuelle unifiée.
            </p>
          </div>
          <div className="rounded-md border border-border-light bg-white p-7">
            <ShieldCheck className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              Confidentialité Absolue
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              Vos souvenirs sont stockés sur des compartiments privés accessibles
              uniquement via invitation nominative et liens signés temporaires.
            </p>
          </div>
        </div>

        <div className="mt-20 rounded-md border border-border-light bg-obsidian p-8 text-ivory sm:p-12">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase text-champagne">
                <Award className="h-4 w-4" />
                Satisfaction Couple
              </span>
              <p className="mt-3 max-w-2xl font-display text-2xl font-medium text-ivory sm:text-3xl">
                “{PUBLIC_TESTIMONIALS[0].quote}”
              </p>
              <p className="mt-3 text-xs text-beige/70">
                — {PUBLIC_TESTIMONIALS[0].coupleName}, {PUBLIC_TESTIMONIALS[0].location}
              </p>
            </div>
            <Link to={ROUTES.PACKAGES} className="shrink-0">
              <Button variant="champagne">Découvrir nos formules</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

