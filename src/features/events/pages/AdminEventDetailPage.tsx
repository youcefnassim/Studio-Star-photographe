import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  FileText,
  FolderKanban,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import { buildWhatsAppUrl } from '@/utils/whatsapp';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { EventContractModal } from '@/features/events/components/EventContractModal';
import {
  eventFormSchema,
  type EventFormValues,
} from '@/features/events/schemas/eventSchemas';
import {
  assignTeamMemberToEvent,
  fetchEventDetail,
  removeTeamMemberFromEvent,
  updateAdminEvent,
} from '@/features/events/services/adminEventsService';
import { fetchAdminTeamMembers } from '@/features/team/services/adminTeamService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission, STUDIO_ROLE_LABELS } from '@/lib/permissions/roles';
import { formatPriceDZD } from '@/utils/format';
import {
  ALBUM_STATUS_META,
  EVENT_STATUS_META,
  formatDateFr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

export function AdminEventDetailPage() {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const { user, studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasStudioPermission(studioRole, 'events:write', studioPermissions);
  const canPayments = hasStudioPermission(studioRole, 'payments:read', studioPermissions);
  const canPaymentsWrite = hasStudioPermission(studioRole, 'payments:write', studioPermissions);
  const canClients = hasStudioPermission(studioRole, 'clients:read', studioPermissions);

  const [editOpen, setEditOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [assignmentRole, setAssignmentRole] = useState('Photographe principal');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-event-detail', eventId, studioRole, studioPermissions],
    queryFn: () => fetchEventDetail(eventId, studioRole, studioPermissions),
    enabled: Boolean(eventId),
  });

  const { data: teamMembers } = useQuery({
    queryKey: ['admin-team-members'],
    queryFn: fetchAdminTeamMembers,
    enabled: canWrite && assignOpen,
  });

  const editForm = useForm({
    resolver: zodResolver(eventFormSchema),
  });
  const wasEditOpenRef = useRef(false);

  useEffect(() => {
    if (editOpen && !wasEditOpenRef.current && data) {
      editForm.reset({
        client_id: data.event.client_id,
        package_id: data.event.package_id ?? '',
        title: data.event.title,
        event_type: data.event.event_type,
        event_date: data.event.event_date,
        start_time: data.event.start_time ?? '',
        venue: data.event.venue,
        agreed_price: data.event.agreed_price,
        status: data.event.status,
        notes: data.event.notes ?? '',
      });
    }
    wasEditOpenRef.current = editOpen;
  }, [data, editOpen, editForm]);

  const updateMutation = useMutation({
    mutationFn: (vals: EventFormValues) =>
      updateAdminEvent({ eventId, ...vals }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-event-detail', eventId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-events-for-contract'] });
      queryClient.invalidateQueries({ queryKey: ['booked-event-dates'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      setEditOpen(false);
      notify({
        tone: 'success',
        title: 'Événement mis à jour',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Erreur',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const assignMutation = useMutation({
    mutationFn: assignTeamMemberToEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-event-detail', eventId],
      });
      setAssignOpen(false);
      setSelectedMemberId('');
      notify({
        tone: 'success',
        title: 'Membre assigné',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Assignation impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const removeAssignmentMutation = useMutation({
    mutationFn: removeTeamMemberFromEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['admin-event-detail', eventId],
      });
      notify({ tone: 'info', title: 'Assignation retirée' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Retrait impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  if (isLoading) return <LoadingState rows={5} />;

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error ? error.message : 'Événement introuvable.'
        }
        onRetry={() => void refetch()}
      />
    );
  }

  const { event, client, assignments, albums, payments, financialSummary, history } =
    data;
  const statusMeta = EVENT_STATUS_META[event.status];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-6 sm:flex-row sm:items-end">
        <div>
          <Link
            to={ROUTES.ADMIN_EVENTS}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-gray hover:text-obsidian"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour aux événements
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              {event.title}
            </h1>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-stone-gray">
            {event.event_type} · {formatDateFr(event.event_date)}
            {event.start_time ? ` à ${event.start_time.slice(0, 5)}` : ''} ·{' '}
            {event.venue}
            {client && (
              <>
                {' · '}
                {canClients ? (
                  <Link
                    to={routeBuilders.adminClientDetail(client.id)}
                    className="font-medium text-champagne-deep underline"
                  >
                    {client.couple_title}
                  </Link>
                ) : (
                  client.couple_title
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {client?.phone && (
            <a
              href={buildWhatsAppUrl(
                client.phone,
                `Bonjour ${client.couple_title}, c’est Studio Photostar concernant votre événement « ${event.title} » prévu le ${formatDateFr(event.event_date)}.`,
              )}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#25D366]/50 bg-[#25D366]/10 px-3 py-1.5 text-xs font-semibold text-obsidian transition-colors hover:bg-[#25D366]/20"
            >
              <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" />
              WhatsApp
            </a>
          )}
          {canPayments && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<FileText className="h-4 w-4" />}
              onClick={() => setContractOpen(true)}
            >
              Contrat
            </Button>
          )}
          {canWrite && (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                Modifier l’événement
              </Button>
              <Button
                variant="champagne"
                size="sm"
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => setAssignOpen(true)}
              >
                Assigner un membre
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Résumé financier (Owner/Admin/Manager) */}
      {canPayments && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Prix convenu figé"
            value={formatPriceDZD(financialSummary.agreed_price)}
            icon={<CalendarDays className="h-4 w-4" />}
          />
          <StatCard
            label="Total encaissé"
            value={formatPriceDZD(financialSummary.total_paid)}
            icon={<CreditCard className="h-4 w-4" />}
            accent="success"
          />
          <StatCard
            label="Solde restant"
            value={formatPriceDZD(financialSummary.remaining_balance)}
            icon={<CreditCard className="h-4 w-4" />}
            accent={
              financialSummary.remaining_balance > 0 ? 'warning' : 'success'
            }
          />
        </div>
      )}

      {/* Équipe assignée & Albums */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Équipe Assignée</CardTitle>
            <CardDescription>
              Collaborateurs autorisés à accéder aux médias de cet événement
            </CardDescription>
          </CardHeader>
          <CardContent>
            {assignments.length === 0 ? (
              <EmptyState
                title="Aucun intervenant assigné"
                description="Assignez des photographes ou monteurs pour leur donner accès à cet événement."
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {assignments.map((assign) => (
                  <li
                    key={assign.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-obsidian">
                        {assign.profile?.full_name ||
                          assign.profile?.email ||
                          'Membre'}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {assign.assignment_role}
                        {assign.member?.role
                          ? ` (${STUDIO_ROLE_LABELS[assign.member.role]})`
                          : ''}
                      </p>
                    </div>
                    {canWrite && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Retirer ce membre"
                        onClick={() => removeAssignmentMutation.mutate(assign.id)}
                      >
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="inline-flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-champagne-deep" />
                Albums de l’événement
              </CardTitle>
              <CardDescription>
                Gestion complète et upload R2 disponibles en Phase 6
              </CardDescription>
            </div>
            <Link to={ROUTES.ADMIN_ALBUMS}>
              <Button variant="outline" size="sm">
                Ouvrir Albums
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {albums.length === 0 ? (
              <EmptyState
                title="Aucun album"
                description="Créez des albums pour ce reportage depuis la section Albums."
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {albums.map((album) => {
                  const meta = ALBUM_STATUS_META[album.status];
                  return (
                    <li
                      key={album.id}
                      className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                    >
                      <span className="text-sm font-medium text-obsidian">
                        {album.title}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {event.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes de l’événement</CardTitle>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap text-obsidian/85">
            {event.notes}
          </CardContent>
        </Card>
      )}

      {/* Paiements de l'événement & Historique */}
      {canPayments && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Historique des Paiements</CardTitle>
              <CardDescription>
                Règlements associés à ce contrat
              </CardDescription>
            </div>
            {canPaymentsWrite && (
              <Link to={ROUTES.ADMIN_PAYMENTS}>
                <Button variant="champagne" size="sm">
                  Enregistrer un paiement
                </Button>
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="text-sm text-stone-gray">
                Aucun règlement enregistré pour cet événement.
              </p>
            ) : (
              <ul className="divide-y divide-border-light text-sm">
                {payments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-obsidian">
                        {formatPriceDZD(pay.amount)} ·{' '}
                        {PAYMENT_METHOD_LABELS[pay.method]}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {formatDateFr(pay.payment_date)}
                        {pay.reference ? ` · Réf : ${pay.reference}` : ''}
                      </p>
                    </div>
                    <Badge tone={PAYMENT_STATUS_META[pay.status].tone}>
                      {PAYMENT_STATUS_META[pay.status].label}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historique &amp; Traçabilité</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border-light text-xs">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between py-2"
                >
                  <span className="font-medium text-obsidian">{item.action}</span>
                  <span className="text-stone-gray">
                    {new Date(item.created_at).toLocaleString('fr-FR')}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Modal édition événement */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Modifier l’événement"
      >
        <form
          onSubmit={editForm.handleSubmit((vals) => updateMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-ev-title">Titre *</Label>
              <Input
                id="edit-ev-title"
                className="mt-1.5"
                {...editForm.register('title')}
              />
              <FieldError message={editForm.formState.errors.title?.message} />
            </div>

            <div>
              <Label htmlFor="edit-ev-status">Statut</Label>
              <Select
                id="edit-ev-status"
                className="mt-1.5"
                {...editForm.register('status')}
              >
                <option value="planned">Planifié</option>
                <option value="in_progress">En cours</option>
                <option value="editing">En montage</option>
                <option value="published">Publié</option>
                <option value="completed">Terminé</option>
                <option value="cancelled">Annulé</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="edit-ev-date">Date *</Label>
              <Input
                id="edit-ev-date"
                type="date"
                className="mt-1.5"
                {...editForm.register('event_date')}
              />
              <FieldError message={editForm.formState.errors.event_date?.message} />
            </div>
            <div>
              <Label htmlFor="edit-ev-time">Heure</Label>
              <Input
                id="edit-ev-time"
                type="time"
                className="mt-1.5"
                {...editForm.register('start_time')}
              />
              <FieldError message={editForm.formState.errors.start_time?.message} />
            </div>
            <div>
              <Label htmlFor="edit-ev-price">Prix convenu (DA) *</Label>
              <Input
                id="edit-ev-price"
                type="number"
                min="0"
                step="500"
                className="mt-1.5"
                {...editForm.register('agreed_price')}
              />
              <FieldError message={editForm.formState.errors.agreed_price?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="edit-ev-venue">Lieu *</Label>
            <Input
              id="edit-ev-venue"
              className="mt-1.5"
              {...editForm.register('venue')}
            />
            <FieldError message={editForm.formState.errors.venue?.message} />
          </div>

          <div>
            <Label htmlFor="edit-ev-notes">Notes</Label>
            <Textarea
              id="edit-ev-notes"
              className="mt-1.5"
              {...editForm.register('notes')}
            />
            <FieldError message={editForm.formState.errors.notes?.message} />
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={updateMutation.isPending}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal assignation équipe */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assigner un membre à l’événement"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedMemberId) return;
            assignMutation.mutate({
              eventId,
              memberId: selectedMemberId,
              assignmentRole,
              assignedBy: user?.id ?? '',
            });
          }}
        >
          <div>
            <Label htmlFor="assign-member">Collaborateur studio *</Label>
            <Select
              id="assign-member"
              required
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="mt-1.5"
            >
              <option value="">Choisir un membre...</option>
              {(teamMembers ?? [])
                .filter((m) => m.is_active)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.profile?.full_name || m.profile?.email} (
                    {STUDIO_ROLE_LABELS[m.role]})
                  </option>
                ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="assign-role">Rôle sur cet événement *</Label>
            <Input
              id="assign-role"
              required
              value={assignmentRole}
              onChange={(e) => setAssignmentRole(e.target.value)}
              placeholder="Photographe principal, Vidéaste, Monteur..."
              className="mt-1.5"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={assignMutation.isPending}
            >
              Assigner
            </Button>
          </div>
        </form>
      </Modal>
      {/* Modal Contrat de Prestation */}
      {canPayments && (
        <EventContractModal
          open={contractOpen}
          onClose={() => setContractOpen(false)}
          initialData={{
            clientName: client?.couple_title ?? '',
            clientAddress: client?.city ?? event.venue,
            eventNature: event.event_type,
            eventDate: event.event_date,
            timeFrom: event.start_time ? event.start_time.slice(0, 5) : '',
            shootingVenues: event.venue,
            totalAmountDzd: String(financialSummary.agreed_price),
            depositAmountDzd:
              financialSummary.total_paid > 0
                ? String(financialSummary.total_paid)
                : '',
          }}
        />
      )}
    </div>
  );
}

