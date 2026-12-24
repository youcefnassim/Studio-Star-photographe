import { Link } from 'react-router-dom';
import { CalendarHeart, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { InstagramIcon, YouTubeIcon } from '@/components/ui/SocialIcons';
import { STUDIO_CONTACT_INFO } from '@/features/public/data/publicEditorialContent';

export function ContactPage() {
  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">Contact</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            Échanger avec Studio Photostar
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            Rencontrons-nous à l’atelier sur rendez-vous ou planifions un appel
            découverte pour discuter de votre mariage ou événement privé.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="rounded-md border border-border-light bg-white p-6">
                <Mail className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  Email Direct
                </h2>
                <a
                  href={`mailto:${STUDIO_CONTACT_INFO.email}`}
                  className="mt-2 block text-sm font-medium text-obsidian/80 underline decoration-champagne/60 underline-offset-4 hover:text-champagne-deep"
                >
                  {STUDIO_CONTACT_INFO.email}
                </a>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <Phone className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  Téléphone &amp; Studio
                </h2>
                <a
                  href={STUDIO_CONTACT_INFO.phoneHref}
                  className="mt-2 block text-sm font-medium text-obsidian/80 underline decoration-champagne/60 underline-offset-4 hover:text-champagne-deep"
                >
                  {STUDIO_CONTACT_INFO.phoneDisplay}
                </a>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <MapPin className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  Localisation
                </h2>
                <p className="mt-2 text-sm text-stone-gray">
                  {STUDIO_CONTACT_INFO.address}
                </p>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <Clock className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  Horaires
                </h2>
                <p className="mt-2 text-sm text-stone-gray">
                  {STUDIO_CONTACT_INFO.hours}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-md border border-border-light bg-white p-6">
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-stone-gray">
                Réseaux sociaux :
              </span>
              <a
                href={STUDIO_CONTACT_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-sm border border-border-light px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep"
              >
                <InstagramIcon className="h-4 w-4" />
                {STUDIO_CONTACT_INFO.instagramHandle}
              </a>
              <a
                href={STUDIO_CONTACT_INFO.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-sm border border-border-light px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep"
              >
                <YouTubeIcon className="h-4 w-4" />
                Films YouTube
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-md border border-border-dark bg-obsidian p-8 text-ivory shadow-dark">
              <div>
                <Badge tone="champagne">Disponibilités</Badge>
                <h2 className="mt-4 font-display text-3xl font-medium text-ivory">
                  Vous connaissez déjà la date de votre événement ?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-beige/80">
                  Utilisez notre formulaire de réservation dédié pour nous
                  transmettre la date, le lieu et la formule souhaitée. Votre
                  demande sera immédiatement enregistrée pour étude par le studio.
                </p>
              </div>
              <div className="mt-8">
                <Link to={ROUTES.BOOKING}>
                  <Button
                    variant="champagne"
                    size="lg"
                    className="w-full"
                    leftIcon={<CalendarHeart className="h-4 w-4" />}
                  >
                    Accéder au formulaire de réservation
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
