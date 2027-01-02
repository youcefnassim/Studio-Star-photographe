import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sha256Hex } from '../_shared/crypto.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { createSupabaseAdminClient } from '../_shared/supabaseAdmin.ts';
import {
  isValidEmail,
  isValidPhone,
  isValidUuid,
  normalizeAlgerianWhatsAppNumber,
} from '../_shared/validation.ts';

interface OrderItemInput {
  product_id?: unknown;
  quantity?: unknown;
}

interface ShopOrderPayload {
  customer_name?: unknown;
  customer_phone?: unknown;
  customer_email?: unknown;
  wilaya?: unknown;
  commune?: unknown;
  address?: unknown;
  delivery_method?: unknown;
  notes?: unknown;
  items?: unknown;
  turnstile_token?: unknown;
  honeypot?: unknown;
}

interface OrderSnapshotItem {
  product_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  image_url: string | null;
}

interface AtomicOrderResult {
  order_id: string;
  order_code: string;
  total_amount: number;
  items: OrderSnapshotItem[];
  status: string;
  created_at: string;
}

const VALID_DELIVERY_METHODS = new Set(['delivery', 'pickup']);

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let body: ShopOrderPayload;
  try {
    body = (await req.json()) as ShopOrderPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    // 1. Honeypot anti-spam
    const honeypot = typeof body.honeypot === 'string' ? body.honeypot.trim() : '';
    if (honeypot.length > 0) {
      return jsonResponse({ error: 'Requête rejetée.' }, 400, corsHeaders);
    }

    // 1b. Vérification Cloudflare Turnstile si TURNSTILE_SECRET_KEY est configurée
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

    // 2. Validation stricte des champs client
    const customerName =
      typeof body.customer_name === 'string' ? body.customer_name.trim() : '';
    const customerPhone =
      typeof body.customer_phone === 'string' ? body.customer_phone.trim() : '';
    const customerEmail =
      typeof body.customer_email === 'string' && body.customer_email.trim()
        ? body.customer_email.trim().toLowerCase()
        : null;
    const wilaya = typeof body.wilaya === 'string' ? body.wilaya.trim() : '';
    const commune = typeof body.commune === 'string' ? body.commune.trim() : '';
    const address =
      typeof body.address === 'string' && body.address.trim()
        ? body.address.trim()
        : null;
    const deliveryMethod =
      typeof body.delivery_method === 'string'
        ? body.delivery_method.trim()
        : 'delivery';
    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim()
        : null;

    if (
      customerName.length < 2 ||
      customerName.length > 120 ||
      !isValidPhone(customerPhone) ||
      (customerEmail && !isValidEmail(customerEmail)) ||
      wilaya.length < 2 ||
      wilaya.length > 100 ||
      commune.length < 2 ||
      commune.length > 100 ||
      (address && address.length > 300) ||
      !VALID_DELIVERY_METHODS.has(deliveryMethod) ||
      (notes && notes.length > 1000)
    ) {
      return jsonResponse(
        { error: 'Veuillez vérifier vos coordonnées et l’adresse de livraison.' },
        400,
        corsHeaders,
      );
    }

    // 3. Validation stricte des articles (prix/total JAMAIS lus du client)
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return jsonResponse({ error: 'Votre panier est vide.' }, 400, corsHeaders);
    }
    if (body.items.length > 20) {
      return jsonResponse(
        { error: 'Maximum 20 articles différents par commande.' },
        400,
        corsHeaders,
      );
    }

    const seenIds = new Set<string>();
    const cleanItems: Array<{ product_id: string; quantity: number }> = [];
    for (const raw of body.items as OrderItemInput[]) {
      const productId =
        typeof raw?.product_id === 'string' ? raw.product_id.trim() : '';
      const quantity = Number(raw?.quantity);
      if (
        !isValidUuid(productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        return jsonResponse(
          { error: 'Article ou quantité invalide dans le panier.' },
          400,
          corsHeaders,
        );
      }
      if (seenIds.has(productId)) {
        return jsonResponse(
          { error: 'Article en double dans la commande.' },
          400,
          corsHeaders,
        );
      }
      seenIds.add(productId);
      cleanItems.push({ product_id: productId, quantity });
    }

    const admin = createSupabaseAdminClient();

    // 4. Limitation anti-abus par IP hachée (8 commandes / 15 min)
    const rawIp =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    const ipHash = rawIp !== 'unknown' ? await sha256Hex(rawIp) : null;

    if (ipHash) {
      const sinceIso = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { count, error: rateErr } = await admin
        .from('audit_logs')
        .select('id', { count: 'exact', head: true })
        .eq('action', 'shop_order.created_public')
        .eq('ip_address', ipHash)
        .gte('created_at', sinceIso);

      if (!rateErr && (count ?? 0) >= 8) {
        return jsonResponse(
          {
            error:
              'Trop de commandes envoyées récemment. Merci de patienter quelques minutes.',
          },
          429,
          corsHeaders,
        );
      }
    }

    // 5. Création atomique + décrémentation de stock + calcul prix serveur
    const { data: orderData, error: rpcError } = await admin.rpc(
      'create_shop_order_atomic',
      {
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_customer_email: customerEmail,
        p_wilaya: wilaya,
        p_commune: commune,
        p_address: address,
        p_delivery_method: deliveryMethod,
        p_notes: notes,
        p_items: cleanItems,
      },
    );

    if (rpcError || !orderData) {
      const msg = rpcError?.message ?? 'Impossible de créer la commande.';
      const isBusinessError =
        msg.includes('Stock insuffisant') ||
        msg.includes('disponible') ||
        msg.includes('panier') ||
        msg.includes('invalide');
      return jsonResponse(
        { error: isBusinessError ? msg : 'Impossible de créer la commande.' },
        isBusinessError ? 400 : 500,
        corsHeaders,
      );
    }

    const order = orderData as AtomicOrderResult;

    // 6. Email optionnel si le client a renseigné une adresse email
    let emailDelivered = false;
    if (customerEmail) {
      try {
        const itemsLines = order.items.map(
          (it) =>
            `${it.quantity}× ${it.name} — ${Number(it.line_total).toLocaleString('fr-DZ')} DA`,
        );
        const emailResult = await sendResendEmail({
          to: [customerEmail],
          subject: `Studio Photostar — Commande ${order.order_code} enregistrée`,
          html: renderStudioEmailHtml({
            heading: `Merci pour votre commande ${order.order_code}`,
            paragraphs: [
              `Bonjour ${customerName},`,
              'Votre commande dans le magasin Studio Photostar a bien été enregistrée. Notre équipe vous contactera rapidement par téléphone pour confirmer la disponibilité et la livraison.',
              ...itemsLines,
              `Total estimé (${deliveryMethod === 'pickup' ? 'Retrait au studio' : 'Paiement à la livraison'}) : ${Number(order.total_amount).toLocaleString('fr-DZ')} DA`,
            ],
            footerNote: `Référence commande : ${order.order_code}`,
          }),
        });
        emailDelivered = emailResult.delivered;
      } catch (emailErr) {
        console.error('create-shop-order email failed:', emailErr);
      }
    }

    // 7. Audit log
    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: null,
      action: 'shop_order.created_public',
      entity_type: 'shop_orders',
      entity_id: order.order_id,
      ip_address: ipHash,
      metadata: {
        order_code: order.order_code,
        total_amount: order.total_amount,
        item_count: order.items.length,
        delivery_method: deliveryMethod,
        email_delivered: emailDelivered,
      },
    });
    if (auditErr) {
      console.error('Failed to log shop_order.created_public:', auditErr.message);
    }

    // 8. Lien WhatsApp pré-rempli selon la configuration Admin du magasin
    const [{ data: shopCfg }, { data: studioCfg }] = await Promise.all([
      admin
        .from('shop_public_config')
        .select('whatsapp_enabled, whatsapp_number')
        .eq('id', true)
        .maybeSingle(),
      admin
        .from('studio_settings')
        .select('contact_phone')
        .eq('id', true)
        .maybeSingle(),
    ]);

    const whatsappEnabled = shopCfg?.whatsapp_enabled ?? true;
    const studioPhone =
      shopCfg?.whatsapp_number?.trim() ||
      studioCfg?.contact_phone?.trim() ||
      Deno.env.get('STUDIO_WHATSAPP_NUMBER')?.trim() ||
      '0771000405';
    const waDigits = whatsappEnabled
      ? normalizeAlgerianWhatsAppNumber(studioPhone)
      : null;
    const whatsappLines = [
      `Bonjour Studio Photostar,`,
      `Je viens de passer la commande *${order.order_code}* sur le magasin :`,
      ...order.items.map(
        (it) =>
          `• ${it.quantity}× ${it.name} (${Number(it.line_total).toLocaleString('fr-DZ')} DA)`,
      ),
      `Total : *${Number(order.total_amount).toLocaleString('fr-DZ')} DA*`,
      `Mode : ${deliveryMethod === 'pickup' ? 'Retrait au studio' : `Livraison (${wilaya} — ${commune})`}`,
      `Client : ${customerName} (${customerPhone})`,
    ];
    const whatsappUrl = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(whatsappLines.join('\n'))}`
      : null;

    return jsonResponse(
      {
        orderId: order.order_id,
        orderCode: order.order_code,
        totalAmount: Number(order.total_amount),
        items: order.items,
        status: order.status,
        whatsappUrl,
        emailDelivered,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    console.error('create-shop-order error:', err);
    return jsonResponse(
      { error: 'Erreur interne lors de la commande.' },
      500,
      corsHeaders,
    );
  }
});

