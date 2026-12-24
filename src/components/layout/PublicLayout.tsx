import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X, Lock, CalendarHeart, Mail, Phone, MapPin } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { InstagramIcon, YouTubeIcon } from '@/components/ui/SocialIcons';
import { STUDIO_CONTACT_INFO } from '@/features/public/data/publicEditorialContent';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';

const PUBLIC_NAV_ITEMS = [
  { label: 'Accueil', to: ROUTES.HOME, end: true },
  { label: 'Portfolio', to: ROUTES.PORTFOLIO },
  { label: 'Services', to: ROUTES.SERVICES },
  { label: 'Formules', to: ROUTES.PACKAGES },
  { label: 'Le Studio', to: ROUTES.ABOUT },
  { label: 'Contact', to: ROUTES.CONTACT },
];

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { session, isStudioUser, isClientUser } = useAuth();

  const portalRoute = isStudioUser
    ? ROUTES.ADMIN_DASHBOARD
    : isClientUser
      ? ROUTES.CLIENT_DASHBOARD
      : ROUTES.LOGIN;

  const portalLabel = session ? 'Mon Espace' : 'Espace Privé';

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-obsidian">
      <header className="sticky top-0 z-40 border-b border-border-light bg-ivory/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to={ROUTES.HOME} aria-label="Retour à l'accueil Studio Photostar">
            <BrandLogo tone="dark" showTagline />
          </Link>

          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-7 lg:flex"
          >
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'text-xs font-medium tracking-[0.14em] uppercase transition-colors',
                    isActive
                      ? 'text-champagne-deep'
                      : 'text-obsidian/75 hover:text-obsidian',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link to={portalRoute}>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Lock className="h-3.5 w-3.5" />}
              >
                {portalLabel}
              </Button>
            </Link>
            <Link to={ROUTES.BOOKING}>
              <Button
                variant="champagne"
                size="sm"
                leftIcon={<CalendarHeart className="h-3.5 w-3.5" />}
              >
                Réserver
              </Button>
            </Link>
          </div>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-light text-obsidian lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border-light bg-ivory px-4 py-5 lg:hidden">
            <nav aria-label="Navigation mobile" className="flex flex-col gap-3">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-sm px-3 py-2 text-xs font-medium tracking-[0.14em] uppercase',
                      isActive
                        ? 'bg-champagne/15 text-champagne-deep'
                        : 'text-obsidian/80 hover:bg-beige/40',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-border-light pt-4">
                <Link to={portalRoute} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full" size="sm">
                    {portalLabel}
                  </Button>
                </Link>
                <Link to={ROUTES.BOOKING} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="champagne" className="w-full" size="sm">
                    Demander une réservation
                  </Button>
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border-dark bg-obsidian text-ivory">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <BrandLogo tone="light" showTagline />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-beige/70">
                Maison de photographie et de cinématographie dédiée aux mariages
                d’exception, portraits éditoriaux et événements privés.
              </p>
            </div>
            <div>
              <h2 className="font-display text-lg font-medium tracking-wide text-champagne">
                Navigation
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-beige/75">
                <li>
                  <Link to={ROUTES.PORTFOLIO} className="hover:text-champagne">
                    Portfolio éditorial
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.PACKAGES} className="hover:text-champagne">
                    Formules &amp; Prestations
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.BOOKING} className="hover:text-champagne">
                    Demande de réservation
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.LOGIN} className="hover:text-champagne">
                    Accès client &amp; studio
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="font-display text-lg font-medium tracking-wide text-champagne">
                Contacts &amp; Réseaux
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-beige/75">
                <li>
                  <a
                    href={`mailto:${STUDIO_CONTACT_INFO.email}`}
                    className="inline-flex items-center gap-2 hover:text-champagne"
                  >
                    <Mail className="h-4 w-4 text-champagne" />
                    {STUDIO_CONTACT_INFO.email}
                  </a>
                </li>
                <li>
                  <a
                    href={STUDIO_CONTACT_INFO.phoneHref}
                    className="inline-flex items-center gap-2 hover:text-champagne"
                  >
                    <Phone className="h-4 w-4 text-champagne" />
                    {STUDIO_CONTACT_INFO.phoneDisplay}
                  </a>
                </li>
                <li className="inline-flex items-start gap-2 text-xs text-beige/65">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                  <span>{STUDIO_CONTACT_INFO.address}</span>
                </li>
              </ul>
              <div className="mt-4 flex items-center gap-3">
                <a
                  href={STUDIO_CONTACT_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram Studio Photostar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
                >
                  <InstagramIcon className="h-4 w-4" />
                </a>
                <a
                  href={STUDIO_CONTACT_INFO.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="YouTube Studio Photostar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
                >
                  <YouTubeIcon className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border-dark pt-6 text-xs text-stone-gray sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Studio Photostar. Tous droits réservés.</p>
            <p>Architecture sécurisée — Supabase &amp; Cloudflare R2</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

