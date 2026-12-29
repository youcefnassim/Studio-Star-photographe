import { requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { ClientUserRelationship } from '@/types/domain.types';

export type ClientRow = Database['public']['Tables']['clients']['Row'];
export type ClientUserRow = Database['public']['Tables']['client_users']['Row'];
export type ClientInvitationRow =
  Database['public']['Tables']['client_invitations']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type EventRow = Database['public']['Tables']['events']['Row'];
export type AlbumRow = Database['public']['Tables']['albums']['Row'];
export type PaymentRow = Database['public']['Tables']['payments']['Row'];

export interface ClientMemberWithProfile extends ClientUserRow {
  profile: Pick<ProfileRow, 'id' | 'email' | 'full_name' | 'phone' | 'is_active'> | null;
}

export interface ClientDossierDetail {
  client: ClientRow;
  internalNotes: string;
  members: ClientMemberWithProfile[];
  invitations: ClientInvitationRow[];
  events: EventRow[];
  albums: AlbumRow[];
  payments: PaymentRow[];
}

export async function fetchAdminClients(params?: {
  search?: string;
  includeArchived?: boolean;
}): Promise<ClientRow[]> {
  const supabase = requireSupabaseClient();
  let query = supabase
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });

  if (!params?.includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les clients.');
  }

  const rows = data ?? [];
  const q = params?.search?.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter(
    (c) =>
      c.couple_title.toLowerCase().includes(q) ||
      c.primary_contact_name.toLowerCase().includes(q) ||
      (c.partner_name ?? '').toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.city ?? '').toLowerCase().includes(q),
  );
}

export async function createAdminClient(input: {
  couple_title: string;
  primary_contact_name: string;
  partner_name?: string;
  email: string;
  phone?: string;
  city?: string;
  internal_notes?: string;
  createdBy: string;
}): Promise<ClientRow> {
  const supabase = requireSupabaseClient();
  const { data: client, error } = await supabase
    .from('clients')
    .insert({
      couple_title: input.couple_title.trim(),
      primary_contact_name: input.primary_contact_name.trim(),
      partner_name: input.partner_name?.trim() || null,
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      city: input.city?.trim() || null,
      created_by: input.createdBy,
    })
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de créer le dossier client.');
  }

  if (input.internal_notes?.trim()) {
    const { error: notesError } = await supabase
      .from('client_internal_notes')
      .upsert({
        client_id: client.id,
        notes: input.internal_notes.trim(),
        updated_by: input.createdBy,
      });
    if (notesError) {
      throw normalizeServiceError(
        notesError,
        'Client créé mais impossible d’enregistrer les notes internes.',
      );
    }
  }

  return client;
}

export async function updateAdminClient(input: {
  clientId: string;
  couple_title: string;
  primary_contact_name: string;
  partner_name?: string;
  email: string;
  phone?: string;
  city?: string;
  internal_notes?: string;
  updatedBy: string;
}): Promise<ClientRow> {
  const supabase = requireSupabaseClient();
  const { data: client, error } = await supabase
    .from('clients')
    .update({
      couple_title: input.couple_title.trim(),
      primary_contact_name: input.primary_contact_name.trim(),
      partner_name: input.partner_name?.trim() || null,
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || null,
      city: input.city?.trim() || null,
    })
    .eq('id', input.clientId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de modifier le client.');
  }

  const { error: notesError } = await supabase
    .from('client_internal_notes')
    .upsert({
      client_id: input.clientId,
      notes: input.internal_notes?.trim() ?? '',
      updated_by: input.updatedBy,
    });

  if (notesError) {
    throw normalizeServiceError(
      notesError,
      'Client modifié mais erreur lors de la sauvegarde des notes.',
    );
  }

  return client;
}

export async function setClientArchived(
  clientId: string,
  isArchived: boolean,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('clients')
    .update({ is_archived: isArchived })
    .eq('id', clientId);

  if (error) {
    throw normalizeServiceError(error, "Impossible d'archiver le dossier.");
  }
}

