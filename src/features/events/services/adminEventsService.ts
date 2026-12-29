import { hasStudioPermission } from '@/lib/permissions/roles';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { EventStatus, StudioRole } from '@/types/domain.types';

export type EventRow = Database['public']['Tables']['events']['Row'];
export type ClientRow = Database['public']['Tables']['clients']['Row'];
export type AlbumRow = Database['public']['Tables']['albums']['Row'];
export type PaymentRow = Database['public']['Tables']['payments']['Row'];
export type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];
export type StudioMemberRow = Database['public']['Tables']['studio_members']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type EventAssignmentRow =
  Database['public']['Tables']['event_assignments']['Row'];

export interface EventWithClient extends EventRow {
  clientName: string;
}

export interface EventAssignmentWithMember extends EventAssignmentRow {
  member: StudioMemberRow | null;
  profile: Pick<ProfileRow, 'id' | 'full_name' | 'email'> | null;
}

export interface EventDetailData {
  event: EventRow;
  client: ClientRow | null;
  assignments: EventAssignmentWithMember[];
  albums: AlbumRow[];
  payments: PaymentRow[];
  financialSummary: {
    agreed_price: number;
    total_paid: number;
    remaining_balance: number;
  };
  history: AuditLogRow[];
}

export async function fetchAdminEvents(params?: {
  status?: EventStatus | 'all';
  search?: string;
}): Promise<EventWithClient[]> {
  const supabase = requireSupabaseClient();

  let query = supabase
    .from('events')
    .select('*')
    .eq('is_archived', false)
    .order('event_date', { ascending: true });

  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  const { data: events, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les événements.');
  }

  const rows = events ?? [];
  const clientIds = Array.from(new Set(rows.map((r) => r.client_id)));
  const clientsRes =
    clientIds.length > 0
      ? await supabase
          .from('clients')
          .select('id, couple_title')
          .in('id', clientIds)
      : { data: [], error: null };

  if (clientsRes.error) {
    throw normalizeServiceError(clientsRes.error, 'Impossible de charger les clients.');
  }

  const clientMap = new Map(
    (clientsRes.data ?? []).map((c) => [c.id, c.couple_title]),
  );

  const enriched: EventWithClient[] = rows.map((row) => ({
    ...row,
    clientName: clientMap.get(row.client_id) ?? 'Client',
  }));

  const q = params?.search?.trim().toLowerCase();
  if (!q) return enriched;

  return enriched.filter(
    (ev) =>
      ev.title.toLowerCase().includes(q) ||
      ev.clientName.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.event_type.toLowerCase().includes(q),
  );
}

export async function createAdminEvent(input: {
  client_id: string;
  package_id?: string;
  title: string;
  event_type: string;
  event_date: string;
  start_time?: string;
  venue: string;
  agreed_price: number;
  status: EventStatus;
  notes?: string;
}): Promise<EventRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('events')
    .insert({
      client_id: input.client_id,
      package_id: input.package_id?.trim() || null,
      title: input.title.trim(),
      event_type: input.event_type.trim(),
      event_date: input.event_date,
      start_time: input.start_time?.trim() || null,
      venue: input.venue.trim(),
      agreed_price: input.agreed_price,
      status: input.status,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, "Impossible de créer l'événement.");
  }
  return data;
}

export async function updateAdminEvent(input: {
  eventId: string;
  client_id: string;
  package_id?: string;
  title: string;
  event_type: string;
  event_date: string;
  start_time?: string;
  venue: string;
  agreed_price: number;
  status: EventStatus;
  notes?: string;
}): Promise<EventRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('events')
    .update({
      title: input.title.trim(),
      event_type: input.event_type.trim(),
      event_date: input.event_date,
      start_time: input.start_time?.trim() || null,
      venue: input.venue.trim(),
      agreed_price: input.agreed_price,
      status: input.status,
      notes: input.notes?.trim() || null,
    })
    .eq('id', input.eventId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, "Impossible de modifier l'événement.");
  }
  return data;
}

