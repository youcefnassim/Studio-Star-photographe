import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Download, Eye, Plus, Search, Users } from 'lucide-react';
import { downloadCsvFile } from '@/utils/csvExport';
import { routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { FieldError, Input, Label, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import {
  clientFormSchema,
  type ClientFormValues,
} from '@/features/clients/schemas/clientSchemas';
import {
  createAdminClient,
  fetchAdminClients,
} from '@/features/clients/services/adminClientsService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { formatDateFr } from '@/utils/statusLabels';

export function AdminClientsPage() {
  const { user, studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasStudioPermission(studioRole, 'clients:write', studioPermissions);
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: allClients, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-clients', includeArchived],
    queryFn: () => fetchAdminClients({ includeArchived }),
  });

  const clients = useMemo(() => {
    const rows = allClients ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (c) =>
        c.couple_title.toLowerCase().includes(q) ||
        c.primary_contact_name.toLowerCase().includes(q) ||
        (c.partner_name ?? '').toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q),
    );
  }, [allClients, search]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
  });

  const createMutation = useMutation({
    mutationFn: (values: ClientFormValues) =>
      createAdminClient({
        ...values,
        createdBy: user?.id ?? '',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      reset();
      setCreateOpen(false);
      notify({
        tone: 'success',
        title: 'Dossier client créé',
        description: 'Vous pouvez maintenant inviter les partenaires depuis sa fiche.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Création impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Dossiers Couples &amp; Privés
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Clients
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {clients && clients.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() =>
                downloadCsvFile({
                  filename: `clients-studiophotostar-${new Date().toISOString().slice(0, 10)}.csv`,
                  headers: [
                    'Couple',
                    'Contact principal',
                    'Partenaire',
                    'Email',
                    'Téléphone',
                    'Ville / Wilaya',
                    'Archivé',
                    'Créé le',
                  ],
                  rows: clients.map((c) => [
                    c.couple_title,
                    c.primary_contact_name,
                    c.partner_name ?? '',
                    c.email,
                    c.phone ?? '',
                    c.city ?? '',
                    c.is_archived ? 'Oui' : 'Non',
                    formatDateFr(c.created_at),
                  ]),
                })
              }
            >
              Exporter CSV
            </Button>
          )}
          {canWrite && (
            <Button
              variant="champagne"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Nouveau dossier couple
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-stone-gray" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher couple, nom, email, ville..."
            className="ps-9"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-obsidian/80">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="accent-champagne"
          />
          Afficher les dossiers archivés
        </label>
      </div>

      {isLoading && <LoadingState rows={5} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : 'Impossible de charger les clients.'
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && clients && clients.length === 0 && (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="Aucun client trouvé"
          description="Créez un dossier couple ou convertissez une réservation confirmée."
          action={
            canWrite ? (
              <Button variant="champagne" size="sm" onClick={() => setCreateOpen(true)}>
                Créer un client
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !isError && clients && clients.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[720px] text-start text-sm">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3.5">Dossier Couple</th>
                <th className="px-4 py-3.5">Contacts</th>
                <th className="px-4 py-3.5">Ville</th>
                <th className="px-4 py-3.5">Créé le</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5 text-end">Dossier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {clients.map((client) => (
                <tr key={client.id} className="hover:bg-ivory/40">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-obsidian">
                      {client.couple_title}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-gray">
                      {client.primary_contact_name}
                      {client.partner_name ? ` & ${client.partner_name}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="text-obsidian" dir="ltr">{client.email}</p>
                    {client.phone && (
                      <p className="text-stone-gray" dir="ltr">{client.phone}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-obsidian/80">
                    {client.city || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-gray">
                    {formatDateFr(client.created_at)}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={client.is_archived ? 'neutral' : 'success'}>
                      {client.is_archived ? 'Archivé' : 'Actif'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link to={routeBuilders.adminClientDetail(client.id)}>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        Ouvrir
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal création client */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau dossier couple"
        description="Créez un dossier client puis invitez séparément chaque partenaire."
      >
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div>
            <Label htmlFor="client-couple-title">Nom du dossier couple *</Label>
            <Input
              id="client-couple-title"
              className="mt-1.5"
              {...register('couple_title')}
            />
            <FieldError message={errors.couple_title?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="client-primary">Contact principal *</Label>
              <Input
                id="client-primary"
                className="mt-1.5"
                {...register('primary_contact_name')}
              />
              <FieldError message={errors.primary_contact_name?.message} />
            </div>

            <div>
              <Label htmlFor="client-partner">Partenaire</Label>
              <Input
                id="client-partner"
                className="mt-1.5"
                {...register('partner_name')}
              />
              <FieldError message={errors.partner_name?.message} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="client-email">Email principal *</Label>
              <Input
                id="client-email"
                type="email"
                className="mt-1.5"
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <Label htmlFor="client-phone">Téléphone</Label>
              <Input
                id="client-phone"
                type="tel"
                className="mt-1.5"
                {...register('phone')}
              />
              <FieldError message={errors.phone?.message} />
            </div>

            <div>
              <Label htmlFor="client-city">Ville</Label>
              <Input
                id="client-city"
                className="mt-1.5"
                {...register('city')}
              />
              <FieldError message={errors.city?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="client-notes">Notes internes CRM (privées studio)</Label>
            <Textarea
              id="client-notes"
              className="mt-1.5"
              {...register('internal_notes')}
            />
            <FieldError message={errors.internal_notes?.message} />
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={createMutation.isPending}
            >
              Créer le dossier
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

