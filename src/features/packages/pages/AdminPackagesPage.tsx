import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit2, Package, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Textarea,
} from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import {
  packageFormSchema,
  type PackageFormValues,
} from '@/features/packages/schemas/packageSchema';
import {
  createPackage,
  fetchAdminPackages,
  updatePackage,
  type PackageRow,
} from '@/features/packages/services/adminPackagesService';
import { useToast } from '@/hooks/useToast';
import { formatPriceDZD } from '@/utils/format';

export function AdminPackagesPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageRow | null>(null);

  const { data: packages, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-packages'],
    queryFn: fetchAdminPackages,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(packageFormSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      indicative_price: 95000,
      duration_hours: 8,
      estimated_photos: 500,
      includes_video: false,
      features_text: 'Reportage complet\nGalerie privée couple',
      is_active: true,
      sort_order: 1,
    },
  });

  const openCreate = () => {
    setEditingPackage(null);
    reset({
      name: '',
      slug: '',
      description: '',
      indicative_price: 95000,
      duration_hours: 8,
      estimated_photos: 500,
      includes_video: false,
      features_text: 'Reportage complet\nGalerie privée couple',
      is_active: true,
      sort_order: (packages?.length ?? 0) + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (pkg: PackageRow) => {
    setEditingPackage(pkg);
    reset({
      name: pkg.name,
      slug: pkg.slug,
      description: pkg.description,
      indicative_price: pkg.indicative_price,
      duration_hours: pkg.duration_hours,
      estimated_photos: pkg.estimated_photos,
      includes_video: pkg.includes_video,
      features_text: pkg.features.join('\n'),
      is_active: pkg.is_active,
      sort_order: pkg.sort_order,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (vals: PackageFormValues) => {
      const payload = {
        slug: vals.slug,
        name: vals.name,
        description: vals.description,
        indicative_price: vals.indicative_price,
        duration_hours: vals.duration_hours,
        estimated_photos: vals.estimated_photos,
        includes_video: vals.includes_video,
        features: vals.features_text
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        is_active: vals.is_active,
        sort_order: vals.sort_order,
      };
      if (editingPackage) {
        return updatePackage(editingPackage.id, payload);
      }
      return createPackage(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-packages'] });
      queryClient.invalidateQueries({ queryKey: ['public-packages'] });
      setModalOpen(false);
      notify({
        tone: 'success',
        title: editingPackage ? 'Formule mise à jour' : 'Formule créée',
        description: 'Les anciens événements conservent leur propre prix contractuel.',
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

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updatePackage(id, { is_active: isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-packages'] });
      queryClient.invalidateQueries({ queryKey: ['public-packages'] });
      notify({ tone: 'info', title: 'Visibilité mise à jour' });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Catalogue Prestations
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Packages &amp; Formules
          </h1>
        </div>
        <Button
          variant="champagne"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={openCreate}
        >
          Nouvelle formule
        </Button>
      </div>

      {isLoading && <LoadingState rows={4} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : 'Impossible de charger les formules.'
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && packages && packages.length === 0 && (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="Aucune formule configurée"
          description="Ajoutez vos formules pour les publier sur le site vitrine et les utiliser lors des réservations."
        />
      )}

      {!isLoading && !isError && packages && packages.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="flex flex-col justify-between rounded-md border border-border-light bg-white p-6 shadow-editorial"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={pkg.is_active ? 'success' : 'neutral'}>
                    {pkg.is_active ? 'Actif' : 'Inactif'}
                  </Badge>
                  <span className="text-xs text-stone-gray">
                    Ordre #{pkg.sort_order}
                  </span>
                </div>

                <h2 className="mt-4 font-display text-2xl font-medium text-obsidian">
                  {pkg.name}
                </h2>
                <p className="mt-1 text-lg font-semibold text-champagne-deep">
                  {formatPriceDZD(pkg.indicative_price)}
                </p>
                <p className="mt-2 text-xs text-stone-gray">
                  {pkg.duration_hours} h · ~{pkg.estimated_photos} photos{' '}
                  {pkg.includes_video ? '· Vidéo incluse' : ''}
                </p>
                <p className="mt-3 text-sm text-obsidian/75">{pkg.description}</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-border-light pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    toggleMutation.mutate({
                      id: pkg.id,
                      isActive: !pkg.is_active,
                    })
                  }
                >
                  {pkg.is_active ? 'Désactiver' : 'Activer'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(pkg)}
                >
                  Modifier
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPackage ? 'Modifier la formule' : 'Créer une formule'}
      >
        <form
          onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pkg-name">Nom *</Label>
              <Input id="pkg-name" className="mt-1.5" {...register('name')} />
              <FieldError message={errors.name?.message} />
            </div>
            <div>
              <Label htmlFor="pkg-slug">Slug URL *</Label>
              <Input
                id="pkg-slug"
                placeholder="signature-photo-film"
                className="mt-1.5"
                {...register('slug')}
              />
              <FieldError message={errors.slug?.message} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="pkg-price">Prix indicatif (DA) *</Label>
              <Input
                id="pkg-price"
                type="number"
                min="0"
                step="500"
                className="mt-1.5"
                {...register('indicative_price')}
              />
              <FieldError message={errors.indicative_price?.message} />
            </div>
            <div>
              <Label htmlFor="pkg-hours">Durée (h) *</Label>
              <Input
                id="pkg-hours"
                type="number"
                min="1"
                className="mt-1.5"
                {...register('duration_hours')}
              />
            </div>
            <div>
              <Label htmlFor="pkg-photos">Nb photos</Label>
              <Input
                id="pkg-photos"
                type="number"
                min="0"
                className="mt-1.5"
                {...register('estimated_photos')}
              />
            </div>
            <div>
              <Label htmlFor="pkg-order">Ordre</Label>
              <Input
                id="pkg-order"
                type="number"
                min="0"
                className="mt-1.5"
                {...register('sort_order')}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="pkg-desc">Description *</Label>
            <Textarea
              id="pkg-desc"
              className="mt-1.5"
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div>
            <Label htmlFor="pkg-features">
              Services inclus (une ligne par point) *
            </Label>
            <Textarea
              id="pkg-features"
              className="mt-1.5"
              {...register('features_text')}
            />
            <FieldError message={errors.features_text?.message} />
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-champagne"
                {...register('includes_video')}
              />
              Options vidéo incluses
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-champagne"
                {...register('is_active')}
              />
              Formule active sur le site public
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
    </div>
  );
}