export async function fetchClientDossierDetail(
  clientId: string,
): Promise<ClientDossierDetail> {
  const supabase = requireSupabaseClient();

  const [
    clientRes,
    notesRes,
    linksRes,
    invitationsRes,
    eventsRes,
    paymentsRes,
  ] = await Promise.all([
    supabase.from('clients').select('*').eq('id', clientId).single(),
    supabase
      .from('client_internal_notes')
      .select('notes')
      .eq('client_id', clientId)
      .maybeSingle(),
    supabase
      .from('client_users')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: true }),
    supabase
      .from('client_invitations')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false }),
    supabase
      .from('events')
      .select('*')
      .eq('client_id', clientId)
      .order('event_date', { ascending: false }),
    supabase
      .from('payments')
      .select('*')
      .eq('client_id', clientId)
      .order('payment_date', { ascending: false }),
  ]);

  if (clientRes.error) {
    throw normalizeServiceError(clientRes.error, 'Dossier client introuvable.');
  }
  if (notesRes.error) {
    throw normalizeServiceError(notesRes.error, 'Impossible de charger les notes internes.');
  }
  if (linksRes.error) {
    throw normalizeServiceError(linksRes.error, 'Impossible de charger les comptes associés.');
  }
  if (invitationsRes.error) {
    throw normalizeServiceError(invitationsRes.error, 'Impossible de charger les invitations.');
  }
  if (eventsRes.error) {
    throw normalizeServiceError(eventsRes.error, 'Impossible de charger les événements.');
  }
  if (paymentsRes.error) {
    throw normalizeServiceError(paymentsRes.error, 'Impossible de charger les paiements.');
  }

  const links = linksRes.data ?? [];
  const profileIds = links.map((l) => l.profile_id);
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
      'Impossible de charger les comptes liés.',
    );
  }

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const events = eventsRes.data ?? [];
  const eventIds = events.map((e) => e.id);

  const albumsRes =
    eventIds.length > 0
      ? await supabase
          .from('albums')
          .select('*')
          .in('event_id', eventIds)
          .order('created_at', { ascending: false })
      : { data: [], error: null };

  if (albumsRes.error) {
    throw normalizeServiceError(
      albumsRes.error,
      'Impossible de charger les albums.',
    );
  }

  return {
    client: clientRes.data,
    internalNotes: notesRes.data?.notes ?? '',
    members: links.map((link) => ({
      ...link,
      profile: profileMap.get(link.profile_id) ?? null,
    })),
    invitations: invitationsRes.data ?? [],
    events,
    albums: albumsRes.data ?? [],
    payments: paymentsRes.data ?? [],
  };
}

export interface SendClientInvitationResult {
  invitationId: string;
  expiresAt: string;
  emailDelivered: boolean;
  emailError: string | null;
  inviteUrl: string;
  whatsappUrl: string | null;
  targetPhone: string | null;
}

export async function sendClientPartnerInvitation(params: {
  clientId: string;
  email: string;
  phone?: string;
  relationship: ClientUserRelationship;
}): Promise<SendClientInvitationResult> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<SendClientInvitationResult>(
    'invite-client',
    {
      body: {
        clientId: params.clientId,
        email: params.email.trim().toLowerCase(),
        phone: params.phone?.trim() || null,
        relationship: params.relationship,
      },
    },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible d'envoyer l'invitation partenaire.",
    );
  }
  if (!data?.invitationId) {
    throw new ServiceError("Réponse invalide lors de l'invitation.");
  }
  return data;
}

export async function revokeClientInvitation(invitationId: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('client_invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId);

  if (error) {
    throw normalizeServiceError(error, "Impossible de révoquer l'invitation.");
  }
}

export async function toggleClientUserAccess(
  clientUserId: string,
  isActive: boolean,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('client_users')
    .update({ is_active: isActive })
    .eq('id', clientUserId);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de modifier cet accès partenaire.',
    );
  }
}

