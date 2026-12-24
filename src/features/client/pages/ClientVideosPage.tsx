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
import { useToast } from '@/hooks/useToast';

export function ClientVideosPage() {
  const { notify } = useToast();
  const [activeVideo, setActiveVideo] = useState<ClientVideoItem | null>(null);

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
        title: 'Téléchargement impossible',
        description: err instanceof Error ? err.message : 'Erreur R2.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Cinématographie Privée
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
          Mes Films &amp; Vidéos
        </h1>
      </div>

      {videosQuery.isLoading && <LoadingState rows={4} />}

      {videosQuery.isError && (
        <ErrorState
          description={
            videosQuery.error instanceof Error
              ? videosQuery.error.message
              : 'Impossible de charger vos vidéos.'
          }
          onRetry={() => void videosQuery.refetch()}
        />
      )}

      {!videosQuery.isLoading &&
        !videosQuery.isError &&
        (videosQuery.data ?? []).length === 0 && (
          <EmptyState
            icon={<Film className="h-5 w-5" />}
            title="Aucune vidéo publiée pour le moment"
            description="Vos teasers et films de mariage apparaîtront ici dès la publication de leurs albums."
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
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-obsidian/25 transition-colors group-hover:bg-obsidian/45"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-champagne bg-obsidian/80 text-champagne">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </span>
                  </button>

                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-champagne-deep">
                        {video.eventTitle}
                      </span>
                      <Badge tone="ivory">Accès privé</Badge>
                    </div>
                    <h2 className="mt-1.5 truncate font-display text-2xl font-medium text-obsidian">
                      {video.original_filename}
                    </h2>
                    <Link
                      to={routeBuilders.clientAlbumDetail(video.album_id)}
                      className="mt-1 inline-block text-xs text-stone-gray underline underline-offset-4 hover:text-obsidian"
                    >
                      Album : {video.albumTitle}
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
                    Lire la vidéo
                  </Button>
                  {video.allowDownload && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => void handleDownload(video)}
                    >
                      Télécharger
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
        title={activeVideo?.original_filename ?? 'Lecture vidéo'}
        description={
          activeVideo
            ? `${activeVideo.eventTitle} · Lien temporaire chiffré Cloudflare R2`
            : undefined
        }
        size="xl"
      >
        {streamUrlQuery.isLoading ? (
          <LoadingState
            rows={3}
            label="Génération de l'accès vidéo sécurisé..."
          />
        ) : streamUrlQuery.isError ? (
          <ErrorState
            description={
              streamUrlQuery.error instanceof Error
                ? streamUrlQuery.error.message
                : 'Impossible de lire cette vidéo.'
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

