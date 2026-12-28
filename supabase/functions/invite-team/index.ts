import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { generateSecureToken, sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import {
  memberHasPermission,
  sanitizeAssignablePermissions,
} from '../_shared/permissions.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';

interface InviteTeamPayload {
  email: string;
  role: 'owner' | 'admin' | 'manager' | 'photographer' | 'editor';
  permissions?: string[] | null;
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

    const { data: actorMember } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!memberHasPermission(actorMember, 'team:manage')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour inviter un membre.' },
        403,
        corsHeaders,
      );
    }

    const body = (await req.json()) as InviteTeamPayload;
    const email = body.email?.trim().toLowerCase() ?? '';
    const role = body.role;

    if (
      !email.includes('@') ||
      !['owner', 'admin', 'manager', 'photographer', 'editor'].includes(role)
    ) {
      return jsonResponse(
        { error: 'Email valide et rôle studio valide requis.' },
        400,
        corsHeaders,
      );
    }

    if (role === 'owner' && actorMember?.role !== 'owner') {
      return jsonResponse(
        { error: 'Seul un owner peut inviter un autre owner.' },
        403,
        corsHeaders,
      );
    }

    const permissions =
      role === 'owner' ? null : sanitizeAssignablePermissions(body.permissions);

    const rawToken = generateSecureToken(32);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: invitation, error: insertError } = await admin
      .from('team_invitations')
      .insert({
        email,
        role,
        permissions,
        token_hash: tokenHash,
        status: 'pending',
        invited_by: actor.id,
        expires_at: expiresAt,
      })
      .select('id, expires_at')
      .single();

    if (insertError) throw insertError;

    const configuredOrigins = (Deno.env.get('APP_ORIGIN') ?? '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const appOrigin = configuredOrigins[0] || 'http://localhost:5173';
    const inviteUrl = `${appOrigin}/invite/${rawToken}`;

    let emailDelivered = false;
    if (Deno.env.get('RESEND_API_KEY')?.trim()) {
      const emailResult = await sendResendEmail({
        to: [email],
        subject: 'Invitation Équipe — Studio Photostar',
        html: renderStudioEmailHtml({
          heading: 'Rejoindre l’équipe Studio Photostar',
          paragraphs: [
            `Vous avez été invité(e) à accéder à la console professionnelle avec le rôle : ${role}.`,
            permissions !== null
              ? `Accès limité configuré (${permissions.length} autorisation(s)).`
              : 'Activez votre compte personnel via le bouton ci-dessous.',
          ],
          ctaLabel: 'Accepter l’invitation',
          ctaUrl: inviteUrl,
          footerNote: `Ce lien expire le ${new Date(expiresAt).toLocaleDateString('fr-FR')}.`,
        }),
      });

      if (emailResult.delivered) {
        emailDelivered = true;
      }
    }

    await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: 'team_invitation.created',
      entity_type: 'team_invitations',
      entity_id: invitation.id,
      metadata: { role, permissions, email_delivered: emailDelivered },
    });

    return jsonResponse(
      {
        invitationId: invitation.id,
        expiresAt: invitation.expires_at,
        emailDelivered,
        inviteUrl,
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

