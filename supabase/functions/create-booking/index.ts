import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { createSupabaseAdminClient } from '../_shared/supabaseAdmin.ts';

interface BookingPayload {
  full_name?: string;
  partner_name?: string | null;
  email?: string;
  phone?: string;
  event_type?: string;
  event_date?: string;
  venue?: string;
  package_id?: string | null;
  requested_package_note?: string | null;
  estimated_budget?: number | null;
  message?: string;
  turnstile_token?: string | null;
  honeypot?: string;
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
    const body = (await req.json()) as BookingPayload;

    // 1. Honeypot anti-spam
    if (body.honeypot && body.honeypot.trim().length > 0) {
      return jsonResponse({ error: 'Requête rejetée.' }, 400, corsHeaders);
    }

    // 2. Vérification Cloudflare Turnstile si TURNSTILE_SECRET_KEY est configurée
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
    if (turnstileSecret) {
      if (!body.turnstile_token) {
        return jsonResponse(
          { error: 'Validation anti-spam requise.' },
          400,
          corsHeaders,
        );
      }

      const verifyRes = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: body.turnstile_token,
          }),
        },
      );
      const verifyJson = (await verifyRes.json()) as { success?: boolean };
      if (!verifyJson.success) {
        return jsonResponse(
          { error: 'Échec de la validation anti-spam Turnstile.' },
          400,
          corsHeaders,
        );
      }
    }

    // 3. Validation stricte des champs obligatoires
    const fullName = body.full_name?.trim() ?? '';
    const email = body.email?.trim().toLowerCase() ?? '';
    const phone = body.phone?.trim() ?? '';
    const eventType = body.event_type?.trim() ?? '';
    const eventDate = body.event_date?.trim() ?? '';
    const venue = body.venue?.trim() ?? '';
    const message = body.message?.trim() ?? '';

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (
      fullName.length < 2 ||
      fullName.length > 120 ||
      email.length > 254 ||
      !EMAIL_REGEX.test(email) ||
      phone.length < 8 ||
      phone.length > 40 ||
      eventType.length < 2 ||
      eventType.length > 100 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
      venue.length < 2 ||
      venue.length > 200 ||
      message.length > 2000
    ) {
      return jsonResponse(
        { error: 'Certains champs obligatoires sont invalides ou incomplets.' },
        400,
        corsHeaders,
      );
    }

    const admin = createSupabaseAdminClient();

    // 4. Limitation anti-spam : maximum 3 demandes/email/24h et 10 demandes/IP hachée/24h
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const rawIp =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      null;
    const ipHash = rawIp ? await sha256Hex(rawIp) : null;

    const [{ count: recentCount, error: countError }, ipLimitRes] =
      await Promise.all([
        admin
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .eq('email', email)
          .gte('created_at', sinceIso),
        ipHash
          ? admin
              .from('audit_logs')
              .select('id', { count: 'exact', head: true })
              .eq('action', 'booking.created_public')
              .eq('ip_address', ipHash)
              .gte('created_at', sinceIso)
          : Promise.resolve({ count: 0, error: null }),
      ]);

    if (countError) throw countError;
    if (ipLimitRes.error) throw ipLimitRes.error;

    if ((recentCount ?? 0) >= 3 || (ipLimitRes.count ?? 0) >= 10) {
      return jsonResponse(
        {
          error:
            'Vous avez déjà soumis plusieurs demandes aujourd’hui. Veuillez patienter ou contacter directement le studio.',
        },
        429,
        corsHeaders,
      );
    }

    // 5. Validation optionnelle du package_id
    let validPackageId: string | null = null;
    if (body.package_id) {
      const { data: pkg } = await admin
        .from('packages')
        .select('id')
        .eq('id', body.package_id)
        .eq('is_active', true)
        .maybeSingle();
      validPackageId = pkg?.id ?? null;
    }

    // 6. Insertion avec statut strict `pending` (jamais de compte client automatique)
    const { data: booking, error: insertError } = await admin
      .from('bookings')
      .insert({
        package_id: validPackageId,
        full_name: fullName,
        partner_name: body.partner_name?.trim() || null,
        email,
        phone,
        event_type: eventType,
        event_date: eventDate,
        venue,
        requested_package_note: body.requested_package_note?.trim() || null,
        estimated_budget:
          typeof body.estimated_budget === 'number' && body.estimated_budget >= 0
            ? body.estimated_budget
            : null,
        message: message || null,
        status: 'pending',
      })
      .select('id, status')
      .single();

    if (insertError) throw insertError;

    // Confirmation email de réception de la demande (si Resend configuré)
    const emailResult = await sendResendEmail({
      to: [email],
      subject: 'Studio Photostar — Confirmation de réception de votre demande',
      html: renderStudioEmailHtml({
        heading: 'Votre demande a bien été reçue',
        paragraphs: [
          `Bonjour ${fullName},`,
          `Nous avons bien enregistré votre demande de réservation pour « ${eventType} » le ${eventDate} (${venue}).`,
          'Notre équipe vérifie nos disponibilités et vous recontactera sous 24 à 48 h ouvrées. Aucun compte client n’est créé automatiquement à cette étape.',
        ],
        footerNote: `Référence de votre demande : ${booking.id}`,
      }),
    });

    await admin.from('audit_logs').insert({
      actor_id: null,
      action: 'booking.created_public',
      entity_type: 'bookings',
      entity_id: booking.id,
      ip_address: ipHash,
      metadata: {
        event_type: eventType,
        event_date: eventDate,
        email_delivered: emailResult.delivered,
      },
    });

    return jsonResponse(
      {
        bookingId: booking.id,
        status: 'pending',
        emailDelivered: emailResult.delivered,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: msg }, 500, corsHeaders);
  }
});

