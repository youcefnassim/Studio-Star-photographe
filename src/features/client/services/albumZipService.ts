import { Zip, ZipPassThrough } from 'fflate';
import {
  fetchSignedMediaUrlBatch,
  fetchSingleSignedMediaUrl,
} from '@/features/media/services/mediaService';
import type { ClientMediaRow } from '@/features/client/services/clientPortalService';

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += input[i];
    }
  }
  return out;
}

function sanitizeZipEntryFilename(rawName: string): string {
  const withoutDirs = rawName.split(/[\\/]/).pop() ?? 'media';
  const cleaned = stripControlChars(withoutDirs)
    .replace(/\.\.+/g, '.')
    .replace(/[<>:"|?*]+/g, '_')
    .trim();
  return cleaned || 'media';
}

function deduplicateFilename(name: string, used: Set<string>): string {
  const safeName = sanitizeZipEntryFilename(name);
  if (!used.has(safeName)) {
    used.add(safeName);
    return safeName;
  }
  const dotIdx = safeName.lastIndexOf('.');
  const base = dotIdx > 0 ? safeName.slice(0, dotIdx) : safeName;
  const ext = dotIdx > 0 ? safeName.slice(dotIdx) : '';
  let counter = 2;
  let candidate = `${base} (${counter})${ext}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${base} (${counter})${ext}`;
  }
  used.add(candidate);
  return candidate;
}

export interface AlbumZipResult {
  completed: number;
  skipped: number;
  failedFiles: string[];
}

export async function downloadAlbumAsZip(params: {
  albumTitle: string;
  mediaItems: ClientMediaRow[];
  onProgress?: (completed: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<AlbumZipResult> {
  const { albumTitle, mediaItems, onProgress, signal } = params;
  if (mediaItems.length === 0) {
    throw new Error('Aucun média prêt à télécharger dans cet album.');
  }

  const urlMap = await fetchSignedMediaUrlBatch({
    mediaIds: mediaItems.map((m) => m.id),
    variant: 'original',
  });

  const chunks: Uint8Array[] = [];
  const zip = new Zip((err, data) => {
    if (err) throw err;
    chunks.push(data);
  });

  const usedNames = new Set<string>();
  let completed = 0;
  let skipped = 0;
  const failedFiles: string[] = [];

  for (const item of mediaItems) {
    if (signal?.aborted) {
      throw new DOMException('Téléchargement annulé', 'AbortError');
    }

    let signedUrl: string | undefined = urlMap[item.id];
    if (!signedUrl) {
      skipped += 1;
      failedFiles.push(item.original_filename);
      continue;
    }

    let response = await fetch(signedUrl, { signal });
    if (response.status === 403 || response.status === 401) {
      // L'URL signée a peut-être expiré pendant un gros téléchargement : on la rafraîchit une fois.
      try {
        signedUrl = await fetchSingleSignedMediaUrl({
          mediaId: item.id,
          variant: 'original',
        });
        response = await fetch(signedUrl, { signal });
      } catch {
        // garde la réponse précédente pour déclencher l'erreur
      }
    }

    if (!response.ok) {
      throw new Error(`Impossible de télécharger ${item.original_filename}.`);
    }

    const buffer = new Uint8Array(await response.arrayBuffer());
    const entryName = deduplicateFilename(item.original_filename, usedNames);
    const entry = new ZipPassThrough(entryName);
    zip.add(entry);
    entry.push(buffer, true);

    completed += 1;
    onProgress?.(completed, mediaItems.length);
  }

  if (completed === 0) {
    throw new Error(
      "Aucun média n'a pu être téléchargé (droits ou liens signés expirés).",
    );
  }

  zip.end();

  const blob = new Blob(chunks as unknown as BlobPart[], {
    type: 'application/zip',
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = stripControlChars(albumTitle.normalize('NFKC'))
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  link.href = objectUrl;
  link.download = `${safeTitle || 'studio-photostar-album'}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  return { completed, skipped, failedFiles };
}

