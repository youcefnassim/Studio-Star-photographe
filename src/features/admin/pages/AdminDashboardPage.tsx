import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarCheck2,
  CalendarDays,
  CreditCard,
  FolderCheck,
  FolderKanban,
  ImagePlus,
  Mail,
  Plus,
  TrendingUp,
  UserPlus,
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
import {
  fetchAdminDashboardData,
  type AdminDashboardAlert,
  type DashboardActivityKind,
} from '@/features/admin/services/adminDashboardService';
import { EventsCalendarView } from '@/features/events/components/EventsCalendarView';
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

const ALERT_STYLES: Record<
  AdminDashboardAlert['severity'],
  { box: string; icon: string }
> = {
  danger: {
    box: 'border-danger/35 bg-danger/8 hover:bg-danger/12',
    icon: 'text-danger',
  },
  warning: {
    box: 'border-warning/45 bg-warning/10 hover:bg-warning/15',
    icon: 'text-warning',
  },
  champagne: {
    box: 'border-champagne/45 bg-champagne/10 hover:bg-champagne/15',
    icon: 'text-champagne-deep',
  },
};

const ACTIVITY_ICON: Record<DashboardActivityKind, typeof Activity> = {
  client: UserPlus,
  booking: CalendarCheck2,
  media: ImagePlus,
  album: FolderKanban,
  payment: CreditCard,
};

