import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Film,
  ImagePlus,
  RotateCcw,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Label } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import {
  fetchAdminAlbums,
  updateAdminAlbum,
} from '@/features/albums/services/adminAlbumsService';
import { useMediaUploadQueue } from '@/features/media/hooks/useMediaUploadQueue';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import {
  deleteMediaPermanently,
  fetchAlbumMediaList,
  fetchSingleSignedMediaUrl,
  reorderAlbumMedia,
  updateMediaMetadata,
  type MediaRow,
} from '@/features/media/services/mediaService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import type { MediaType } from '@/types/domain.types';

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} Go`;
}

export function AdminMediaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { studioRole } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canDeletePermanently =
    studioRole === 'owner' || studioRole === 'admin';

  const selectedAlbumId = searchParams.get('albumId') ?? '';
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaType | 'all'>('all');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [previewMedia, setPreviewMedia] = useState<MediaRow | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewRequestIdRef = useRef(0);
  const [deleteTarget, setDeleteTarget] = useState<MediaRow | null>(null);

  const albumsQuery = useQuery({
    queryKey: ['admin-albums', '', 'all'],
    queryFn: () => fetchAdminAlbums(),
  });

  const activeAlbum =
    (albumsQuery.data ?? []).find((a) => a.id === selectedAlbumId) ?? null;

  const mediaQuery = useQuery({
    queryKey: ['admin-album-media', selectedAlbumId, mediaTypeFilter, includeArchived],
    queryFn: () =>
      fetchAlbumMediaList({
        albumId: selectedAlbumId,
        mediaType: mediaTypeFilter,
        includeArchived,
      }),
    enabled: Boolean(selectedAlbumId),
  });

  const mediaIds = (mediaQuery.data ?? []).map((m) => m.id);
  const thumbUrlsQuery = useSignedMediaUrls(mediaIds, 'thumbnail');

  const { items: queueItems, enqueueFiles, cancelItem, retryItem, clearFinished } =
    useMediaUploadQueue((completedAlbumId) => {
      queryClient.invalidateQueries({
        queryKey: ['admin-album-media', completedAlbumId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
    });

  const setCoverMutation = useMutation({
    mutationFn: (mediaId: string) =>
      updateAdminAlbum(selectedAlbumId, { cover_media_id: mediaId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
      notify({
        tone: 'success',
        title: 'Couverture définie',
        description: "Ce média illustre désormais la couverture de l'album.",
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Impossible de définir la couverture',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      updateMediaMetadata(id, { is_archived: archived }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-album-media', selectedAlbumId],
      });
      notify({ tone: 'info', title: 'Statut du média mis à jour' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) =>
      reorderAlbumMedia(selectedAlbumId, orderedIds),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-album-media', selectedAlbumId],
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Réordonnancement impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMediaPermanently,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-album-media', selectedAlbumId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
      setDeleteTarget(null);
      notify({
        tone: 'success',
        title: 'Média supprimé',
        description: 'Fichiers R2 et entrée de base nettoyés.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Suppression impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || !activeAlbum) return;
    const { added, rejections } = enqueueFiles(
      files,
      activeAlbum.id,
      activeAlbum.event_id,
    );
    if (rejections.length > 0) {
      notify({
        tone: 'error',
        title: `${rejections.length} fichier(s) ignoré(s)`,
        description: rejections[0],
      });
    } else if (added > 0) {
      notify({
        tone: 'info',
        title: `${added} fichier(s) ajouté(s) à la file d'envoi R2`,
      });
    }
  };

  const openPreview = async (media: MediaRow) => {
    const requestId = previewRequestIdRef.current + 1;
    previewRequestIdRef.current = requestId;
    setPreviewMedia(media);
    setPreviewUrl(null);
    setPreviewLoading(true);
    try {
      const url = await fetchSingleSignedMediaUrl({
        mediaId: media.id,
        variant: media.media_type === 'video' ? 'original' : 'preview',
      });
      if (previewRequestIdRef.current !== requestId) return;
      setPreviewUrl(url);
    } catch (err) {
      if (previewRequestIdRef.current !== requestId) return;
      notify({
        tone: 'error',
        title: 'Aperçu impossible',
        description: err instanceof Error ? err.message : 'Erreur R2.',
      });
    } finally {
      if (previewRequestIdRef.current === requestId) {
        setPreviewLoading(false);
      }
    }
  };

  const moveMedia = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return;
    const ids = list.map((m) => m.id);
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    reorderMutation.mutate(ids);
  };

  const list = mediaQuery.data ?? [];

  const albumOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    return [
      { value: '', label: 'Choisir un album...' },
      ...(albumsQuery.data ?? [])
        .filter((a) => a.status !== 'archived')
        .map((album) => ({
          value: album.id,
          label: `${album.eventTitle} — ${album.title} (${album.status})`,
        })),
    ];
  }, [albumsQuery.data]);

  const mediaTypeOptions: LuxurySelectOption<MediaType | 'all'>[] = [
    { value: 'all', label: 'Photos & Vidéos' },
    { value: 'photo', label: 'Photos uniquement' },
    { value: 'video', label: 'Vidéos uniquement' },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Stockage Privé Cloudflare R2
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
          Médias &amp; Importation
        </h1>
      </div>

      {/* Sélecteur d'album cible */}
      <div className="grid gap-4 rounded-md border border-border-light bg-white p-5 sm:grid-cols-3 sm:items-end">
        <div className="sm:col-span-2">
          <Label htmlFor="media-album-select">Album de destination *</Label>
          <LuxurySelect
            id="media-album-select"
            value={selectedAlbumId}
            options={albumOptions}
            onChange={(next) => {
              setSearchParams(next ? { albumId: next } : {});
            }}
            className="mt-1.5"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <LuxurySelect
            value={mediaTypeFilter}
            options={mediaTypeOptions}
            onChange={(val) => setMediaTypeFilter(val)}
          />
        </div>
      </div>

      {!activeAlbum ? (
        <EmptyState
          icon={<ImagePlus className="h-5 w-5" />}
          title="Sélectionnez un album"
          description="Choisissez un album ci-dessus pour importer de nouveaux fichiers vers Cloudflare R2 ou organiser les médias existants."
        />
      ) : (
        <>
          {/* Zone Drag & Drop */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed px-6 py-10 text-center transition-colors ${
              isDragging
                ? 'border-champagne bg-champagne/10'
                : 'border-border-light bg-white hover:border-champagne/60'
            }`}
          >
            <UploadCloud className="h-8 w-8 text-champagne-deep" />
            <h2 className="mt-3 font-display text-2xl font-medium text-obsidian">
              Glissez vos photos ou vidéos ici
            </h2>
            <p className="mt-1.5 max-w-lg text-xs text-stone-gray">
              Originaux conservés à qualité maximale sur R2 ; miniatures et
              aperçus WebP générés automatiquement avant transfert (multipart au-delà de 25 Mo).
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              variant="champagne"
              size="sm"
              className="mt-5"
              onClick={() => fileInputRef.current?.click()}
            >
              Sélectionner des fichiers
            </Button>
          </div>

          {/* File d'upload active */}
          {queueItems.length > 0 && (
            <div className="rounded-md border border-border-light bg-white p-5 shadow-editorial">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-xl font-medium text-obsidian">
                  File de transfert R2 ({queueItems.length})
                </h3>
                <Button variant="ghost" size="sm" onClick={clearFinished}>
                  Effacer terminés
                </Button>
              </div>
              <ul className="space-y-3">
                {queueItems.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-sm border border-border-light bg-ivory/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-medium text-obsidian">
                        <Badge tone="ivory">{item.mediaType}</Badge>
                        <span className="max-w-xs truncate">{item.file.name}</span>
                        <span className="text-stone-gray">
                          ({formatFileSize(item.file.size)})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          tone={
                            item.status === 'done'
                              ? 'success'
                              : item.status === 'error' || item.status === 'cancelled'
                                ? 'danger'
                                : 'champagne'
                          }
                        >
                          {item.status} · {item.progress}%
                        </Badge>
                        {(item.status === 'queued' ||
                          item.status === 'preparing' ||
                          item.status === 'uploading') && (
                          <button
                            type="button"
                            aria-label="Annuler le transfert"
                            onClick={() => cancelItem(item.id)}
                            className="rounded-sm p-1 text-stone-gray hover:text-danger"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                        {(item.status === 'error' ||
                          item.status === 'cancelled') && (
                          <button
                            type="button"
                            aria-label="Relancer le transfert"
                            onClick={() => retryItem(item.id)}
                            className="rounded-sm p-1 text-champagne-deep hover:text-obsidian"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-beige">
                      <div
                        className={`h-full transition-all duration-200 ${
                          item.status === 'error' || item.status === 'cancelled'
                            ? 'bg-danger'
                            : item.status === 'done'
                              ? 'bg-success'
                              : 'bg-champagne'
                        }`}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    {item.error && (
                      <p className="mt-1.5 text-xs text-danger">{item.error}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Contrôles grille médias */}
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-stone-gray">
              {list.length} média(s) dans « {activeAlbum.title} »
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-obsidian/80">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="accent-champagne"
              />
              Afficher les médias archivés
            </label>
          </div>

          {mediaQuery.isLoading && <LoadingState rows={4} />}

          {mediaQuery.isError && (
            <ErrorState
              description={
                mediaQuery.error instanceof Error
                  ? mediaQuery.error.message
                  : 'Impossible de charger les médias.'
              }
              onRetry={() => void mediaQuery.refetch()}
            />
          )}

          {!mediaQuery.isLoading && !mediaQuery.isError && list.length === 0 && (
            <EmptyState
              title="Aucun média dans cet album"
              description="Déposez vos premiers clichés ou vidéos ci-dessus."
            />
          )}

          {!mediaQuery.isLoading && !mediaQuery.isError && list.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {list.map((media, idx) => {
                const isCover = activeAlbum.cover_media_id === media.id;
                const thumbUrl = thumbUrlsQuery.data?.[media.id];
                const prevMedia = idx > 0 ? list[idx - 1] : null;
                const nextMedia = idx < list.length - 1 ? list[idx + 1] : null;

                return (
                  <article
                    key={media.id}
                    className="flex flex-col justify-between overflow-hidden rounded-md border border-border-light bg-white shadow-editorial"
                  >
                    <div>
                      <div className="relative aspect-[4/3] w-full bg-obsidian">
                        <SignedMediaImage
                          url={thumbUrl}
                          alt={media.original_filename}
                          mediaType={media.media_type}
                          durationSeconds={media.duration_seconds}
                          isLoading={thumbUrlsQuery.isLoading}
                          onImageError={() => void thumbUrlsQuery.refetch()}
                        />
                        <div className="absolute top-2 start-2 flex gap-1.5">
                          {isCover && (
                            <Badge tone="champagne">
                              <Star className="h-3 w-3" /> Couverture
                            </Badge>
                          )}
                          {media.is_archived && (
                            <Badge tone="neutral">Archivé</Badge>
                          )}
                          {media.processing_status !== 'ready' && (
                            <Badge tone="warning">{media.processing_status}</Badge>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 text-xs">
                        <p className="truncate font-semibold text-obsidian">
                          {media.original_filename}
                        </p>
                        <p className="mt-0.5 text-stone-gray">
                          {formatFileSize(media.file_size)}
                          {media.width && media.height
                            ? ` · ${media.width}×${media.height}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-border-light bg-ivory/50 px-3 py-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Prévisualiser"
                          onClick={() => void openPreview(media)}
                          className="rounded-sm p-1.5 text-obsidian/75 hover:bg-beige/60 hover:text-obsidian"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {!isCover && media.processing_status === 'ready' && (
                          <button
                            type="button"
                            aria-label="Définir comme couverture"
                            title="Définir comme couverture"
                            onClick={() => setCoverMutation.mutate(media.id)}
                            className="rounded-sm p-1.5 text-champagne-deep hover:bg-beige/60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {prevMedia && (
                          <button
                            type="button"
                            aria-label="Déplacer avant"
                            disabled={reorderMutation.isPending}
                            onClick={() => moveMedia(idx, idx - 1)}
                            className="rounded-sm p-1.5 text-obsidian/70 hover:bg-beige/60 disabled:opacity-40"
                          >
                            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                          </button>
                        )}
                        {nextMedia && (
                          <button
                            type="button"
                            aria-label="Déplacer après"
                            disabled={reorderMutation.isPending}
                            onClick={() => moveMedia(idx, idx + 1)}
                            className="rounded-sm p-1.5 text-obsidian/70 hover:bg-beige/60 disabled:opacity-40"
                          >
                            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={media.is_archived ? 'Restaurer' : 'Archiver'}
                          title={media.is_archived ? 'Restaurer' : 'Archiver'}
                          onClick={() =>
                            archiveMutation.mutate({
                              id: media.id,
                              archived: !media.is_archived,
                            })
                          }
                          className="rounded-sm p-1.5 text-stone-gray hover:bg-beige/60 hover:text-obsidian"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        {canDeletePermanently && (
                          <button
                            type="button"
                            aria-label="Supprimer définitivement"
                            title="Supprimer définitivement de R2"
                            onClick={() => setDeleteTarget(media)}
                            className="rounded-sm p-1.5 text-danger/80 hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal prévisualisation sécurisée */}
      <Modal
        open={Boolean(previewMedia)}
        onClose={() => {
          previewRequestIdRef.current += 1;
          setPreviewMedia(null);
          setPreviewUrl(null);
          setPreviewLoading(false);
        }}
        title={previewMedia?.original_filename ?? 'Aperçu'}
        size="xl"
      >
        {previewLoading ? (
          <LoadingState rows={3} label="Génération d'une URL signée temporaire R2..." />
        ) : previewUrl && previewMedia ? (
          <div className="flex flex-col items-center justify-center bg-obsidian p-4 rounded-sm">
            {previewMedia.media_type === 'video' ? (
              <video
                src={previewUrl}
                controls
                playsInline
                className="max-h-[70vh] w-full rounded-xs"
              />
            ) : (
              <img
                src={previewUrl}
                alt={previewMedia.original_filename}
                className="max-h-[70vh] w-auto object-contain rounded-xs"
              />
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center py-10 text-sm text-stone-gray">
            <Film className="me-2 h-4 w-4" /> Aperçu indisponible.
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        isLoading={deleteMutation.isPending}
        tone="danger"
        title="Supprimer définitivement ce média ?"
        description={`Cette action supprime "${deleteTarget?.original_filename ?? ''}" du bucket privé Cloudflare R2 et de la base de données. Action irréversible tracée dans l'audit.`}
        confirmLabel="Supprimer définitivement"
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}

