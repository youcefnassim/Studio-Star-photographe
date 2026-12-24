import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarCheck2,
  CreditCard,
  FolderKanban,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import {
  hasStudioPermission,
  type StudioPermission,
} from '@/lib/permissions/roles';
import { cn } from '@/utils/cn';

interface AdminNavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  permission?: StudioPermission;
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, studioRole, signOut } = useAuth();
  const { t } = useI18n();

  const adminNavItems: AdminNavItem[] = [
    { label: t.adminNav.dashboard, to: ROUTES.ADMIN_DASHBOARD, icon: LayoutDashboard },
    {
      label: t.adminNav.bookings,
      to: ROUTES.ADMIN_BOOKINGS,
      icon: CalendarCheck2,
      permission: 'bookings:read',
    },
    {
      label: t.adminNav.clients,
      to: ROUTES.ADMIN_CLIENTS,
      icon: Users,
      permission: 'clients:read',
    },
    {
      label: t.adminNav.events,
      to: ROUTES.ADMIN_EVENTS,
      icon: CalendarDays,
      permission: 'events:read_assigned',
    },
    {
      label: t.adminNav.albums,
      to: ROUTES.ADMIN_ALBUMS,
      icon: FolderKanban,
      permission: 'media:organize',
    },
    {
      label: t.adminNav.media,
      to: ROUTES.ADMIN_MEDIA,
      icon: ImagePlus,
      permission: 'media:upload',
    },
    {
      label: t.adminNav.packages,
      to: ROUTES.ADMIN_PACKAGES,
      icon: Package,
      permission: 'packages:manage',
    },
    {
      label: t.adminNav.payments,
      to: ROUTES.ADMIN_PAYMENTS,
      icon: CreditCard,
      permission: 'payments:read',
    },
    {
      label: t.adminNav.team,
      to: ROUTES.ADMIN_TEAM,
      icon: UserCog,
      permission: 'team:manage',
    },
    { label: t.adminNav.notifications, to: ROUTES.ADMIN_NOTIFICATIONS, icon: Bell },
    {
      label: t.adminNav.auditLogs,
      to: ROUTES.ADMIN_AUDIT_LOGS,
      icon: ShieldCheck,
      permission: 'audit_logs:read',
    },
    {
      label: t.adminNav.settings,
      to: ROUTES.ADMIN_SETTINGS,
      icon: Settings,
      permission: 'studio:settings:manage',
    },
  ];

  const visibleItems = adminNavItems.filter(
    (item) => !item.permission || hasStudioPermission(studioRole, item.permission),
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-obsidian text-ivory">
      <div className="flex h-20 items-center justify-between border-b border-border-dark px-5">
        <Link to={ROUTES.ADMIN_DASHBOARD} onClick={() => setSidebarOpen(false)}>
          <BrandLogo tone="light" />
        </Link>
        <button
          type="button"
          aria-label={t.nav.closeMenu}
          onClick={() => setSidebarOpen(false)}
          className="rounded-sm p-1.5 text-beige/70 hover:text-ivory lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-border-dark px-5 py-4">
        <p className="truncate text-sm font-medium text-ivory">
          {profile?.full_name || profile?.email || ''}
        </p>
        {studioRole && (
          <Badge tone="champagne" className="mt-2">
            {t.statuses.studioRole[studioRole]}
          </Badge>
        )}
      </div>

      <nav
        aria-label={t.adminNav.consoleLabel}
        className="luxury-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {visibleItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-sm px-3.5 py-2.5 text-xs font-medium tracking-[0.06em] uppercase transition-colors',
                isActive
                  ? 'border-s-2 border-champagne bg-charcoal text-champagne'
                  : 'text-beige/75 hover:bg-charcoal/70 hover:text-ivory',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border-dark p-4">
        <Link
          to={ROUTES.HOME}
          className="mb-2 block rounded-sm px-3 py-2 text-center text-xs tracking-[0.08em] uppercase text-beige/70 transition-colors hover:bg-charcoal hover:text-ivory"
        >
          {t.nav.publicSite}
        </Link>
        <Button
          variant="outline-light"
          size="sm"
          className="w-full"
          leftIcon={<LogOut className="h-3.5 w-3.5" />}
          onClick={() => void signOut()}
        >
          {t.common.signOut}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory text-obsidian">
      <aside className="hidden w-68 shrink-0 border-e border-border-dark lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-obsidian/70 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border-light bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={t.nav.openMenu}
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-light lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium tracking-[0.14em] uppercase text-stone-gray">
              {t.adminNav.consoleLabel}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher tone="dark" />
            <Badge tone="ivory" className="hidden sm:inline-flex">
              {studioRole ? t.statuses.studioRole[studioRole] : 'Studio'}
            </Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
