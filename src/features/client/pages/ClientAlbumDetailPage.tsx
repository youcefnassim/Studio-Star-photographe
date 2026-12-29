import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  FolderDown,
  Heart,
  Images,
  Users,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { PrivateMediaLightbox } from '@/components/gallery/PrivateMediaLightbox';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { downloadAlbumAsZip } from '@/features/client/services/albumZipService';
import {
  fetchClientAlbumDetail,
  toggleFavoriteMedia,
  type ClientMediaRow,
} from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { fetchSingleSignedMediaUrl } from '@/features/media/services/mediaService';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';
import { formatDateFr } from '@/utils/statusLabels';

type GalleryFilter = 'all' | 'photo' | 'video' | 'my_favorites' | 'couple_favorites';

export function ClientAlbumDetailPage() {
  const { albumId = '' } = useParams<{ albumId: string }>();
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zipProgress, setZipProgress] = useState<{
    active: boolean;
    done: number;
    total: number;
  }>({ active: false, done: 0, total: 0 });
  const zipAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      zipAbortRef.current?.abort();
    };
  }, []);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-album-detail', albumId],
    queryFn: () => fetchClientAlbumDetail(albumId),
    enabled: Boolean(albumId),
  });

  const mediaList = useMemo(() => data?.media ?? [], [data?.media]);
  const favoritesList = useMemo(
    () => data?.favorites ?? [],
    [data?.favorites],
  );

  const myFavoriteIds = useMemo(
    () =>
      new Set(
        favoritesList
          .filter((f) => f.profile_id === user?.id)
          .map((f) => f.media_id),
      ),
    [favoritesList, user?.id],
  );

  const partnerFavoriteIds = useMemo(
    () =>
      new Set(
        favoritesList
          .filter((f) => f.profile_id !== user?.id)
          .map((f) => f.media_id),
      ),
    [favoritesList, user?.id],
  );

  const coupleFavoriteCount = useMemo(() => {
    const union = new Set<string>(myFavoriteIds);
    for (const id of partnerFavoriteIds) union.add(id);
    return union.size;
  }, [myFavoriteIds, partnerFavoriteIds]);

  const filteredMedia = useMemo(() => {
    switch (filter) {
      case 'photo':
        return mediaList.filter((m) => m.media_type === 'photo');
      case 'video':
        return mediaList.filter((m) => m.media_type === 'video');
      case 'my_favorites':
        return mediaList.filter((m) => myFavoriteIds.has(m.id));
      case 'couple_favorites':
        return mediaList.filter(
          (m) => myFavoriteIds.has(m.id) || partnerFavoriteIds.has(m.id),
        );
      default:
        return mediaList;
    }
  }, [filter, mediaList, myFavoriteIds, partnerFavoriteIds]);

  const thumbUrlsQuery = useSignedMediaUrls(
    filteredMedia.map((m) => m.id),
    'thumbnail',
  );

  const favMutation = useMutation({
    mutationFn: (media: ClientMediaRow) =>
      toggleFavoriteMedia({
        profileId: user?.id ?? '',
        albumId,
        mediaId: media.id,
        currentlyFavorited: myFavoriteIds.has(media.id),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['client-album-detail', albumId],
      });
      queryClient.invalidateQueries({ queryKey: ['client-favorites'] });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Error',
      });
    },
  });

  const handleSingleDownload = async (media: ClientMediaRow) => {
    try {
      const url = await fetchSingleSignedMediaUrl({
        mediaId: media.id,
        variant: 'original',
        download: true,
      });
      const link = document.createElement('a');
      link.href = url;
      link.download = media.original_filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'R2',
      });
    }
  };

  const handleZipDownload = async () => {
    if (!data?.album || mediaList.length === 0) return;
    const controller = new AbortController();
    zipAbortRef.current = controller;
    setZipProgress({ active: true, done: 0, total: mediaList.length });

    try {
      const zipResult = await downloadAlbumAsZip({
        albumTitle: data.album.title,
        mediaItems: mediaList,
        signal: controller.signal,
        onProgress: (done, total) =>
          setZipProgress({ active: true, done, total }),
      });
      notify({
        tone: zipResult.skipped > 0 ? 'info' : 'success',
        title: t.client.downloadZip,
        description:
          zipResult.skipped > 0
            ? `${zipResult.completed} / ${mediaList.length} fichier(s) inclus (${zipResult.skipped} ignoré(s)).`
            : `${zipResult.completed} / ${mediaList.length}`,
      });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        notify({
          tone: 'error',
          title: t.common.errorTitle,
          description: err instanceof Error ? err.message : 'Error',
        });
      }
    } finally {
      zipAbortRef.current = null;
      setZipProgress({ active: false, done: 0, total: 0 });
    }
  };

  if (isLoading) return <LoadingState rows={5} label={t.common.loading} />;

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

  const { album, event } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-6 lg:flex-row lg:items-end">
        <div>
          <Link
            to={ROUTES.CLIENT_ALBUMS}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-gray hover:text-obsidian"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            {t.client.backAlbums}
          </Link>
          <p className="mt-3 text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            {event?.title ?? t.clientNav.albums} · {t.client.publishedOn}{' '}
            {formatDateFr(album.published_at, locale)}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-5xl">
            {album.title}
          </h1>
          {album.description && (
            <p className="mt-2 max-w-2xl text-sm text-stone-gray">
              {album.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {album.allow_zip_download && mediaList.length > 0 && (
            zipProgress.active ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => zipAbortRef.current?.abort()}
              >
                {t.client.cancelZip} ({zipProgress.done}/{zipProgress.total})
              </Button>
            ) : (
              <Button
                variant="champagne"
                size="sm"
                leftIcon={<FolderDown className="h-4 w-4" />}
                onClick={() => void handleZipDownload()}
              >
                {t.client.downloadZip}
              </Button>
            )
          )}
        </div>
      </div>

      {/* Barre de filtres */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `${t.client.filterAll} (${mediaList.length})` },
              {
                id: 'photo',
                label: `${t.client.filterPhotos} (${mediaList.filter((m) => m.media_type === 'photo').length})`,
              },
              {
                id: 'video',
                label: `${t.client.filterVideos} (${mediaList.filter((m) => m.media_type === 'video').length})`,
              },
              { id: 'my_favorites', label: `${t.client.filterMyFavs} (${myFavoriteIds.size})` },
              {
                id: 'couple_favorites',
                label: `${t.client.filterCoupleFavs} (${coupleFavoriteCount})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLightboxIndex(null);
                setFilter(tab.id);
              }}
              className={cn(
                'rounded-sm border px-3.5 py-1.5 text-xs font-medium transition-colors',
                filter === tab.id
                  ? 'border-champagne bg-obsidian text-ivory'
                  : 'border-border-light bg-white text-obsidian/80 hover:border-champagne',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          to={ROUTES.CLIENT_FAVORITES}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-champagne-deep hover:underline"
        >
          <Users className="h-3.5 w-3.5" />
          {t.client.viewSharedFavs}
        </Link>
      </div>

      {filteredMedia.length === 0 ? (
        <EmptyState
          icon={<Images className="h-5 w-5" />}
          title={t.client.emptyGalleryTitle}
          description={t.client.emptyGalleryDesc}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredMedia.map((media, idx) => {
            const isMine = myFavoriteIds.has(media.id);
            const isPartner = partnerFavoriteIds.has(media.id);
            const thumbUrl = thumbUrlsQuery.data?.[media.id];

            return (
              <article
                key={media.id}
                className="group relative overflow-hidden rounded-sm border border-border-light bg-white shadow-editorial"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="block aspect-[4/3] w-full cursor-zoom-in overflow-hidden bg-obsidian text-start"
                >
                  <SignedMediaImage
                    url={thumbUrl}
                    alt={media.original_filename}
                    mediaType={media.media_type}
                    durationSeconds={media.duration_seconds}
                    isLoading={thumbUrlsQuery.isLoading}
                    onImageError={() => void thumbUrlsQuery.refetch()}
                  />
                </button>

                {/* Badges & actions */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {isPartner && (
                      <Badge tone="champagne" className="text-[10px]">
                        {t.common.partner}
                      </Badge>
                    )}
                    <span className="truncate text-xs text-stone-gray">
                      {media.original_filename}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={t.common.favorite}
                      onClick={() => favMutation.mutate(media)}
                      className={`rounded-sm p-1.5 transition-colors ${
                        isMine
                          ? 'text-champagne-deep'
                          : 'text-stone-gray hover:text-obsidian'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isMine ? 'fill-current' : ''}`}
                      />
                    </button>

                    {album.allow_download && (
                      <button
                        type="button"
                        aria-label={t.common.download}
                        onClick={() => void handleSingleDownload(media)}
                        className="rounded-sm p-1.5 text-stone-gray transition-colors hover:text-obsidian"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PrivateMediaLightbox
        items={filteredMedia}
        activeIndex={lightboxIndex}
        allowDownload={album.allow_download}
        myFavoriteIds={myFavoriteIds}
        partnerFavoriteIds={partnerFavoriteIds}
        onToggleFavorite={(media) => favMutation.mutate(media)}
        onClose={() => setLightboxIndex(null)}
        onSelectIndex={setLightboxIndex}
      />
    </div>
  );
}

