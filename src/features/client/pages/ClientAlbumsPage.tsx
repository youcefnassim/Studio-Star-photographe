import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Film, Images } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { fetchClientPublishedAlbums } from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { useI18n } from '@/hooks/useI18n';
import { formatDateFr } from '@/utils/statusLabels';

export function ClientAlbumsPage() {
  const { locale, t } = useI18n();
  const { data: albums, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-published-albums'],
    queryFn: fetchClientPublishedAlbums,
  });

  const coverIds = (albums ?? [])
    .map((a) => a.cover_media_id)
    .filter((id): id is string => Boolean(id));

  const coverUrlsQuery = useSignedMediaUrls(coverIds, 'thumbnail');

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          {t.client.albumsKicker}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          {t.client.albumsTitle}
        </h1>
      </div>

      {isLoading && <LoadingState rows={4} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error ? error.message : t.common.errorTitle
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && albums && albums.length === 0 && (
        <EmptyState
          icon={<Images className="h-5 w-5" />}
          title={t.client.noAlbumTitle}
          description={t.client.noAlbumDesc}
        />
      )}

      {!isLoading && !isError && albums && albums.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => {
            const coverUrl = album.cover_media_id
              ? coverUrlsQuery.data?.[album.cover_media_id]
              : undefined;
            return (
              <article
                key={album.id}
                className="flex flex-col justify-between overflow-hidden rounded-md border border-border-light bg-white shadow-editorial"
              >
                <div>
                  <Link
                    to={routeBuilders.clientAlbumDetail(album.id)}
                    className="block aspect-[16/10] w-full bg-obsidian"
                  >
                    <SignedMediaImage
                      url={coverUrl}
                      alt={album.title}
                      mediaType="photo"
                      isLoading={
                        Boolean(album.cover_media_id) && coverUrlsQuery.isLoading
                      }
                    />
                  </Link>
                  <div className="p-5">
                    <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                      {album.eventTitle}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-medium text-obsidian">
                      {album.title}
                    </h2>
                    {album.description && (
                      <p className="mt-2 line-clamp-2 text-xs text-stone-gray">
                        {album.description}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <Badge tone="ivory">
                        <Images className="h-3 w-3" /> {album.photoCount}{' '}
                        {t.common.photos}
                      </Badge>
                      {album.videoCount > 0 && (
                        <Badge tone="ivory">
                          <Film className="h-3 w-3" /> {album.videoCount}{' '}
                          {t.common.videos}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border-light bg-ivory/40 px-5 py-3.5 text-xs">
                  <span className="text-stone-gray">
                    {t.client.publishedOn}{' '}
                    {formatDateFr(album.published_at, locale)}
                  </span>
                  <Link to={routeBuilders.clientAlbumDetail(album.id)}>
                    <Button variant="champagne" size="sm">
                      {t.common.open}
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

