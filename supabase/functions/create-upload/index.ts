import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import {
  createPresignedR2Url,
  getR2Config,
  signedR2Fetch,
} from '../_shared/r2Signer.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validation.ts';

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

  let body: CreateUploadPayload;
  try {
    body = (await req.json()) as CreateUploadPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  let admin: ReturnType<typeof createSupabaseAdminClient> | null = null;
  let createdMediaId: string | null = null;
  let createdOriginalKey: string | null = null;
  let createdUploadId: string | null = null;
  let r2ConfigRef: ReturnType<typeof getR2Config> | null = null;

  try {
    admin = createSupabaseAdminClient();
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

    const albumId = typeof body.albumId === 'string' ? body.albumId.trim() : '';
    const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
    const filename = typeof body.filename === 'string' ? body.filename.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const fileSize = Number(body.fileSize ?? 0);

    if (
      !isValidUuid(albumId) ||
      !isValidUuid(eventId) ||
      !filename ||
      !Number.isFinite(fileSize) ||
      fileSize <= 0
    ) {
      return jsonResponse({ error: 'Métadonnées de fichier invalides.' }, 400, corsHeaders);
    }

    // M15 : Vérifier aussi events.is_archived
    const { data: album, error: albumErr } = await admin
      .from('albums')
      .select('id, event_id, status, events!inner(id, is_archived)')
      .eq('id', albumId)
      .maybeSingle();

    if (albumErr) throw albumErr;

    const eventMeta = album?.events as { id: string; is_archived: boolean } | null;
    if (
      !album ||
      album.event_id !== eventId ||
      album.status === 'archived' ||
      eventMeta?.is_archived
    ) {
      return jsonResponse({ error: 'Album ou événement introuvable ou archivé.' }, 404, corsHeaders);
    }

    if (!memberHasPermission(member, 'events:read_all')) {
      const { data: assignment, error: assignErr } = await admin
        .from('event_assignments')
        .select('id')
        .eq('event_id', eventId)
        .eq('member_id', member.id)
        .maybeSingle();

      if (assignErr) throw assignErr;

      if (!assignment) {
        return jsonResponse(
          { error: 'Vous n’êtes pas assigné à cet événement.' },
          403,
          corsHeaders,
        );
      }
    }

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

    const width =
      typeof body.width === 'number' && Number.isFinite(body.width) && body.width > 0
        ? Math.round(body.width)
        : null;
    const height =
      typeof body.height === 'number' && Number.isFinite(body.height) && body.height > 0
        ? Math.round(body.height)
        : null;
    const durationSeconds =
      typeof body.durationSeconds === 'number' &&
      Number.isFinite(body.durationSeconds) &&
      body.durationSeconds >= 0
        ? Math.round(body.durationSeconds)
        : null;

    // Calculer sort_order incrémental (M14)
    const { data: lastMedia } = await admin
      .from('media')
      .select('sort_order')
      .eq('album_id', albumId)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextSortOrder = (lastMedia?.sort_order ?? -1) + 1;

    const ext = photoExt ?? videoExt;
    const mediaId = crypto.randomUUID();
    const basePrefix = `events/${eventId}/albums/${albumId}/${mediaId}`;
    const originalKey = `${basePrefix}/original.${ext}`;
    const previewKey = body.hasPreviewBlob ? `${basePrefix}/preview.webp` : null;
    const thumbKey = body.hasThumbnailBlob ? `${basePrefix}/thumb.webp` : null;

    const r2Config = getR2Config();
    r2ConfigRef = r2Config;
    const isMultipart = fileSize > MULTIPART_THRESHOLD;

    const { error: insertError } = await admin.from('media').insert({
      id: mediaId,
      album_id: albumId,
      event_id: eventId,
      media_type: detectedType,
      original_filename: filename.slice(0, 240),
      mime_type: mimeType,
      file_size: Math.round(fileSize),
      width,
      height,
      duration_seconds: durationSeconds,
      storage_provider: 'cloudflare_r2',
      storage_key_original: originalKey,
      storage_key_preview: previewKey,
      storage_key_thumbnail: thumbKey,
      processing_status: 'uploading',
      sort_order: nextSortOrder,
      uploaded_by: actor.id,
    });

    if (insertError) throw insertError;
    createdMediaId = mediaId;
    createdOriginalKey = originalKey;

    // M15 : TTL max R2 (3600s / 1h) pour uploads volumineux
    const expiresSeconds = 3600;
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

    const initRes = await signedR2Fetch({
      config: r2Config,
      method: 'POST',
      objectKey: originalKey,
      queryParams: { uploads: '' },
      contentType: mimeType,
    });

    if (!initRes.ok) {
      const text = await initRes.text();
      throw new Error(`Échec initialisation multipart R2 (${initRes.status}) : ${text}`);
    }

    const xmlText = await initRes.text();
    const uploadIdMatch = xmlText.match(/<UploadId>([^<]+)<\/UploadId>/);
    const uploadId = uploadIdMatch?.[1];
    if (!uploadId) {
      throw new Error('UploadId multipart introuvable dans la réponse R2.');
    }
    createdUploadId = uploadId;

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
    // M15 : Nettoyage DB + multipart R2 en cas d'échec après insertion
    if (createdUploadId && createdOriginalKey && r2ConfigRef) {
      try {
        await signedR2Fetch({
          config: r2ConfigRef,
          method: 'DELETE',
          objectKey: createdOriginalKey,
          queryParams: { uploadId: createdUploadId },
        });
      } catch (abortErr) {
        console.error('Failed to abort multipart after error:', abortErr);
      }
    }
    if (createdMediaId && admin) {
      try {
        await admin.from('media').delete().eq('id', createdMediaId);
      } catch (delErr) {
        console.error('Failed to clean orphan media row:', delErr);
      }
    }
    console.error('create-upload error:', err);
    const message =
      err instanceof Error && err.message.startsWith('Configuration R2')
        ? err.message
        : 'Erreur interne lors de l’initialisation de l’upload.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});
