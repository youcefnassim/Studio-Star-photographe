import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getR2Config, signedR2Fetch } from '../_shared/r2Signer.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { memberHasPermission } from '../_shared/permissions.ts';

interface CompleteUploadPayload {
  action?: 'complete' | 'abort' | 'delete';
  mediaId?: string;
  uploadId?: string;
  parts?: Array<{ partNumber: number; etag: string }>;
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
      .select('id, role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (!member || !memberHasPermission(member, 'media:upload')) {
      return jsonResponse({ error: 'Autorisation media:upload requise.' }, 403, corsHeaders);
    }

    const body = (await req.json()) as CompleteUploadPayload;
    const action = body.action ?? 'complete';
    const mediaId = body.mediaId?.trim() ?? '';
    if (!mediaId) {
      return jsonResponse({ error: 'mediaId requis.' }, 400, corsHeaders);
    }

    const { data: media } = await admin
      .from('media')
      .select('*')
      .eq('id', mediaId)
      .maybeSingle();

    if (!media) {
      return jsonResponse({ error: 'Média introuvable.' }, 404, corsHeaders);
    }

    if (!memberHasPermission(member, 'events:read_all')) {
      const { data: assignment } = await admin
        .from('event_assignments')
        .select('id')
        .eq('event_id', media.event_id)
        .eq('member_id', member.id)
        .maybeSingle();

      if (!assignment) {
        return jsonResponse(
          { error: 'Autorisation insuffisante sur cet événement.' },
          403,
          corsHeaders,
        );
      }
    }

    const r2Config = getR2Config();

    // ANNULATION / NETTOYAGE ORPHELIN
    if (action === 'abort') {
      if (body.uploadId) {
        await signedR2Fetch({
          config: r2Config,
          method: 'DELETE',
          objectKey: media.storage_key_original,
          queryParams: { uploadId: body.uploadId },
        });
      }
      await admin
        .from('media')
        .update({ processing_status: 'failed', is_archived: true })
        .eq('id', media.id);

      return jsonResponse({ aborted: true, mediaId: media.id }, 200, corsHeaders);
    }

    // SUPPRESSION CONTRÔLÉE (owner/admin uniquement)
    if (action === 'delete') {
      if (!memberHasPermission(member, 'events:write')) {
        return jsonResponse(
          { error: 'Autorisation insuffisante pour supprimer définitivement un média R2.' },
          403,
          corsHeaders,
        );
      }

      const keysToDelete = [
        media.storage_key_original,
        media.storage_key_preview,
        media.storage_key_thumbnail,
      ].filter((k): k is string => Boolean(k));

      await Promise.all(
        keysToDelete.map((key) =>
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: key,
          }),
        ),
      );

      await admin.from('albums').update({ cover_media_id: null }).eq('cover_media_id', media.id);
      await admin.from('media').delete().eq('id', media.id);

      await admin.from('audit_logs').insert({
        actor_id: actor.id,
        action: 'media.deleted_r2',
        entity_type: 'media',
        entity_id: media.id,
        metadata: { album_id: media.album_id, filename: media.original_filename },
      });

      return jsonResponse({ deleted: true, mediaId: media.id }, 200, corsHeaders);
    }

    // FINALISATION MULTIPART SI APPLICABLE
    if (body.uploadId && Array.isArray(body.parts) && body.parts.length > 0) {
      const sortedParts = [...body.parts].sort(
        (a, b) => a.partNumber - b.partNumber,
      );
      const xmlParts = sortedParts
        .map((p) => {
          const partNum = Number(p.partNumber);
          if (!Number.isInteger(partNum) || partNum < 1 || partNum > 10000) {
            throw new Error('Numéro de partie multipart invalide.');
          }
          const cleanEtag = String(p.etag ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
          if (!cleanEtag) {
            throw new Error('ETag multipart invalide.');
          }
          return `<Part><PartNumber>${partNum}</PartNumber><ETag>${cleanEtag}</ETag></Part>`;
        })
        .join('');
      const xmlPayload = `<CompleteMultipartUpload>${xmlParts}</CompleteMultipartUpload>`;

      const completeRes = await signedR2Fetch({
        config: r2Config,
        method: 'POST',
        objectKey: media.storage_key_original,
        queryParams: { uploadId: body.uploadId },
        body: xmlPayload,
        contentType: 'application/xml',
      });

      if (!completeRes.ok) {
        const errText = await completeRes.text();
        await admin
          .from('media')
          .update({ processing_status: 'failed' })
          .eq('id', media.id);
        throw new Error(`Échec finalisation multipart R2 : ${errText}`);
      }
    }

    // Vérification HEAD que l'objet original existe bien sur R2 et respecte la taille maximale
    const headRes = await signedR2Fetch({
      config: r2Config,
      method: 'HEAD',
      objectKey: media.storage_key_original,
    });

    if (!headRes.ok) {
      await admin
        .from('media')
        .update({ processing_status: 'failed' })
        .eq('id', media.id);
      return jsonResponse(
        { error: 'Fichier introuvable sur le stockage R2 après transfert.' },
        400,
        corsHeaders,
      );
    }

    const actualBytes = Number(headRes.headers.get('content-length') ?? '0');
    const maxAllowedBytes =
      media.media_type === 'photo' ? 50 * 1024 * 1024 : 5 * 1024 * 1024 * 1024;
    if (Number.isFinite(actualBytes) && actualBytes > maxAllowedBytes) {
      await signedR2Fetch({
        config: r2Config,
        method: 'DELETE',
        objectKey: media.storage_key_original,
      });
      await admin
        .from('media')
        .update({ processing_status: 'failed', is_archived: true })
        .eq('id', media.id);
      return jsonResponse(
        { error: 'Le fichier envoyé dépasse la taille maximale autorisée.' },
        400,
        corsHeaders,
      );
    }

    const { data: updatedMedia, error: updateErr } = await admin
      .from('media')
      .update({ processing_status: 'ready' })
      .eq('id', media.id)
      .select('*')
      .single();

    if (updateErr) throw updateErr;

    return jsonResponse({ media: updatedMedia }, 200, corsHeaders);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});

