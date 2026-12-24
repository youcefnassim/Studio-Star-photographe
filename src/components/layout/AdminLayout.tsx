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
import { useAuth } from '@/hooks/useAuth';
import {
  STUDIO_ROLE_LABELS,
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

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: 'Tableau de bord', to: ROUTES.ADMIN_DASHBOARD, icon: LayoutDashboard },
  {
    label: 'Réservations',
    to: ROUTES.ADMIN_BOOKINGS,
    icon: CalendarCheck2,
    permission: 'bookings:read',
  },
  {
    label: 'Clients & Couples',
    to: ROUTES.ADMIN_CLIENTS,
    icon: Users,
    permission: 'clients:read',
  },
  {
    label: 'Événements',
    to: ROUTES.ADMIN_EVENTS,
    icon: CalendarDays,
    permission: 'events:read_assigned',
  },
  {
    label: 'Albums',
    to: ROUTES.ADMIN_ALBUMS,
    icon: FolderKanban,
    permission: 'media:organize',
  },
  {
    label: 'Médias & R2',
    to: ROUTES.ADMIN_MEDIA,
    icon: ImagePlus,
    permission: 'media:upload',
  },
  {
    label: 'Packages',
    to: ROUTES.ADMIN_PACKAGES,
    icon: Package,
    permission: 'packages:manage',
  },
  {
    label: 'Paiements',
    to: ROUTES.ADMIN_PAYMENTS,
    icon: CreditCard,
    permission: 'payments:read',
  },
  {
    label: 'Équipe',
    to: ROUTES.ADMIN_TEAM,
    icon: UserCog,
    permission: 'team:manage',
  },
  { label: 'Notifications', to: ROUTES.ADMIN_NOTIFICATIONS, icon: Bell },
  {
    label: 'Journaux d’audit',
    to: ROUTES.ADMIN_AUDIT_LOGS,
    icon: ShieldCheck,
    permission: 'audit_logs:read',
  },
  {
    label: 'Paramètres',
    to: ROUTES.ADMIN_SETTINGS,
    icon: Settings,
    permission: 'studio:settings:manage',
  },
];

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, studioRole, signOut } = useAuth();

  const visibleItems = ADMIN_NAV_ITEMS.filter(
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
          aria-label="Fermer la barre latérale"
          onClick={() => setSidebarOpen(false)}
          className="rounded-sm p-1.5 text-beige/70 hover:text-ivory lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-border-dark px-5 py-4">
        <p className="truncate text-sm font-medium text-ivory">
          {profile?.full_name || profile?.email || 'Membre Studio'}
        </p>
        {studioRole && (
          <Badge tone="champagne" className="mt-2">
            {STUDIO_ROLE_LABELS[studioRole]}
          </Badge>
        )}
      </div>

      <nav
        aria-label="Navigation administration"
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
                  ? 'bg-charcoal text-champagne border-l-2 border-champagne'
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
          Voir le site public
        </Link>
        <Button
          variant="outline-light"
          size="sm"
          className="w-full"
          leftIcon={<LogOut className="h-3.5 w-3.5" />}
          onClick={() => void signOut()}
        >
          Déconnexion
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory text-obsidian">
      {/* Sidebar desktop */}
      <aside className="hidden w-68 shrink-0 border-r border-border-dark lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer mobile */}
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
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border-light bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Ouvrir le menu d'administration"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border-light lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium tracking-[0.14em] uppercase text-stone-gray">
              Console Studio Photostar
            </span>
          </div>
          <Badge tone="ivory">
            {studioRole ? STUDIO_ROLE_LABELS[studioRole] : 'Studio'}
          </Badge>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

