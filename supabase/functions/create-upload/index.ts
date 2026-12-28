import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  createPresignedR2Url,
  getR2Config,
  signedR2Fetch,
} from '../_shared/r2Signer.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { memberHasPermission } from '../_shared/permissions.ts';

const ALLOWED_PHOTO_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const ALLOWED_VIDEO_MIME: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const MAX_PHOTO_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_BYTES = 5 * 1024 * 1024 * 1024;
const MULTIPART_THRESHOLD = 25 * 1024 * 1024;
const PART_SIZE_BYTES = 10 * 1024 * 1024;

interface CreateUploadPayload {
  albumId?: string;
  eventId?: string;
  filename?: string;
  mimeType?: string;
  fileSize?: number;
  mediaType?: 'photo' | 'video';
  width?: number;
  height?: number;
  durationSeconds?: number;
  hasThumbnailBlob?: boolean;
  hasPreviewBlob?: boolean;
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    const body = (await req.json()) as CreateUploadPayload;
    const albumId = body.albumId?.trim() ?? '';
    const eventId = body.eventId?.trim() ?? '';
    const filename = body.filename?.trim() ?? '';
    const mimeType = body.mimeType?.trim().toLowerCase() ?? '';
    const fileSize = Number(body.fileSize ?? 0);

    if (
      !UUID_REGEX.test(albumId) ||
      !UUID_REGEX.test(eventId) ||
      !filename ||
      !Number.isFinite(fileSize) ||
      fileSize <= 0
    ) {
      return jsonResponse({ error: 'Métadonnées de fichier invalides.' }, 400, corsHeaders);
    }

    // Vérifier la cohérence album <-> événement
    const { data: album } = await admin
      .from('albums')
      .select('id, event_id, status')
      .eq('id', albumId)
      .maybeSingle();

    if (!album || album.event_id !== eventId || album.status === 'archived') {
      return jsonResponse({ error: 'Album introuvable ou archivé.' }, 404, corsHeaders);
    }

    // Si le membre n'a pas events:read_all, vérifier l'assignation à cet événement
    if (!memberHasPermission(member, 'events:read_all')) {
      const { data: assignment } = await admin
        .from('event_assignments')
        .select('id')
        .eq('event_id', eventId)
        .eq('member_id', member.id)
        .maybeSingle();

      if (!assignment) {
        return jsonResponse(
          { error: 'Vous n’êtes pas assigné à cet événement.' },
          403,
          corsHeaders,
        );
      }
    }

    // Validation stricte MIME et taille côté serveur
    const photoExt = ALLOWED_PHOTO_MIME[mimeType];
    const videoExt = ALLOWED_VIDEO_MIME[mimeType];
    if (!photoExt && !videoExt) {
      return jsonResponse(
        { error: `Type MIME non autorisé (${mimeType}).` },
        400,
        corsHeaders,
      );
    }

    const detectedType = photoExt ? 'photo' : 'video';
    const maxBytes = detectedType === 'photo' ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES;
    if (fileSize > maxBytes) {
      return jsonResponse(
        { error: 'Taille de fichier supérieure à la limite autorisée.' },
        400,
        corsHeaders,
      );
    }

    const ext = photoExt ?? videoExt;
    const mediaId = crypto.randomUUID();

    // Clés R2 générées exclusivement côté serveur
    const basePrefix = `events/${eventId}/albums/${albumId}/${mediaId}`;
    const originalKey = `${basePrefix}/original.${ext}`;
    const previewKey = body.hasPreviewBlob ? `${basePrefix}/preview.webp` : null;
    const thumbKey = body.hasThumbnailBlob ? `${basePrefix}/thumb.webp` : null;

    const r2Config = getR2Config();
    const isMultipart = fileSize > MULTIPART_THRESHOLD;

    const { error: insertError } = await admin.from('media').insert({
      id: mediaId,
      album_id: albumId,
      event_id: eventId,
      media_type: detectedType,
      original_filename: filename.slice(0, 240),
      mime_type: mimeType,
      file_size: Math.round(fileSize),
      width: body.width && body.width > 0 ? Math.round(body.width) : null,
      height: body.height && body.height > 0 ? Math.round(body.height) : null,
      duration_seconds:
        body.durationSeconds !== undefined && body.durationSeconds >= 0
          ? Math.round(body.durationSeconds)
          : null,
      storage_provider: 'cloudflare_r2',
      storage_key_original: originalKey,
      storage_key_preview: previewKey,
      storage_key_thumbnail: thumbKey,
      processing_status: 'uploading',
      uploaded_by: actor.id,
    });

    if (insertError) throw insertError;

    const expiresSeconds = 1800; // 30 min pour upload
    const expiresAt = new Date(Date.now() + expiresSeconds * 1000).toISOString();

    const [previewUploadUrl, thumbnailUploadUrl] = await Promise.all([
      previewKey
        ? createPresignedR2Url({
            config: r2Config,
            method: 'PUT',
            objectKey: previewKey,
            expiresInSeconds: expiresSeconds,
            contentType: 'image/webp',
          })
        : Promise.resolve(undefined),
      thumbKey
        ? createPresignedR2Url({
            config: r2Config,
            method: 'PUT',
            objectKey: thumbKey,
            expiresInSeconds: expiresSeconds,
            contentType: 'image/webp',
          })
        : Promise.resolve(undefined),
    ]);

    if (!isMultipart) {
      const originalUploadUrl = await createPresignedR2Url({
        config: r2Config,
        method: 'PUT',
        objectKey: originalKey,
        expiresInSeconds: expiresSeconds,
        contentType: mimeType,
      });

      return jsonResponse(
        {
          mediaId,
          uploadMode: 'single',
          originalUploadUrl,
          previewUploadUrl,
          thumbnailUploadUrl,
          expiresAt,
        },
        201,
        corsHeaders,
      );
    }

    // Mode multipart R2 pour gros fichiers (> 25 Mo)
    const initRes = await signedR2Fetch({
      config: r2Config,
      method: 'POST',
      objectKey: originalKey,
      queryParams: { uploads: '' },
      contentType: mimeType,
    });

    if (!initRes.ok) {
      const text = await initRes.text();
      await admin.from('media').delete().eq('id', mediaId);
      throw new Error(`Échec initialisation multipart R2 (${initRes.status}) : ${text}`);
    }

    const xmlText = await initRes.text();
    const uploadIdMatch = xmlText.match(/<UploadId>([^<]+)<\/UploadId>/);
    const uploadId = uploadIdMatch?.[1];
    if (!uploadId) {
      await admin.from('media').delete().eq('id', mediaId);
      throw new Error('UploadId multipart introuvable dans la réponse R2.');
    }

    const totalParts = Math.ceil(fileSize / PART_SIZE_BYTES);
    const partUrls = await Promise.all(
      Array.from({ length: totalParts }, async (_, idx) => {
        const partNumber = idx + 1;
        const url = await createPresignedR2Url({
          config: r2Config,
          method: 'PUT',
          objectKey: originalKey,
          expiresInSeconds: expiresSeconds,
          queryParams: {
            partNumber: String(partNumber),
            uploadId,
          },
        });
        return { partNumber, url };
      }),
    );

    return jsonResponse(
      {
        mediaId,
        uploadMode: 'multipart',
        uploadId,
        partSizeBytes: PART_SIZE_BYTES,
        partUrls,
        previewUploadUrl,
        thumbnailUploadUrl,
        expiresAt,
      },
      201,
      corsHeaders,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});

