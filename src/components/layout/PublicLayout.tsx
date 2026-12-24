import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X, CalendarHeart, Mail, Phone, MapPin } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { FacebookIcon, TikTokIcon } from '@/components/ui/SocialIcons';
import { getLocalizedStudioContact } from '@/features/public/data/publicEditorialContent';
import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { locale, t } = useI18n();
  const contactInfo = getLocalizedStudioContact(locale);

  const navItems = [
    { label: t.nav.home, to: ROUTES.HOME, end: true },
    { label: t.nav.portfolio, to: ROUTES.PORTFOLIO },
    { label: t.nav.services, to: ROUTES.SERVICES },
    { label: t.nav.packages, to: ROUTES.PACKAGES },
    { label: t.nav.about, to: ROUTES.ABOUT },
    { label: t.nav.contact, to: ROUTES.CONTACT },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-obsidian">
      <header className="sticky top-0 z-40 border-b border-border-light bg-ivory/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to={ROUTES.HOME} aria-label={t.brand.name}>
            <BrandLogo tone="dark" showTagline />
          </Link>

          <nav
            aria-label={t.footer.navigationTitle}
            className="hidden items-center gap-6 lg:flex"
          >
            {navItems.map((item) => (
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
            <LanguageSwitcher tone="dark" />
            <Link to={ROUTES.BOOKING}>
              <Button
                variant="champagne"
                size="sm"
                leftIcon={<CalendarHeart className="h-3.5 w-3.5" />}
              >
                {t.nav.book}
              </Button>
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSwitcher tone="dark" />
            <button
              type="button"
              aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-light text-obsidian"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border-light bg-ivory px-4 py-5 lg:hidden">
            <nav aria-label={t.footer.navigationTitle} className="flex flex-col gap-3">
              {navItems.map((item) => (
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
                <Link to={ROUTES.BOOKING} onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="champagne" className="w-full" size="sm">
                    {t.nav.bookCta}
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
                {t.footer.description}
              </p>
            </div>
            <div>
              <h2 className="font-display text-lg font-medium tracking-wide text-champagne">
                {t.footer.navigationTitle}
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-beige/75">
                <li>
                  <Link to={ROUTES.PORTFOLIO} className="hover:text-champagne">
                    {t.footer.portfolioLink}
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.PACKAGES} className="hover:text-champagne">
                    {t.footer.packagesLink}
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.BOOKING} className="hover:text-champagne">
                    {t.footer.bookingLink}
                  </Link>
                </li>
                <li>
                  <Link to={ROUTES.CONTACT} className="hover:text-champagne">
                    {t.footer.contactLink}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="font-display text-lg font-medium tracking-wide text-champagne">
                {t.footer.contactsTitle}
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-beige/75">
                <li>
                  <a
                    href={`mailto:${contactInfo.email}`}
                    className="inline-flex items-center gap-2 hover:text-champagne"
                  >
                    <Mail className="h-4 w-4 text-champagne" />
                    <span dir="ltr">{contactInfo.email}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={contactInfo.phoneHref}
                    className="inline-flex items-center gap-2 hover:text-champagne"
                  >
                    <Phone className="h-4 w-4 text-champagne" />
                    <span dir="ltr">{contactInfo.phoneDisplay}</span>
                  </a>
                </li>
                <li className="inline-flex items-start gap-2 text-xs text-beige/65">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                  <span>{contactInfo.address}</span>
                </li>
              </ul>
              <div className="mt-4 flex items-center gap-3">
                <a
                  href={contactInfo.facebookUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Facebook Studio Photostar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
                >
                  <FacebookIcon className="h-4 w-4" />
                </a>
                <a
                  href={contactInfo.tiktokUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="TikTok Studio Photostar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-dark text-beige/80 transition-colors hover:border-champagne hover:text-champagne"
                >
                  <TikTokIcon className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border-dark pt-6 text-xs text-stone-gray sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {t.footer.rights}
            </p>
            <p>{t.footer.securityNote}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
