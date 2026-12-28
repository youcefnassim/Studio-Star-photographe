import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { maskEmailAddress, sha256Hex } from '../_shared/crypto.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';

interface RequestBody {
  action: 'inspect' | 'accept_authenticated' | 'activate_and_accept';
  token?: string;
  full_name?: string;
  phone?: string | null;
  password?: string;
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
    const body = (await req.json()) as RequestBody;
    const rawToken = body.token?.trim() ?? '';

    if (rawToken.length < 16) {
      return jsonResponse({ error: 'Jeton invalide.' }, 400, corsHeaders);
    }

    const admin = createSupabaseAdminClient();
    const tokenHash = await sha256Hex(rawToken);

    // 1. Rechercher dans client_invitations puis team_invitations
    const { data: clientInv, error: clientInvError } = await admin
      .from('client_invitations')
      .select('*, clients(couple_title)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (clientInvError) {
      throw clientInvError;
    }

    const { data: teamInv, error: teamInvError } = !clientInv
      ? await admin
          .from('team_invitations')
          .select('*')
          .eq('token_hash', tokenHash)
          .maybeSingle()
      : { data: null, error: null };

    if (teamInvError) {
      throw teamInvError;
    }

    if (!clientInv && !teamInv) {
      return jsonResponse(
        { error: 'Invitation introuvable ou expirée.' },
        404,
        corsHeaders,
      );
    }

    const kind = clientInv ? 'client' : 'team';
    const inv = clientInv ?? teamInv;
    const now = Date.now();
    const isExpired = new Date(inv.expires_at).getTime() < now;
    const effectiveStatus =
      inv.status === 'pending' && isExpired ? 'expired' : inv.status;

    if (effectiveStatus === 'expired' && inv.status === 'pending') {
      await admin
        .from(kind === 'client' ? 'client_invitations' : 'team_invitations')
        .update({ status: 'expired' })
        .eq('id', inv.id);
    }

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', inv.email.toLowerCase())
      .maybeSingle();

    // ACTION 1 : INSPECTION PUBLIQUE MASQUÉE
    if (body.action === 'inspect') {
      const targetLabel =
        kind === 'client'
          ? (clientInv?.clients as { couple_title?: string } | null)
              ?.couple_title || 'Dossier Couple Studio Photostar'
          : 'Invitation Équipe Studio Photostar';

      return jsonResponse(
        {
          kind,
          status: effectiveStatus,
          maskedEmail: maskEmailAddress(inv.email),
          targetLabel,
          relationship: kind === 'client' ? inv.relationship : undefined,
          studioRole: kind === 'team' ? inv.role : undefined,
          expiresAt: inv.expires_at,
          hasExistingAccountHint: Boolean(existingProfile?.id),
        },
        200,
        corsHeaders,
      );
    }

    if (effectiveStatus !== 'pending') {
      return jsonResponse(
        { error: `Cette invitation n'est plus active (${effectiveStatus}).` },
        409,
        corsHeaders,
      );
    }

    // ACTION 2 : ACCEPTATION PAR UN UTILISATEUR DÉJÀ AUTHENTIFIÉ
    if (body.action === 'accept_authenticated') {
      const authUser = await getAuthenticatedUser(req, admin);
      if (!authUser || !authUser.email) {
        return jsonResponse(
          { error: 'Authentification requise pour accepter cette invitation.' },
          401,
          corsHeaders,
        );
      }

      if (authUser.email.toLowerCase() !== inv.email.toLowerCase()) {
        return jsonResponse(
          {
            error:
              "L'adresse email du compte connecté ne correspond pas à l'invitation.",
          },
          403,
          corsHeaders,
        );
      }

      await linkUserToInvitation(admin, kind, inv, authUser.id);

      return jsonResponse(
        {
          accepted: true,
          kind,
          redirectTo:
            kind === 'client' ? '/client/dashboard' : '/admin/dashboard',
          requiresSignIn: false,
        },
        200,
        corsHeaders,
      );
    }

    // ACTION 3 : CRÉATION DE COMPTE SUR INVITATION + LIAISON SERVEUR
    if (body.action === 'activate_and_accept') {
      if (existingProfile?.id) {
        return jsonResponse(
          {
            error:
              'Un compte existe déjà pour cet email. Veuillez vous connecter pour accepter.',
          },
          409,
          corsHeaders,
        );
      }

      const fullName = body.full_name?.trim() ?? '';
      const password = body.password ?? '';
      if (
        fullName.length < 2 ||
        fullName.length > 120 ||
        password.length < 10 ||
        password.length > 128
      ) {
        return jsonResponse(
          { error: 'Nom complet (2-120 car.) et mot de passe robuste (10-128 caractères) requis.' },
          400,
          corsHeaders,
        );
      }

      const { data: created, error: createUserError } =
        await admin.auth.admin.createUser({
          email: inv.email.toLowerCase(),
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });

      if (createUserError || !created.user) {
        throw createUserError ?? new Error('Création du compte impossible.');
      }

      const userId = created.user.id;

      await admin.from('profiles').upsert({
        id: userId,
        email: inv.email.toLowerCase(),
        full_name: fullName,
        phone: body.phone?.trim() || null,
        is_active: true,
      });

      await linkUserToInvitation(admin, kind, inv, userId);

      return jsonResponse(
        {
          accepted: true,
          kind,
          redirectTo:
            kind === 'client' ? '/client/dashboard' : '/admin/dashboard',
          requiresSignIn: true,
        },
        200,
        corsHeaders,
      );
    }

    return jsonResponse({ error: 'Action non supportée.' }, 400, corsHeaders);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});

async function linkUserToInvitation(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  kind: 'client' | 'team',
  inv: Record<string, unknown>,
  userId: string,
) {
  if (kind === 'client') {
    const { error: linkError } = await admin.from('client_users').upsert(
      {
        client_id: String(inv.client_id),
        profile_id: userId,
        relationship: String(inv.relationship || 'partner'),
        is_active: true,
      },
      { onConflict: 'client_id,profile_id' },
    );
    if (linkError) throw linkError;
  } else {
    const customPerms = Array.isArray(inv.permissions) ? inv.permissions : null;
    const { error: memberError } = await admin.from('studio_members').upsert(
      {
        profile_id: userId,
        role: String(inv.role),
        permissions: String(inv.role) === 'owner' ? null : customPerms,
        is_active: true,
        invited_by: inv.invited_by ?? null,
      },
      { onConflict: 'profile_id' },
    );
    if (memberError) throw memberError;
  }

  const table = kind === 'client' ? 'client_invitations' : 'team_invitations';
  const { error: updateInvError } = await admin
    .from(table)
    .update({
      status: 'accepted',
      accepted_at: new Date().toISOString(),
      accepted_by: userId,
    })
    .eq('id', inv.id);

  if (updateInvError) throw updateInvError;

  await admin.from('audit_logs').insert({
    actor_id: userId,
    action:
      kind === 'client' ? 'client_invitation.accepted' : 'team_invitation.accepted',
    entity_type: table,
    entity_id: inv.id,
    metadata: { kind },
  });
}