export function AdminDashboardPage() {
  const { studioRole, studioPermissions, profile } = useAuth();
  const { locale, t } = useI18n();
  const intlLocale = LOCALE_META[locale].intlLocale;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-dashboard', studioRole, studioPermissions],
    queryFn: () => fetchAdminDashboardData(studioRole, studioPermissions),
    enabled: Boolean(studioRole),
  });

  if (isLoading) {
    return <LoadingState rows={6} label={t.common.loading} />;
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

  const canClients = hasStudioPermission(studioRole, 'clients:write', studioPermissions);
  const canBookings = hasStudioPermission(studioRole, 'bookings:read', studioPermissions);
  const canEvents = hasStudioPermission(studioRole, 'events:write', studioPermissions);
  const canMedia = hasStudioPermission(studioRole, 'media:upload', studioPermissions);
  const canAudit = hasStudioPermission(studioRole, 'audit_logs:read', studioPermissions);
  const nameSep = locale === 'ar' ? '، ' : ', ';

  const getAlertCopy = (alert: AdminDashboardAlert): { title: string; detail: string } => {
    switch (alert.id) {
      case 'failed-media':
        return {
          title: `${alert.count} ${t.adminDashboard.alertFailedMediaTitle}`,
          detail: t.adminDashboard.alertFailedMediaDesc,
        };
      case 'remaining-balance':
        return {
          title: t.adminDashboard.alertRemainingTitle,
          detail: `${formatPriceDZD(alert.amount ?? 0, locale)} — ${t.adminDashboard.alertRemainingDesc}`,
        };
      case 'overpaid-warning':
        return {
          title: t.adminDashboard.alertOverpaidTitle,
          detail: `${formatPriceDZD(alert.amount ?? 0, locale)} — ${t.adminDashboard.alertOverpaidDesc}`,
        };
      case 'pending-bookings':
        return {
          title: `${alert.count} ${t.adminDashboard.alertPendingBookingsTitle}`,
          detail: t.adminDashboard.alertPendingBookingsDesc,
        };
      case 'unassigned-events':
        return {
          title: `${alert.count} ${t.adminDashboard.alertUnassignedTitle}`,
          detail: t.adminDashboard.alertUnassignedDesc,
        };
      case 'draft-albums':
        return {
          title: `${alert.count} ${t.adminDashboard.alertDraftAlbumsTitle}`,
          detail: t.adminDashboard.alertDraftAlbumsDesc,
        };
      case 'pending-invitations':
        return {
          title: `${alert.count} ${t.adminDashboard.alertPendingInvitesTitle}`,
          detail: t.adminDashboard.alertPendingInvitesDesc,
        };
    }
  };

  const getActivityLabel = (kind: DashboardActivityKind): string => {
    switch (kind) {
      case 'client':
        return t.adminDashboard.activityClient;
      case 'booking':
        return t.adminDashboard.activityBooking;
      case 'media':
        return t.adminDashboard.activityMedia;
      case 'album':
        return t.adminDashboard.activityAlbum;
      case 'payment':
        return t.adminDashboard.activityPayment;
    }
  };

  const fin = data.stats.financials;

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

      {/* Alertes intelligentes */}
      {data.alerts.length > 0 && (
        <section aria-label={t.adminDashboard.alertsTitle} className="space-y-3">
          <h2 className="text-[11px] font-semibold tracking-[0.18em] uppercase text-stone-gray">
            {t.adminDashboard.alertsTitle} ({data.alerts.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.alerts.map((alert) => {
              const style = ALERT_STYLES[alert.severity];
              const copy = getAlertCopy(alert);
              const Icon =
                alert.severity === 'danger'
                  ? AlertTriangle
                  : alert.id === 'pending-invitations'
                    ? Mail
                    : AlertCircle;

              return (
                <Link
                  key={alert.id}
                  to={alert.to}
                  className={`flex items-start gap-3 rounded-md border p-4 transition-colors ${style.box}`}
                >
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.icon}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-obsidian">
                      {copy.title}
                    </p>
                    <p className="mt-0.5 text-xs text-obsidian/75">
                      {copy.detail}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 1. Aperçu financier complet (données réelles SQL) */}
      {fin && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-medium text-obsidian">
                {t.adminDashboard.financialTitle}
              </h2>
              <p className="text-xs text-stone-gray">
                {t.adminDashboard.financialDesc}
              </p>
            </div>
            <Link to={ROUTES.ADMIN_PAYMENTS}>
              <Button variant="ghost" size="sm">
                {t.common.viewAll}
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t.adminDashboard.expectedRevenue}
              value={formatPriceDZD(fin.expectedRevenue, locale)}
              icon={<Wallet className="h-4 w-4" />}
              accent="champagne"
              to={ROUTES.ADMIN_EVENTS}
            />
            <StatCard
              label={t.adminDashboard.collectedRevenue}
              value={formatPriceDZD(fin.collectedRevenue, locale)}
              hint={
                fin.overpaidAmount > 0
                  ? `${t.adminDashboard.overpaidHintPrefix} ${formatPriceDZD(fin.overpaidAmount, locale)}`
                  : undefined
              }
              icon={<CreditCard className="h-4 w-4" />}
              accent="success"
              to={ROUTES.ADMIN_PAYMENTS}
            />
            <StatCard
              label={t.adminDashboard.remainingBalance}
              value={formatPriceDZD(fin.remainingBalance, locale)}
              icon={<AlertCircle className="h-4 w-4" />}
              accent={fin.remainingBalance > 0 ? 'warning' : 'success'}
              to={ROUTES.ADMIN_PAYMENTS}
            />
            <StatCard
              label={t.adminDashboard.paymentProgress}
              value={`${fin.paymentProgressPct.toLocaleString(intlLocale, {
                maximumFractionDigits: 1,
              })}%`}
              progress={fin.paymentProgressPct}
              progressLabel={t.adminDashboard.paymentProgressHint}
              icon={<TrendingUp className="h-4 w-4" />}
              accent={fin.paymentProgressPct >= 100 ? 'success' : 'champagne'}
              to={ROUTES.ADMIN_PAYMENTS}
            />
          </div>
        </section>
      )}

      {/* KPIs opérationnels */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.clientsCount !== null && (
          <StatCard
            label={t.adminDashboard.clientsCount}
            value={data.stats.clientsCount}
            icon={<Users className="h-4 w-4" />}
            to={ROUTES.ADMIN_CLIENTS}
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
            to={ROUTES.ADMIN_BOOKINGS}
          />
        )}
        <StatCard
          label={t.adminDashboard.upcomingEvents}
          value={data.stats.upcomingEventsCount}
          hint={`${data.stats.completedEventsCount} ${t.adminDashboard.completedHintSuffix}`}
          icon={<CalendarDays className="h-4 w-4" />}
          accent="champagne"
          to={ROUTES.ADMIN_EVENTS}
        />
        <StatCard
          label={t.adminDashboard.publishedAlbums}
          value={data.stats.publishedAlbumsCount}
          icon={<FolderCheck className="h-4 w-4" />}
          to={ROUTES.ADMIN_ALBUMS}
        />
      </div>

      {/* 2. Calendrier professionnel intégré (Mois / Semaine) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-medium text-obsidian">
              {t.adminDashboard.calendarTitle}
            </h2>
            <p className="text-xs text-stone-gray">
              {t.adminDashboard.calendarDesc}
            </p>
          </div>
          <Link to={ROUTES.ADMIN_EVENTS}>
            <Button variant="ghost" size="sm">
              {t.common.viewAll}
            </Button>
          </Link>
        </div>

        <EventsCalendarView
          events={data.calendarEvents}
          defaultView="month"
          compact
        />
      </section>

      {/* Prochains événements & Réservations récentes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div className="min-w-0">
              <CardTitle>{t.adminDashboard.upcomingTitle}</CardTitle>
              <CardDescription>{t.adminDashboard.upcomingDesc}</CardDescription>
            </div>
            <Link to={ROUTES.ADMIN_EVENTS} className="shrink-0">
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
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>{t.adminDashboard.recentBookingsTitle}</CardTitle>
                <CardDescription>
                  {t.adminDashboard.recentBookingsDesc}
                </CardDescription>
              </div>
              <Link to={ROUTES.ADMIN_BOOKINGS} className="shrink-0">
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

      {/* 3. Flux d'activité récente (clients, réservations, médias, albums, paiements) */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="inline-flex items-center gap-2">
              <Activity className="h-4 w-4 text-champagne-deep" />
              {t.adminDashboard.activityTitle}
            </CardTitle>
            <CardDescription>{t.adminDashboard.activityDesc}</CardDescription>
          </div>
          {canAudit && (
            <Link to={ROUTES.ADMIN_AUDIT_LOGS} className="shrink-0">
              <Button variant="ghost" size="sm">
                {t.adminDashboard.fullLogBtn}
              </Button>
            </Link>
          )}
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <EmptyState
              title={t.adminDashboard.noActivityTitle}
              description={t.adminDashboard.noActivityDesc}
            />
          ) : (
            <ul className="divide-y divide-border-light">
              {data.recentActivity.map((item) => {
                const Icon = ACTIVITY_ICON[item.kind];
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      to={item.to}
                      className="flex items-start justify-between gap-3 hover:opacity-85"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-obsidian text-champagne">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="ivory" className="text-[10px]">
                              {getActivityLabel(item.kind)}
                            </Badge>
                            <span className="truncate text-sm font-semibold text-obsidian">
                              {item.title}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-stone-gray">
                            {item.amount !== undefined
                              ? `${formatPriceDZD(item.amount, locale)} · `
                              : ''}
                            {item.detail}
                            {item.status ? ` · ${item.status}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-stone-gray">
                        {new Date(item.timestamp).toLocaleString(intlLocale, {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
