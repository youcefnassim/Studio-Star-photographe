import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarCheck2,
  CalendarDays,
  FolderKanban,
  Loader2,
  Package,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { searchAdminGlobal } from '@/features/admin/services/adminDashboardService';
import { SHOP_ORDER_STATUS_TONE } from '@/features/shop/types/shop.types';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { formatPriceDZD } from '@/utils/format';
import { formatDateFr } from '@/utils/statusLabels';

export function AdminGlobalSearch() {
  const { studioRole, studioPermissions } = useAuth();
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = globalThis.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => globalThis.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          globalThis.setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          setOpen(true);
          desktopInputRef.current?.focus();
        }
      } else if (e.key === 'Escape') {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const searchQuery = useQuery({
    queryKey: ['admin-global-search', debouncedQuery, studioRole, studioPermissions],
    queryFn: () => searchAdminGlobal(debouncedQuery, studioRole, studioPermissions),
    enabled: debouncedQuery.length >= 2 && (open || mobileOpen),
    staleTime: 30_000,
  });

  const data = searchQuery.data;
  const totalCount = data
    ? data.clients.length +
      data.events.length +
      data.albums.length +
      data.bookings.length +
      data.shopProducts.length +
      data.shopOrders.length
    : 0;

  const closeAll = () => {
    setOpen(false);
    setMobileOpen(false);
  };

  const resultsPanel = (
    <div className="max-h-[70vh] overflow-y-auto p-3 text-xs luxury-scrollbar">
      {debouncedQuery.length < 2 ? (
        <p className="px-2 py-4 text-center text-stone-gray">
          {t.adminDashboard.searchMinChars}
        </p>
      ) : searchQuery.isFetching ? (
        <div className="flex items-center justify-center gap-2 py-6 text-stone-gray">
          <Loader2 className="h-4 w-4 animate-spin text-champagne-deep" />
          <span>{t.common.loading}</span>
        </div>
      ) : searchQuery.isError ? (
        <p className="rounded-sm border border-danger/30 bg-danger/10 p-3 text-danger">
          {searchQuery.error instanceof Error
            ? searchQuery.error.message
            : t.common.errorTitle}
        </p>
      ) : totalCount === 0 ? (
        <p className="px-2 py-5 text-center text-stone-gray">
          {t.adminDashboard.searchEmpty}
        </p>
      ) : (
        <div className="space-y-3">
          {data && data.clients.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <Users className="h-3 w-3" />
                {t.adminNav.clients}
              </p>
              <ul className="space-y-0.5">
                {data.clients.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={routeBuilders.adminClientDetail(c.id)}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <span className="truncate font-medium text-obsidian">
                        {c.coupleTitle}
                      </span>
                      <span dir="ltr" className="truncate text-[11px] text-stone-gray">
                        {c.email}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && data.events.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <CalendarDays className="h-3 w-3" />
                {t.adminNav.events}
              </p>
              <ul className="space-y-0.5">
                {data.events.map((ev) => (
                  <li key={ev.id}>
                    <Link
                      to={routeBuilders.adminEventDetail(ev.id)}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-obsidian">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-stone-gray">
                          {formatDateFr(ev.eventDate, locale)}
                        </p>
                      </div>
                      <Badge tone="ivory" className="shrink-0 text-[10px]">
                        {t.statuses.event[ev.status]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && data.albums.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <FolderKanban className="h-3 w-3" />
                {t.adminNav.albums}
              </p>
              <ul className="space-y-0.5">
                {data.albums.map((a) => (
                  <li key={a.id}>
                    <Link
                      to={ROUTES.ADMIN_ALBUMS}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <span className="truncate font-medium text-obsidian">
                        {a.title}
                      </span>
                      <Badge tone="ivory" className="shrink-0 text-[10px]">
                        {t.statuses.album[a.status]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && data.bookings.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <CalendarCheck2 className="h-3 w-3" />
                {t.adminNav.bookings}
              </p>
              <ul className="space-y-0.5">
                {data.bookings.map((b) => (
                  <li key={b.id}>
                    <Link
                      to={ROUTES.ADMIN_BOOKINGS}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-obsidian">
                          {b.label}
                        </p>
                        <p className="text-[11px] text-stone-gray">
                          {formatDateFr(b.eventDate, locale)}
                        </p>
                      </div>
                      <Badge tone="champagne" className="shrink-0 text-[10px]">
                        {t.statuses.booking[b.status]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && data.shopProducts.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <Package className="h-3 w-3" />
                {t.adminDashboard.searchShopProducts}
              </p>
              <ul className="space-y-0.5">
                {data.shopProducts.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={ROUTES.ADMIN_SHOP}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <span className="truncate font-medium text-obsidian">
                        {p.name}
                      </span>
                      <span className="shrink-0 text-[11px] text-stone-gray">
                        {formatPriceDZD(p.price, locale)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && data.shopOrders.length > 0 && (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                <ShoppingBag className="h-3 w-3" />
                {t.adminDashboard.searchShopOrders}
              </p>
              <ul className="space-y-0.5">
                {data.shopOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      to={ROUTES.ADMIN_SHOP}
                      onClick={closeAll}
                      className="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 hover:bg-ivory"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-obsidian">
                          {o.orderCode} · {o.customerName}
                        </p>
                        <p className="text-[11px] text-stone-gray">
                          {formatPriceDZD(o.totalAmount, locale)}
                        </p>
                      </div>
                      <Badge
                        tone={SHOP_ORDER_STATUS_TONE[o.status]}
                        className="shrink-0 text-[10px]"
                      >
                        {t.shop.orderStatus[o.status]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Recherche desktop / tablette */}
      <div ref={containerRef} className="relative hidden w-full max-w-xs md:block lg:max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-gray" />
        <input
          ref={desktopInputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={t.adminDashboard.searchPlaceholder}
          aria-label={t.adminDashboard.searchPlaceholder}
          className="h-9 w-full rounded-full border border-border-light bg-ivory/75 ps-9 pe-14 text-xs text-obsidian placeholder:text-stone-gray focus:border-champagne focus:bg-white focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            aria-label={t.common.close}
            onClick={() => {
              setQuery('');
              setDebouncedQuery('');
            }}
            className="absolute top-1/2 end-2.5 -translate-y-1/2 rounded-full p-0.5 text-stone-gray hover:text-obsidian cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute top-1/2 end-3 hidden -translate-y-1/2 rounded-xs border border-border-light bg-white px-1.5 py-0.5 font-mono text-[10px] text-stone-gray lg:inline">
            Ctrl K
          </kbd>
        )}

        {open && (
          <div className="absolute top-full end-0 z-50 mt-2 w-80 overflow-hidden rounded-md border border-border-light bg-white shadow-editorial sm:w-96">
            {resultsPanel}
          </div>
        )}
      </div>

      {/* Bouton loupe mobile */}
      <button
        type="button"
        aria-label={t.adminDashboard.searchPlaceholder}
        onClick={() => {
          setMobileOpen(true);
          globalThis.setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-light text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep md:hidden cursor-pointer"
      >
        <Search className="h-4 w-4" />
      </button>

      {/* Modale recherche mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-obsidian/70 px-4 pt-16 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-md border border-border-light bg-white shadow-dark"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-border-light px-3 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-champagne-deep" />
              <input
                ref={mobileInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.adminDashboard.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-sm text-obsidian placeholder:text-stone-gray focus:outline-none"
              />
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-1 text-stone-gray hover:text-obsidian cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {resultsPanel}
          </div>
        </div>
      )}
    </>
  );
}

