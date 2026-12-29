import { requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { StudioRole } from '@/types/domain.types';

export type StudioMemberRow = Database['public']['Tables']['studio_members']['Row'];
export type TeamInvitationRow =
  Database['public']['Tables']['team_invitations']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export interface TeamMemberWithProfile extends StudioMemberRow {
  profile: Pick<ProfileRow, 'id' | 'email' | 'full_name' | 'phone' | 'is_active'> | null;
}

export async function fetchAdminTeamMembers(): Promise<TeamMemberWithProfile[]> {
  const supabase = requireSupabaseClient();
  const { data: members, error } = await supabase
    .from('studio_members')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw normalizeServiceError(error, "Impossible de charger l'équipe.");
  }

  const rows = members ?? [];
  const profileIds = rows.map((m) => m.profile_id);
  const profilesRes =
    profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, email, full_name, phone, is_active')
          .in('id', profileIds)
      : { data: [], error: null };

  if (profilesRes.error) {
    throw normalizeServiceError(
      profilesRes.error,
      'Impossible de charger les profils membres.',
    );
  }

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  return rows.map((m) => ({
    ...m,
    profile: profileMap.get(m.profile_id) ?? null,
  }));
}

export async function fetchTeamInvitations(): Promise<TeamInvitationRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('team_invitations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible de charger les invitations d'équipe.",
    );
  }
  return data ?? [];
}

export async function inviteStudioTeamMember(params: {
  email: string;
  role: StudioRole;
  permissions?: string[] | null;
}): Promise<{
  invitationId: string;
  expiresAt: string;
  emailDelivered: boolean;
  emailError?: string | null;
  inviteUrl?: string;
}> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<{
    invitationId: string;
    expiresAt: string;
    emailDelivered: boolean;
    emailError?: string | null;
    inviteUrl?: string;
  }>('invite-team', {
    body: {
      email: params.email.trim().toLowerCase(),
      role: params.role,
      permissions: params.permissions ?? null,
    },
  });

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible d'envoyer l'invitation.",
    );
  }
  if (!data?.invitationId) {
    throw new ServiceError("Réponse invalide lors de l'invitation équipe.");
  }
  return data;
}

export async function revokeTeamInvitation(invitationId: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('team_invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId);

  if (error) {
    throw normalizeServiceError(error, "Impossible de révoquer l'invitation.");
  }
}

export async function updateStudioMember(params: {
  memberId: string;
  profileId?: string;
  fullName?: string;
  phone?: string | null;
  role: StudioRole;
  specialty: string | null;
  permissions?: string[] | null;
  isActive: boolean;
  isSelf?: boolean;
}): Promise<void> {
  const supabase = requireSupabaseClient();

  if (params.profileId && params.fullName !== undefined) {
    const trimmedName = params.fullName.trim();
    if (trimmedName.length < 2) {
      throw new ServiceError('Le nom complet doit contenir au moins 2 caractères.');
    }
    const { data: updatedProfile, error: profileError } = await supabase
      .from('profiles')
      .update({
        full_name: trimmedName,
        phone: params.phone?.trim() || null,
      })
      .eq('id', params.profileId)
      .select('id')
      .maybeSingle();

    if (profileError) {
      throw normalizeServiceError(
        profileError,
        'Impossible de mettre à jour les informations de profil.',
      );
    }
    if (!updatedProfile) {
      throw new ServiceError(
        'Modification du profil refusée ou introuvable (permissions insuffisantes).',
      );
    }
  }

  const updatePayload = params.isSelf
    ? { specialty: params.specialty }
    : {
        role: params.role,
        specialty: params.specialty,
        permissions:
          params.role === 'owner' ? null : (params.permissions ?? null),
        is_active: params.isActive,
      };

  const { error } = await supabase
    .from('studio_members')
    .update(updatePayload)
    .eq('id', params.memberId);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de modifier les permissions de ce membre.',
    );
  }
}

export async function fetchMemberRecentAssignments(memberId: string) {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('event_assignments')
    .select('id, event_id, assignment_role, created_at')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible de consulter l'activité du membre.",
    );
  }

  const assignments = data ?? [];
  const eventIds = assignments.map((a) => a.event_id);
  const eventsRes =
    eventIds.length > 0
      ? await supabase
          .from('events')
          .select('id, title, event_date, status')
          .in('id', eventIds)
      : { data: [], error: null };

  if (eventsRes.error) {
    throw normalizeServiceError(
      eventsRes.error,
      "Impossible de charger les événements associés à ce membre.",
    );
  }

  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e]));
  return assignments.map((a) => ({
    ...a,
    event: eventMap.get(a.event_id) ?? null,
  }));
}