export async function fetchEventDetail(
  eventId: string,
  role: StudioRole | null,
  customPermissions?: readonly string[] | null,
): Promise<EventDetailData> {
  const supabase = requireSupabaseClient();

  const canPayments = hasStudioPermission(role, 'payments:read', customPermissions);
  const canAudit = hasStudioPermission(role, 'audit_logs:read', customPermissions);

  const [eventRes, assignmentsRes, albumsRes, paymentsRes, summaryRes, auditRes] =
    await Promise.all([
      supabase.from('events').select('*').eq('id', eventId).single(),
      supabase
        .from('event_assignments')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: true }),
      supabase
        .from('albums')
        .select('*')
        .eq('event_id', eventId)
        .order('sort_order', { ascending: true }),
      canPayments
        ? supabase
            .from('payments')
            .select('*')
            .eq('event_id', eventId)
            .order('payment_date', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      canPayments
        ? supabase.rpc('get_event_payment_summary', { p_event_id: eventId })
        : Promise.resolve({ data: null, error: null }),
      canAudit
        ? supabase
            .from('audit_logs')
            .select('*')
            .eq('entity_id', eventId)
            .order('created_at', { ascending: false })
            .limit(15)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (eventRes.error) {
    throw normalizeServiceError(eventRes.error, 'Événement introuvable.');
  }
  if (assignmentsRes.error) {
    throw normalizeServiceError(assignmentsRes.error, 'Impossible de charger les assignations.');
  }
  if (albumsRes.error) {
    throw normalizeServiceError(albumsRes.error, 'Impossible de charger les albums.');
  }
  if (paymentsRes.error) {
    throw normalizeServiceError(paymentsRes.error, 'Impossible de charger les paiements.');
  }
  if (summaryRes.error) {
    throw normalizeServiceError(summaryRes.error, 'Impossible de charger le résumé financier.');
  }
  if (auditRes.error) {
    throw normalizeServiceError(auditRes.error, "Impossible de charger l'historique.");
  }

  const event = eventRes.data;

  const clientRes = await supabase
    .from('clients')
    .select('*')
    .eq('id', event.client_id)
    .maybeSingle();

  if (clientRes.error) {
    throw normalizeServiceError(clientRes.error, 'Impossible de charger le dossier client.');
  }

  const assignments = assignmentsRes.data ?? [];
  const memberIds = assignments.map((a) => a.member_id);

  const membersRes =
    memberIds.length > 0
      ? await supabase.from('studio_members').select('*').in('id', memberIds)
      : { data: [], error: null };

  if (membersRes.error) {
    throw normalizeServiceError(membersRes.error, "Impossible de charger l'équipe assignée.");
  }

  const memberList = membersRes.data ?? [];
  const profileIds = memberList.map((m) => m.profile_id);
  const profilesRes =
    profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', profileIds)
      : { data: [], error: null };

  if (profilesRes.error) {
    throw normalizeServiceError(profilesRes.error, 'Impossible de charger les profils assignés.');
  }

  const memberMap = new Map(memberList.map((m) => [m.id, m]));
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const enrichedAssignments: EventAssignmentWithMember[] = assignments.map(
    (a) => {
      const m = memberMap.get(a.member_id) ?? null;
      return {
        ...a,
        member: m,
        profile: m ? (profileMap.get(m.profile_id) ?? null) : null,
      };
    },
  );

  const summaryRow = summaryRes.data?.[0];

  return {
    event,
    client: clientRes.data ?? null,
    assignments: enrichedAssignments,
    albums: albumsRes.data ?? [],
    payments: paymentsRes.data ?? [],
    financialSummary: canPayments
      ? summaryRow
        ? {
            agreed_price: Number(summaryRow.agreed_price),
            total_paid: Number(summaryRow.total_paid),
            remaining_balance: Number(summaryRow.remaining_balance),
          }
        : {
            agreed_price: Number(event.agreed_price),
            total_paid: 0,
            remaining_balance: Number(event.agreed_price),
          }
      : {
          agreed_price: 0,
          total_paid: 0,
          remaining_balance: 0,
        },
    history: auditRes.data ?? [],
  };
}

export async function assignTeamMemberToEvent(params: {
  eventId: string;
  memberId: string;
  assignmentRole: string;
  assignedBy: string;
}): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.from('event_assignments').insert({
    event_id: params.eventId,
    member_id: params.memberId,
    assignment_role: params.assignmentRole.trim(),
    assigned_by: params.assignedBy,
  });

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible d'assigner ce collaborateur à l'événement.",
    );
  }
}

export async function removeTeamMemberFromEvent(
  assignmentId: string,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase
    .from('event_assignments')
    .delete()
    .eq('id', assignmentId);

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible de retirer ce collaborateur de l'événement.",
    );
  }
}

