import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import { getR2Config, signedR2Fetch } from '../_shared/r2Signer.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validation.ts';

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

  let body: CompleteUploadPayload;
  try {
    body = (await req.json()) as CompleteUploadPayload;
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
      .select('id, role, is_active, permissions')
      .eq('profile_id', actor.id)
      .eq('is_active', true)
      .maybeSingle();

    if (memberErr) throw memberErr;

    if (!member || !memberHasPermission(member, 'media:upload')) {
      return jsonResponse({ error: 'Autorisation media:upload requise.' }, 403, corsHeaders);
    }

    const action = body.action ?? 'complete';
    const mediaId = typeof body.mediaId === 'string' ? body.mediaId.trim() : '';
    if (!isValidUuid(mediaId)) {
      return jsonResponse({ error: 'mediaId UUID invalide.' }, 400, corsHeaders);
    }

    const { data: media, error: mediaErr } = await admin
      .from('media')
      .select('*')
      .eq('id', mediaId)
      .maybeSingle();

    if (mediaErr) throw mediaErr;

    if (!media) {
      return jsonResponse({ error: 'Média introuvable.' }, 404, corsHeaders);
    }

    if (!memberHasPermission(member, 'events:read_all')) {
      const { data: assignment, error: assignErr } = await admin
        .from('event_assignments')
        .select('id')
        .eq('event_id', media.event_id)
        .eq('member_id', member.id)
        .maybeSingle();

      if (assignErr) throw assignErr;

      if (!assignment) {
        return jsonResponse(
          { error: 'Autorisation insuffisante sur cet événement.' },
          403,
          corsHeaders,
        );
      }
    }

    const r2Config = getR2Config();

    // E14 : Annulation — nettoyer aussi preview & thumbnail et multipart
    if (action === 'abort') {
      const deleteTasks: Promise<Response>[] = [];
      if (body.uploadId) {
        deleteTasks.push(
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: media.storage_key_original,
            queryParams: { uploadId: body.uploadId },
          }),
        );
      } else {
        deleteTasks.push(
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: media.storage_key_original,
          }),
        );
      }
      if (media.storage_key_preview) {
        deleteTasks.push(
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: media.storage_key_preview,
          }),
        );
      }
      if (media.storage_key_thumbnail) {
        deleteTasks.push(
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: media.storage_key_thumbnail,
          }),
        );
      }
      const results = await Promise.allSettled(deleteTasks);
      for (const r of results) {
        if (r.status === 'fulfilled' && !r.value.ok && r.value.status !== 404) {
          console.error('R2 abort cleanup HTTP', r.value.status);
        }
      }

      const { error: abortDbErr } = await admin
        .from('media')
        .update({ processing_status: 'failed', is_archived: true })
        .eq('id', media.id);
      if (abortDbErr) throw abortDbErr;

      return jsonResponse({ aborted: true, mediaId: media.id }, 200, corsHeaders);
    }

    // E14 : Suppression définitive strictement réservée à owner / admin
    if (action === 'delete') {
      if (member.role !== 'owner' && member.role !== 'admin') {
        return jsonResponse(
          { error: 'Seuls les rôles owner et admin peuvent supprimer définitivement un média R2.' },
          403,
          corsHeaders,
        );
      }

      const keysToDelete = [
        media.storage_key_original,
        media.storage_key_preview,
        media.storage_key_thumbnail,
      ].filter((k): k is string => Boolean(k));

      const deleteResponses = await Promise.all(
        keysToDelete.map((key) =>
          signedR2Fetch({
            config: r2Config,
            method: 'DELETE',
            objectKey: key,
          }),
        ),
      );

      for (const res of deleteResponses) {
        if (!res.ok && res.status !== 404) {
          const text = await res.text();
          throw new Error(`Échec suppression R2 (HTTP ${res.status}) : ${text}`);
        }
      }

      const { error: coverErr } = await admin
        .from('albums')
        .update({ cover_media_id: null })
        .eq('cover_media_id', media.id);
      if (coverErr) throw coverErr;

      const { error: delErr } = await admin
        .from('media')
        .delete()
        .eq('id', media.id);
      if (delErr) throw delErr;

      const { error: auditErr } = await admin.from('audit_logs').insert({
        actor_id: actor.id,
        action: 'media.deleted_r2',
        entity_type: 'media',
        entity_id: media.id,
        metadata: { album_id: media.album_id, filename: media.original_filename },
      });
      if (auditErr) {
        console.error('Failed to log media.deleted_r2:', auditErr.message);
      }

      return jsonResponse({ deleted: true, mediaId: media.id }, 200, corsHeaders);
    }

    // E14 : Rejeter uploadId fourni avec parts vide/manquant
    if (body.uploadId) {
      if (!Array.isArray(body.parts) || body.parts.length === 0) {
        return jsonResponse(
          { error: 'Liste des parties multipart requise pour finaliser l’upload.' },
          400,
          corsHeaders,
        );
      }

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
            throw new Error('ETag multipart manquant ou invalide (vérifiez ExposeHeaders: ETag sur CORS R2).');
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
    console.error('complete-upload error:', err);
    const message =
      err instanceof Error &&
      (err.message.startsWith('ETag') ||
        err.message.startsWith('Numéro de partie') ||
        err.message.startsWith('Configuration R2'))
        ? err.message
        : 'Erreur interne lors de la finalisation du média.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});
