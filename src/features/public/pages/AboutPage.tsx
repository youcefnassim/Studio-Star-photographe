import { Link } from 'react-router-dom';
import { Award, Camera, ShieldCheck, Users } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useSiteMediaSlots } from '@/features/public/hooks/useSiteMediaSlots';
import { useI18n } from '@/hooks/useI18n';

export function AboutPage() {
  const { t } = useI18n();
  const { getSlotUrl } = useSiteMediaSlots();

  return (
    <div className="bg-ivory">
      <section className="bg-obsidian py-20 text-ivory">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge tone="champagne">{t.about.badge}</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
            {t.about.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
            {t.about.description}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-sm border border-champagne/35 bg-black p-6 shadow-editorial sm:p-10">
              <img
                src={getSlotUrl('about_image')}
                alt={t.brand.name}
                className="aspect-[4/3] w-full rounded-xs object-contain"
              />
            </div>
          </div>
          <div className="space-y-5 lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
              {t.about.philosophyKicker}
            </p>
            <h2 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              {t.about.philosophyTitle}
            </h2>
            <p className="text-sm leading-relaxed text-obsidian/75 sm:text-base">
              {t.about.philosophyP1}
            </p>
            <p className="text-sm leading-relaxed text-obsidian/75 sm:text-base">
              {t.about.philosophyP2}
            </p>
            <div className="pt-3">
              <Link to={ROUTES.BOOKING}>
                <Button variant="champagne">{t.about.meetTeamCta}</Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          <div className="rounded-md border border-border-light bg-white p-7">
            <Camera className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              {t.about.pillar1Title}
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              {t.about.pillar1Desc}
            </p>
          </div>
          <div className="rounded-md border border-border-light bg-white p-7">
            <Users className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              {t.about.pillar2Title}
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              {t.about.pillar2Desc}
            </p>
          </div>
          <div className="rounded-md border border-border-light bg-white p-7">
            <ShieldCheck className="h-6 w-6 text-champagne-deep" />
            <h3 className="mt-4 font-display text-2xl font-medium text-obsidian">
              {t.about.pillar3Title}
            </h3>
            <p className="mt-2 text-sm text-stone-gray">
              {t.about.pillar3Desc}
            </p>
          </div>
        </div>

        <div className="mt-20 rounded-md border border-border-light bg-obsidian p-8 text-ivory sm:p-12">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase text-champagne">
                <Award className="h-4 w-4" />
                {t.about.satisfactionKicker}
              </span>
              <p className="mt-3 max-w-2xl font-display text-2xl font-medium text-ivory sm:text-3xl">
                {t.home.ctaTitle}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link to={`${ROUTES.HOME}#avis`}>
                <Button variant="outline-light">{t.home.testimonialsTitle}</Button>
              </Link>
              <Link to={ROUTES.PACKAGES}>
                <Button variant="champagne">{t.about.discoverPackages}</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

