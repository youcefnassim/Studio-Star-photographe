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
import { formatPriceDZD } from '@/utils/format';
import { EVENT_STATUS_META, formatDateFr } from '@/utils/statusLabels';

export function ClientDashboardPage() {
  const { profile, clientMemberships } = useAuth();
  const activeCouple = clientMemberships[0]?.coupleTitle ?? 'Votre espace couple';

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
    return <LoadingState rows={5} label="Ouverture de votre écrin privé..." />;
  }

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error
            ? error.message
            : 'Impossible de charger votre tableau de bord.'
        }
        onRetry={() => void refetch()}
      />
    );
  }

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
              Bienvenue{profile?.full_name ? `, ${profile.full_name}` : ''}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-beige/80">
              Retrouvez ici vos albums publiés, vos films cinématographiques, votre
              sélection de favoris partagée à deux et le suivi de vos événements.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={ROUTES.CLIENT_ALBUMS}>
              <Button variant="champagne" size="sm">
                Ouvrir mes albums
              </Button>
            </Link>
            <Link to={ROUTES.CLIENT_FAVORITES}>
              <Button
                variant="outline-light"
                size="sm"
                leftIcon={<Heart className="h-3.5 w-3.5" />}
              >
                Nos favoris
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Indicateurs clés */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Albums publiés"
          value={data.publishedAlbums.length}
          icon={<Images className="h-4 w-4" />}
          accent="champagne"
        />
        <StatCard
          label="Photos livrées"
          value={data.totalPhotos}
          icon={<Images className="h-4 w-4" />}
        />
        <StatCard
          label="Films & Vidéos"
          value={data.totalVideos}
          icon={<Film className="h-4 w-4" />}
        />
        <StatCard
          label="Solde restant"
          value={formatPriceDZD(data.paymentTotals.remainingBalance)}
          hint={`Payé : ${formatPriceDZD(data.paymentTotals.totalPaid)} / ${formatPriceDZD(data.paymentTotals.totalAgreed)}`}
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
              Prochain événement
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
                      {formatDateFr(data.nextEvent.event_date)}
                      {data.nextEvent.start_time
                        ? ` à ${data.nextEvent.start_time.slice(0, 5)}`
                        : ''}{' '}
                      · {data.nextEvent.venue}
                    </p>
                  </div>
                  <Badge tone={EVENT_STATUS_META[data.nextEvent.status].tone}>
                    {EVENT_STATUS_META[data.nextEvent.status].label}
                  </Badge>
                </div>
                <Link to={routeBuilders.clientEventDetail(data.nextEvent.id)}>
                  <Button
                    variant="outline"
                    size="sm"
                    rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    Consulter la fiche événement
                  </Button>
                </Link>
              </div>
            ) : (
              <EmptyState
                title="Aucun événement à venir"
                description="Vos prochains rendez-vous ou reportages planifiés apparaîtront ici."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Historique des événements</CardTitle>
              <CardDescription>
                Prestations réalisées ou passées
              </CardDescription>
            </div>
            <Link to={ROUTES.CLIENT_EVENTS}>
              <Button variant="ghost" size="sm">
                Tout voir
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.pastEvents.length === 0 ? (
              <EmptyState
                title="Aucun autre événement"
                description="L'historique complet de vos événements s'affichera ici."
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
                          {formatDateFr(ev.event_date)} · {ev.venue}
                        </p>
                      </div>
                      <Badge tone={EVENT_STATUS_META[ev.status].tone}>
                        {EVENT_STATUS_META[ev.status].label}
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
                <CardTitle>Dernières publications</CardTitle>
                <CardDescription>
                  Vos galeries publiées par Studio Photostar
                </CardDescription>
              </div>
              <Link to={ROUTES.CLIENT_ALBUMS}>
                <Button variant="ghost" size="sm">
                  Tous les albums
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.publishedAlbums.length === 0 ? (
                <EmptyState
                  title="Aucun album publié pour le moment"
                  description="Dès que votre galerie sera prête, vous recevrez une notification et elle apparaîtra ici."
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
                          {album.photoCount} photo(s) · {album.videoCount} vidéo(s)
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
                Notifications
              </CardTitle>
              <Link to={ROUTES.CLIENT_NOTIFICATIONS}>
                <Button variant="ghost" size="sm">
                  Tout voir
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {data.recentNotifications.length === 0 ? (
                <p className="text-sm text-stone-gray">
                  Aucune notification récente.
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
                        {formatDateFr(notif.created_at)}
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

