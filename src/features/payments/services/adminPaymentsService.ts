import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { PaymentMethod, PaymentStatus } from '@/types/domain.types';

export type PaymentRow = Database['public']['Tables']['payments']['Row'];

export interface EnrichedPaymentRow extends PaymentRow {
  clientName: string;
  eventTitle: string;
}

export async function fetchAdminPayments(params?: {
  status?: PaymentStatus | 'all';
  method?: PaymentMethod | 'all';
}): Promise<EnrichedPaymentRow[]> {
  const supabase = requireSupabaseClient();

  let query = supabase
    .from('payments')
    .select('*')
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params?.method && params.method !== 'all') {
    query = query.eq('method', params.method);
  }

  const { data: payments, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les paiements.');
  }

  const rows = payments ?? [];
  const clientIds = Array.from(new Set(rows.map((p) => p.client_id)));
  const eventIds = Array.from(new Set(rows.map((p) => p.event_id)));

  const [clientsRes, eventsRes] = await Promise.all([
    clientIds.length > 0
      ? supabase.from('clients').select('id, couple_title').in('id', clientIds)
      : Promise.resolve({ data: [], error: null }),
    eventIds.length > 0
      ? supabase.from('events').select('id, title').in('id', eventIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (clientsRes.error) {
    throw normalizeServiceError(
      clientsRes.error,
      'Impossible de charger les noms des clients.',
    );
  }
  if (eventsRes.error) {
    throw normalizeServiceError(
      eventsRes.error,
      'Impossible de charger les titres des événements.',
    );
  }

  const clientMap = new Map(
    (clientsRes.data ?? []).map((c) => [c.id, c.couple_title]),
  );
  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e.title]));

  return rows.map((row) => ({
    ...row,
    clientName: clientMap.get(row.client_id) ?? 'Client',
    eventTitle: eventMap.get(row.event_id) ?? 'Événement',
  }));
}

export async function recordManualPayment(input: {
  client_id: string;
  event_id: string;
  amount: number;
  payment_date: string;
  method: PaymentMethod;
  reference?: string;
  status: 'pending' | 'paid';
  internal_notes?: string;
  recordedBy: string;
}): Promise<PaymentRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('payments')
    .insert({
      client_id: input.client_id,
      event_id: input.event_id,
      amount: input.amount,
      payment_date: input.payment_date,
      method: input.method,
      reference: input.reference?.trim() || null,
      status: input.status,
      internal_notes: input.internal_notes?.trim() || null,
      recorded_by: input.recordedBy,
    })
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible d'enregistrer le paiement manuel.",
    );
  }
  return data;
}

export async function transitionPaymentStatus(params: {
  paymentId: string;
  status: PaymentStatus;
  internalNotes?: string;
}): Promise<void> {
  const supabase = requireSupabaseClient();
  const updatePayload: Database['public']['Tables']['payments']['Update'] = {
    status: params.status,
  };
  if (params.internalNotes !== undefined) {
    updatePayload.internal_notes = params.internalNotes;
  }

  const { error } = await supabase
    .from('payments')
    .update(updatePayload)
    .eq('id', params.paymentId);

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de mettre à jour le statut de cette transaction.',
    );
  }
}

export async function fetchEventFinancialSummary(eventId: string) {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.rpc('get_event_payment_summary', {
    p_event_id: eventId,
  });

  if (error) {
    throw normalizeServiceError(
      error,
      "Impossible de calculer le solde de l'événement.",
    );
  }
  return data?.[0] ?? null;
}

