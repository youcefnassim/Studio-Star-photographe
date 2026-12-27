import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { BookingFormValues } from '@/features/bookings/schemas/bookingSchema';
import { normalizeServiceError, ServiceError } from '@/services/supabaseService';

export interface SubmitBookingMeta {
  formLoadedAtMs: number;
  turnstileToken?: string;
}

export async function fetchBookedEventDates(): Promise<Set<string>> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    return new Set();
  }
  const { data, error } = await supabase.rpc('get_booked_event_dates');
  if (error || !data) {
    return new Set();
  }
  return new Set(
    (data as Array<{ event_date: string }>).map((row) => row.event_date),
  );
}

export interface SubmitBookingResult {
  bookingId: string;
  status: 'pending';
}

const MIN_HUMAN_FILL_MS = 2000;

/**
 * Soumet une demande de réservation publique via l'Edge Function `create-booking`.
 * Crée uniquement une demande avec statut `pending` (jamais de compte client automatique).
 */
export async function submitBookingRequest(
  values: BookingFormValues,
  meta: SubmitBookingMeta,
): Promise<SubmitBookingResult> {
  // 1. Contrôle anti-spam honeypot et délai minimum humain
  if (values.website_url && values.website_url.trim().length > 0) {
    throw new ServiceError('Requête rejetée par la protection anti-spam.');
  }

  if (Date.now() - meta.formLoadedAtMs < MIN_HUMAN_FILL_MS) {
    throw new ServiceError(
      'Soumission trop rapide détectée. Veuillez patienter un instant et réessayer.',
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) {
    throw new ServiceError(
      "Le service de réservation en ligne nécessite la connexion Supabase (Phase 4). En attendant, vous pouvez contacter directement le studio par email ou téléphone.",
      'SUPABASE_NOT_CONFIGURED',
    );
  }

  const isUuid =
    Boolean(values.package_id) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      values.package_id ?? '',
    );

  const payload = {
    full_name: values.full_name,
    partner_name: values.partner_name || null,
    email: values.email,
    phone: values.phone,
    event_type: values.event_type,
    event_date: values.event_date,
    venue: values.venue,
    package_id: isUuid ? values.package_id : null,
    requested_package_note:
      !isUuid && values.package_id ? values.package_id : null,
    estimated_budget: values.estimated_budget
      ? Number(values.estimated_budget)
      : null,
    message: values.message,
    turnstile_token: meta.turnstileToken ?? null,
    honeypot: values.website_url ?? '',
  };

  const { data, error } = await supabase.functions.invoke<SubmitBookingResult>(
    'create-booking',
    { body: payload },
  );

  if (error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = (await ctx.json()) as { error?: string };
        if (body?.error) {
          throw new ServiceError(body.error);
        }
      } catch (inner) {
        if (inner instanceof ServiceError) throw inner;
      }
    }
    throw normalizeServiceError(
      error,
      "Impossible d'enregistrer votre demande pour le moment. Veuillez réessayer.",
    );
  }

  if (!data?.bookingId) {
    throw new ServiceError(
      "Réponse inattendue du serveur lors de l'envoi de votre demande.",
    );
  }

  return data;
}

