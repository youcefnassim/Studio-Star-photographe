import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Film, Play } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Modal } from '@/components/ui/Modal';
import {
  fetchClientVideosList,
  type ClientVideoItem,
} from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { fetchSingleSignedMediaUrl } from '@/features/media/services/mediaService';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

export function ClientVideosPage() {
  const { t } = useI18n();
  const { notify } = useToast();
  const [activeVideo, setActiveVideo] = useState<ClientVideoItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const videosQuery = useQuery({
    queryKey: ['client-videos'],
    queryFn: fetchClientVideosList,
  });

  const thumbUrlsQuery = useSignedMediaUrls(
    (videosQuery.data ?? []).map((v) => v.id),
    'thumbnail',
  );

  const streamUrlQuery = useQuery({
    queryKey: ['client-video-stream', activeVideo?.id],
    queryFn: () =>
      fetchSingleSignedMediaUrl({
        mediaId: activeVideo!.id,
        variant: 'original',
      }),
    enabled: Boolean(activeVideo),
    staleTime: 8 * 60 * 1000,
  });

  const handleDownload = async (video: ClientVideoItem) => {
    if (downloadingId) return;
    setDownloadingId(video.id);
    try {
      const url = await fetchSingleSignedMediaUrl({
        mediaId: video.id,
        variant: 'original',
        download: true,
      });
      const link = document.createElement('a');
      link.href = url;
      link.download = video.original_filename;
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
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          {t.client.videosKicker}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          {t.client.videosTitle}
        </h1>
      </div>

      {videosQuery.isLoading && <LoadingState rows={4} />}

      {videosQuery.isError && (
        <ErrorState
          description={
            videosQuery.error instanceof Error
              ? videosQuery.error.message
              : t.common.errorTitle
          }
          onRetry={() => void videosQuery.refetch()}
        />
      )}

      {!videosQuery.isLoading &&
        !videosQuery.isError &&
        (videosQuery.data ?? []).length === 0 && (
          <EmptyState
            icon={<Film className="h-5 w-5" />}
            title={t.client.noVideosTitle}
            description={t.client.noVideosDesc}
          />
        )}

      {!videosQuery.isLoading &&
        !videosQuery.isError &&
        (videosQuery.data ?? []).length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {(videosQuery.data ?? []).map((video) => (
              <article
                key={video.id}
                className="flex flex-col justify-between overflow-hidden rounded-md border border-border-light bg-white shadow-editorial"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className="group relative block aspect-video w-full cursor-pointer overflow-hidden bg-obsidian"
                  >
                    <SignedMediaImage
                      url={thumbUrlsQuery.data?.[video.id]}
                      alt={video.original_filename}
                      mediaType="video"
                      durationSeconds={video.duration_seconds}
                      isLoading={thumbUrlsQuery.isLoading}
                      onImageError={() => void thumbUrlsQuery.refetch()}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-obsidian/25 transition-colors group-hover:bg-obsidian/45"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-champagne bg-obsidian/80 text-champagne">
                        <Play className="ms-0.5 h-5 w-5 fill-current" />
                      </span>
                    </span>
                  </button>

                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                        {video.eventTitle}
                      </span>
                      <Badge tone="ivory">{t.client.privateAccessBadge}</Badge>
                    </div>
                    <h2 className="mt-1.5 truncate font-display text-2xl font-medium text-obsidian">
                      {video.original_filename}
                    </h2>
                    <Link
                      to={routeBuilders.clientAlbumDetail(video.album_id)}
                      className="mt-1 inline-block text-xs text-stone-gray underline underline-offset-4 hover:text-obsidian"
                    >
                      {t.client.albumPrefix} {video.albumTitle}
                    </Link>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border-light bg-ivory/40 px-5 py-3.5">
                  <Button
                    variant="champagne"
                    size="sm"
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                    onClick={() => setActiveVideo(video)}
                  >
                    {t.client.playVideoBtn}
                  </Button>
                  {video.allowDownload && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={downloadingId === video.id}
                      isLoading={downloadingId === video.id}
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => void handleDownload(video)}
                    >
                      {t.common.download}
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

      <Modal
        open={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
        title={activeVideo?.original_filename ?? t.common.video}
        description={
          activeVideo
            ? `${activeVideo.eventTitle} · ${t.client.lightboxPrivateNote}`
            : undefined
        }
        size="xl"
      >
        {streamUrlQuery.isLoading ? (
          <LoadingState rows={3} label={t.common.loading} />
        ) : streamUrlQuery.isError ? (
          <ErrorState
            description={
              streamUrlQuery.error instanceof Error
                ? streamUrlQuery.error.message
                : t.common.errorTitle
            }
            onRetry={() => void streamUrlQuery.refetch()}
          />
        ) : streamUrlQuery.data ? (
          <div className="overflow-hidden rounded-sm bg-obsidian">
            <video
              key={activeVideo?.id}
              src={streamUrlQuery.data}
              controls
              playsInline
              controlsList={
                activeVideo?.allowDownload ? undefined : 'nodownload'
              }
              className="aspect-video w-full"
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

