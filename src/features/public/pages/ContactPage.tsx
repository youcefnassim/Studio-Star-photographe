import { Link } from 'react-router-dom';
import {
  CalendarHeart,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FacebookIcon, TikTokIcon } from '@/components/ui/SocialIcons';
import { getLocalizedStudioContact } from '@/features/public/data/publicEditorialContent';
import { useSiteMediaSlots } from '@/features/public/hooks/useSiteMediaSlots';
import { useI18n } from '@/hooks/useI18n';

export function ContactPage() {
  const { locale, t } = useI18n();
  const contact = getLocalizedStudioContact(locale);
  const { getSlotUrl } = useSiteMediaSlots();

  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">{t.contact.badge}</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            {t.contact.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            {t.contact.description}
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
                  {t.contact.emailTitle}
                </h2>
                <a
                  href={`mailto:${contact.email}`}
                  dir="ltr"
                  className="mt-2 inline-block text-sm font-medium text-obsidian/80 underline decoration-champagne/60 underline-offset-4 hover:text-champagne-deep"
                >
                  {contact.email}
                </a>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <Phone className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {t.contact.phoneTitle}
                </h2>
                <a
                  href={contact.phoneHref}
                  dir="ltr"
                  className="mt-2 inline-block text-sm font-medium text-obsidian/80 underline decoration-champagne/60 underline-offset-4 hover:text-champagne-deep"
                >
                  {contact.phoneDisplay}
                </a>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <MapPin className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {t.contact.locationTitle}
                </h2>
                <p className="mt-2 text-sm text-stone-gray">
                  {contact.address}
                </p>
                <a
                  href={contact.mapsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-champagne-deep underline decoration-champagne/60 underline-offset-4 hover:text-obsidian"
                >
                  <span>{contact.openMapsLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>

              <div className="rounded-md border border-border-light bg-white p-6">
                <Clock className="h-5 w-5 text-champagne-deep" />
                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {t.contact.hoursTitle}
                </h2>
                <p className="mt-2 text-sm text-stone-gray">
                  {contact.hours}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-md border border-border-light bg-white p-6">
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-stone-gray">
                {t.contact.socialsLabel}
              </span>
              <a
                href={contact.facebookUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-sm border border-border-light px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep"
              >
                <FacebookIcon className="h-4 w-4" />
                <span>{contact.facebookLabel}</span>
              </a>
              <a
                href={contact.tiktokUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-sm border border-border-light px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep"
              >
                <TikTokIcon className="h-4 w-4" />
                <span dir="ltr">{contact.tiktokHandle}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-md border border-border-dark bg-obsidian p-8 text-ivory shadow-dark">
              <div>
                <Badge tone="champagne">{t.contact.availabilityBadge}</Badge>
                <h2 className="mt-4 font-display text-3xl font-medium text-ivory">
                  {t.contact.availabilityTitle}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-beige/80">
                  {t.contact.availabilityDesc}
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
                    {t.contact.availabilityCta}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Carte localisation design logo cliquable — Maghnia */}
        <a
          href={contact.mapsUrl}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`${t.brand.name} — ${contact.address}`}
          className="group relative mt-12 flex flex-col items-center justify-between gap-6 overflow-hidden rounded-md border border-champagne/35 bg-obsidian p-7 text-ivory shadow-dark transition-all duration-300 hover:border-champagne hover:shadow-editorial sm:flex-row sm:p-10"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(201,169,110,0.14),transparent_55%)]"
          />

          <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-start">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-champagne/60 bg-black p-1 shadow-editorial transition-transform duration-300 group-hover:scale-105 sm:h-28 sm:w-28">
              <img
                src={getSlotUrl('contact_location_image')}
                alt={t.brand.name}
                className="h-full w-full rounded-full object-cover"
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-champagne">
                {t.brand.name}
              </p>
              <p className="mt-2 flex items-center justify-center gap-2 font-display text-xl font-medium text-ivory sm:justify-start sm:text-2xl">
                <MapPin className="h-5 w-5 shrink-0 text-champagne" />
                <span>{contact.address}</span>
              </p>
            </div>
          </div>

          <span className="relative z-10 inline-flex shrink-0 items-center gap-2 rounded-full border border-champagne/55 bg-champagne px-5 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase text-obsidian transition-colors group-hover:bg-champagne-soft">
            <span>{contact.openMapsLabel}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </span>
        </a>
      </section>
    </div>
  );
}
