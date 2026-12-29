import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, CalendarRange, Eye, List, Plus, Search } from 'lucide-react';
import { routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Textarea,
} from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import { fetchAdminClients } from '@/features/clients/services/adminClientsService';
import { EventsCalendarView } from '@/features/events/components/EventsCalendarView';
import {
  eventFormSchema,
  type EventFormValues,
} from '@/features/events/schemas/eventSchemas';
import {
  createAdminEvent,
  fetchAdminEvents,
} from '@/features/events/services/adminEventsService';
import { fetchAdminPackages } from '@/features/packages/services/adminPackagesService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import type { EventStatus } from '@/types/domain.types';
import { formatPriceDZD } from '@/utils/format';
import { EVENT_STATUS_META, formatDateFr } from '@/utils/statusLabels';

export function AdminEventsPage() {
  const { studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasStudioPermission(studioRole, 'events:write', studioPermissions);
  const canPayments = hasStudioPermission(studioRole, 'payments:read', studioPermissions);

  const [statusFilter, setStatusFilter] = useState<EventStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [createOpen, setCreateOpen] = useState(false);

  const { data: events, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-events', statusFilter, search],
    queryFn: () => fetchAdminEvents({ status: statusFilter, search }),
  });

  const { data: clients, isError: isClientsError } = useQuery({
    queryKey: ['admin-clients', '', false],
    queryFn: () => fetchAdminClients({ includeArchived: false }),
    enabled: canWrite && createOpen,
  });

  const { data: packages } = useQuery({
    queryKey: ['admin-packages'],
    queryFn: fetchAdminPackages,
    enabled: canWrite && createOpen,
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      client_id: '',
      package_id: '',
      title: '',
      event_type: '',
      event_date: '',
      start_time: '',
      venue: '',
      agreed_price: undefined as unknown as number,
      status: 'planned' as EventStatus,
      notes: '',
    },
  });

  const watchedClientId = useWatch({ control, name: 'client_id' }) ?? '';
  const watchedPackageId = useWatch({ control, name: 'package_id' }) ?? '';
  const watchedStatus = (useWatch({ control, name: 'status' }) ?? 'planned') as EventStatus;

  const statusFilterOptions: LuxurySelectOption<EventStatus | 'all'>[] = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'planned', label: 'Planifié' },
    { value: 'in_progress', label: 'En cours' },
    { value: 'editing', label: 'En montage' },
    { value: 'published', label: 'Publié' },
    { value: 'completed', label: 'Terminé' },
    { value: 'cancelled', label: 'Annulé' },
  ];

  const initialStatusOptions: LuxurySelectOption<EventStatus>[] = [
    { value: 'planned', label: 'Planifié' },
    { value: 'in_progress', label: 'En cours' },
    { value: 'editing', label: 'En montage' },
  ];

  const clientOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    return [
      { value: '', label: 'Sélectionner un couple...' },
      ...(clients ?? []).map((c) => ({
        value: c.id,
        label: c.couple_title,
      })),
    ];
  }, [clients]);

  const packageOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    return [
      { value: '', label: 'Prestation sur mesure' },
      ...(packages ?? []).map((p) => ({
        value: p.id,
        label: `${p.name} (${formatPriceDZD(p.indicative_price)})`,
      })),
    ];
  }, [packages]);

  const createMutation = useMutation({
    mutationFn: (vals: EventFormValues) => createAdminEvent(vals),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events-for-contract'] });
      queryClient.invalidateQueries({ queryKey: ['booked-event-dates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      reset();
      setCreateOpen(false);
      notify({
        tone: 'success',
        title: 'Événement créé',
        description: 'Le prix contractuel a été enregistré sur la fiche.',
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
            Production &amp; Agenda
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Événements
          </h1>
        </div>

        {canWrite && (
          <Button
            variant="champagne"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Créer un événement
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-stone-gray" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher titre, couple, lieu..."
            className="ps-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-sm border border-border-light bg-white p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-obsidian text-champagne'
                  : 'text-stone-gray hover:text-obsidian'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-obsidian text-champagne'
                  : 'text-stone-gray hover:text-obsidian'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Calendrier
            </button>
          </div>

          <div className="sm:w-56">
            <LuxurySelect
              value={statusFilter}
              options={statusFilterOptions}
              onChange={(val) => setStatusFilter(val)}
            />
          </div>
        </div>
      </div>

      {isLoading && <LoadingState rows={5} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : 'Impossible de charger les événements.'
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && events && viewMode === 'calendar' && (
        <EventsCalendarView events={events} />
      )}

      {!isLoading && !isError && events && viewMode === 'list' && events.length === 0 && (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="Aucun événement trouvé"
          description={
            canWrite
              ? 'Planifiez un événement ou convertissez une réservation confirmée.'
              : 'Aucun événement ne vous est encore assigné.'
          }
        />
      )}

      {!isLoading && !isError && events && viewMode === 'list' && events.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[740px] text-start text-sm">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3.5 text-start">Événement</th>
                <th className="px-4 py-3.5 text-start">Couple / Client</th>
                <th className="px-4 py-3.5 text-start">Date &amp; Lieu</th>
                {canPayments && <th className="px-4 py-3.5 text-start">Prix convenu</th>}
                <th className="px-4 py-3.5 text-start">Statut</th>
                <th className="px-4 py-3.5 text-end">Fiche</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {events.map((ev) => {
                const meta = EVENT_STATUS_META[ev.status];
                return (
                  <tr key={ev.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-obsidian">{ev.title}</p>
                      <p className="text-xs text-stone-gray">{ev.event_type}</p>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-obsidian/85">
                      {ev.clientName}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-obsidian">
                        {formatDateFr(ev.event_date)}
                        {ev.start_time ? ` · ${ev.start_time.slice(0, 5)}` : ''}
                      </p>
                      <p className="text-stone-gray">{ev.venue}</p>
                    </td>
                    {canPayments && (
                      <td className="px-4 py-3.5 text-sm font-medium text-obsidian">
                        {formatPriceDZD(ev.agreed_price)}
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      <Link to={routeBuilders.adminEventDetail(ev.id)}>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal création événement */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Planifier un événement"
        description="Le prix convenu est figé sur l'événement pour préserver les contrats passés."
      >
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ev-client">Client / Couple *</Label>
              {isClientsError ? (
                <p className="mt-1.5 rounded-sm border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger">
                  Impossible de charger la liste des clients.
                </p>
              ) : (
                <LuxurySelect
                  id="ev-client"
                  value={watchedClientId}
                  options={clientOptions}
                  onChange={(val) =>
                    setValue('client_id', val, { shouldValidate: true })
                  }
                  className="mt-1.5"
                />
              )}
              <FieldError message={errors.client_id?.message} />
            </div>

            <div>
              <Label htmlFor="ev-pkg">Formule de base (optionnelle)</Label>
              <LuxurySelect
                id="ev-pkg"
                value={watchedPackageId}
                options={packageOptions}
                onChange={(val) => {
                  setValue('package_id', val);
                  const selected = (packages ?? []).find((p) => p.id === val);
                  if (selected) {
                    setValue('agreed_price', selected.indicative_price, {
                      shouldValidate: true,
                    });
                  } else {
                    setValue('agreed_price', undefined as unknown as number, {
                      shouldValidate: false,
                    });
                  }
                }}
                className="mt-1.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ev-title">Titre de l’événement *</Label>
              <Input
                id="ev-title"
                className="mt-1.5"
                {...register('title')}
              />
              <FieldError message={errors.title?.message} />
            </div>

            <div>
              <Label htmlFor="ev-type">Type *</Label>
              <Input
                id="ev-type"
                className="mt-1.5"
                {...register('event_type')}
              />
              <FieldError message={errors.event_type?.message} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="ev-date">Date *</Label>
              <Input
                id="ev-date"
                type="date"
                className="mt-1.5"
                {...register('event_date')}
              />
              <FieldError message={errors.event_date?.message} />
            </div>

            <div>
              <Label htmlFor="ev-time">Heure</Label>
              <Input
                id="ev-time"
                type="time"
                className="mt-1.5"
                {...register('start_time')}
              />
            </div>

            <div>
              <Label htmlFor="ev-price">Prix convenu (DA) *</Label>
              <Input
                id="ev-price"
                type="number"
                min="0"
                step="500"
                className="mt-1.5"
                {...register('agreed_price')}
              />
              <FieldError message={errors.agreed_price?.message} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ev-venue">Lieu *</Label>
              <Input
                id="ev-venue"
                className="mt-1.5"
                {...register('venue')}
              />
              <FieldError message={errors.venue?.message} />
            </div>

            <div>
              <Label htmlFor="ev-status">Statut initial</Label>
              <LuxurySelect
                id="ev-status"
                value={watchedStatus}
                options={initialStatusOptions}
                onChange={(val) => setValue('status', val)}
                className="mt-1.5"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="ev-notes">Notes logistiques</Label>
            <Textarea
              id="ev-notes"
              className="mt-1.5"
              {...register('notes')}
            />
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
              Enregistrer l’événement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

