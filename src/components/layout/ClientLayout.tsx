import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarDays,
  Film,
  Heart,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  User,
  X,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { getSupabaseClient } from '@/lib/supabase/client';
import { cn } from '@/utils/cn';

const CLIENT_NAV_ITEMS = [
  { label: 'Vue d’ensemble', to: ROUTES.CLIENT_DASHBOARD, icon: LayoutDashboard },
  { label: 'Événements', to: ROUTES.CLIENT_EVENTS, icon: CalendarDays },
  { label: 'Albums photo', to: ROUTES.CLIENT_ALBUMS, icon: Images },
  { label: 'Vidéos', to: ROUTES.CLIENT_VIDEOS, icon: Film },
  { label: 'Favoris', to: ROUTES.CLIENT_FAVORITES, icon: Heart },
  { label: 'Notifications', to: ROUTES.CLIENT_NOTIFICATIONS, icon: Bell },
  { label: 'Profil', to: ROUTES.CLIENT_PROFILE, icon: User },
  { label: 'Paramètres', to: ROUTES.CLIENT_SETTINGS, icon: Settings },
];

export function ClientLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, profile, clientMemberships, signOut } = useAuth();
  const activeCouple = clientMemberships[0]?.coupleTitle ?? 'Espace Couple';

  const unreadQuery = useQuery({
    queryKey: ['client-unread-count', user?.id],
    queryFn: async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !user?.id) return 0;
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false);
      return count ?? 0;
    },
    enabled: Boolean(user?.id),
  });

  const unreadCount = unreadQuery.data ?? 0;

  return (
    <div className="min-h-screen bg-ivory text-obsidian">
      <header className="sticky top-0 z-40 border-b border-border-light bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to={ROUTES.CLIENT_DASHBOARD}>
              <BrandLogo tone="dark" />
            </Link>
            <Badge tone="champagne" className="hidden sm:inline-flex">
              {activeCouple}
            </Badge>
          </div>

          <div className="hidden items-center gap-4 lg:flex">
            <span className="text-xs text-stone-gray">
              {profile?.full_name || profile?.email || 'Compte client'}
            </span>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => void signOut()}
            >
              Déconnexion
            </Button>
          </div>

          <button
            type="button"
            aria-label="Menu client"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border-light lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <nav
          aria-label="Navigation espace client"
          className="hidden border-t border-border-light/70 bg-ivory/60 lg:block"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
            {CLIENT_NAV_ITEMS.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-medium tracking-[0.06em] uppercase transition-colors whitespace-nowrap',
                    isActive
                      ? 'border-champagne text-obsidian'
                      : 'border-transparent text-stone-gray hover:text-obsidian',
                  )
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                {to === ROUTES.CLIENT_NOTIFICATIONS && unreadCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-champagne px-1 text-[10px] font-bold text-obsidian">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        {mobileOpen && (
          <div className="border-t border-border-light bg-white px-4 py-4 lg:hidden">
            <div className="mb-3 flex items-center justify-between">
              <Badge tone="champagne">{activeCouple}</Badge>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<LogOut className="h-3.5 w-3.5" />}
                onClick={() => void signOut()}
              >
                Déconnexion
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CLIENT_NAV_ITEMS.map(({ label, to, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-sm border px-3 py-2.5 text-xs font-medium',
                      isActive
                        ? 'border-champagne bg-champagne/10 text-obsidian'
                        : 'border-border-light text-obsidian/75',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

