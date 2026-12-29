import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  Input,
  Label,
  Textarea,
} from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import {
  fetchNotificationsList,
  markNotificationAsRead,
  sendTargetedNotification,
} from '@/features/notifications/services/notificationsService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { requireSupabaseClient } from '@/lib/supabase/client';
import type { NotificationType } from '@/types/domain.types';

export function AdminNotificationsPage() {
  const { user, studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canNotify = hasStudioPermission(studioRole, 'clients:write', studioPermissions);

  const [composeOpen, setComposeOpen] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine'>('all');
  const [recipientId, setRecipientId] = useState('');
  const [type, setType] = useState<NotificationType>('event_updated');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sendEmail, setSendEmail] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: fetchNotificationsList,
  });

  const profilesQuery = useQuery({
    queryKey: ['admin-notification-recipients'],
    queryFn: async () => {
      const supabase = requireSupabaseClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('is_active', true)
        .order('full_name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    enabled: canNotify && composeOpen,
  });

  const recipientOptions = useMemo<LuxurySelectOption<string>[]>(
    () => [
      { value: '', label: 'Choisir un utilisateur...' },
      ...(profilesQuery.data ?? []).map((p) => ({
        value: p.id,
        label: `${p.full_name} (${p.email})`,
      })),
    ],
    [profilesQuery.data],
  );

  const notificationTypeOptions: LuxurySelectOption<NotificationType>[] = [
    { value: 'event_updated', label: 'Mise à jour d’événement' },
    { value: 'album_published', label: 'Album publié' },
    { value: 'new_photos', label: 'Nouvelles photos disponibles' },
    { value: 'video_available', label: 'Vidéo disponible' },
    { value: 'payment_recorded', label: 'Paiement enregistré' },
  ];

  const recipientMap = useMemo(
    () =>
      new Map(
        (profilesQuery.data ?? []).map((p) => [
          p.id,
          `${p.full_name} (${p.email})`,
        ]),
      ),
    [profilesQuery.data],
  );

  const visibleNotifications = useMemo(() => {
    const list = notificationsQuery.data ?? [];
    if (scopeFilter === 'mine') {
      return list.filter((item) => item.recipient_id === user?.id);
    }
    return list;
  }, [notificationsQuery.data, scopeFilter, user?.id]);

  const readMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const sendMutation = useMutation({
    mutationFn: sendTargetedNotification,
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
      setComposeOpen(false);
      setRecipientId('');
      setType('event_updated');
      setTitle('');
      setBody('');
      setSendEmail(false);
      if (vars.sendEmail && !res.emailDelivered) {
        notify({
          tone: 'info',
          title: 'Notification enregistrée (email non envoyé)',
          description:
            res.emailError ??
            "L'alerte applicative est enregistrée mais l'email n'a pas pu être expédié.",
        });
      } else {
        notify({
          tone: 'success',
          title: 'Notification envoyée',
          description: res.emailDelivered
            ? 'Notification enregistrée et email confirmé.'
            : 'Notification applicative enregistrée.',
        });
      }
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Envoi impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Communication &amp; Alertes
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Notifications
          </h1>
        </div>
        {canNotify && (
          <Button
            variant="champagne"
            size="sm"
            leftIcon={<Send className="h-4 w-4" />}
            onClick={() => setComposeOpen(true)}
          >
            Notifier un utilisateur
          </Button>
        )}
      </div>

      {notificationsQuery.isLoading && <LoadingState rows={4} />}

      {notificationsQuery.isError && (
        <ErrorState
          description={
            notificationsQuery.error instanceof Error
              ? notificationsQuery.error.message
              : 'Impossible de charger les notifications.'
          }
          onRetry={() => void notificationsQuery.refetch()}
        />
      )}

      {!notificationsQuery.isLoading && !notificationsQuery.isError && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={scopeFilter === 'all' ? 'obsidian' : 'outline'}
            onClick={() => setScopeFilter('all')}
          >
            Toutes ({(notificationsQuery.data ?? []).length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={scopeFilter === 'mine' ? 'obsidian' : 'outline'}
            onClick={() => setScopeFilter('mine')}
          >
            Reçues par moi (
            {(notificationsQuery.data ?? []).filter((n) => n.recipient_id === user?.id).length})
          </Button>
        </div>
      )}

      {!notificationsQuery.isLoading &&
        !notificationsQuery.isError &&
        visibleNotifications.length === 0 && (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="Aucune notification"
            description="Les notifications système et alertes envoyées s'afficheront ici."
          />
        )}

      {!notificationsQuery.isLoading &&
        !notificationsQuery.isError &&
        visibleNotifications.length > 0 && (
          <ul className="space-y-3">
            {visibleNotifications.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-border-light bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={item.is_read ? 'neutral' : 'champagne'}>
                      {item.type}
                    </Badge>
                    <span className="text-xs text-stone-gray">
                      {new Date(item.created_at).toLocaleString('fr-FR')}
                    </span>
                    {item.recipient_id !== user?.id && (
                      <span className="text-xs text-champagne-deep">
                        → {recipientMap.get(item.recipient_id) ?? `ID ${item.recipient_id.slice(0, 8)}…`}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-xl font-medium text-obsidian">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-sm text-obsidian/75">{item.body}</p>
                </div>

                {!item.is_read && item.recipient_id === user?.id && (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    disabled={readMutation.isPending}
                    onClick={() => readMutation.mutate(item.id)}
                  >
                    Marquer lu
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Envoyer une notification ciblée"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!recipientId) {
              notify({
                tone: 'error',
                title: 'Destinataire requis',
                description: 'Veuillez sélectionner un utilisateur.',
              });
              return;
            }
            sendMutation.mutate({
              recipientId,
              type,
              title,
              body,
              sendEmail,
            });
          }}
        >
          <div>
            <Label htmlFor="notif-recipient">Destinataire *</Label>
            {profilesQuery.isError ? (
              <p className="mt-1.5 rounded-sm border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger">
                Impossible de charger la liste des utilisateurs.
              </p>
            ) : (
              <LuxurySelect
                id="notif-recipient"
                value={recipientId}
                options={recipientOptions}
                onChange={(val) => setRecipientId(val)}
                className="mt-1.5"
              />
            )}
          </div>

          <div>
            <Label htmlFor="notif-type">Type</Label>
            <LuxurySelect
              id="notif-type"
              value={type}
              options={notificationTypeOptions}
              onChange={(val) => setType(val)}
              className="mt-1.5"
            />
          </div>

          <div>
            <Label htmlFor="notif-title">Titre *</Label>
            <Input
              id="notif-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div>
            <Label htmlFor="notif-body">Message *</Label>
            <Textarea
              id="notif-body"
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="accent-champagne"
            />
            Envoyer également par email (Resend)
          </label>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setComposeOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={sendMutation.isPending}
            >
              Envoyer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

