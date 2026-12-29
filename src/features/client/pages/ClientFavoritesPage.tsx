import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Heart, Images, Send, Users } from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { PrivateMediaLightbox } from '@/components/gallery/PrivateMediaLightbox';
import { SignedMediaImage } from '@/components/media/SignedMediaImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Label, Textarea } from '@/components/ui/FormControls';
import { LuxurySelect } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import {
  fetchClientAlbumSelections,
  submitAlbumSelection,
} from '@/features/client/services/albumSelectionService';
import {
  fetchClientFavoritesList,
  toggleFavoriteMedia,
  type ClientMediaRow,
} from '@/features/client/services/clientPortalService';
import { useSignedMediaUrls } from '@/features/media/hooks/useSignedMediaUrls';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/utils/cn';

type FavoriteTab = 'all' | 'mine' | 'partner';

export function ClientFavoritesPage() {
  const { user, clientMemberships } = useAuth();
  const { t } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [selectedClientId, setSelectedClientId] = useState(
    () => clientMemberships[0]?.clientId ?? '',
  );
  const activeClientId =
    clientMemberships.some((m) => m.clientId === selectedClientId)
      ? selectedClientId
      : (clientMemberships[0]?.clientId ?? '');

  const [tab, setTab] = useState<FavoriteTab>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [selectionNote, setSelectionNote] = useState('');

  const selectionsQuery = useQuery({
    queryKey: ['client-album-selections', activeClientId],
    queryFn: () => fetchClientAlbumSelections(activeClientId),
    enabled: Boolean(activeClientId),
  });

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

  const submittablePhotoEntries = useMemo(() => {
    const unique = new Map<string, (typeof allItems)[number]>();
    for (const entry of allItems) {
      if (entry.media.media_type !== 'photo') continue;
      if (!unique.has(entry.media.id)) {
        unique.set(entry.media.id, entry);
      }
    }
    return Array.from(unique.values());
  }, [allItems]);

  const submitSelectionMutation = useMutation({
    mutationFn: async () => {
      if (!activeClientId || !user?.id) return;
      const byAlbum = new Map<string, string[]>();
      for (const entry of submittablePhotoEntries) {
        const list = byAlbum.get(entry.media.album_id) ?? [];
        list.push(entry.media.id);
        byAlbum.set(entry.media.album_id, list);
      }
      for (const [albumId, mediaIds] of byAlbum.entries()) {
        await submitAlbumSelection({
          albumId,
          clientId: activeClientId,
          submittedBy: user.id,
          mediaIds,
          clientNote: selectionNote,
        });
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['client-album-selections'],
      });
      setSubmitOpen(false);
      setSelectionNote('');
      notify({
        tone: 'success',
        title: 'Sélection validée pour le studio',
        description:
          'Votre sélection de photos favorites a été transmise à votre photographe / monteur.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Erreur',
      });
    },
  });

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
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Error',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            {t.client.favoritesKicker}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
            {t.client.favoritesTitle}
          </h1>
          <p className="mt-1.5 text-sm text-stone-gray">
            {t.client.favoritesSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {clientMemberships.length > 1 && (
            <div className="w-48">
              <LuxurySelect
                value={activeClientId}
                options={clientMemberships.map((m) => ({
                  value: m.clientId,
                  label: m.coupleTitle,
                }))}
                onChange={setSelectedClientId}
              />
            </div>
          )}
          {submittablePhotoEntries.length > 0 && activeClientId && (
            <Button
              variant="champagne"
              size="sm"
              leftIcon={<Send className="h-3.5 w-3.5" />}
              onClick={() => setSubmitOpen(true)}
            >
              Valider ma sélection ({submittablePhotoEntries.length})
            </Button>
          )}
          <Link to={ROUTES.CLIENT_ALBUMS}>
            <Button variant="outline" size="sm" leftIcon={<Images className="h-3.5 w-3.5" />}>
              {t.client.browseAlbumsBtn}
            </Button>
          </Link>
        </div>
      </div>

      {(selectionsQuery.data ?? []).length > 0 && (
        <div className="flex items-center gap-2.5 rounded-md border border-success/35 bg-success/10 px-4 py-3 text-xs text-obsidian">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
          <span>
            Sélection transmise au studio ({selectionsQuery.data!.reduce((acc, s) => acc + s.media_ids.length, 0)}{' '}
            photo(s) validée(s) pour votre album).
          </span>
        </div>
      )}

      {/* Onglets de sélection */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: t.client.favTabAll },
            { id: 'mine', label: `${t.client.favTabMine} (${myFavoriteIds.size})` },
            { id: 'partner', label: `${t.client.favTabPartner} (${partnerFavoriteIds.size})` },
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
              : t.common.errorTitle
          }
          onRetry={() => void favQuery.refetch()}
        />
      )}

      {!favQuery.isLoading &&
        !favQuery.isError &&
        displayedEntries.length === 0 && (
          <EmptyState
            icon={<Heart className="h-5 w-5" />}
            title={t.client.emptyFavTitle}
            description={t.client.emptyFavDesc}
            action={
              <Link to={ROUTES.CLIENT_ALBUMS}>
                <Button variant="champagne" size="sm">
                  {t.client.openAlbumsCta}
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
                      onImageError={() => void thumbUrlsQuery.refetch()}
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
                        aria-label={t.common.favorite}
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
                      {isMine && <Badge tone="obsidian">{t.common.me}</Badge>}
                      {isPartner && (
                        <Badge tone="champagne">
                          <Users className="h-3 w-3" /> {t.common.partner}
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

      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Valider votre sélection pour l’album"
        description={`${submittablePhotoEntries.length} photo(s) favorite(s) (tous onglets confondus, hors vidéos) seront transmises au studio.`}
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submitSelectionMutation.mutate();
          }}
        >
          <div>
            <Label htmlFor="selection-note">Remarque pour le studio (optionnel)</Label>
            <Textarea
              id="selection-note"
              value={selectionNote}
              onChange={(e) => setSelectionNote(e.target.value)}
              className="mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setSubmitOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={submitSelectionMutation.isPending}
              leftIcon={<Send className="h-3.5 w-3.5" />}
            >
              Transmettre la sélection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

