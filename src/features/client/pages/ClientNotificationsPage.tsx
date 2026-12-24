import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  fetchNotificationsList,
  markNotificationAsRead,
} from '@/features/notifications/services/notificationsService';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { formatDateFr } from '@/utils/statusLabels';

export function ClientNotificationsPage() {
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notifQuery = useQuery({
    queryKey: ['client-notifications'],
    queryFn: fetchNotificationsList,
  });

  const readOneMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['client-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['client-dashboard'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const supabase = requireSupabaseClient();
      const unreadIds = (notifQuery.data ?? [])
        .filter((n) => !n.is_read)
        .map((n) => n.id);
      if (unreadIds.length === 0) return;
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .in('id', unreadIds);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['client-unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['client-dashboard'] });
    },
  });

  const rows = notifQuery.data ?? [];
  const filtered = unreadOnly ? rows.filter((n) => !n.is_read) : rows;
  const unreadCount = rows.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Suivi de votre espace
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian sm:text-4xl">
            Notifications
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-obsidian/80">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="accent-champagne"
            />
            Non lues uniquement ({unreadCount})
          </label>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              isLoading={markAllMutation.isPending}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              onClick={() => markAllMutation.mutate()}
            >
              Tout marquer lu
            </Button>
          )}
        </div>
      </div>

      {notifQuery.isLoading && <LoadingState rows={4} />}

      {notifQuery.isError && (
        <ErrorState
          description={
            notifQuery.error instanceof Error
              ? notifQuery.error.message
              : 'Impossible de charger les notifications.'
          }
          onRetry={() => void notifQuery.refetch()}
        />
      )}

      {!notifQuery.isLoading && !notifQuery.isError && filtered.length === 0 && (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="Aucune notification"
          description="Vous serez averti ici dès la publication d'un album, d'une vidéo ou d'un règlement."
        />
      )}

      {!notifQuery.isLoading && !notifQuery.isError && filtered.length > 0 && (
        <ul className="space-y-3">
          {filtered.map((item) => (
            <li
              key={item.id}
              className={`flex flex-col justify-between gap-4 rounded-md border p-5 sm:flex-row sm:items-center ${
                item.is_read
                  ? 'border-border-light bg-white'
                  : 'border-champagne/50 bg-champagne/8'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={item.is_read ? 'neutral' : 'champagne'}>
                    {item.is_read ? 'Lue' : 'Nouvelle'}
                  </Badge>
                  <span className="text-xs text-stone-gray">
                    {formatDateFr(item.created_at)}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-medium text-obsidian">
                  {item.title}
                </h2>
                <p className="mt-1 text-sm text-obsidian/75">{item.body}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {item.action_url && item.action_url.startsWith('/') && (
                  <Link to={item.action_url}>
                    <Button variant="champagne" size="sm">
                      Ouvrir
                    </Button>
                  </Link>
                )}
                {!item.is_read && (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => readOneMutation.mutate(item.id)}
                  >
                    Marquer lu
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

