import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { generateSecureToken, sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { memberHasPermission } from '../_shared/permissions.ts';

interface InviteClientPayload {
  clientId: string;
  email: string;
  relationship?: 'primary' | 'partner' | 'family';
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

    // Contrôle strict du rôle studio côté serveur (owner, admin, manager)
    const { data: member } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!memberHasPermission(member, 'clients:write')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour inviter un client.' },
        403,
        corsHeaders,
      );
    }

    const body = (await req.json()) as InviteClientPayload;
    const email = body.email?.trim().toLowerCase();
    const clientId = body.clientId?.trim();
    const relationship = body.relationship ?? 'partner';

    if (!clientId || !email || !email.includes('@')) {
      return jsonResponse(
        { error: 'clientId et adresse email valide requis.' },
        400,
        corsHeaders,
      );
    }

    const { data: client } = await admin
      .from('clients')
      .select('id, couple_title, is_archived')
      .eq('id', clientId)
      .maybeSingle();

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

    const appOrigin =
      Deno.env.get('APP_ORIGIN')?.replace(/\/+$/, '') || 'http://localhost:5173';
    const inviteUrl = `${appOrigin}/invite/${rawToken}`;

    // Envoi email via Resend avec vérification obligatoire de la confirmation API
    let emailDelivered = false;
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

      if (!emailResult.delivered) {
        await admin.from('client_invitations').delete().eq('id', invitation.id);
        throw new Error(`L'envoi email a échoué : ${emailResult.error}`);
      }

      emailDelivered = true;
    }

    await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: 'client_invitation.created',
      entity_type: 'client_invitations',
      entity_id: invitation.id,
      metadata: {
        client_id: client.id,
        relationship,
        email_delivered: emailDelivered,
      },
    });

    return jsonResponse(
      {
        invitationId: invitation.id,
        expiresAt: invitation.expires_at,
        emailDelivered,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne lors de l’invitation.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});
