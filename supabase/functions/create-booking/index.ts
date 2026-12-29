import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { createSupabaseAdminClient } from '../_shared/supabaseAdmin.ts';
import {
  isValidEmail,
  isValidIsoDate,
  isValidPhone,
  isValidUuid,
} from '../_shared/validation.ts';

interface BookingPayload {
  full_name?: unknown;
  partner_name?: unknown;
  email?: unknown;
  phone?: unknown;
  event_type?: unknown;
  event_date?: unknown;
  venue?: unknown;
  package_id?: unknown;
  requested_package_note?: unknown;
  estimated_budget?: unknown;
  message?: unknown;
  turnstile_token?: unknown;
  honeypot?: unknown;
}

const MAX_BUDGET_DZD = 50_000_000;

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let body: BookingPayload;
  try {
    body = (await req.json()) as BookingPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    // 1. Honeypot anti-spam
    const honeypot = typeof body.honeypot === 'string' ? body.honeypot.trim() : '';
    if (honeypot.length > 0) {
      return jsonResponse({ error: 'Requête rejetée.' }, 400, corsHeaders);
    }

    // 2. Vérification Cloudflare Turnstile si TURNSTILE_SECRET_KEY est configurée
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')?.trim();
    if (turnstileSecret) {
      const turnstileToken =
        typeof body.turnstile_token === 'string'
          ? body.turnstile_token.trim()
          : '';
      if (!turnstileToken) {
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
            response: turnstileToken,
          }),
        },
      );
      if (!verifyRes.ok) {
        return jsonResponse(
          { error: 'Impossible de vérifier la protection anti-spam.' },
          502,
          corsHeaders,
        );
      }
      const verifyJson = (await verifyRes.json()) as { success?: boolean };
      if (!verifyJson.success) {
        return jsonResponse(
          { error: 'Échec de la validation anti-spam Turnstile.' },
          400,
          corsHeaders,
        );
      }
    }

    // 3. Validation stricte des types, formats et longueurs
    const fullName =
      typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const partnerName =
      typeof body.partner_name === 'string' && body.partner_name.trim()
        ? body.partner_name.trim()
        : null;
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const eventType =
      typeof body.event_type === 'string' ? body.event_type.trim() : '';
    const eventDate =
      typeof body.event_date === 'string' ? body.event_date.trim() : '';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const requestedPackageNote =
      typeof body.requested_package_note === 'string' &&
      body.requested_package_note.trim()
        ? body.requested_package_note.trim()
        : null;
    const message =
      typeof body.message === 'string' ? body.message.trim() : '';

    if (
      fullName.length < 2 ||
      fullName.length > 120 ||
      (partnerName && partnerName.length > 120) ||
      !isValidEmail(email) ||
      !isValidPhone(phone) ||
      eventType.length < 2 ||
      eventType.length > 100 ||
      !isValidIsoDate(eventDate) ||
      venue.length < 2 ||
      venue.length > 200 ||
      (requestedPackageNote && requestedPackageNote.length > 200) ||
      message.length > 2000
    ) {
      return jsonResponse(
        { error: 'Certains champs obligatoires sont invalides ou incomplets.' },
        400,
        corsHeaders,
      );
    }

    // Refuser les dates passées (tolérance J-1 UTC pour éviter tout décalage horaire)
    const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    if (eventDate < yesterdayIso) {
      return jsonResponse(
        { error: 'La date souhaitée ne peut pas être dans le passé.' },
        400,
        corsHeaders,
      );
    }

    let estimatedBudget: number | null = null;
    if (body.estimated_budget !== null && body.estimated_budget !== undefined && body.estimated_budget !== '') {
      const parsedBudget = Number(body.estimated_budget);
      if (
        !Number.isFinite(parsedBudget) ||
        parsedBudget <= 0 ||
        parsedBudget > MAX_BUDGET_DZD
      ) {
        return jsonResponse(
          { error: 'Le budget estimé doit être compris entre 1 et 50 000 000 DZD.' },
          400,
          corsHeaders,
        );
      }
      estimatedBudget = Math.round(parsedBudget);
    }

    const admin = createSupabaseAdminClient();

    // 4. Limitation anti-spam : max 3 demandes/email/24h et 10 demandes/IP hachée/24h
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
    if (body.package_id && isValidUuid(body.package_id)) {
      const { data: pkg } = await admin
        .from('packages')
        .select('id')
        .eq('id', body.package_id.trim())
        .eq('is_active', true)
        .maybeSingle();
      validPackageId = pkg?.id ?? null;
    }

    // 6. Insertion avec statut strict `pending`
    const { data: booking, error: insertError } = await admin
      .from('bookings')
      .insert({
        package_id: validPackageId,
        full_name: fullName,
        partner_name: partnerName,
        email,
        phone,
        event_type: eventType,
        event_date: eventDate,
        venue,
        requested_package_note: requestedPackageNote,
        estimated_budget: estimatedBudget,
        message: message || null,
        status: 'pending',
      })
      .select('id, status')
      .single();

    if (insertError) throw insertError;

    // 7. Confirmation email + audit (un échec email ne bloque jamais la création ni le log IP)
    let emailDelivered = false;
    try {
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
      emailDelivered = emailResult.delivered;
    } catch (emailErr) {
      console.error('create-booking email failed:', emailErr);
    }

    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: null,
      action: 'booking.created_public',
      entity_type: 'bookings',
      entity_id: booking.id,
      ip_address: ipHash,
      metadata: {
        event_type: eventType,
        event_date: eventDate,
        email_delivered: emailDelivered,
      },
    });
    if (auditErr) {
      console.error('create-booking audit insert failed:', auditErr.message);
    }

    return jsonResponse(
      {
        bookingId: booking.id,
        status: 'pending',
        emailDelivered,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    console.error('create-booking error:', err);
    return jsonResponse(
      { error: 'Erreur interne lors de l’envoi de la demande.' },
      500,
      corsHeaders,
    );
  }
});
