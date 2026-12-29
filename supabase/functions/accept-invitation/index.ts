import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { maskEmailAddress, sha256Hex } from '../_shared/crypto.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import {
  checkLeakedPassword,
  isStrongPassword,
  isValidPhone,
} from '../_shared/validation.ts';

interface RequestBody {
  action?: 'inspect' | 'accept_authenticated' | 'activate_and_accept';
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

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    if (rawToken.length < 16) {
      return jsonResponse({ error: 'Jeton invalide.' }, 400, corsHeaders);
    }

    const admin = createSupabaseAdminClient();
    const tokenHash = await sha256Hex(rawToken);

    const { data: clientInv, error: clientInvError } = await admin
      .from('client_invitations')
      .select('*, clients(couple_title, is_archived)')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (clientInvError) throw clientInvError;

    const { data: teamInv, error: teamInvError } = !clientInv
      ? await admin
          .from('team_invitations')
          .select('*')
          .eq('token_hash', tokenHash)
          .maybeSingle()
      : { data: null, error: null };

    if (teamInvError) throw teamInvError;

    if (!clientInv && !teamInv) {
      return jsonResponse(
        { error: 'Invitation introuvable ou expirée.' },
        404,
        corsHeaders,
      );
    }

    const kind: 'client' | 'team' = clientInv ? 'client' : 'team';
    const inv = (clientInv ?? teamInv) as Record<string, unknown>;
    const invEmail = String(inv.email).toLowerCase();
    const invExpiresAt = String(inv.expires_at);
    const invStatus = String(inv.status);

    if (kind === 'client') {
      const linkedClient = clientInv?.clients as {
        couple_title?: string;
        is_archived?: boolean;
      } | null;
      if (!linkedClient || linkedClient.is_archived) {
        return jsonResponse(
          { error: 'Le dossier client associé est archivé ou introuvable.' },
          409,
          corsHeaders,
        );
      }
    }

    const isExpired = new Date(invExpiresAt).getTime() < Date.now();
    const effectiveStatus =
      invStatus === 'pending' && isExpired ? 'expired' : invStatus;

    if (effectiveStatus === 'expired' && invStatus === 'pending') {
      const { error: expireErr } = await admin
        .from(kind === 'client' ? 'client_invitations' : 'team_invitations')
        .update({ status: 'expired' })
        .eq('id', String(inv.id))
        .eq('status', 'pending');
      if (expireErr) {
        console.error('Failed to mark invitation expired:', expireErr.message);
      }
    }

    const { data: existingProfile, error: profileCheckErr } = await admin
      .from('profiles')
      .select('id, is_active')
      .eq('email', invEmail)
      .maybeSingle();

    if (profileCheckErr) throw profileCheckErr;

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
          maskedEmail: maskEmailAddress(invEmail),
          targetLabel,
          relationship: kind === 'client' ? inv.relationship : undefined,
          studioRole: kind === 'team' ? inv.role : undefined,
          expiresAt: invExpiresAt,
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

    if (body.action === 'accept_authenticated') {
      const authUser = await getAuthenticatedUser(req, admin);
      if (!authUser || !authUser.email) {
        return jsonResponse(
          { error: 'Authentification requise pour accepter cette invitation.' },
          401,
          corsHeaders,
        );
      }

      if (authUser.email.toLowerCase() !== invEmail) {
        return jsonResponse(
          {
            error:
              "L'adresse email du compte connecté ne correspond pas à l'invitation.",
          },
          403,
          corsHeaders,
        );
      }

      const { error: acceptErr } = await admin.rpc('accept_invitation_atomic', {
        p_kind: kind,
        p_invitation_id: String(inv.id),
        p_user_id: authUser.id,
      });

      if (acceptErr) {
        return jsonResponse({ error: acceptErr.message }, 409, corsHeaders);
      }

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

      const fullName =
        typeof body.full_name === 'string' ? body.full_name.trim() : '';
      const rawPhone =
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim()
          : null;

      if (fullName.length < 2 || fullName.length > 120) {
        return jsonResponse(
          { error: 'Nom complet requis (2 à 120 caractères).' },
          400,
          corsHeaders,
        );
      }

      if (!isStrongPassword(body.password)) {
        return jsonResponse(
          {
            error:
              'Mot de passe robuste requis (10 à 128 caractères avec majuscule, minuscule et chiffre).',
          },
          400,
          corsHeaders,
        );
      }

      const hibpResult = await checkLeakedPassword(body.password);
      if (hibpResult.breached) {
        return jsonResponse(
          {
            error:
              'Ce mot de passe apparaît dans une fuite de données connue (HaveIBeenPwned). Veuillez en choisir un autre plus unique.',
          },
          400,
          corsHeaders,
        );
      }

      if (rawPhone && !isValidPhone(rawPhone)) {
        return jsonResponse(
          { error: 'Numéro de téléphone invalide.' },
          400,
          corsHeaders,
        );
      }

      const { data: created, error: createUserError } =
        await admin.auth.admin.createUser({
          email: invEmail,
          password: body.password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });

      if (createUserError || !created.user) {
        return jsonResponse(
          { error: 'Création du compte impossible.' },
          409,
          corsHeaders,
        );
      }

      const userId = created.user.id;

      const { error: profileUpsertErr } = await admin.from('profiles').upsert({
        id: userId,
        email: invEmail,
        full_name: fullName,
        phone: rawPhone,
        is_active: true,
      });

      if (profileUpsertErr) {
        await admin.auth.admin.deleteUser(userId);
        throw profileUpsertErr;
      }

      const { error: acceptErr } = await admin.rpc('accept_invitation_atomic', {
        p_kind: kind,
        p_invitation_id: String(inv.id),
        p_user_id: userId,
      });

      if (acceptErr) {
        await admin.auth.admin.deleteUser(userId);
        return jsonResponse({ error: acceptErr.message }, 409, corsHeaders);
      }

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
    console.error('accept-invitation error:', err);
    return jsonResponse(
      { error: 'Erreur interne du serveur.' },
      500,
      corsHeaders,
    );
  }
});
