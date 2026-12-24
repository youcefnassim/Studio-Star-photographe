import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarDays,
  CreditCard,
  FolderCheck,
  ImagePlus,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { StatCard } from '@/components/ui/StatCard';
import { fetchAdminDashboardData } from '@/features/admin/services/adminDashboardService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { LOCALE_META } from '@/i18n/types';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { formatPriceDZD } from '@/utils/format';
import {
  BOOKING_STATUS_META,
  EVENT_STATUS_META,
  formatDateFr,
} from '@/utils/statusLabels';

export function AdminDashboardPage() {
  const { studioRole, profile } = useAuth();
  const { locale, t } = useI18n();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-dashboard', studioRole],
    queryFn: () => fetchAdminDashboardData(studioRole),
    enabled: Boolean(studioRole),
  });

  if (isLoading) {
    return <LoadingState rows={5} label={t.common.loading} />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error ? error.message : t.common.errorTitle
        }
        onRetry={() => void refetch()}
      />
    );
  }

  const canClients = hasStudioPermission(studioRole, 'clients:write');
  const canBookings = hasStudioPermission(studioRole, 'bookings:read');
  const canEvents = hasStudioPermission(studioRole, 'events:write');
  const canMedia = hasStudioPermission(studioRole, 'media:upload');
  const canAudit = hasStudioPermission(studioRole, 'audit_logs:read');
  const nameSep = locale === 'ar' ? '، ' : ', ';

  return (
    <div className="space-y-8">
      {/* En-tête + Raccourcis d'action */}
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            {t.adminDashboard.kicker} ·{' '}
            {studioRole ? t.statuses.studioRole[studioRole] : ''}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
            {t.adminDashboard.helloPrefix}
            {profile?.full_name ? `${nameSep}${profile.full_name}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {canClients && (
            <Link to={ROUTES.ADMIN_CLIENTS}>
              <Button variant="obsidian" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
                {t.adminDashboard.newClient}
              </Button>
            </Link>
          )}
          {canEvents && (
            <Link to={ROUTES.ADMIN_EVENTS}>
              <Button variant="outline" size="sm" leftIcon={<CalendarDays className="h-3.5 w-3.5" />}>
                {t.adminDashboard.planEvent}
              </Button>
            </Link>
          )}
          {canMedia && (
            <Link to={ROUTES.ADMIN_MEDIA}>
              <Button variant="champagne" size="sm" leftIcon={<ImagePlus className="h-3.5 w-3.5" />}>
                {t.adminDashboard.importMedia}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Alertes opérationnelles */}
      {data.alerts.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.alerts.map((alert) => (
            <Link
              key={alert.id}
              to={alert.to}
              className="flex items-start gap-3 rounded-md border border-champagne/45 bg-champagne/10 p-4 transition-colors hover:bg-champagne/15"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-champagne-deep" />
              <div>
                <p className="text-sm font-semibold text-obsidian">{alert.title}</p>
                <p className="mt-0.5 text-xs text-obsidian/75">{alert.detail}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Grille KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.clientsCount !== null && (
          <StatCard
            label={t.adminDashboard.clientsCount}
            value={data.stats.clientsCount}
            icon={<Users className="h-4 w-4" />}
          />
        )}
        {data.stats.bookingsCount !== null && (
          <StatCard
            label={t.adminDashboard.bookingsCount}
            value={data.stats.bookingsCount}
            hint={`${data.stats.pendingBookingsCount ?? 0} ${t.adminDashboard.pendingHintSuffix}`}
            icon={<CalendarCheck2 className="h-4 w-4" />}
            accent={
              (data.stats.pendingBookingsCount ?? 0) > 0 ? 'warning' : 'default'
            }
          />
        )}
        <StatCard
          label={t.adminDashboard.upcomingEvents}
          value={data.stats.upcomingEventsCount}
          hint={`${data.stats.completedEventsCount} ${t.adminDashboard.completedHintSuffix}`}
          icon={<CalendarDays className="h-4 w-4" />}
          accent="champagne"
        />
        <StatCard
          label={t.adminDashboard.publishedAlbums}
          value={data.stats.publishedAlbumsCount}
          icon={<FolderCheck className="h-4 w-4" />}
        />
        {data.stats.collectedRevenue !== null && (
          <StatCard
            label={t.adminDashboard.collectedRevenue}
            value={formatPriceDZD(data.stats.collectedRevenue, locale)}
            icon={<Wallet className="h-4 w-4" />}
            accent="success"
          />
        )}
        {data.stats.remainingBalance !== null && (
          <StatCard
            label={t.adminDashboard.remainingBalance}
            value={formatPriceDZD(data.stats.remainingBalance, locale)}
            icon={<CreditCard className="h-4 w-4" />}
            accent={data.stats.remainingBalance > 0 ? 'warning' : 'default'}
          />
        )}
      </div>

      {/* Prochains événements & Réservations récentes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t.adminDashboard.upcomingTitle}</CardTitle>
              <CardDescription>{t.adminDashboard.upcomingDesc}</CardDescription>
            </div>
            <Link to={ROUTES.ADMIN_EVENTS}>
              <Button variant="ghost" size="sm">
                {t.common.viewAll}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.upcomingEvents.length === 0 ? (
              <EmptyState
                title={t.adminDashboard.noUpcomingTitle}
                description={t.adminDashboard.noUpcomingDesc}
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {data.upcomingEvents.map((ev) => {
                  const meta = EVENT_STATUS_META[ev.status];
                  return (
                    <li key={ev.id} className="py-3.5 first:pt-0 last:pb-0">
                      <Link
                        to={routeBuilders.adminEventDetail(ev.id)}
                        className="flex items-center justify-between gap-4 hover:opacity-80"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-obsidian">
                            {ev.title}
                          </p>
                          <p className="mt-0.5 text-xs text-stone-gray">
                            {formatDateFr(ev.event_date, locale)} · {ev.venue}
                          </p>
                        </div>
                        <Badge tone={meta.tone}>
                          {t.statuses.event[ev.status]}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {canBookings && (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t.adminDashboard.recentBookingsTitle}</CardTitle>
                <CardDescription>
                  {t.adminDashboard.recentBookingsDesc}
                </CardDescription>
              </div>
              <Link to={ROUTES.ADMIN_BOOKINGS}>
                <Button variant="ghost" size="sm">
                  {t.adminDashboard.manageBtn}
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentBookings.length === 0 ? (
                <EmptyState
                  title={t.adminDashboard.noBookingsTitle}
                  description={t.adminDashboard.noBookingsDesc}
                />
              ) : (
                <ul className="divide-y divide-border-light">
                  {data.recentBookings.map((booking) => {
                    const meta = BOOKING_STATUS_META[booking.status];
                    return (
                      <li key={booking.id} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-obsidian">
                              {booking.full_name}
                              {booking.partner_name ? ` & ${booking.partner_name}` : ''}
                            </p>
                            <p className="mt-0.5 text-xs text-stone-gray">
                              {booking.event_type} ·{' '}
                              {formatDateFr(booking.event_date, locale)} ·{' '}
                              {booking.venue}
                            </p>
                          </div>
                          <Badge tone={meta.tone}>
                            {t.statuses.booking[booking.status]}
                          </Badge>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Activité récente (Audit Logs pour owner/admin) */}
      {canAudit && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t.adminDashboard.activityTitle}</CardTitle>
              <CardDescription>{t.adminDashboard.activityDesc}</CardDescription>
            </div>
            <Link to={ROUTES.ADMIN_AUDIT_LOGS}>
              <Button variant="ghost" size="sm">
                {t.adminDashboard.fullLogBtn}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <EmptyState
                title={t.adminDashboard.noActivityTitle}
                description={t.adminDashboard.noActivityDesc}
              />
            ) : (
              <ul className="divide-y divide-border-light text-sm">
                {data.recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <span className="font-medium text-obsidian">{log.action}</span>{' '}
                      <span className="text-xs text-stone-gray">
                        ({log.entity_type})
                      </span>
                    </div>
                    <span className="text-xs text-stone-gray">
                      {new Date(log.created_at).toLocaleString(
                        LOCALE_META[locale].intlLocale,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

