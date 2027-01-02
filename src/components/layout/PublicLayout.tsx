import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, CalendarHeart, Mail, Phone, MapPin } from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FloatingActions } from '@/components/ui/FloatingActions';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { FacebookIcon, TikTokIcon } from '@/components/ui/SocialIcons';
import { getLocalizedStudioContact } from '@/features/public/data/publicEditorialContent';
import { useI18n } from '@/hooks/useI18n';
import { cn } from '@/utils/cn';

export function PublicLayout() {
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();
  const mobileMenuOpen = mobileMenuPath === location.pathname;
  const setMobileMenuOpen = (open: boolean) => {
    setMobileMenuPath(open ? location.pathname : null);
  };
  const { locale, t } = useI18n();
  const contactInfo = getLocalizedStudioContact(locale);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems = [
    { label: t.nav.home, to: ROUTES.HOME, end: true },
    { label: t.nav.portfolio, to: ROUTES.PORTFOLIO },
    { label: t.nav.services, to: ROUTES.SERVICES },
    { label: t.nav.packages, to: ROUTES.PACKAGES },
    { label: t.nav.shop, to: ROUTES.SHOP },
    { label: t.nav.about, to: ROUTES.ABOUT },
    { label: t.nav.contact, to: ROUTES.CONTACT },
  ];

  const isNavItemActive = (to: string, end?: boolean) => {
    if (end) return location.pathname === to;
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const hideFooter = [
    ROUTES.ADMIN_ROOT,
    ROUTES.LOGIN,
    ROUTES.FORGOT_PASSWORD,
    ROUTES.RESET_PASSWORD,
    '/invite',
    ROUTES.UNAUTHORIZED,
  ].some(
    (route) =>
      location.pathname === route || location.pathname.startsWith(`${route}/`),
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-ivory text-obsidian">
      <header
        className={cn(
          'sticky top-0 z-40 border-b transition-all duration-300',
          isScrolled
            ? 'border-champagne/30 bg-obsidian/90 shadow-[0_18px_48px_-18px_rgba(0,0,0,0.72)] backdrop-blur-xl'
            : 'border-champagne/20 bg-obsidian/96 backdrop-blur-md',
        )}
      >
        {/* Filet doré éditorial en haut */}
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-champagne/70 to-transparent"
        />

        <div
          className={cn(
            'mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 transition-all duration-300 sm:gap-4 sm:px-6 lg:px-8',
            isScrolled ? 'h-14 sm:h-15' : 'h-15 sm:h-17',
          )}
        >
          <Link
            to={ROUTES.HOME}
            aria-label={t.brand.name}
            onClick={() => setMobileMenuOpen(false)}
            className="min-w-0 shrink transition-opacity duration-200 hover:opacity-90 lg:shrink-0"
          >
            <BrandLogo tone="light" showTagline compact />
          </Link>

          {/* Dock de navigation central style éditorial */}
          <nav
            aria-label={t.footer.navigationTitle}
            className="hidden items-center gap-0.5 rounded-full border border-champagne/20 bg-charcoal/55 p-1.5 backdrop-blur-md lg:flex xl:gap-1"
          >
            {navItems.map((item) => {
              const active = isNavItemActive(item.to, item.end);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={cn(
                    'relative rounded-full px-2.5 py-1.5 text-[11px] font-medium tracking-[0.12em] uppercase whitespace-nowrap transition-colors duration-200 xl:px-3.5 xl:tracking-[0.14em]',
                    active
                      ? 'text-champagne-soft'
                      : 'text-beige/75 hover:text-ivory',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="public-nav-active-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 34,
                      }}
                      className="absolute inset-0 rounded-full border border-champagne/40 bg-champagne/14"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-2.5 lg:flex xl:gap-3">
            <LanguageSwitcher tone="light" variant="dropdown" />
            <Link
              to={ROUTES.BOOKING}
              className="group inline-flex h-9 items-center gap-2 rounded-full border border-champagne-soft/60 bg-gradient-to-r from-champagne-soft via-champagne to-champagne-deep px-4 text-[11px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap text-obsidian shadow-[0_10px_28px_-10px_rgba(201,169,110,0.65)] transition-all duration-200 hover:-translate-y-px hover:brightness-105 xl:px-5"
            >
              <CalendarHeart className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
              <span>{t.nav.book}</span>
            </Link>
          </div>

          <button
            type="button"
            aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-champagne/30 bg-charcoal/60 text-ivory transition-colors hover:border-champagne hover:text-champagne lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="overflow-hidden border-t border-champagne/20 bg-obsidian/98 backdrop-blur-xl lg:hidden"
            >
              <nav
                aria-label={t.footer.navigationTitle}
                className="flex flex-col gap-1.5 px-4 py-5"
              >
                {navItems.map((item) => {
                  const active = isNavItemActive(item.to, item.end);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center justify-between rounded-full px-4 py-2.5 text-xs font-medium tracking-[0.14em] uppercase transition-colors',
                        active
                          ? 'border border-champagne/40 bg-champagne/14 text-champagne-soft'
                          : 'text-beige/80 hover:bg-charcoal hover:text-ivory',
                      )}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-champagne"
                        />
                      )}
                    </NavLink>
                  );
                })}
                <div className="mt-3 space-y-3 border-t border-champagne/20 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-medium tracking-[0.12em] uppercase text-beige/65">
                      {t.common.languageLabel}
                    </span>
                    <LanguageSwitcher tone="light" variant="inline" />
                  </div>
                  <Link
                    to={ROUTES.BOOKING}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-champagne-soft/60 bg-gradient-to-r from-champagne-soft via-champagne to-champagne-deep px-5 text-xs font-semibold tracking-[0.14em] uppercase text-obsidian shadow-[0_10px_28px_-10px_rgba(201,169,110,0.55)]"
                  >
                    <CalendarHeart className="h-4 w-4" />
                    <span>{t.nav.bookCta}</span>
                  </Link>
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {!hideFooter && (
        <>
          <footer className="relative z-10 border-t border-border-dark bg-obsidian text-ivory">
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
                  <Link to={ROUTES.SHOP} className="hover:text-champagne">
                    {t.footer.shopLink}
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
                <li className="text-xs text-beige/65">
                  <a
                    href={contactInfo.mapsUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-start gap-2 transition-colors hover:text-champagne"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                    <span>{contactInfo.address}</span>
                  </a>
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
          </div>
        </div>
      </footer>
      <FloatingActions />
        </>
      )}
    </div>
  );
}
