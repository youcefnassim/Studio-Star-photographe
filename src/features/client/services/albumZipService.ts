import { Zip, ZipPassThrough } from 'fflate';
import { fetchSignedMediaUrlBatch } from '@/features/media/services/mediaService';
import type { ClientMediaRow } from '@/features/client/services/clientPortalService';

function deduplicateFilename(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dotIdx = name.lastIndexOf('.');
  const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
  const ext = dotIdx > 0 ? name.slice(dotIdx) : '';
  let counter = 2;
  let candidate = `${base} (${counter})${ext}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${base} (${counter})${ext}`;
  }
  used.add(candidate);
  return candidate;
}

export async function downloadAlbumAsZip(params: {
  albumTitle: string;
  mediaItems: ClientMediaRow[];
  onProgress?: (completed: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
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

  for (const item of mediaItems) {
    if (signal?.aborted) {
      throw new DOMException('Téléchargement annulé', 'AbortError');
    }

    const signedUrl = urlMap[item.id];
    if (!signedUrl) continue;

    const response = await fetch(signedUrl, { signal });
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

  zip.end();

  const blob = new Blob(
    chunks.map((c) => new Uint8Array(c)),
    { type: 'application/zip' },
  );
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = albumTitle
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-|-$/g, '');
  link.href = objectUrl;
  link.download = `${safeTitle || 'studio-photostar-album'}.zip`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

