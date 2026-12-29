import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  ServiceError,
} from '@/services/supabaseService';
import type {
  ClientUserRelationship,
  InvitationStatus,
  StudioRole,
} from '@/types/domain.types';

export interface InvitationInspection {
  kind: 'client' | 'team';
  status: InvitationStatus;
  maskedEmail: string;
  targetLabel: string;
  relationship?: ClientUserRelationship;
  studioRole?: StudioRole;
  expiresAt: string;
  hasExistingAccountHint: boolean;
}

export interface AcceptInvitationResult {
  accepted: boolean;
  kind: 'client' | 'team';
  redirectTo: string;
  requiresSignIn: boolean;
}

export async function inspectInvitationToken(
  token: string,
): Promise<InvitationInspection> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    throw new ServiceError(
      'Le service d’invitations nécessite une configuration Supabase active (Phases 3–4).',
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const { data, error } = await supabase.functions.invoke<InvitationInspection>(
    'accept-invitation',
    {
      body: {
        action: 'inspect',
        token,
      },
    },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible de vérifier cette invitation. Le lien est peut-être invalide ou expiré.",
    );
  }

  if (!data) {
    throw new ServiceError('Invitation introuvable ou expirée.');
  }

  return data;
}

export async function acceptInvitationAsAuthenticatedUser(
  token: string,
): Promise<AcceptInvitationResult> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    throw new ServiceError(
      'Supabase doit être configuré pour accepter une invitation.',
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const { data, error } = await supabase.functions.invoke<AcceptInvitationResult>(
    'accept-invitation',
    {
      body: {
        action: 'accept_authenticated',
        token,
      },
    },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible de valider votre invitation avec ce compte.",
    );
  }

  if (!data?.accepted) {
    throw new ServiceError("L'invitation n'a pas pu être acceptée.");
  }

  return data;
}

export async function registerAndAcceptInvitation(params: {
  token: string;
  fullName: string;
  phone?: string;
  password: string;
}): Promise<AcceptInvitationResult> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    throw new ServiceError(
      'Supabase doit être configuré pour activer votre accès.',
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const { data, error } = await supabase.functions.invoke<AcceptInvitationResult>(
    'accept-invitation',
    {
      body: {
        action: 'activate_and_accept',
        token: params.token,
        full_name: params.fullName,
        phone: params.phone || null,
        password: params.password,
      },
    },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible de créer votre accès à partir de cette invitation.",
    );
  }

  if (!data?.accepted) {
    throw new ServiceError("L'activation de l'invitation a échoué.");
  }

  return data;
}

