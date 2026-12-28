import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { memberHasPermission } from '../_shared/permissions.ts';

interface PublishAlbumPayload {
  albumId?: string;
  status?: 'draft' | 'published' | 'archived';
  notifyClient?: boolean;
  sendEmail?: boolean;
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
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: member } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!memberHasPermission(member, 'albums:publish')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour publier ou archiver un album.' },
        403,
        corsHeaders,
      );
    }

    const body = (await req.json()) as PublishAlbumPayload;
    const albumId = body.albumId?.trim() ?? '';
    const nextStatus = body.status ?? 'published';

    if (!albumId || !['draft', 'published', 'archived'].includes(nextStatus)) {
      return jsonResponse({ error: 'Paramètres invalides.' }, 400, corsHeaders);
    }

    const { data: album } = await admin
      .from('albums')
      .select('*, events!inner(id, client_id, title, status)')
      .eq('id', albumId)
      .maybeSingle();

    if (!album) {
      return jsonResponse({ error: 'Album introuvable.' }, 404, corsHeaders);
    }

    // Contrôle avant publication : au moins un média prêt non archivé
    if (nextStatus === 'published') {
      const { count } = await admin
        .from('media')
        .select('id', { count: 'exact', head: true })
        .eq('album_id', albumId)
        .eq('processing_status', 'ready')
        .eq('is_archived', false);

      if ((count ?? 0) === 0) {
        return jsonResponse(
          { error: 'Impossible de publier un album vide sans média prêt.' },
          400,
          corsHeaders,
        );
      }
    }

    const publishedAt =
      nextStatus === 'published'
        ? album.published_at || new Date().toISOString()
        : album.published_at;

    const { data: updatedAlbum, error: updateErr } = await admin
      .from('albums')
      .update({
        status: nextStatus,
        published_at: publishedAt,
      })
      .eq('id', albumId)
      .select('*')
      .single();

    if (updateErr) throw updateErr;

    const event = album.events as {
      id: string;
      client_id: string;
      title: string;
      status: string;
    };

    if (
      nextStatus === 'published' &&
      ['planned', 'in_progress', 'editing'].includes(event.status)
    ) {
      await admin
        .from('events')
        .update({ status: 'published' })
        .eq('id', event.id);
    }

    await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: `album.status_${nextStatus}`,
      entity_type: 'albums',
      entity_id: album.id,
      metadata: { event_id: event.id, title: album.title },
    });

    let notifiedCount = 0;
    let emailsDelivered = 0;

    if (nextStatus === 'published' && body.notifyClient !== false) {
      const { data: clientUsers } = await admin
        .from('client_users')
        .select('profile_id, profiles!inner(id, email, is_active)')
        .eq('client_id', event.client_id)
        .eq('is_active', true);

      const appOrigin =
        Deno.env.get('APP_ORIGIN')?.replace(/\/+$/, '') || 'http://localhost:5173';

      for (const link of clientUsers ?? []) {
        const p = link.profiles as { id: string; email: string; is_active: boolean };
        if (!p.is_active) continue;

        await admin.from('notifications').insert({
          recipient_id: p.id,
          type: 'album_published',
          title: `Nouvel album publié : ${album.title}`,
          body: `Votre galerie pour "${event.title}" est désormais disponible dans votre espace privé.`,
          action_url: `/client/albums/${album.id}`,
        });
        notifiedCount += 1;

        if (body.sendEmail) {
          const res = await sendResendEmail({
            to: [p.email],
            subject: `Studio Photostar — Votre album "${album.title}" est en ligne`,
            html: renderStudioEmailHtml({
              heading: album.title,
              paragraphs: [
                `Votre galerie privée pour « ${event.title} » vient d’être publiée.`,
                'Connectez-vous à votre espace couple pour découvrir les photos, vidéos et sélectionner vos favoris.',
              ],
              ctaLabel: 'Ouvrir mon album privé',
              ctaUrl: `${appOrigin}/client/albums/${album.id}`,
            }),
          });
          if (res.delivered) {
            emailsDelivered += 1;
          }
        }
      }
    }

    return jsonResponse(
      {
        album: updatedAlbum,
        notifiedCount,
        emailsDelivered,
      },
      200,
      corsHeaders,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});

