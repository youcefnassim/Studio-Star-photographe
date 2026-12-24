import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CreditCard,
  Film,
  Heart,
  Images,
  Sparkles,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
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
import { fetchClientDashboardData } from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { formatPriceDZD } from '@/utils/format';
import { EVENT_STATUS_META, formatDateFr } from '@/utils/statusLabels';

export function ClientDashboardPage() {
  const { profile, clientMemberships } = useAuth();
  const { locale, t } = useI18n();
  const activeCouple =
    clientMemberships[0]?.coupleTitle ?? t.clientNav.coupleFallback;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-dashboard'],
    queryFn: fetchClientDashboardData,
  });

  const coverIds = (data?.publishedAlbums ?? [])
    .slice(0, 4)
    .map((a) => a.cover_media_id)
    .filter((id): id is string => Boolean(id));

  const coverUrlsQuery = useSignedMediaUrls(coverIds, 'thumbnail');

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

  const nameSep = locale === 'ar' ? '، ' : ', ';

  return (
    <div className="space-y-8">
      {/* Message de bienvenue */}
      <section className="relative overflow-hidden rounded-md border border-border-dark bg-obsidian p-8 text-ivory shadow-dark sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(201,169,110,0.2),transparent_55%)]"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <Badge tone="champagne" className="mb-3">
              <Sparkles className="h-3 w-3" />
              {activeCouple}
            </Badge>
            <h1 className="font-display text-3xl font-medium text-ivory sm:text-5xl">
              {t.client.welcomePrefix}
              {profile?.full_name ? `${nameSep}${profile.full_name}` : ''}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-beige/80">
              {t.client.dashboardSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={ROUTES.CLIENT_ALBUMS}>
              <Button variant="champagne" size="sm">
                {t.client.openAlbumsCta}
              </Button>
            </Link>
            <Link to={ROUTES.CLIENT_FAVORITES}>
              <Button
                variant="outline-light"
                size="sm"
                leftIcon={<Heart className="h-3.5 w-3.5" />}
              >
                {t.client.ourFavoritesCta}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Indicateurs clés */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t.client.statPublishedAlbums}
          value={data.publishedAlbums.length}
          icon={<Images className="h-4 w-4" />}
          accent="champagne"
        />
        <StatCard
          label={t.client.statDeliveredPhotos}
          value={data.totalPhotos}
          icon={<Images className="h-4 w-4" />}
        />
        <StatCard
          label={t.client.statFilmsVideos}
          value={data.totalVideos}
          icon={<Film className="h-4 w-4" />}
        />
        <StatCard
          label={t.client.statRemainingBalance}
          value={formatPriceDZD(data.paymentTotals.remainingBalance, locale)}
          hint={`${t.client.paidLabel} ${formatPriceDZD(data.paymentTotals.totalPaid, locale)} / ${formatPriceDZD(data.paymentTotals.totalAgreed, locale)}`}
          icon={<CreditCard className="h-4 w-4" />}
          accent={
            data.paymentTotals.remainingBalance > 0 ? 'warning' : 'success'
          }
        />
      </div>

      {/* Prochain événement & Événements précédents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-champagne-deep" />
              {t.client.nextEventTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.nextEvent ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-medium text-obsidian">
                      {data.nextEvent.title}
                    </h2>
                    <p className="mt-1 text-sm text-stone-gray">
                      {formatDateFr(data.nextEvent.event_date, locale)}
                      {data.nextEvent.start_time
                        ? ` · ${data.nextEvent.start_time.slice(0, 5)}`
                        : ''}{' '}
                      · {data.nextEvent.venue}
                    </p>
                  </div>
                  <Badge tone={EVENT_STATUS_META[data.nextEvent.status].tone}>
                    {t.statuses.event[data.nextEvent.status]}
                  </Badge>
                </div>
                <Link to={routeBuilders.clientEventDetail(data.nextEvent.id)}>
                  <Button
                    variant="outline"
                    size="sm"
                    rightIcon={<ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />}
                  >
                    {t.client.openEventBtn}
                  </Button>
                </Link>
              </div>
            ) : (
              <EmptyState
                title={t.client.noUpcomingEventTitle}
                description={t.client.noUpcomingEventDesc}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t.client.historyTitle}</CardTitle>
              <CardDescription>{t.client.historyDesc}</CardDescription>
            </div>
            <Link to={ROUTES.CLIENT_EVENTS}>
              <Button variant="ghost" size="sm">
                {t.common.viewAll}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.pastEvents.length === 0 ? (
              <EmptyState
                title={t.client.noPastEventTitle}
                description={t.client.noPastEventDesc}
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {data.pastEvents.slice(0, 4).map((ev) => (
                  <li key={ev.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      to={routeBuilders.clientEventDetail(ev.id)}
                      className="flex items-center justify-between gap-3 hover:opacity-80"
                    >
                      <div>
                        <p className="text-sm font-semibold text-obsidian">
                          {ev.title}
                        </p>
                        <p className="text-xs text-stone-gray">
                          {formatDateFr(ev.event_date, locale)} · {ev.venue}
                        </p>
                      </div>
                      <Badge tone={EVENT_STATUS_META[ev.status].tone}>
                        {t.statuses.event[ev.status]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dernières publications & Notifications récentes */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t.client.latestPubsTitle}</CardTitle>
                <CardDescription>{t.client.latestPubsDesc}</CardDescription>
              </div>
              <Link to={ROUTES.CLIENT_ALBUMS}>
                <Button variant="ghost" size="sm">
                  {t.client.allAlbumsBtn}
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.publishedAlbums.length === 0 ? (
                <EmptyState
                  title={t.client.noAlbumTitle}
                  description={t.client.noAlbumDesc}
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  {data.publishedAlbums.slice(0, 4).map((album) => (
                    <Link
                      key={album.id}
                      to={routeBuilders.clientAlbumDetail(album.id)}
                      className="group overflow-hidden rounded-md border border-border-light bg-ivory/50 transition-colors hover:border-champagne"
                    >
                      <div className="aspect-[16/10] w-full bg-obsidian">
                        <SignedMediaImage
                          url={
                            album.cover_media_id
                              ? coverUrlsQuery.data?.[album.cover_media_id]
                              : undefined
                          }
                          alt={album.title}
                          mediaType="photo"
                          isLoading={
                            Boolean(album.cover_media_id) &&
                            coverUrlsQuery.isLoading
                          }
                        />
                      </div>
                      <div className="p-4">
                        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                          {album.eventTitle}
                        </p>
                        <h3 className="mt-1 font-display text-xl font-medium text-obsidian group-hover:text-champagne-deep">
                          {album.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-stone-gray">
                          {album.photoCount} {t.common.photos} · {album.videoCount}{' '}
                          {t.common.videos}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="h-full">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 text-champagne-deep" />
                {t.client.notificationsTitle}
              </CardTitle>
              <Link to={ROUTES.CLIENT_NOTIFICATIONS}>
                <Button variant="ghost" size="sm">
                  {t.common.viewAll}
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentNotifications.length === 0 ? (
                <p className="text-sm text-stone-gray">
                  {t.client.noRecentNotif}
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.recentNotifications.map((notif) => (
                    <li
                      key={notif.id}
                      className={`rounded-sm border p-3 text-xs ${
                        notif.is_read
                          ? 'border-border-light bg-white'
                          : 'border-champagne/45 bg-champagne/10'
                      }`}
                    >
                      <p className="font-semibold text-obsidian">{notif.title}</p>
                      <p className="mt-1 text-obsidian/75">{notif.body}</p>
                      <p className="mt-1.5 text-[11px] text-stone-gray">
                        {formatDateFr(notif.created_at, locale)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

