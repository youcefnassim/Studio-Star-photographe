import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Archive,
  CheckCircle2,
  Edit2,
  EyeOff,
  FolderKanban,
  ImagePlus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Textarea,
} from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import {
  createAdminAlbum,
  fetchAdminAlbums,
  publishOrTransitionAlbum,
  updateAdminAlbum,
  type EnrichedAlbumRow,
} from '@/features/albums/services/adminAlbumsService';
import { fetchAdminAlbumSelections } from '@/features/client/services/albumSelectionService';
import { fetchAdminEvents } from '@/features/events/services/adminEventsService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import type { AlbumStatus } from '@/types/domain.types';
import { ALBUM_STATUS_META, formatDateFr } from '@/utils/statusLabels';

const albumSchema = z.object({
  event_id: z.string().uuid('Sélectionnez un événement.'),
  title: z.string().trim().min(2, 'Le titre est requis.').max(140),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  allow_download: z.boolean(),
  allow_zip_download: z.boolean(),
  sort_order: z.coerce.number().int().min(0),
});

type AlbumFormValues = z.infer<typeof albumSchema>;

export function AdminAlbumsPage() {
  const { studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canPublish = hasStudioPermission(studioRole, 'albums:publish', studioPermissions);

  const [eventFilter, setEventFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<AlbumStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<EnrichedAlbumRow | null>(null);
  const [publishTarget, setPublishTarget] = useState<{
    album: EnrichedAlbumRow;
    nextStatus: AlbumStatus;
  } | null>(null);
  const [notifyEmailOnPublish, setNotifyEmailOnPublish] = useState(true);

  const eventsQuery = useQuery({
    queryKey: ['admin-events', 'all', ''],
    queryFn: () => fetchAdminEvents(),
  });

  const albumsQuery = useQuery({
    queryKey: ['admin-albums', eventFilter, statusFilter],
    queryFn: () =>
      fetchAdminAlbums({
        eventId: eventFilter || undefined,
        status: statusFilter,
      }),
  });

  const coverIds = (albumsQuery.data ?? [])
    .map((a) => a.cover_media_id)
    .filter((id): id is string => Boolean(id));

  const albumIds = useMemo(
    () => (albumsQuery.data ?? []).map((a) => a.id),
    [albumsQuery.data],
  );

  const selectionsQuery = useQuery({
    queryKey: ['admin-album-selections', albumIds],
    queryFn: () => fetchAdminAlbumSelections(albumIds),
    enabled: albumIds.length > 0,
  });

  const selectionCountByAlbum = useMemo(() => {
    const map = new Map<string, number>();
    for (const sel of selectionsQuery.data ?? []) {
      map.set(sel.album_id, (map.get(sel.album_id) ?? 0) + sel.media_ids.length);
    }
    return map;
  }, [selectionsQuery.data]);

  const coverUrlsQuery = useSignedMediaUrls(coverIds, 'thumbnail');

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(albumSchema),
    defaultValues: {
      event_id: '',
      title: '',
      description: '',
      allow_download: true,
      allow_zip_download: false,
      sort_order: 0,
    },
  });

  const watchedEventId = useWatch({ control, name: 'event_id' }) ?? '';

  const eventFilterOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    return [
      { value: '', label: 'Tous les événements' },
      ...(eventsQuery.data ?? []).map((ev) => ({
        value: ev.id,
        label: `${ev.title} (${formatDateFr(ev.event_date)})`,
      })),
    ];
  }, [eventsQuery.data]);

  const modalEventOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    return [
      { value: '', label: 'Sélectionner un événement...' },
      ...(eventsQuery.data ?? []).map((ev) => ({
        value: ev.id,
        label: `${ev.title} (${formatDateFr(ev.event_date)})`,
      })),
    ];
  }, [eventsQuery.data]);

  const statusFilterOptions: LuxurySelectOption<AlbumStatus | 'all'>[] = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'draft', label: 'Brouillon' },
    { value: 'published', label: 'Publié' },
    { value: 'archived', label: 'Archivé' },
  ];

  const openCreate = () => {
    setEditingAlbum(null);
    reset({
      event_id: eventFilter || '',
      title: '',
      description: '',
      allow_download: true,
      allow_zip_download: false,
      sort_order: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (album: EnrichedAlbumRow) => {
    setEditingAlbum(album);
    reset({
      event_id: album.event_id,
      title: album.title,
      description: album.description ?? '',
      allow_download: album.allow_download,
      allow_zip_download: album.allow_zip_download,
      sort_order: album.sort_order,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (vals: AlbumFormValues) => {
      if (editingAlbum) {
        return updateAdminAlbum(editingAlbum.id, {
          title: vals.title,
          description: vals.description || null,
          allow_download: vals.allow_download,
          allow_zip_download: vals.allow_zip_download,
          sort_order: vals.sort_order,
        });
      }
      return createAdminAlbum(vals);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
      setModalOpen(false);
      notify({
        tone: 'success',
        title: editingAlbum ? 'Album modifié' : 'Album créé en brouillon',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Sauvegarde impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const publishMutation = useMutation({
    mutationFn: publishOrTransitionAlbum,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setPublishTarget(null);
      notify({
        tone: 'success',
        title: 'Statut de l’album mis à jour',
        description:
          res.album.status === 'published'
            ? `Publié (${res.notifiedCount} notification(s) couple envoyée(s)).`
            : `Statut changé vers ${res.album.status}.`,
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Transition refusée',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Collections &amp; Publication Contrôlée
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Albums
          </h1>
        </div>
        <Button
          variant="champagne"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={openCreate}
        >
          Nouvel album
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-72">
          <LuxurySelect
            value={eventFilter}
            options={eventFilterOptions}
            onChange={(val) => setEventFilter(val)}
          />
        </div>

        <div className="w-full sm:w-48">
          <LuxurySelect
            value={statusFilter}
            options={statusFilterOptions}
            onChange={(val) => setStatusFilter(val)}
          />
        </div>
      </div>

      {albumsQuery.isLoading && <LoadingState rows={4} />}

      {albumsQuery.isError && (
        <ErrorState
          description={
            albumsQuery.error instanceof Error
              ? albumsQuery.error.message
              : 'Impossible de charger les albums.'
          }
          onRetry={() => void albumsQuery.refetch()}
        />
      )}

      {!albumsQuery.isLoading &&
        !albumsQuery.isError &&
        albumsQuery.data &&
        albumsQuery.data.length === 0 && (
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="Aucun album trouvé"
            description="Créez un album rattaché à un événement pour y importer vos photos et vidéos."
            action={
              <Button variant="champagne" size="sm" onClick={openCreate}>
                Créer un album
              </Button>
            }
          />
        )}

      {!albumsQuery.isLoading &&
        !albumsQuery.isError &&
        albumsQuery.data &&
        albumsQuery.data.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {albumsQuery.data.map((album) => {
              const meta = ALBUM_STATUS_META[album.status];
              const coverUrl = album.cover_media_id
                ? coverUrlsQuery.data?.[album.cover_media_id]
                : undefined;

              return (
                <article
                  key={album.id}
                  className="flex flex-col justify-between overflow-hidden rounded-md border border-border-light bg-white shadow-editorial"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full bg-obsidian">
                      <SignedMediaImage
                        url={coverUrl}
                        alt={album.title}
                        mediaType="photo"
                        isLoading={
                          Boolean(album.cover_media_id) && coverUrlsQuery.isLoading
                        }
                      />
                      <div className="absolute top-3 start-3">
                        <Badge
                          tone={meta.tone}
                          className="bg-white/95 shadow-sm backdrop-blur-xs"
                        >
                          {meta.label}
                        </Badge>
                      </div>
                    </div>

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
                      <div className="mt-4 flex flex-wrap gap-2 text-xs text-obsidian/75">
                        <Badge tone="ivory">{album.mediaCount} média(s) prêt(s)</Badge>
                        {album.allow_download && (
                          <Badge tone="ivory">Téléchargement autorisé</Badge>
                        )}
                        {(selectionCountByAlbum.get(album.id) ?? 0) > 0 && (
                          <Badge tone="success">
                            Sélection client : {selectionCountByAlbum.get(album.id)} photo(s)
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-light bg-ivory/40 px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`${ROUTES.ADMIN_MEDIA}?albumId=${encodeURIComponent(album.id)}`}
                      >
                        <Button
                          variant="obsidian"
                          size="sm"
                          leftIcon={<ImagePlus className="h-3.5 w-3.5" />}
                        >
                          Médias
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                        onClick={() => openEdit(album)}
                      >
                        Éditer
                      </Button>
                    </div>

                    {canPublish && (
                      <div className="flex items-center gap-1.5">
                        {album.status !== 'published' && (
                          <Button
                            variant="champagne"
                            size="sm"
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => {
                              if (album.mediaCount === 0) {
                                notify({
                                  tone: 'error',
                                  title: 'Album vide',
                                  description:
                                    'Ajoutez d’abord au moins une photo ou vidéo via « Médias » avant de publier cet album.',
                                });
                                return;
                              }
                              setPublishTarget({ album, nextStatus: 'published' });
                            }}
                          >
                            Publier
                          </Button>
                        )}
                        {album.status === 'published' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<EyeOff className="h-3.5 w-3.5" />}
                            onClick={() =>
                              setPublishTarget({ album, nextStatus: 'draft' })
                            }
                          >
                            Dépublier
                          </Button>
                        )}
                        {album.status === 'archived' && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={() =>
                              setPublishTarget({ album, nextStatus: 'draft' })
                            }
                          >
                            Restaurer
                          </Button>
                        )}
                        {album.status !== 'archived' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Archiver"
                            onClick={() =>
                              setPublishTarget({ album, nextStatus: 'archived' })
                            }
                          >
                            <Archive className="h-3.5 w-3.5 text-stone-gray" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

      {/* Modal création/édition album */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAlbum ? 'Modifier l’album' : 'Créer un album'}
      >
        <form
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div>
            <Label htmlFor="alb-event">Événement associé *</Label>
            <LuxurySelect
              id="alb-event"
              disabled={Boolean(editingAlbum)}
              value={watchedEventId}
              options={modalEventOptions}
              onChange={(val) =>
                setValue('event_id', val, { shouldValidate: true })
              }
              className="mt-1.5"
            />
            <FieldError message={errors.event_id?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label htmlFor="alb-title">Titre de l’album *</Label>
              <Input
                id="alb-title"
                className="mt-1.5"
                {...register('title')}
              />
              <FieldError message={errors.title?.message} />
            </div>

            <div>
              <Label htmlFor="alb-order">Ordre d’affichage</Label>
              <Input
                id="alb-order"
                type="number"
                min="0"
                className="mt-1.5"
                {...register('sort_order')}
              />
              <FieldError message={errors.sort_order?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="alb-desc">Description pour le couple</Label>
            <Textarea
              id="alb-desc"
              className="mt-1.5"
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-champagne"
                {...register('allow_download')}
              />
              Autoriser le téléchargement individuel des originaux par le couple
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-champagne"
                {...register('allow_zip_download')}
              />
              Autoriser le téléchargement complet de l’album
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={saveMutation.isPending}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(publishTarget && publishTarget.nextStatus !== 'published')}
        onClose={() => setPublishTarget(null)}
        isLoading={publishMutation.isPending}
        tone={publishTarget?.nextStatus === 'archived' ? 'danger' : 'champagne'}
        title={
          publishTarget?.nextStatus === 'draft'
            ? 'Repasser cet album en brouillon ?'
            : 'Archiver cet album ?'
        }
        description={`L'album "${publishTarget?.album.title ?? ''}" ne sera plus visible par les clients.`}
        confirmLabel="Confirmer"
        onConfirm={() => {
          if (!publishTarget) return;
          publishMutation.mutate({
            albumId: publishTarget.album.id,
            status: publishTarget.nextStatus,
            notifyClient: false,
            sendEmail: false,
          });
        }}
      />

      <Modal
        open={Boolean(publishTarget && publishTarget.nextStatus === 'published')}
        onClose={() => {
          if (!publishMutation.isPending) setPublishTarget(null);
        }}
        disableClose={publishMutation.isPending}
        title="Publier cet album pour le couple ?"
        description={
          publishTarget
            ? `L'album "${publishTarget.album.title}" deviendra immédiatement visible dans l'espace privé du couple et déclenchera une notification.`
            : undefined
        }
        size="md"
      >
        <div className="space-y-5">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-border-light bg-ivory/70 p-3.5 text-xs text-obsidian">
            <input
              type="checkbox"
              checked={notifyEmailOnPublish}
              onChange={(e) => setNotifyEmailOnPublish(e.target.checked)}
              className="accent-champagne"
            />
            Notifier aussi par email (Resend) lors de la publication
          </label>
          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button
              variant="outline"
              disabled={publishMutation.isPending}
              onClick={() => setPublishTarget(null)}
            >
              Annuler
            </Button>
            <Button
              variant="champagne"
              isLoading={publishMutation.isPending}
              onClick={() => {
                if (!publishTarget) return;
                publishMutation.mutate({
                  albumId: publishTarget.album.id,
                  status: 'published',
                  notifyClient: true,
                  sendEmail: notifyEmailOnPublish,
                });
              }}
            >
              Confirmer la publication
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

