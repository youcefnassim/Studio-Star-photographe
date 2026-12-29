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
import {
  getEffectivePermissions,
  memberHasPermission,
  sanitizeAssignablePermissions,
} from '../_shared/permissions.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidEmail } from '../_shared/validation.ts';

interface InviteTeamPayload {
  email?: string;
  role?: 'owner' | 'admin' | 'manager' | 'photographer' | 'editor';
  permissions?: string[] | null;
}

const VALID_ROLES = new Set([
  'owner',
  'admin',
  'manager',
  'photographer',
  'editor',
]);

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let body: InviteTeamPayload;
  try {
    body = (await req.json()) as InviteTeamPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: actorMember, error: actorErr } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (actorErr) throw actorErr;

    if (!memberHasPermission(actorMember, 'team:manage')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour inviter un membre.' },
        403,
        corsHeaders,
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const role = body.role;

    if (!isValidEmail(email) || typeof role !== 'string' || !VALID_ROLES.has(role)) {
      return jsonResponse(
        { error: 'Email valide et rôle studio valide requis.' },
        400,
        corsHeaders,
      );
    }

    // C1 : Empêcher d'inviter un email déjà rattaché à l'équipe studio
    const { data: existingProfile, error: profileErr } = await admin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (profileErr) throw profileErr;

    if (existingProfile?.id) {
      const { data: existingMember, error: existingMemberErr } = await admin
        .from('studio_members')
        .select('id, role, is_active')
        .eq('profile_id', existingProfile.id)
        .maybeSingle();

      if (existingMemberErr) throw existingMemberErr;

      if (existingMember?.id) {
        return jsonResponse(
          {
            error:
              'Cet email appartient déjà à un membre de l’équipe studio. Modifiez son rôle depuis la table.',
          },
          409,
          corsHeaders,
        );
      }
    }

    const isOwner = actorMember?.role === 'owner';

    // C2 : Seul un owner peut inviter un owner ou un admin
    if ((role === 'owner' || role === 'admin') && !isOwner) {
      return jsonResponse(
        { error: 'Seul un propriétaire (owner) peut inviter un owner ou un admin.' },
        403,
        corsHeaders,
      );
    }

    const sanitizedPermissions =
      role === 'owner' ? null : sanitizeAssignablePermissions(body.permissions);

    let permissions: string[] | null = sanitizedPermissions;

    if (!isOwner) {
      if (permissions === null) {
        return jsonResponse(
          {
            error:
              'Un gestionnaire non-owner doit préciser explicitement les permissions accordées.',
          },
          400,
          corsHeaders,
        );
      }
      const actorEffective = getEffectivePermissions(actorMember);
      const unauthorized = permissions.filter((perm) => !actorEffective.has(perm));
      if (unauthorized.length > 0) {
        return jsonResponse(
          {
            error: `Escalade interdite : permission(s) non détenue(s) (${unauthorized.join(', ')}).`,
          },
          403,
          corsHeaders,
        );
      }
    }

    // Révoquer d'éventuelles anciennes invitations pending pour le même email
    const { error: revokeErr } = await admin
      .from('team_invitations')
      .update({ status: 'revoked' })
      .eq('email', email)
      .eq('status', 'pending');

    if (revokeErr) {
      console.error('Failed to revoke older team invitations:', revokeErr.message);
    }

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

    const appOrigin = resolveAppOrigin(req.headers.get('Origin'));
    const inviteUrl = `${appOrigin}/invite/${rawToken}`;

    let emailDelivered = false;
    let emailError: string | null = null;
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
      } else {
        emailError = emailResult.error ?? 'Échec envoi email Resend.';
      }
    } else {
      emailError = 'RESEND_API_KEY non configurée.';
    }

    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: 'team_invitation.created',
      entity_type: 'team_invitations',
      entity_id: invitation.id,
      metadata: { role, permissions, email_delivered: emailDelivered },
    });
    if (auditErr) {
      console.error('Failed to log team_invitation.created:', auditErr.message);
    }

    return jsonResponse(
      {
        invitationId: invitation.id,
        expiresAt: invitation.expires_at,
        emailDelivered,
        emailError,
        inviteUrl,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    console.error('invite-team error:', err);
    return jsonResponse(
      { error: 'Erreur interne du serveur.' },
      500,
      corsHeaders,
    );
  }
});
