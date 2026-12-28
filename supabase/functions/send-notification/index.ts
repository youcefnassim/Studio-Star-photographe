import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { memberHasPermission } from '../_shared/permissions.ts';

interface SendNotificationPayload {
  recipientId: string;
  type:
    | 'invitation_received'
    | 'album_published'
    | 'new_photos'
    | 'video_available'
    | 'payment_recorded'
    | 'event_updated';
  title: string;
  body: string;
  actionUrl?: string | null;
  sendEmail?: boolean;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  try {
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: member } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!memberHasPermission(member, 'clients:write')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour notifier un utilisateur.' },
        403,
        corsHeaders,
      );
    }

const ALLOWED_NOTIFICATION_TYPES = new Set([
  'invitation_received',
  'album_published',
  'new_photos',
  'video_available',
  'payment_recorded',
  'event_updated',
]);

    const payload = (await req.json()) as SendNotificationPayload;
    const rawActionUrl = payload.actionUrl?.trim() || null;
    if (rawActionUrl && !/^\/(?!\/)[^\s]*$/.test(rawActionUrl)) {
      return jsonResponse(
        { error: 'URL d’action invalide.' },
        400,
        corsHeaders,
      );
    }

    if (
      !payload.recipientId ||
      !ALLOWED_NOTIFICATION_TYPES.has(payload.type) ||
      !payload.title?.trim() ||
      payload.title.trim().length > 160 ||
      !payload.body?.trim() ||
      payload.body.trim().length > 2000
    ) {
      return jsonResponse(
        { error: 'Paramètres de notification invalides.' },
        400,
        corsHeaders,
      );
    }

    const { data: recipient } = await admin
      .from('profiles')
      .select('id, email, full_name, is_active')
      .eq('id', payload.recipientId)
      .maybeSingle();

    if (!recipient || !recipient.is_active) {
      return jsonResponse(
        { error: 'Destinataire introuvable ou désactivé.' },
        404,
        corsHeaders,
      );
    }

    const { data: notification, error: insertError } = await admin
      .from('notifications')
      .insert({
        recipient_id: recipient.id,
        type: payload.type,
        title: payload.title.trim(),
        body: payload.body.trim(),
        action_url: payload.actionUrl?.trim() || null,
      })
      .select('id')
      .single();

    if (insertError) throw insertError;

    let emailDelivered = false;
    const appOrigin =
      Deno.env.get('APP_ORIGIN')?.replace(/\/+$/, '') || 'http://localhost:5173';
    const actionUrl =
      payload.actionUrl && payload.actionUrl.startsWith('/')
        ? `${appOrigin}${payload.actionUrl}`
        : undefined;

    if (payload.sendEmail) {
      const emailResult = await sendResendEmail({
        to: [recipient.email],
        subject: payload.title.trim(),
        html: renderStudioEmailHtml({
          heading: payload.title.trim(),
          paragraphs: [payload.body.trim()],
          ctaLabel: actionUrl ? 'Consulter mon espace' : undefined,
          ctaUrl: actionUrl,
        }),
      });

      if (!emailResult.delivered) {
        throw new Error(
          `Notification enregistrée mais échec de l'envoi email : ${emailResult.error}`,
        );
      }

      emailDelivered = true;
    }

    return jsonResponse(
      {
        notificationId: notification.id,
        emailDelivered,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});

