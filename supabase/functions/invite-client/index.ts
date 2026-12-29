import {
  buildCorsHeaders,
  jsonResponse,
  resolveAppOrigin,
} from '../_shared/cors.ts';
import { generateSecureToken, sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import {
  isValidEmail,
  isValidPhone,
  isValidUuid,
  normalizeAlgerianWhatsAppNumber,
} from '../_shared/validation.ts';

interface InviteClientPayload {
  clientId?: string;
  email?: string;
  phone?: string | null;
  relationship?: 'primary' | 'partner' | 'family';
}

const VALID_RELATIONSHIPS = new Set(['primary', 'partner', 'family']);

function buildWhatsAppInviteUrl(
  rawPhone: string | null | undefined,
  coupleTitle: string,
  email: string,
  inviteUrl: string,
): string | null {
  const normalized = normalizeAlgerianWhatsAppNumber(rawPhone);
  if (!normalized) return null;

  const message = [
    `Bonjour ${coupleTitle} ✨`,
    `Studio Photostar vous invite à activer votre espace couple privé (photos, vidéos, contrat & paiements).`,
    ``,
    `Lien d'activation : ${inviteUrl}`,
    ``,
    `(Invitation nominative valable 7 jours pour l'adresse : ${email})`,
  ].join('\n');

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let body: InviteClientPayload;
  try {
    body = (await req.json()) as InviteClientPayload;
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
        { error: 'Autorisation insuffisante pour inviter un client.' },
        403,
        corsHeaders,
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const clientId = typeof body.clientId === 'string' ? body.clientId.trim() : '';
    const relationship = body.relationship ?? 'partner';
    const rawPhone =
      typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim() : null;

    if (!isValidUuid(clientId) || !isValidEmail(email)) {
      return jsonResponse(
        { error: 'Identifiant client UUID valide et adresse email valide requis.' },
        400,
        corsHeaders,
      );
    }

    if (typeof relationship !== 'string' || !VALID_RELATIONSHIPS.has(relationship)) {
      return jsonResponse(
        { error: 'Lien de parenté invalide.' },
        400,
        corsHeaders,
      );
    }

    if (rawPhone && !isValidPhone(rawPhone)) {
      return jsonResponse(
        { error: 'Numéro WhatsApp invalide.' },
        400,
        corsHeaders,
      );
    }

    const { data: client, error: clientErr } = await admin
      .from('clients')
      .select('id, couple_title, phone, is_archived')
      .eq('id', clientId)
      .maybeSingle();

    if (clientErr) throw clientErr;

    if (!client || client.is_archived) {
      return jsonResponse(
        { error: 'Dossier client introuvable ou archivé.' },
        404,
        corsHeaders,
      );
    }

    const rawToken = generateSecureToken(32);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: invitation, error: insertError } = await admin
      .from('client_invitations')
      .insert({
        client_id: client.id,
        email,
        relationship,
        token_hash: tokenHash,
        status: 'pending',
        invited_by: actor.id,
        expires_at: expiresAt,
      })
      .select('id, expires_at')
      .single();

    if (insertError) throw insertError;

    const appOrigin = resolveAppOrigin(req.headers.get('Origin'));
    const inviteUrl = `${appOrigin}/invite/${rawToken}`;

    const targetPhone = rawPhone || client.phone?.trim() || null;
    const whatsappUrl = buildWhatsAppInviteUrl(
      targetPhone,
      client.couple_title,
      email,
      inviteUrl,
    );

    let emailDelivered = false;
    let emailError: string | null = null;
    if (Deno.env.get('RESEND_API_KEY')?.trim()) {
      const emailResult = await sendResendEmail({
        to: [email],
        subject: `Votre accès privé Studio Photostar — ${client.couple_title}`,
        html: renderStudioEmailHtml({
          heading: `Bienvenue, ${client.couple_title}`,
          paragraphs: [
            `Vous êtes invité(e) à rejoindre votre espace couple privé sur Studio Photostar pour découvrir vos albums et films.`,
            'Pour votre sécurité, ce lien est nominatif et ne peut être utilisé qu’avec cette adresse email.',
          ],
          ctaLabel: 'Activer mon accès privé',
          ctaUrl: inviteUrl,
          footerNote: `Ce lien expire le ${new Date(expiresAt).toLocaleDateString('fr-FR')}.`,
        }),
      });

      if (emailResult.delivered) {
        emailDelivered = true;
      } else {
        emailError = emailResult.error ?? 'Échec envoi email Resend.';
      }
    } else {
      emailError = 'RESEND_API_KEY non configurée.';
    }

    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: 'client_invitation.created',
      entity_type: 'client_invitations',
      entity_id: invitation.id,
      metadata: {
        client_id: client.id,
        relationship,
        email_delivered: emailDelivered,
        has_whatsapp_link: Boolean(whatsappUrl),
      },
    });
    if (auditErr) {
      console.error('Failed to log client_invitation.created:', auditErr.message);
    }

    return jsonResponse(
      {
        invitationId: invitation.id,
        expiresAt: invitation.expires_at,
        emailDelivered,
        emailError,
        inviteUrl,
        whatsappUrl,
        targetPhone,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    console.error('invite-client error:', err);
    return jsonResponse(
      { error: 'Erreur interne lors de l’invitation.' },
      500,
      corsHeaders,
    );
  }
});
