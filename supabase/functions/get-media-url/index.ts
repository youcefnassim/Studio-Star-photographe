import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { memberHasPermission } from '../_shared/permissions.ts';
import { createPresignedR2Url, getR2Config } from '../_shared/r2Signer.ts';
import {
  createSupabaseAdminClient,
  getAuthenticatedUser,
} from '../_shared/supabaseAdmin.ts';
import { isValidUuid } from '../_shared/validation.ts';

interface GetMediaUrlPayload {
  mediaId?: string;
  mediaIds?: string[];
  variant?: 'thumbnail' | 'preview' | 'original';
  download?: boolean;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req.headers.get('Origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405, corsHeaders);
  }

  let body: GetMediaUrlPayload;
  try {
    body = (await req.json()) as GetMediaUrlPayload;
  } catch {
    return jsonResponse({ error: 'Requête JSON invalide.' }, 400, corsHeaders);
  }

  try {
    const admin = createSupabaseAdminClient();
    const actor = await getAuthenticatedUser(req, admin);
    if (!actor) {
      return jsonResponse({ error: 'Authentification requise.' }, 401, corsHeaders);
    }

    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .select('id, is_active')
      .eq('id', actor.id)
      .maybeSingle();

    if (profileErr) throw profileErr;

    if (!profile || !profile.is_active) {
      return jsonResponse({ error: 'Compte désactivé.' }, 403, corsHeaders);
    }

    const rawIds = Array.from(
      new Set([
        ...(body.mediaId ? [body.mediaId] : []),
        ...(Array.isArray(body.mediaIds) ? body.mediaIds : []),
      ]),
    );

    if (rawIds.length === 0) {
      return jsonResponse({ error: 'Aucun identifiant média fourni.' }, 400, corsHeaders);
    }

    if (rawIds.length > 60) {
      return jsonResponse(
        { error: 'Maximum 60 médias par requête.' },
        400,
        corsHeaders,
      );
    }

    const invalidIds = rawIds.filter((id) => !isValidUuid(id));
    if (invalidIds.length > 0) {
      return jsonResponse(
        { error: 'Identifiant(s) média UUID invalide(s).' },
        400,
        corsHeaders,
      );
    }

    const requestedIds = rawIds.map((id) => id.trim());
    const variant = body.variant ?? 'preview';
    if (!['thumbnail', 'preview', 'original'].includes(variant)) {
      return jsonResponse({ error: 'Variante média invalide.' }, 400, corsHeaders);
    }
    const isDownload = Boolean(body.download);

    const [{ data: member }, { data: clientLinks }, { data: settings }] =
      await Promise.all([
        admin
          .from('studio_members')
          .select('id, role, is_active, permissions')
          .eq('profile_id', actor.id)
          .eq('is_active', true)
          .maybeSingle(),
        admin
          .from('client_users')
          .select('client_id, is_active')
          .eq('profile_id', actor.id)
          .eq('is_active', true),
        admin
          .from('studio_settings')
          .select('signed_url_ttl_seconds')
          .eq('id', true)
          .maybeSingle(),
      ]);

    const ttlSeconds = Math.min(
      Math.max(settings?.signed_url_ttl_seconds ?? 900, 60),
      3600,
    );

    const { data: mediaList, error: mediaErr } = await admin
      .from('media')
      .select('*, albums!inner(id, status, allow_download, event_id), events!inner(id, client_id, is_archived)')
      .in('id', requestedIds);

    if (mediaErr) throw mediaErr;

    const assignedEventIds = new Set<string>();
    const hasFullEventRead = memberHasPermission(member, 'events:read_all');
    if (member && !hasFullEventRead) {
      const { data: assignments } = await admin
        .from('event_assignments')
        .select('event_id')
        .eq('member_id', member.id);
      for (const a of assignments ?? []) {
        assignedEventIds.add(a.event_id);
      }
    }

    const activeClientIds = new Set(
      (clientLinks ?? []).map((c) => c.client_id),
    );

    const r2Config = getR2Config();
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const urls: Record<string, string> = {};

    for (const item of mediaList ?? []) {
      const album = item.albums as {
        id: string;
        status: string;
        allow_download: boolean;
      };
      const event = item.events as {
        id: string;
        client_id: string;
        is_archived: boolean;
      };

      const isStudioFull = hasFullEventRead;
      const isStudioAssigned =
        (memberHasPermission(member, 'events:read_assigned') ||
          memberHasPermission(member, 'media:organize') ||
          memberHasPermission(member, 'media:upload')) &&
        assignedEventIds.has(event.id);
      const isAuthorizedClient =
        !event.is_archived &&
        activeClientIds.has(event.client_id) &&
        album.status === 'published' &&
        !item.is_archived &&
        item.processing_status === 'ready';

      if (!isStudioFull && !isStudioAssigned && !isAuthorizedClient) {
        continue;
      }

      if (isDownload && !isStudioFull && !isStudioAssigned && !album.allow_download) {
        if (body.mediaId && body.mediaId === item.id) {
          return jsonResponse(
            { error: 'Le téléchargement n’est pas autorisé pour cet album.' },
            403,
            corsHeaders,
          );
        }
        continue;
      }

      const selectedKey =
        variant === 'thumbnail'
          ? item.storage_key_thumbnail || item.storage_key_preview || item.storage_key_original
          : variant === 'preview'
            ? item.storage_key_preview || item.storage_key_original
            : item.storage_key_original;

      const queryParams: Record<string, string> = {};
      if (isDownload) {
        const asciiSafe = item.original_filename
          .replace(/["\\;\r\n]/g, '_')
          .replace(/[^\x20-\x7E]/g, '_');
        const utf8Encoded = encodeURIComponent(
          item.original_filename.replace(/[/\\\r\n]/g, '_'),
        );
        queryParams['response-content-disposition'] =
          `attachment; filename="${asciiSafe}"; filename*=UTF-8''${utf8Encoded}`;
      }

      urls[item.id] = await createPresignedR2Url({
        config: r2Config,
        method: 'GET',
        objectKey: selectedKey,
        expiresInSeconds: ttlSeconds,
        queryParams,
      });
    }

    if (body.mediaId && !urls[body.mediaId]) {
      return jsonResponse(
        { error: 'Média introuvable ou accès non autorisé.' },
        403,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        url: body.mediaId ? urls[body.mediaId] : undefined,
        urls,
        expiresAt,
        variant,
      },
      200,
      corsHeaders,
    );
  } catch (err) {
    console.error('get-media-url error:', err);
    const message =
      err instanceof Error && err.message.startsWith('Configuration R2')
        ? err.message
        : 'Erreur interne du serveur.';
    return jsonResponse({ error: message }, 500, corsHeaders);
  }
});
