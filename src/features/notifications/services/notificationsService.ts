import { requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { NotificationType } from '@/types/domain.types';

export type NotificationRow =
  Database['public']['Tables']['notifications']['Row'];

export async function fetchNotificationsList(): Promise<NotificationRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger les notifications.',
    );
  }
  return data ?? [];
}

export async function markNotificationAsRead(id: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de marquer la notification comme lue.',
    );
  }
}

export async function sendTargetedNotification(params: {
  recipientId: string;
  type: NotificationType;
  title: string;
  body: string;
  actionUrl?: string;
  sendEmail: boolean;
}): Promise<{ notificationId: string; emailDelivered: boolean; emailError?: string | null }> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<{
    notificationId: string;
    emailDelivered: boolean;
    emailError?: string | null;
  }>('send-notification', {
    body: {
      recipientId: params.recipientId,
      type: params.type,
      title: params.title.trim(),
      body: params.body.trim(),
      actionUrl: params.actionUrl?.trim() || null,
      sendEmail: params.sendEmail,
    },
  });

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible d'envoyer la notification.",
    );
  }
  if (!data?.notificationId) {
    throw new ServiceError('Réponse invalide du serveur de notification.');
  }
  return data;
}

