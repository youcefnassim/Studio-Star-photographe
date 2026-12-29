import type { MediaType } from '@/types/domain.types';

/**
 * Contrat client-serveur pour le stockage privé Cloudflare R2.
 * Aucune clé R2 ni nom de bucket secret n'est présent côté navigateur :
 * toutes les URLs signées et clés de stockage sont générées par les Supabase Edge Functions.
 */

export const ALLOWED_PHOTO_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
] as const;

export const MAX_PHOTO_SIZE_BYTES = 50 * 1024 * 1024; // 50 Mo
export const MAX_VIDEO_SIZE_BYTES = 5 * 1024 * 1024 * 1024; // 5 Go (via multipart)
export const MULTIPART_THRESHOLD_BYTES = 25 * 1024 * 1024; // 25 Mo
export const MULTIPART_CHUNK_SIZE_BYTES = 10 * 1024 * 1024; // 10 Mo par part
export const MAX_CONCURRENT_UPLOADS = 3;

export interface CreateUploadRequest {
  albumId: string;
  eventId: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  mediaType: MediaType;
  width?: number;
  height?: number;
  durationSeconds?: number;
  hasThumbnailBlob?: boolean;
  hasPreviewBlob?: boolean;
}

export interface CreateUploadResponse {
  mediaId: string;
  uploadMode: 'single' | 'multipart';
  originalUploadUrl?: string;
  uploadId?: string;
  partSizeBytes?: number;
  partUrls?: Array<{ partNumber: number; url: string }>;
  previewUploadUrl?: string;
  thumbnailUploadUrl?: string;
  expiresAt: string;
}

export interface CompleteUploadRequest {
  mediaId: string;
  uploadId?: string;
  parts?: Array<{ partNumber: number; etag: string }>;
  checksumSha256?: string;
}

export interface SignedMediaUrlRequest {
  mediaId: string;
  variant: 'thumbnail' | 'preview' | 'original';
  download?: boolean;
}

export interface SignedMediaUrlResponse {
  url: string;
  expiresAt: string;
  variant: 'thumbnail' | 'preview' | 'original';
}

export interface FileValidationResult {
  valid: boolean;
  mediaType?: MediaType;
  error?: string;
}

/**
 * Validation préliminaire côté navigateur (une validation stricte est rejouée côté Edge Function).
 */
export function validateMediaFile(file: File): FileValidationResult {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'Le fichier est vide (0 octet).',
    };
  }

  const normalizedMime = file.type.trim().toLowerCase();
  const isPhoto = (ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(
    normalizedMime,
  );
  const isVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(
    normalizedMime,
  );

  if (!isPhoto && !isVideo) {
    return {
      valid: false,
      error: `Format non supporté (${normalizedMime || 'inconnu'}). Formats autorisés : JPEG, PNG, WebP, AVIF, MP4, MOV, WebM.`,
    };
  }

  if (isPhoto && file.size > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: 'La photo dépasse la limite autorisée de 50 Mo.',
    };
  }

  if (isVideo && file.size > MAX_VIDEO_SIZE_BYTES) {
    return {
      valid: false,
      error: 'La vidéo dépasse la limite autorisée de 5 Go.',
    };
  }

  return {
    valid: true,
    mediaType: isPhoto ? 'photo' : 'video',
  };
}

