import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Images,
  MessageSquareQuote,
  RotateCcw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminThemeCustomizer } from '@/features/admin/components/AdminThemeCustomizer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { getLocalizedPortfolioCategories } from '@/features/public/data/publicEditorialContent';
import {
  createPortfolioItem,
  deletePortfolioItem,
  fetchAdminPortfolioItems,
  updatePortfolioItem,
  type DbPortfolioItem,
} from '@/features/public/services/portfolioService';
import {
  fetchSiteMediaSlots,
  resetSiteMediaSlot,
  SITE_MEDIA_SLOTS_META,
  upsertSiteMediaSlot,
  type SiteMediaSlotKey,
} from '@/features/public/services/siteMediaService';
import {
  deleteAdminReview,
  fetchAdminReviews,
  setReviewApproval,
} from '@/features/public/services/reviewsService';
import type { PortfolioCategorySlug } from '@/features/public/types/public.types';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';

export function AdminPortfolioPage() {
  const { profile } = useAuth();
  const { locale } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [category, setCategory] = useState<PortfolioCategorySlug>('mariages');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [isFeatured, setIsFeatured] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [itemToDelete, setItemToDelete] = useState<DbPortfolioItem | null>(null);
  const [reviewToDeleteId, setReviewToDeleteId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [busySlot, setBusySlot] = useState<SiteMediaSlotKey | null>(null);

  const categories = getLocalizedPortfolioCategories(locale);
  const categoryOptions: LuxurySelectOption<string>[] = categories.map((c) => ({
    value: c.slug,
    label: c.label,
  }));
  const filterOptions: LuxurySelectOption<string>[] = [
    { value: 'all', label: 'Toutes les catégories' },
    ...categoryOptions,
  ];

  const { data: items, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-portfolio-items'],
    queryFn: fetchAdminPortfolioItems,
  });

  const {
    data: siteSlots,
    isError: isSiteSlotsError,
    error: siteSlotsError,
  } = useQuery({
    queryKey: ['site-media-slots'],
    queryFn: fetchSiteMediaSlots,
  });

  const reviewsQuery = useQuery({
    queryKey: ['admin-public-reviews'],
    queryFn: fetchAdminReviews,
  });

  const reviewApprovalMutation = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      setReviewApproval(id, approved),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-public-reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['public-reviews'] }),
      ]);
      notify({
        tone: 'success',
        title: vars.approved ? 'Avis publié sur le site' : 'Avis masqué',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Erreur de modération',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const reviewDeleteMutation = useMutation({
    mutationFn: deleteAdminReview,
    onSuccess: async () => {
      setReviewToDeleteId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-public-reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['public-reviews'] }),
      ]);
      notify({ tone: 'info', title: 'Avis supprimé' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Suppression impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const invalidatePortfolio = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-portfolio-items'] }),
      queryClient.invalidateQueries({ queryKey: ['public-portfolio'] }),
      queryClient.invalidateQueries({ queryKey: ['site-media-slots'] }),
    ]);
  };

  const handleSlotUpload = async (slotKey: SiteMediaSlotKey, file: File) => {
    setBusySlot(slotKey);
    try {
      await upsertSiteMediaSlot(
        slotKey,
        file,
        profile?.id ?? null,
        siteSlots?.[slotKey]?.storage_path ?? null,
      );
      await invalidatePortfolio();
      notify({
        tone: 'success',
        title: 'Photo du site mise à jour',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Échec de la mise à jour',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusySlot(null);
    }
  };

  const handleSlotReset = async (slotKey: SiteMediaSlotKey) => {
    setBusySlot(slotKey);
    try {
      await resetSiteMediaSlot(
        slotKey,
        siteSlots?.[slotKey]?.storage_path ?? null,
      );
      await invalidatePortfolio();
      notify({
        tone: 'success',
        title: 'Photo réinitialisée par défaut',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Erreur lors de la réinitialisation',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusySlot(null);
    }
  };

  const toggleMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Pick<DbPortfolioItem, 'is_published' | 'is_featured'>>;
    }) => updatePortfolioItem(id, patch),
    onSuccess: async () => {
      await invalidatePortfolio();
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Erreur de mise à jour',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (item: DbPortfolioItem) =>
      deletePortfolioItem(item.id, item.storage_path),
    onSuccess: async () => {
      setItemToDelete(null);
      await invalidatePortfolio();
      notify({
        tone: 'success',
        title: 'Photo supprimée du portfolio',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Erreur de suppression',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      notify({
        tone: 'error',
        title: 'Sélectionnez au moins une photo',
      });
      return;
    }

    const allowedTypes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ]);
    const invalidFile = selectedFiles.find(
      (f) => f.size <= 0 || f.size > 15 * 1024 * 1024 || !allowedTypes.has(f.type.toLowerCase()),
    );
    if (invalidFile) {
      notify({
        tone: 'error',
        title: 'Fichier invalide',
        description: `« ${invalidFile.name} » doit être une image JPG/PNG/WebP/AVIF non vide de 15 Mo maximum.`,
      });
      return;
    }

    setIsUploading(true);
    const failedFiles: File[] = [];
    let succeededCount = 0;
    try {
      const baseSort =
        Math.max(0, ...(items ?? []).map((it) => it.sort_order)) + 1;
      for (let i = 0; i < selectedFiles.length; i += 1) {
        const file = selectedFiles[i];
        const fallbackTitle = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        const itemTitle =
          title.trim().length >= 2
            ? selectedFiles.length > 1
              ? `${title.trim()} (${i + 1})`
              : title.trim()
            : fallbackTitle.length >= 2
              ? fallbackTitle
              : 'Réalisation Studio Photostar';

        try {
          await createPortfolioItem({
            file,
            category,
            title: itemTitle,
            location,
            isFeatured,
            isPublished,
            sortOrder: baseSort + i,
            createdBy: profile?.id ?? null,
          });
          succeededCount += 1;
        } catch (fileErr) {
          failedFiles.push(file);
          notify({
            tone: 'error',
            title: `Échec sur « ${file.name} »`,
            description:
              fileErr instanceof Error ? fileErr.message : 'Erreur inconnue.',
          });
        }
      }

      setSelectedFiles(failedFiles);
      if (failedFiles.length === 0) {
        setTitle('');
        setLocation('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
      if (succeededCount > 0) {
        notify({
          tone: failedFiles.length > 0 ? 'info' : 'success',
          title:
            succeededCount > 1
              ? `${succeededCount} photos ajoutées au portfolio`
              : 'Photo ajoutée au portfolio',
          description:
            failedFiles.length > 0
              ? `${failedFiles.length} fichier(s) resté(s) sélectionné(s) pour réessayer.`
              : undefined,
        });
      }
    } finally {
      await invalidatePortfolio();
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return <LoadingState rows={4} label="Chargement du portfolio..." />;
  }

  if (isError) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : 'Erreur'}
        onRetry={() => void refetch()}
      />
    );
  }

  const allItems = items ?? [];
  const filteredItems =
    filterCategory === 'all'
      ? allItems
      : allItems.filter((item) => item.category === filterCategory);

  const categoryLabelMap = Object.fromEntries(
    categories.map((c) => [c.slug, c.label]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Vitrine Publique · Studio Photostar
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-3xl font-medium text-obsidian">
            <Images className="h-6 w-6 text-champagne-deep" />
            Portfolio public
          </h1>
          <p className="mt-1 text-xs text-stone-gray">
            Les photos publiées ici apparaissent automatiquement sur /portfolio et
            dans la sélection de l’accueil.
          </p>
        </div>
        <Badge tone="champagne" className="w-fit">
          {allItems.length} photo{allItems.length > 1 ? 's' : ''} en ligne
        </Badge>
      </div>

      {/* Photos globales des pages du site */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Images className="h-5 w-5 text-champagne-deep" />
            Photos des pages du site (Accueil, À propos, Contact)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isSiteSlotsError && (
            <div className="mb-4 rounded-sm border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
              {siteSlotsError instanceof Error
                ? siteSlotsError.message
                : 'Impossible de charger les photos personnalisées du site.'}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {SITE_MEDIA_SLOTS_META.map((slot) => {
              const customRow = siteSlots?.[slot.key] ?? null;
              const previewUrl = customRow?.image_url ?? slot.defaultUrl;
              const isBusy = busySlot === slot.key;

              return (
                <div
                  key={slot.key}
                  className="flex flex-col justify-between gap-3.5 rounded-md border border-champagne/30 bg-white p-4 shadow-xs transition-colors hover:border-champagne/70 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="h-18 w-22 shrink-0 overflow-hidden rounded-sm border border-champagne/45 bg-black p-0.5">
                      <img
                        src={previewUrl}
                        alt={slot.label}
                        className={`h-full w-full rounded-xs ${
                          slot.key === 'hero_image'
                            ? 'object-cover'
                            : 'object-contain'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-obsidian">
                        {slot.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-stone-gray">
                        {slot.description}
                      </p>
                      <Badge
                        tone={customRow ? 'success' : 'ivory'}
                        className="mt-1.5 text-[10px]"
                      >
                        {customRow ? 'Personnalisée' : 'Par défaut'}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-champagne/65 bg-champagne px-4 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-obsidian transition-colors hover:bg-champagne-soft">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isBusy ? 'Envoi...' : 'Changer'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={isBusy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleSlotUpload(slot.key, file);
                          }
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                    {customRow && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => void handleSlotReset(slot.key)}
                        title="Réinitialiser par défaut"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Formulaire d'ajout */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ImagePlus className="h-5 w-5 text-champagne-deep" />
            Ajouter des photos au portfolio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUploadSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="pf-category">Catégorie</Label>
                <LuxurySelect
                  id="pf-category"
                  value={category}
                  options={categoryOptions}
                  onChange={(val) => setCategory(val as PortfolioCategorySlug)}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="pf-title">Titre (optionnel si multiple)</Label>
                <Input
                  id="pf-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="pf-location">Lieu (optionnel)</Label>
                <Input
                  id="pf-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="pf-files">Photos (JPG, PNG, WebP · max 15 Mo)</Label>
              <label
                htmlFor="pf-files"
                className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-champagne/60 bg-ivory/70 px-4 py-7 text-center transition-colors hover:border-champagne hover:bg-champagne/5"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-champagne/50 bg-obsidian text-champagne shadow-xs">
                  <Upload className="h-5 w-5" />
                </span>
                <p className="mt-3 text-sm font-medium text-obsidian">
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} fichier${selectedFiles.length > 1 ? 's' : ''} sélectionné${selectedFiles.length > 1 ? 's' : ''}`
                    : 'Cliquez pour choisir une ou plusieurs photos'}
                </p>
                {selectedFiles.length > 0 && (
                  <p className="mt-1 max-w-full truncate text-xs text-stone-gray">
                    {selectedFiles.map((f) => f.name).join(', ')}
                  </p>
                )}
              </label>
              <input
                ref={fileInputRef}
                id="pf-files"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={(e) =>
                  setSelectedFiles(Array.from(e.target.files ?? []))
                }
                className="sr-only"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-light pt-4">
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-light bg-ivory/70 px-3.5 py-1.5 text-xs font-medium text-obsidian transition-colors hover:border-champagne/60">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="accent-champagne"
                  />
                  Afficher sur la page d’accueil
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-light bg-ivory/70 px-3.5 py-1.5 text-xs font-medium text-obsidian transition-colors hover:border-champagne/60">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="accent-champagne"
                  />
                  Publier immédiatement
                </label>
              </div>

              <Button
                type="submit"
                variant="champagne"
                isLoading={isUploading}
                leftIcon={<Upload className="h-4 w-4" />}
              >
                Ajouter au portfolio
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Liste des photos */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="font-display text-2xl font-medium text-obsidian">
          Photos du portfolio ({filteredItems.length})
        </h2>
        <div className="w-full sm:w-64">
          <LuxurySelect
            value={filterCategory}
            options={filterOptions}
            onChange={setFilterCategory}
          />
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          title="Aucune photo ajoutée depuis l’admin"
          description="Tant que vous n’ajoutez pas de photos ici, le site affiche les photos éditoriales de démonstration. Importez vos premières photos ci-dessus !"
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="group overflow-hidden rounded-md border border-border-light bg-white shadow-editorial"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-obsidian">
                <img
                  src={item.image_url}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-2 top-2 flex flex-wrap items-center justify-between gap-1">
                  <Badge tone="obsidian" className="text-[10px]">
                    {categoryLabelMap[item.category] ?? item.category}
                  </Badge>
                  <Badge
                    tone={item.is_published ? 'success' : 'warning'}
                    className="text-[10px]"
                  >
                    {item.is_published ? 'Publiée' : 'Masquée'}
                  </Badge>
                </div>
              </div>

              <div className="p-3 sm:p-4">
                <p className="truncate font-display text-base font-medium text-obsidian sm:text-lg">
                  {item.title}
                </p>
                {item.location && (
                  <p className="mt-0.5 truncate text-xs text-stone-gray">
                    {item.location}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border-light pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toggleMutation.mutate({
                        id: item.id,
                        patch: { is_published: !item.is_published },
                      })
                    }
                    title={item.is_published ? 'Masquer' : 'Publier'}
                  >
                    {item.is_published ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant={item.is_featured ? 'champagne' : 'outline'}
                    onClick={() =>
                      toggleMutation.mutate({
                        id: item.id,
                        patch: { is_featured: !item.is_featured },
                      })
                    }
                    title="Mettre en avant sur l’accueil"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="ms-auto text-danger hover:bg-danger/10"
                    onClick={() => setItemToDelete(item)}
                    title="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modération des avis clients */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquareQuote className="h-5 w-5 text-champagne-deep" />
            Avis clients (Modération)
          </CardTitle>
          <Badge tone="champagne">
            {(reviewsQuery.data ?? []).filter((r) => !r.is_approved).length} en attente
          </Badge>
        </CardHeader>
        <CardContent>
          {reviewsQuery.isError ? (
            <ErrorState
              description={
                reviewsQuery.error instanceof Error
                  ? reviewsQuery.error.message
                  : 'Impossible de charger les avis clients.'
              }
              onRetry={() => void reviewsQuery.refetch()}
            />
          ) : (reviewsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="Aucun avis soumis"
              description="Les avis envoyés par les visiteurs sur l’accueil apparaîtront ici pour validation."
            />
          ) : (
            <div className="divide-y divide-border-light">
              {(reviewsQuery.data ?? []).map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-obsidian">
                        {rev.author_name}
                      </p>
                      {rev.event_label && (
                        <span className="text-xs text-stone-gray">
                          · {rev.event_label}
                        </span>
                      )}
                      <Badge tone={rev.is_approved ? 'success' : 'warning'}>
                        {rev.is_approved ? 'Publié' : 'En attente'}
                      </Badge>
                      <span className="text-xs text-champagne-deep">
                        {'★'.repeat(rev.rating)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-obsidian/80">
                      « {rev.quote} »
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={rev.is_approved ? 'outline' : 'champagne'}
                      leftIcon={
                        rev.is_approved ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() =>
                        reviewApprovalMutation.mutate({
                          id: rev.id,
                          approved: !rev.is_approved,
                        })
                      }
                    >
                      {rev.is_approved ? 'Masquer' : 'Publier'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-danger hover:bg-danger/10"
                      onClick={() => setReviewToDeleteId(rev.id)}
                      title="Supprimer l’avis"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Couleurs & Apparence du site vitrine (accessible owner & admin) */}
      <AdminThemeCustomizer />

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete) deleteMutation.mutate(itemToDelete);
        }}
        title="Supprimer cette photo du portfolio ?"
        description="La photo sera retirée du site public et supprimée du stockage."
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        tone="danger"
        isLoading={deleteMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(reviewToDeleteId)}
        onClose={() => setReviewToDeleteId(null)}
        onConfirm={() => {
          if (reviewToDeleteId) reviewDeleteMutation.mutate(reviewToDeleteId);
        }}
        title="Supprimer cet avis client ?"
        description="Cette action est définitive et retirera l'avis du site public."
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        tone="danger"
        isLoading={reviewDeleteMutation.isPending}
      />
    </div>
  );
}
