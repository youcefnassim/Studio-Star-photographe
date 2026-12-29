import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Archive,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FolderKanban,
  MailPlus,
  Send,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Select,
  Textarea,
} from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import {
  clientFormSchema,
  invitePartnerSchema,
  type ClientFormValues,
  type InvitePartnerFormValues,
} from '@/features/clients/schemas/clientSchemas';
import {
  fetchClientDossierDetail,
  revokeClientInvitation,
  sendClientPartnerInvitation,
  setClientArchived,
  toggleClientUserAccess,
  updateAdminClient,
  type SendClientInvitationResult,
} from '@/features/clients/services/adminClientsService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { formatPriceDZD } from '@/utils/format';
import {
  ALBUM_STATUS_META,
  CLIENT_RELATIONSHIP_LABELS,
  EVENT_STATUS_META,
  formatDateFr,
  INVITATION_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';
import { buildWhatsAppUrl } from '@/utils/whatsapp';

export function AdminClientDetailPage() {
  const { clientId = '' } = useParams<{ clientId: string }>();
  const { user, studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasStudioPermission(studioRole, 'clients:write', studioPermissions);
  const [editOpen, setEditOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [latestInvite, setLatestInvite] = useState<
    (SendClientInvitationResult & { email: string; coupleTitle: string }) | null
  >(null);
  const [whatsappManualPhone, setWhatsappManualPhone] = useState('');
  const [copiedInviteUrl, setCopiedInviteUrl] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-client-detail', clientId],
    queryFn: () => fetchClientDossierDetail(clientId),
    enabled: Boolean(clientId),
  });

  const editForm = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
  });

  const inviteForm = useForm<InvitePartnerFormValues>({
    resolver: zodResolver(invitePartnerSchema),
    defaultValues: { email: '', phone: '', relationship: 'partner' },
  });

  useEffect(() => {
    if (data && inviteOpen && !latestInvite) {
      const noMembersYet =
        data.members.length === 0 && data.invitations.length === 0;
      inviteForm.reset({
        email: noMembersYet ? data.client.email : '',
        phone: data.client.phone ?? '',
        relationship: noMembersYet ? 'primary' : 'partner',
      });
    }
  }, [data, inviteOpen, latestInvite, inviteForm]);

  useEffect(() => {
    if (data && editOpen) {
      editForm.reset({
        couple_title: data.client.couple_title,
        primary_contact_name: data.client.primary_contact_name,
        partner_name: data.client.partner_name ?? '',
        email: data.client.email,
        phone: data.client.phone ?? '',
        city: data.client.city ?? '',
        internal_notes: data.internalNotes,
      });
    }
  }, [data, editOpen, editForm]);

  const updateMutation = useMutation({
    mutationFn: (values: ClientFormValues) =>
      updateAdminClient({
        clientId,
        ...values,
        updatedBy: user?.id ?? '',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail', clientId] });
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      setEditOpen(false);
      notify({
        tone: 'success',
        title: 'Dossier mis à jour',
        description: 'Les informations du couple ont été enregistrées.',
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

  const inviteMutation = useMutation({
    mutationFn: (values: InvitePartnerFormValues) =>
      sendClientPartnerInvitation({
        clientId,
        email: values.email,
        phone: values.phone,
        relationship: values.relationship,
      }),
    onSuccess: (res, values) => {
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail', clientId] });
      const coupleTitle = data?.client.couple_title ?? 'Client';
      setLatestInvite({
        ...res,
        email: values.email.trim().toLowerCase(),
        coupleTitle,
      });
      setWhatsappManualPhone(res.targetPhone ?? values.phone ?? '');
      setCopiedInviteUrl(false);

      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
      }

      notify({
        tone: res.emailDelivered ? 'success' : 'info',
        title: res.emailDelivered
          ? 'Invitation envoyée par email + prête sur WhatsApp'
          : 'Lien WhatsApp prêt & invitation enregistrée',
        description: res.emailDelivered
          ? 'L’email a été envoyé. Cliquez sur WhatsApp si la fenêtre ne s’est pas ouverte.'
          : 'Envoyez le lien via WhatsApp ci-dessous (email non délivré : vérifiez Resend).',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Invitation échouée',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const toggleAccessMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      toggleClientUserAccess(id, active),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail', clientId] });
      notify({
        tone: 'success',
        title: 'Accès modifié',
        description: 'Le statut d’accès du partenaire a été mis à jour.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Action impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: revokeClientInvitation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail', clientId] });
      notify({
        tone: 'info',
        title: 'Invitation révoquée',
        description: 'Ce lien d’invitation n’est plus valide.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Révocation impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (archived: boolean) => setClientArchived(clientId, archived),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail', clientId] });
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setArchiveConfirmOpen(false);
      notify({
        tone: 'info',
        title: 'Statut mis à jour',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Action impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  if (isLoading) return <LoadingState rows={5} />;

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error ? error.message : 'Dossier introuvable.'
        }
        onRetry={() => void refetch()}
      />
    );
  }

  const { client, internalNotes, members, invitations, events, albums, payments } =
    data;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-6 sm:flex-row sm:items-end">
        <div>
          <Link
            to={ROUTES.ADMIN_CLIENTS}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-gray hover:text-obsidian"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            Retour aux clients
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              {client.couple_title}
            </h1>
            <Badge tone={client.is_archived ? 'neutral' : 'success'}>
              {client.is_archived ? 'Archivé' : 'Dossier Actif'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-stone-gray">
            {client.primary_contact_name}
            {client.partner_name ? ` & ${client.partner_name}` : ''} ·{' '}
            {client.email}
            {client.phone ? ` · ${client.phone}` : ''}
          </p>
        </div>

        {canWrite && (
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Modifier le dossier
            </Button>
            <Button
              variant="champagne"
              size="sm"
              leftIcon={<MailPlus className="h-4 w-4" />}
              onClick={() => {
                setLatestInvite(null);
                setInviteOpen(true);
              }}
            >
              Inviter un partenaire
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Archive className="h-4 w-4" />}
              onClick={() => setArchiveConfirmOpen(true)}
            >
              {client.is_archived ? 'Restaurer' : 'Archiver'}
            </Button>
          </div>
        )}
      </div>

      {/* Partenaires & Invitations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Comptes Couple Associés</CardTitle>
            <CardDescription>
              Partenaires ayant accès au même dossier privé
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <EmptyState
                title="Aucun compte lié"
                description="Invitez un ou les deux partenaires pour activer leur espace privé."
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-obsidian">
                        {member.profile?.full_name || member.profile?.email || 'Compte'}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {member.profile?.email} ·{' '}
                        {CLIENT_RELATIONSHIP_LABELS[member.relationship]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={member.is_active ? 'success' : 'danger'}>
                        {member.is_active ? 'Actif' : 'Désactivé'}
                      </Badge>
                      {canWrite && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={toggleAccessMutation.isPending}
                          leftIcon={
                            member.is_active ? (
                              <UserX className="h-3.5 w-3.5" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )
                          }
                          onClick={() =>
                            toggleAccessMutation.mutate({
                              id: member.id,
                              active: !member.is_active,
                            })
                          }
                        >
                          {member.is_active ? 'Désactiver' : 'Réactiver'}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invitations Envoyées</CardTitle>
            <CardDescription>
              Liens nominatifs validés côté serveur (validité 7 jours)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invitations.length === 0 ? (
              <EmptyState
                title="Aucune invitation"
                description="Envoyez une invitation sécurisée à l'email de chaque partenaire."
              />
            ) : (
              <ul className="divide-y divide-border-light">
                {invitations.map((inv) => {
                  const meta = INVITATION_STATUS_META[inv.status];
                  return (
                    <li
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-obsidian">
                          {inv.email}
                        </p>
                        <p className="text-xs text-stone-gray">
                          {CLIENT_RELATIONSHIP_LABELS[inv.relationship]} · Expire le{' '}
                          {formatDateFr(inv.expires_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {canWrite && inv.status === 'pending' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={revokeMutation.isPending}
                            leftIcon={<XCircle className="h-3.5 w-3.5 text-danger" />}
                            onClick={() => revokeMutation.mutate(inv.id)}
                          >
                            Révoquer
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Notes internes + Événements + Albums + Paiements */}
      {internalNotes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes internes CRM</CardTitle>
            <CardDescription>
              Visibles uniquement par l’équipe administrative du studio
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap text-obsidian/85">
            {internalNotes}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-champagne-deep" />
              Événements ({events.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <p className="text-xs text-stone-gray">Aucun événement rattaché.</p>
            ) : (
              <ul className="space-y-3">
                {events.map((ev) => (
                  <li key={ev.id} className="rounded-sm border border-border-light p-3">
                    <Link
                      to={routeBuilders.adminEventDetail(ev.id)}
                      className="font-medium text-obsidian hover:text-champagne-deep"
                    >
                      {ev.title}
                    </Link>
                    <div className="mt-1 flex items-center justify-between text-xs text-stone-gray">
                      <span>{formatDateFr(ev.event_date)}</span>
                      <Badge tone={EVENT_STATUS_META[ev.status].tone}>
                        {EVENT_STATUS_META[ev.status].label}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-champagne-deep" />
              Albums ({albums.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {albums.length === 0 ? (
              <p className="text-xs text-stone-gray">Aucun album créé.</p>
            ) : (
              <ul className="space-y-3">
                {albums.map((alb) => (
                  <li
                    key={alb.id}
                    className="flex items-center justify-between rounded-sm border border-border-light p-3"
                  >
                    <span className="text-sm font-medium text-obsidian">
                      {alb.title}
                    </span>
                    <Badge tone={ALBUM_STATUS_META[alb.status].tone}>
                      {ALBUM_STATUS_META[alb.status].label}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-champagne-deep" />
              Paiements ({payments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <p className="text-xs text-stone-gray">Aucun paiement enregistré.</p>
            ) : (
              <ul className="space-y-3">
                {payments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex items-center justify-between rounded-sm border border-border-light p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-obsidian">
                        {formatPriceDZD(pay.amount)}
                      </p>
                      <p className="text-stone-gray">
                        {PAYMENT_METHOD_LABELS[pay.method]} ·{' '}
                        {formatDateFr(pay.payment_date)}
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
      </div>

      {/* Modal modification client */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Modifier le dossier couple"
      >
        <form
          onSubmit={editForm.handleSubmit((vals) => updateMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div>
            <Label htmlFor="edit-couple-title">Nom du dossier *</Label>
            <Input
              id="edit-couple-title"
              className="mt-1.5"
              {...editForm.register('couple_title')}
            />
            <FieldError message={editForm.formState.errors.couple_title?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-primary">Contact principal *</Label>
              <Input
                id="edit-primary"
                className="mt-1.5"
                {...editForm.register('primary_contact_name')}
              />
              <FieldError
                message={editForm.formState.errors.primary_contact_name?.message}
              />
            </div>
            <div>
              <Label htmlFor="edit-partner">Partenaire</Label>
              <Input
                id="edit-partner"
                className="mt-1.5"
                {...editForm.register('partner_name')}
              />
              <FieldError
                message={editForm.formState.errors.partner_name?.message}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="edit-email">Email *</Label>
              <Input
                id="edit-email"
                type="email"
                dir="ltr"
                className="mt-1.5"
                {...editForm.register('email')}
              />
              <FieldError message={editForm.formState.errors.email?.message} />
            </div>
            <div>
              <Label htmlFor="edit-phone">Téléphone</Label>
              <Input
                id="edit-phone"
                type="tel"
                dir="ltr"
                className="mt-1.5"
                {...editForm.register('phone')}
              />
              <FieldError message={editForm.formState.errors.phone?.message} />
            </div>
            <div>
              <Label htmlFor="edit-city">Ville</Label>
              <Input
                id="edit-city"
                className="mt-1.5"
                {...editForm.register('city')}
              />
              <FieldError message={editForm.formState.errors.city?.message} />
            </div>
          </div>

          <div>
            <Label htmlFor="edit-notes">Notes internes CRM</Label>
            <Textarea
              id="edit-notes"
              className="mt-1.5"
              {...editForm.register('internal_notes')}
            />
            <FieldError
              message={editForm.formState.errors.internal_notes?.message}
            />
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

      {/* Modal invitation partenaire (Email + WhatsApp) */}
      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setLatestInvite(null);
        }}
        title="Inviter un client / partenaire (Email + WhatsApp)"
        description="Envoie le lien d'accès privé par Email et prépare l'envoi direct sur WhatsApp."
        size="md"
      >
        {latestInvite ? (
          <div className="space-y-4">
            <div className="rounded-md border border-champagne/45 bg-champagne/10 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-obsidian">
                    Invitation créée pour {latestInvite.email}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-gray">
                    Les deux canaux (Email + WhatsApp) utilisent le lien nominatif sécurisé valable 7 jours.
                  </p>
                </div>
              </div>

              {/* Canal 1 : Email */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border-light bg-white px-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-obsidian">
                    1. Lien sur Email ({latestInvite.email})
                  </p>
                  {!latestInvite.emailDelivered && latestInvite.emailError && (
                    <p className="mt-0.5 text-[11px] text-warning">
                      {latestInvite.emailError}
                    </p>
                  )}
                </div>
                <Badge tone={latestInvite.emailDelivered ? 'success' : 'warning'}>
                  {latestInvite.emailDelivered ? 'Email envoyé' : 'Email non délivré'}
                </Badge>
              </div>

              {/* Canal 2 : WhatsApp */}
              <div className="space-y-2.5 rounded-sm border border-border-light bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-obsidian">
                    2. Lien sur WhatsApp
                  </p>
                  {latestInvite.targetPhone && (
                    <Badge tone="ivory">{latestInvite.targetPhone}</Badge>
                  )}
                </div>

                <div>
                  <Label htmlFor="wa-send-phone" className="text-[11px]">
                    Numéro WhatsApp du client
                  </Label>
                  <Input
                    id="wa-send-phone"
                    type="tel"
                    placeholder="+213 770 352 605"
                    value={whatsappManualPhone}
                    onChange={(e) => setWhatsappManualPhone(e.target.value)}
                    className="mt-1"
                  />
                </div>

                {(() => {
                  const message = [
                    `Bonjour ${latestInvite.coupleTitle} ✨`,
                    `Studio Photostar vous invite à activer votre espace couple privé (photos, vidéos, contrat & paiements).`,
                    ``,
                    `Lien d'activation : ${latestInvite.inviteUrl}`,
                    ``,
                    `(Invitation nominative valable 7 jours pour l'adresse : ${latestInvite.email})`,
                  ].join('\n');
                  const waHref =
                    whatsappManualPhone.replace(/\D/g, '').length >= 8
                      ? buildWhatsAppUrl(whatsappManualPhone, message) || null
                      : null;

                  return waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-sm bg-[#25D366] px-4 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase text-white transition-opacity hover:opacity-90"
                    >
                      <WhatsAppIcon className="h-4 w-4 text-white" />
                      Envoyer le lien sur WhatsApp
                    </a>
                  ) : (
                    <p className="text-xs text-warning">
                      Saisissez un numéro WhatsApp valide (ex. 0770352605) pour générer le bouton d&apos;envoi.
                    </p>
                  );
                })()}
              </div>

              {/* Copier le lien brut */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-stone-gray">
                  Lien d&apos;invitation direct
                </p>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={latestInvite.inviteUrl}
                    className="text-xs font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    leftIcon={
                      copiedInviteUrl ? (
                        <Check className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(latestInvite.inviteUrl);
                        setCopiedInviteUrl(true);
                      } catch {
                        notify({
                          tone: 'error',
                          title: 'Copie impossible',
                          description: 'Copiez le lien manuellement.',
                        });
                      }
                    }}
                  >
                    {copiedInviteUrl ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border-light pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLatestInvite(null)}
              >
                Inviter un autre partenaire
              </Button>
              <Button
                type="button"
                variant="champagne"
                onClick={() => {
                  setInviteOpen(false);
                  setLatestInvite(null);
                }}
              >
                Terminer
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={inviteForm.handleSubmit((vals) =>
              inviteMutation.mutate(vals),
            )}
            className="space-y-4"
            noValidate
          >
            <div>
              <Label htmlFor="invite-partner-email">Email du destinataire *</Label>
              <Input
                id="invite-partner-email"
                type="email"
                placeholder="partenaire@exemple.com"
                className="mt-1.5"
                {...inviteForm.register('email')}
              />
              <FieldError message={inviteForm.formState.errors.email?.message} />
            </div>

            <div>
              <Label htmlFor="invite-partner-phone">
                Numéro WhatsApp (pour le 2e lien)
              </Label>
              <Input
                id="invite-partner-phone"
                type="tel"
                placeholder="+213 770 352 605"
                className="mt-1.5"
                {...inviteForm.register('phone')}
              />
              <FieldError message={inviteForm.formState.errors.phone?.message} />
            </div>

            <div>
              <Label htmlFor="invite-relationship">Lien avec le dossier</Label>
              <Select
                id="invite-relationship"
                className="mt-1.5"
                {...inviteForm.register('relationship')}
              >
                <option value="primary">Contact principal</option>
                <option value="partner">Partenaire / Conjoint(e)</option>
                <option value="family">Famille autorisée</option>
              </Select>
            </div>

            <div className="flex justify-end gap-3 border-t border-border-light pt-4">
              <Button variant="outline" onClick={() => setInviteOpen(false)}>
                Annuler
              </Button>
              <Button
                type="submit"
                variant="champagne"
                isLoading={inviteMutation.isPending}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Envoyer (Email + WhatsApp)
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => archiveMutation.mutate(!client.is_archived)}
        isLoading={archiveMutation.isPending}
        title={
          client.is_archived
            ? 'Restaurer ce dossier client ?'
            : 'Archiver ce dossier client ?'
        }
        description={
          client.is_archived
            ? 'Le dossier redeviendra actif pour les partenaires associés.'
            : "L'archivage masque ce dossier et coupe l'accès couple sans supprimer les données contractuelles."
        }
        confirmLabel={client.is_archived ? 'Restaurer' : 'Archiver'}
        tone={client.is_archived ? 'champagne' : 'danger'}
      />
    </div>
  );
}

