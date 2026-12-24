import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { BookingStatus } from '@/types/domain.types';

export type BookingRow = Database['public']['Tables']['bookings']['Row'];

export async function fetchAdminBookings(params?: {
  status?: BookingStatus | 'all';
  search?: string;
}): Promise<BookingRow[]> {
  const supabase = requireSupabaseClient();

  let query = supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (params?.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeServiceError(error, 'Impossible de charger les réservations.');
  }

  const rows = data ?? [];
  const q = params?.search?.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter(
    (row) =>
      row.full_name.toLowerCase().includes(q) ||
      (row.partner_name ?? '').toLowerCase().includes(q) ||
      row.email.toLowerCase().includes(q) ||
      row.venue.toLowerCase().includes(q),
  );
}

export async function updateBookingStatusAndNotes(params: {
  bookingId: string;
  status: BookingStatus;
  internalNotes: string | null;
}): Promise<BookingRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('bookings')
    .update({
      status: params.status,
      internal_notes: params.internalNotes,
    })
    .eq('id', params.bookingId)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de mettre à jour la réservation.',
    );
  }
  return data;
}

export async function convertBookingToEventRpc(params: {
  bookingId: string;
  agreedPrice: number;
  eventTitle?: string;
  startTime?: string;
}): Promise<string> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.rpc('convert_booking_to_event', {
    p_booking_id: params.bookingId,
    p_agreed_price: params.agreedPrice,
    p_event_title: params.eventTitle?.trim() || null,
    p_start_time: params.startTime?.trim() || null,
  });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de convertir cette réservation en événement.',
    );
  }
  return data;
}

