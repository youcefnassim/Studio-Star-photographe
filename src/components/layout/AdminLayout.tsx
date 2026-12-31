import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import {
  Bell,
  CalendarDays,
  CalendarCheck2,
  CreditCard,
  FileText,
  FolderKanban,
  ImagePlus,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { AdminGlobalSearch } from '@/features/admin/components/AdminGlobalSearch';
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
  anyPermissions?: StudioPermission[];
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const { profile, studioRole, studioPermissions, signOut } = useAuth();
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
      label: t.adminNav.contracts,
      to: ROUTES.ADMIN_CONTRACTS,
      icon: FileText,
      permission: 'events:write',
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
      label: t.nav.portfolio,
      to: ROUTES.ADMIN_PORTFOLIO,
      icon: Images,
      permission: 'packages:manage',
    },
    {
      label: t.adminNav.packages,
      to: ROUTES.ADMIN_PACKAGES,
      icon: Package,
      permission: 'packages:manage',
    },
    {
      label: t.adminNav.shop,
      to: ROUTES.ADMIN_SHOP,
      icon: ShoppingBag,
      anyPermissions: ['packages:manage', 'bookings:read'],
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

  const visibleItems = adminNavItems.filter((item) => {
    if (item.anyPermissions && item.anyPermissions.length > 0) {
      return item.anyPermissions.some((perm) =>
        hasStudioPermission(studioRole, perm, studioPermissions),
      );
    }
    return (
      !item.permission ||
      hasStudioPermission(studioRole, item.permission, studioPermissions)
    );
  });

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-charcoal text-ivory">
      {/* Filet doré supérieur assorti à la navbar publique */}
      <div
        aria-hidden="true"
        className="h-px w-full shrink-0 bg-gradient-to-r from-transparent via-champagne/70 to-transparent"
      />

      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-champagne/15',
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4',
        )}
      >
        <Link
          to={ROUTES.ADMIN_DASHBOARD}
          onClick={() => setSidebarOpen(false)}
          className={cn(
            'transition-opacity hover:opacity-90',
            collapsed ? 'flex justify-center' : 'min-w-0 flex-1',
          )}
          title={t.brand.name}
        >
          {collapsed ? (
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-champagne/60 bg-black p-0.5">
              <img
                src={photostarLogo}
                alt={t.brand.name}
                className="h-full w-full rounded-full object-cover"
              />
            </span>
          ) : (
            <BrandLogo tone="light" compact />
          )}
        </Link>

        {isMobile && (
          <button
            type="button"
            aria-label={t.nav.closeMenu}
            title={t.nav.closeMenu}
            onClick={() => setSidebarOpen(false)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-champagne/25 bg-obsidian/70 text-beige/80 transition-colors hover:border-champagne hover:bg-champagne/15 hover:text-champagne-soft cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-dark bg-obsidian/35 px-4 py-3">
          <p className="truncate text-sm font-medium text-ivory">
            {profile?.full_name || profile?.email || ''}
          </p>
          {studioRole && (
            <Badge tone="champagne" className="shrink-0 text-[10px]">
              {t.statuses.studioRole[studioRole]}
            </Badge>
          )}
        </div>
      )}

      <nav
        aria-label={t.adminNav.consoleLabel}
        className="luxury-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 py-3"
      >
        {visibleItems.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={collapsed ? label : undefined}
            aria-label={label}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                'group flex items-center rounded-md py-2.5 text-[11px] font-medium tracking-[0.08em] uppercase transition-all duration-150',
                collapsed ? 'justify-center px-2' : 'gap-3 px-3',
                isActive
                  ? 'border-s-2 border-champagne bg-gradient-to-r from-champagne/20 to-obsidian/40 text-champagne-soft rtl:bg-gradient-to-l'
                  : 'border-s-2 border-transparent text-beige/75 hover:bg-obsidian/55 hover:text-ivory',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0 transition-colors group-hover:text-champagne" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border-dark bg-obsidian/65 p-2.5">
        {!collapsed && (
          <Link
            to={ROUTES.HOME}
            className="mb-2 block rounded-full border border-border-dark px-3 py-1.5 text-center text-[11px] font-medium tracking-[0.1em] uppercase text-beige/75 transition-colors hover:border-champagne/40 hover:bg-charcoal hover:text-champagne-soft"
          >
            {t.nav.publicSite}
          </Link>
        )}
        {collapsed ? (
          <button
            type="button"
            title={t.common.signOut}
            aria-label={t.common.signOut}
            onClick={() => void signOut()}
            className="flex h-9 w-full items-center justify-center rounded-full border border-border-dark text-beige/80 transition-colors hover:border-champagne/50 hover:text-champagne-soft cursor-pointer"
          >
            <LogOut className="h-4 w-4 rtl:rotate-180" />
          </button>
        ) : (
          <Button
            variant="outline-light"
            size="sm"
            className="w-full rounded-full"
            leftIcon={<LogOut className="h-3.5 w-3.5 rtl:rotate-180" />}
            onClick={() => void signOut()}
          >
            {t.common.signOut}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen overflow-x-clip bg-ivory text-obsidian lg:h-screen lg:overflow-hidden">
      <aside
        className={cn(
          'hidden h-full shrink-0 overflow-hidden border-e border-border-dark bg-charcoal transition-all duration-300 ease-out lg:block',
          desktopCollapsed ? 'w-[4.5rem]' : 'w-68',
        )}
      >
        {renderSidebarContent(desktopCollapsed, false)}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-obsidian/70 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-dark">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:overflow-y-auto">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border-light bg-white/95 px-3 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-label={t.nav.openMenu}
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-light text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={
                desktopCollapsed
                  ? t.adminDashboard.expandSidebar
                  : t.adminDashboard.collapseSidebar
              }
              title={
                desktopCollapsed
                  ? t.adminDashboard.expandSidebar
                  : t.adminDashboard.collapseSidebar
              }
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-light bg-ivory/70 text-obsidian transition-colors hover:border-champagne hover:bg-champagne/10 hover:text-champagne-deep lg:inline-flex cursor-pointer"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 rtl:rotate-180" />
              ) : (
                <PanelLeftClose className="h-4 w-4 rtl:rotate-180" />
              )}
            </button>
            <Link
              to={ROUTES.ADMIN_DASHBOARD}
              className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-85 lg:hidden"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-champagne/55 bg-black p-0.5 shadow-xs"
              >
                <img
                  src={photostarLogo}
                  alt={t.brand.name}
                  className="h-full w-full rounded-full object-cover"
                />
              </span>
              <span className="hidden truncate text-[11px] font-medium tracking-[0.1em] uppercase text-stone-gray sm:inline">
                {t.adminNav.consoleLabel}
              </span>
            </Link>
            <span className="hidden truncate text-xs font-medium tracking-[0.14em] uppercase text-stone-gray xl:inline">
              {t.adminNav.consoleLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <AdminGlobalSearch />
            <LanguageSwitcher tone="dark" />
            <Badge tone="ivory" className="hidden sm:inline-flex">
              {studioRole ? t.statuses.studioRole[studioRole] : 'Studio'}
            </Badge>
          </div>
        </header>

        <main className="relative flex-1 p-4 sm:p-6 lg:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <img
              src={photostarLogo}
              alt=""
              className="h-72 w-72 rounded-full object-cover opacity-[0.04] select-none sm:h-96 sm:w-96"
            />
          </div>
          <div className="relative">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
