import type { MediaType } from '@/types/domain.types';

export interface ProcessedMediaMetadata {
  width?: number;
  height?: number;
  durationSeconds?: number;
  previewBlob?: Blob;
  thumbnailBlob?: Blob;
}

async function canvasToWebpBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | undefined> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== 'image/webp') {
          resolve(undefined);
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

function fitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxEdge: number,
): { width: number; height: number } {
  if (srcWidth <= maxEdge && srcHeight <= maxEdge) {
    return { width: srcWidth, height: srcHeight };
  }
  const scale = maxEdge / Math.max(srcWidth, srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

async function renderScaledWebp(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge: number,
  quality: number,
): Promise<Blob | undefined> {
  const { width, height } = fitDimensions(srcWidth, srcHeight, maxEdge);
  const canvas = document.createElement('canvas');
  try {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(source, 0, 0, width, height);
    return await canvasToWebpBlob(canvas, quality);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function processPhotoWithImageElement(
  file: File,
): Promise<ProcessedMediaMetadata> {
  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        img.onload = null;
        img.onerror = null;
        reject(new Error('Délai chargement image dépassé'));
      }, 8000);
      img.onload = () => {
        window.clearTimeout(timeout);
        img.onload = null;
        img.onerror = null;
        resolve();
      };
      img.onerror = () => {
        window.clearTimeout(timeout);
        img.onload = null;
        img.onerror = null;
        reject(new Error('Chargement image impossible'));
      };
      img.src = objectUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return {};
    const [previewBlob, thumbnailBlob] = await Promise.all([
      renderScaledWebp(img, width, height, 1800, 0.84),
      renderScaledWebp(img, width, height, 480, 0.78),
    ]);
    return { width, height, previewBlob, thumbnailBlob };
  } catch {
    return {};
  } finally {
    img.onload = null;
    img.onerror = null;
    URL.revokeObjectURL(objectUrl);
  }
}

async function processPhotoFile(file: File): Promise<ProcessedMediaMetadata> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const [previewBlob, thumbnailBlob] = await Promise.all([
          renderScaledWebp(bitmap, bitmap.width, bitmap.height, 1800, 0.84),
          renderScaledWebp(bitmap, bitmap.width, bitmap.height, 480, 0.78),
        ]);
        return {
          width: bitmap.width,
          height: bitmap.height,
          previewBlob,
          thumbnailBlob,
        };
      } finally {
        bitmap.close();
      }
    } catch {
      return processPhotoWithImageElement(file);
    }
  }
  return processPhotoWithImageElement(file);
}

async function processVideoFile(file: File): Promise<ProcessedMediaMetadata> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error('Délai métadonnées vidéo dépassé')),
        8000,
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Lecture métadonnées vidéo impossible'));
      };
      video.src = objectUrl;
    });

    const width = video.videoWidth || undefined;
    const height = video.videoHeight || undefined;
    const durationSeconds = Number.isFinite(video.duration)
      ? Math.round(video.duration)
      : undefined;

    let thumbnailBlob: Blob | undefined;
    if (width && height) {
      try {
        const targetSeek =
          durationSeconds && durationSeconds > 1
            ? Math.min(1.5, durationSeconds * 0.15)
            : 0.1;

        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            video.onseeked = null;
            video.onerror = null;
            reject(new Error('Délai extraction miniature vidéo dépassé'));
          }, 3000);
          video.onseeked = () => {
            window.clearTimeout(timeout);
            video.onseeked = null;
            video.onerror = null;
            resolve();
          };
          video.onerror = () => {
            window.clearTimeout(timeout);
            video.onseeked = null;
            video.onerror = null;
            reject(new Error('Erreur seek vidéo'));
          };
          video.currentTime = targetSeek;
        });

        thumbnailBlob = await renderScaledWebp(video, width, height, 640, 0.8);
      } catch {
        thumbnailBlob = undefined;
      }
    }

    return { width, height, durationSeconds, thumbnailBlob };
  } catch {
    return {};
  } finally {
    video.onloadedmetadata = null;
    video.onseeked = null;
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extrait dimensions/durée et génère les aperçus WebP optimisés dans le navigateur
 * tout en préservant le fichier original intact pour R2.
 */
export async function processMediaFileForUpload(
  file: File,
  mediaType: MediaType,
): Promise<ProcessedMediaMetadata> {
  if (mediaType === 'photo') {
    return processPhotoFile(file);
  }
  return processVideoFile(file);
}

