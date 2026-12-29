import type { ServiceContractData } from '@/features/events/utils/contractDefaults';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';

export type EventContractRow =
  Database['public']['Tables']['event_contracts']['Row'];

export async function fetchEventContract(
  eventId: string,
): Promise<EventContractRow | null> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('event_contracts')
    .select('*')
    .eq('event_id', eventId)
    .maybeSingle();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger le contrat.');
  }
  return data;
}

export async function publishEventContract(params: {
  eventId: string;
  clientId: string;
  contractData: ServiceContractData;
  createdBy?: string | null;
  resetSignature?: boolean;
}): Promise<EventContractRow> {
  const supabase = requireSupabaseClient();
  const payload: Record<string, unknown> = {
    event_id: params.eventId,
    client_id: params.clientId,
    contract_data: params.contractData as unknown as Record<string, unknown>,
    is_sent_to_client: true,
    created_by: params.createdBy ?? null,
    updated_at: new Date().toISOString(),
  };

  if (params.resetSignature) {
    payload.client_signed_name = null;
    payload.client_signed_at = null;
    payload.client_signed_by = null;
  }

  const { data, error } = await supabase
    .from('event_contracts')
    .upsert(payload as never, { onConflict: 'event_id' })
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de publier le contrat au client.',
    );
  }
  return data;
}

export async function signEventContract(params: {
  contractId: string;
  signedName: string;
  signedBy: string;
}): Promise<EventContractRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('event_contracts')
    .update({
      client_signed_name: params.signedName.trim(),
      client_signed_by: params.signedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.contractId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(error, 'Impossible de signer le contrat.');
  }
  return data;
}

