import type { CreateUploadResponse } from '@/lib/storage/r2';
import { processMediaFileForUpload } from '@/lib/storage/mediaProcessor';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError, ServiceError } from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type { MediaType } from '@/types/domain.types';

type MediaRow = Database['public']['Tables']['media']['Row'];

function xhrPut(params: {
  url: string;
  body: Blob;
  contentType?: string;
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<{ etag: string }> {
  return new Promise((resolve, reject) => {
    if (params.signal?.aborted) {
      reject(new DOMException('Upload annulé', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', params.url, true);
    if (params.contentType) {
      xhr.setRequestHeader('Content-Type', params.contentType);
    }

    const onAbort = () => {
      xhr.abort();
    };
    params.signal?.addEventListener('abort', onAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        params.onProgress(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      params.signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('etag') ?? '';
        resolve({ etag });
      } else {
        reject(
          new ServiceError(
            `Échec transfert R2 (HTTP ${xhr.status}). Vérifiez la configuration CORS du bucket.`,
          ),
        );
      }
    };

    xhr.onerror = () => {
      params.signal?.removeEventListener('abort', onAbort);
      reject(new ServiceError('Erreur réseau lors du transfert vers Cloudflare R2.'));
    };

    xhr.onabort = () => {
      params.signal?.removeEventListener('abort', onAbort);
      reject(new DOMException('Upload annulé', 'AbortError'));
    };

    xhr.send(params.body);
  });
}

export interface UploadExecutionCallbacks {
  onStageChange?: (stage: 'preparing' | 'uploading' | 'completing') => void;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export async function executeMediaUpload(params: {
  file: File;
  mediaType: MediaType;
  albumId: string;
  eventId: string;
  callbacks?: UploadExecutionCallbacks;
}): Promise<MediaRow> {
  const { file, mediaType, albumId, eventId, callbacks } = params;
  const supabase = requireSupabaseClient();

  callbacks?.onStageChange?.('preparing');
  callbacks?.onProgress?.(2);

  const meta = await processMediaFileForUpload(file, mediaType);

  if (callbacks?.signal?.aborted) {
    throw new DOMException('Upload annulé', 'AbortError');
  }

  const { data: sessionInit, error: initError } =
    await supabase.functions.invoke<CreateUploadResponse>('create-upload', {
      body: {
        albumId,
        eventId,
        filename: file.name,
        mimeType: file.type,
        fileSize: file.size,
        mediaType,
        width: meta.width,
        height: meta.height,
        durationSeconds: meta.durationSeconds,
        hasPreviewBlob: Boolean(meta.previewBlob),
        hasThumbnailBlob: Boolean(meta.thumbnailBlob),
      },
    });

  if (initError || !sessionInit) {
    throw normalizeServiceError(
      initError,
      "Impossible d'initialiser le transfert sécurisé vers R2.",
    );
  }

  const { mediaId, uploadMode, uploadId } = sessionInit;

  try {
    callbacks?.onStageChange?.('uploading');

    // 1. Transfert des miniatures / aperçus optimisés
    const sideUploads: Array<Promise<unknown>> = [];
    if (sessionInit.thumbnailUploadUrl && meta.thumbnailBlob) {
      sideUploads.push(
        xhrPut({
          url: sessionInit.thumbnailUploadUrl,
          body: meta.thumbnailBlob,
          contentType: 'image/webp',
          signal: callbacks?.signal,
        }),
      );
    }
    if (sessionInit.previewUploadUrl && meta.previewBlob) {
      sideUploads.push(
        xhrPut({
          url: sessionInit.previewUploadUrl,
          body: meta.previewBlob,
          contentType: 'image/webp',
          signal: callbacks?.signal,
        }),
      );
    }
    if (sideUploads.length > 0) {
      await Promise.all(sideUploads);
    }

    // 2. Transfert de l'original (simple PUT ou multipart)
    const completedParts: Array<{ partNumber: number; etag: string }> = [];

    if (uploadMode === 'single') {
      if (!sessionInit.originalUploadUrl) {
        throw new ServiceError('URL upload R2 manquante.');
      }
      await xhrPut({
        url: sessionInit.originalUploadUrl,
        body: file,
        contentType: file.type,
        signal: callbacks?.signal,
        onProgress: (loaded, total) => {
          const pct = Math.min(95, Math.max(5, Math.round((loaded / total) * 90) + 5));
          callbacks?.onProgress?.(pct);
        },
      });
    } else {
      const partSize = sessionInit.partSizeBytes ?? 10 * 1024 * 1024;
      const partUrls = sessionInit.partUrls ?? [];
      if (!uploadId || partUrls.length === 0) {
        throw new ServiceError('Session multipart R2 invalide.');
      }

      let bytesUploadedBeforePart = 0;

      for (const { partNumber, url } of partUrls) {
        const start = (partNumber - 1) * partSize;
        const end = Math.min(file.size, start + partSize);
        const chunk = file.slice(start, end);

        const { etag } = await xhrPut({
          url,
          body: chunk,
          signal: callbacks?.signal,
          onProgress: (loaded) => {
            const totalLoaded = bytesUploadedBeforePart + loaded;
            const pct = Math.min(
              95,
              Math.max(5, Math.round((totalLoaded / file.size) * 90) + 5),
            );
            callbacks?.onProgress?.(pct);
          },
        });

        completedParts.push({ partNumber, etag });
        bytesUploadedBeforePart += chunk.size;
      }
    }

    // 3. Finalisation côté serveur + contrôle HEAD R2
    callbacks?.onStageChange?.('completing');
    callbacks?.onProgress?.(98);

    const { data: completeRes, error: completeErr } =
      await supabase.functions.invoke<{ media: MediaRow }>('complete-upload', {
        body: {
          action: 'complete',
          mediaId,
          uploadId,
          parts: completedParts.length > 0 ? completedParts : undefined,
        },
      });

    if (completeErr || !completeRes?.media) {
      throw normalizeServiceError(
        completeErr,
        'Impossible de finaliser le média après transfert.',
      );
    }

    callbacks?.onProgress?.(100);
    return completeRes.media;
  } catch (err) {
    // Nettoyage automatique de l'orphelin R2 / DB en cas d'annulation ou d'erreur
    try {
      await supabase.functions.invoke('complete-upload', {
        body: {
          action: 'abort',
          mediaId,
          uploadId,
        },
      });
    } catch {
      // Ignoré : les règles de cycle de vie R2 purgeront également les fragments incomplets
    }
    throw err;
  }
}

