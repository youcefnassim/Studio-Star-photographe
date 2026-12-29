import {
  buildCorsHeaders,
  jsonResponse,
  resolveAppOrigin,
} from '../_shared/cors.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validation.ts';

interface SendNotificationPayload {
  recipientId?: string;
  type?:
    | 'invitation_received'
    | 'album_published'
    | 'new_photos'
    | 'video_available'
    | 'payment_recorded'
    | 'event_updated';
  title?: string;
  body?: string;
  actionUrl?: string | null;
  sendEmail?: boolean;
}

const ALLOWED_NOTIFICATION_TYPES = new Set([
  'invitation_received',
  'album_published',
  'new_photos',
  'video_available',
  'payment_recorded',
  'event_updated',
]);

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let payload: SendNotificationPayload;
  try {
    payload = (await req.json()) as SendNotificationPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: member, error: memberErr } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (memberErr) throw memberErr;

    if (!memberHasPermission(member, 'clients:write')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour notifier un utilisateur.' },
        403,
        corsHeaders,
      );
    }

    const recipientId =
      typeof payload.recipientId === 'string' ? payload.recipientId.trim() : '';
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    const bodyText = typeof payload.body === 'string' ? payload.body.trim() : '';
    const rawActionUrl =
      typeof payload.actionUrl === 'string' && payload.actionUrl.trim()
        ? payload.actionUrl.trim()
        : null;

    if (rawActionUrl && !/^\/(?![/\\])[^\s]*$/.test(rawActionUrl)) {
      return jsonResponse(
        { error: 'URL d’action invalide.' },
        400,
        corsHeaders,
      );
    }

    if (
      !isValidUuid(recipientId) ||
      typeof payload.type !== 'string' ||
      !ALLOWED_NOTIFICATION_TYPES.has(payload.type) ||
      !title ||
      title.length > 160 ||
      !bodyText ||
      bodyText.length > 2000
    ) {
      return jsonResponse(
        { error: 'Paramètres de notification invalides.' },
        400,
        corsHeaders,
      );
    }

    const { data: recipient, error: recipientErr } = await admin
      .from('profiles')
      .select('id, email, full_name, is_active')
      .eq('id', recipientId)
      .maybeSingle();

    if (recipientErr) throw recipientErr;

    if (!recipient || !recipient.is_active) {
      return jsonResponse(
        { error: 'Destinataire introuvable ou désactivé.' },
        404,
        corsHeaders,
      );
    }

    // Restreindre les non-owner/non-team:manage aux comptes clients uniquement
    if (
      member?.role !== 'owner' &&
      !memberHasPermission(member, 'team:manage')
    ) {
      const { data: targetStaff } = await admin
        .from('studio_members')
        .select('id')
        .eq('profile_id', recipient.id)
        .maybeSingle();
      if (targetStaff?.id) {
        return jsonResponse(
          { error: 'Autorisation insuffisante pour notifier un membre du staff.' },
          403,
          corsHeaders,
        );
      }
    }

    const { data: notification, error: insertError } = await admin
      .from('notifications')
      .insert({
        recipient_id: recipient.id,
        type: payload.type,
        title,
        body: bodyText,
        action_url: rawActionUrl,
      })
      .select('id')
      .single();

    if (insertError) throw insertError;

    let emailDelivered = false;
    let emailError: string | null = null;
    const appOrigin = resolveAppOrigin(req.headers.get('Origin'));
    const actionUrl = rawActionUrl ? `${appOrigin}${rawActionUrl}` : undefined;

    if (payload.sendEmail) {
      const emailResult = await sendResendEmail({
        to: [recipient.email],
        subject: title,
        html: renderStudioEmailHtml({
          heading: title,
          paragraphs: [bodyText],
          ctaLabel: actionUrl ? 'Consulter mon espace' : undefined,
          ctaUrl: actionUrl,
        }),
      });

      if (emailResult.delivered) {
        emailDelivered = true;
      } else {
        emailError = emailResult.error ?? "Échec de l'envoi email Resend.";
      }
    }

    return jsonResponse(
      {
        notificationId: notification.id,
        emailDelivered,
        emailError,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    console.error('send-notification error:', err);
    return jsonResponse(
      { error: 'Erreur interne du serveur.' },
      500,
      corsHeaders,
    );
  }
});
