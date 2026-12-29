import {
  buildCorsHeaders,
  jsonResponse,
  resolveAppOrigin,
} from '../_shared/cors.ts';
import {
  renderStudioEmailHtml,
  sendResendEmail,
} from '../_shared/emailTemplates.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validation.ts';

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

  let body: PublishAlbumPayload;
  try {
    body = (await req.json()) as PublishAlbumPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: member, error: memberErr } = await admin
      .from('studio_members')
      .select('role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (memberErr) throw memberErr;

    if (!memberHasPermission(member, 'albums:publish')) {
      return jsonResponse(
        { error: 'Autorisation insuffisante pour publier ou archiver un album.' },
        403,
        corsHeaders,
      );
    }

    const albumId = typeof body.albumId === 'string' ? body.albumId.trim() : '';
    const nextStatus = body.status ?? 'published';

    if (
      !isValidUuid(albumId) ||
      !['draft', 'published', 'archived'].includes(nextStatus)
    ) {
      return jsonResponse({ error: 'Paramètres invalides.' }, 400, corsHeaders);
    }

    const { data: album, error: albumErr } = await admin
      .from('albums')
      .select('*, events!inner(id, client_id, title, status)')
      .eq('id', albumId)
      .maybeSingle();

    if (albumErr) throw albumErr;

    if (!album) {
      return jsonResponse({ error: 'Album introuvable.' }, 404, corsHeaders);
    }

    if (nextStatus === 'published') {
      const { count, error: countErr } = await admin
        .from('media')
        .select('id', { count: 'exact', head: true })
        .eq('album_id', albumId)
        .eq('processing_status', 'ready')
        .eq('is_archived', false);

      if (countErr) throw countErr;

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
      const { error: eventErr } = await admin
        .from('events')
        .update({ status: 'published' })
        .eq('id', event.id);
      if (eventErr) {
        console.error('Failed to advance event status to published:', eventErr.message);
      }
    }

    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: actor.id,
      action: `album.status_${nextStatus}`,
      entity_type: 'albums',
      entity_id: album.id,
      metadata: { event_id: event.id, title: album.title },
    });
    if (auditErr) {
      console.error('Failed to log album transition:', auditErr.message);
    }

    let notifiedCount = 0;
    let emailsDelivered = 0;

    if (nextStatus === 'published' && body.notifyClient !== false) {
      const { data: clientUsers, error: clientUsersErr } = await admin
        .from('client_users')
        .select('profile_id, profiles!inner(id, email, is_active)')
        .eq('client_id', event.client_id)
        .eq('is_active', true);

      if (clientUsersErr) {
        console.error('Failed to load client_users for notification:', clientUsersErr.message);
      }

      const appOrigin = resolveAppOrigin(req.headers.get('Origin'));

      for (const link of clientUsers ?? []) {
        const p = link.profiles as { id: string; email: string; is_active: boolean };
        if (!p.is_active) continue;

        const { error: notifErr } = await admin.from('notifications').insert({
          recipient_id: p.id,
          type: 'album_published',
          title: `Nouvel album publié : ${album.title}`,
          body: `Votre galerie pour "${event.title}" est désormais disponible dans votre espace privé.`,
          action_url: `/client/albums/${album.id}`,
        });

        if (!notifErr) {
          notifiedCount += 1;
        } else {
          console.error('Failed to insert notification:', notifErr.message);
        }

        if (body.sendEmail) {
          try {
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
          } catch (emailErr) {
            console.error('Failed to send album published email:', emailErr);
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
    console.error('publish-album error:', err);
    return jsonResponse(
      { error: 'Erreur interne du serveur.' },
      500,
      corsHeaders,
    );
  }
});
