import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Images, Users } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { PrivateMediaLightbox } from '@/components/gallery/PrivateMediaLightbox';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  fetchClientFavoritesList,
  toggleFavoriteMedia,
  type ClientMediaRow,
} from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';

type FavoriteTab = 'all' | 'mine' | 'partner';

export function ClientFavoritesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<FavoriteTab>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const favQuery = useQuery({
    queryKey: ['client-favorites', user?.id],
    queryFn: () => fetchClientFavoritesList(user?.id ?? ''),
    enabled: Boolean(user?.id),
  });

  const allItems = useMemo(() => favQuery.data ?? [], [favQuery.data]);

  const myFavoriteIds = useMemo(
    () =>
      new Set(allItems.filter((item) => item.isMine).map((item) => item.media.id)),
    [allItems],
  );

  const partnerFavoriteIds = useMemo(
    () =>
      new Set(
        allItems.filter((item) => !item.isMine).map((item) => item.media.id),
      ),
    [allItems],
  );

  const displayedEntries = useMemo(() => {
    const filtered =
      tab === 'mine'
        ? allItems.filter((i) => i.isMine)
        : tab === 'partner'
          ? allItems.filter((i) => !i.isMine)
          : allItems;

    // Dédupliquer par media.id dans la vue combinée pour éviter les doublons visuels
    const unique = new Map<string, (typeof filtered)[number]>();
    for (const entry of filtered) {
      if (!unique.has(entry.media.id)) {
        unique.set(entry.media.id, entry);
      }
    }
    return Array.from(unique.values());
  }, [allItems, tab]);

  const lightboxItems = useMemo(
    () => displayedEntries.map((e) => e.media),
    [displayedEntries],
  );

  const thumbUrlsQuery = useSignedMediaUrls(
    displayedEntries.map((e) => e.media.id),
    'thumbnail',
  );

  const toggleMutation = useMutation({
    mutationFn: (media: ClientMediaRow) =>
      toggleFavoriteMedia({
        profileId: user?.id ?? '',
        albumId: media.album_id,
        mediaId: media.id,
        currentlyFavorited: myFavoriteIds.has(media.id),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-favorites'] });
      queryClient.invalidateQueries({ queryKey: ['client-album-detail'] });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Action impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Sélection Partagée du Couple
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
            Nos Favoris
          </h1>
          <p className="mt-1.5 text-sm text-stone-gray">
            Votre sélection est automatiquement visible par votre partenaire au sein
            du même dossier couple.
          </p>
        </div>
        <Link to={ROUTES.CLIENT_ALBUMS}>
          <Button variant="outline" size="sm" leftIcon={<Images className="h-3.5 w-3.5" />}>
            Parcourir les albums
          </Button>
        </Link>
      </div>

      {/* Onglets de sélection */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'Sélection complète du couple' },
            { id: 'mine', label: `Mes favoris (${myFavoriteIds.size})` },
            { id: 'partner', label: `Choix de mon partenaire (${partnerFavoriteIds.size})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setLightboxIndex(null);
              setTab(item.id);
            }}
            className={cn(
              'rounded-sm border px-4 py-2 text-xs font-medium transition-colors',
              tab === item.id
                ? 'border-champagne bg-obsidian text-ivory'
                : 'border-border-light bg-white text-obsidian/80 hover:border-champagne',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {favQuery.isLoading && <LoadingState rows={4} />}

      {favQuery.isError && (
        <ErrorState
          description={
            favQuery.error instanceof Error
              ? favQuery.error.message
              : 'Impossible de charger vos favoris.'
          }
          onRetry={() => void favQuery.refetch()}
        />
      )}

      {!favQuery.isLoading &&
        !favQuery.isError &&
        displayedEntries.length === 0 && (
          <EmptyState
            icon={<Heart className="h-5 w-5" />}
            title="Aucun favori dans cette sélection"
            description="Ouvrez vos albums privés et cliquez sur le cœur pour composer votre sélection commune."
            action={
              <Link to={ROUTES.CLIENT_ALBUMS}>
                <Button variant="champagne" size="sm">
                  Ouvrir mes albums
                </Button>
              </Link>
            }
          />
        )}

      {!favQuery.isLoading &&
        !favQuery.isError &&
        displayedEntries.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {displayedEntries.map((entry, idx) => {
              const isMine = myFavoriteIds.has(entry.media.id);
              const isPartner = partnerFavoriteIds.has(entry.media.id);

              return (
                <article
                  key={entry.media.id}
                  className="overflow-hidden rounded-sm border border-border-light bg-white shadow-editorial"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="block aspect-[4/3] w-full cursor-zoom-in overflow-hidden bg-obsidian"
                  >
                    <SignedMediaImage
                      url={thumbUrlsQuery.data?.[entry.media.id]}
                      alt={entry.media.original_filename}
                      mediaType={entry.media.media_type}
                      durationSeconds={entry.media.duration_seconds}
                      isLoading={thumbUrlsQuery.isLoading}
                    />
                  </button>

                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={routeBuilders.clientAlbumDetail(entry.albumId)}
                        className="truncate text-xs font-medium text-champagne-deep hover:underline"
                      >
                        {entry.albumTitle}
                      </Link>
                      <button
                        type="button"
                        aria-label={
                          isMine
                            ? 'Retirer de mes favoris'
                            : 'Ajouter aussi à mes favoris'
                        }
                        onClick={() => toggleMutation.mutate(entry.media)}
                        className={`rounded-sm p-1 ${
                          isMine
                            ? 'text-champagne-deep'
                            : 'text-stone-gray hover:text-obsidian'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${isMine ? 'fill-current' : ''}`}
                        />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {isMine && <Badge tone="obsidian">Moi</Badge>}
                      {isPartner && (
                        <Badge tone="champagne">
                          <Users className="h-3 w-3" /> Partenaire
                        </Badge>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

      <PrivateMediaLightbox
        items={lightboxItems}
        activeIndex={lightboxIndex}
        allowDownload={
          lightboxIndex !== null && displayedEntries[lightboxIndex]
            ? displayedEntries[lightboxIndex].allowDownload
            : false
        }
        myFavoriteIds={myFavoriteIds}
        partnerFavoriteIds={partnerFavoriteIds}
        onToggleFavorite={(media) => toggleMutation.mutate(media)}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  );
}

