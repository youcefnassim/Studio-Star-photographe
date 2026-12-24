import { describe, expect, it } from 'vitest';
import {
  MAX_PHOTO_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  validateMediaFile,
} from '@/lib/storage/r2';

function makeFakeFile(name: string, type: string, size: number): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('Validation Médias R2 — validateMediaFile', () => {
  it('accepte les formats photo autorisés sous 50 Mo', () => {
    for (const mime of ['image/jpeg', 'image/png', 'image/webp', 'image/avif']) {
      const res = validateMediaFile(makeFakeFile('photo.bin', mime, 5 * 1024 * 1024));
      expect(res.valid).toBe(true);
      expect(res.mediaType).toBe('photo');
    }
  });

  it('accepte les formats vidéo autorisés sous 5 Go', () => {
    for (const mime of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const res = validateMediaFile(
        makeFakeFile('film.bin', mime, 500 * 1024 * 1024),
      );
      expect(res.valid).toBe(true);
      expect(res.mediaType).toBe('video');
    }
  });

  it('refuse les fichiers dangereux ou non pris en charge (SVG, HTML, JS)', () => {
    for (const mime of [
      'image/svg+xml',
      'text/html',
      'application/javascript',
      'application/pdf',
      '',
    ]) {
      const res = validateMediaFile(makeFakeFile('bad.file', mime, 1024));
      expect(res.valid).toBe(false);
      expect(res.error).toBeTruthy();
    }
  });

  it('refuse les fichiers dépassant les plafonds photo/vidéo', () => {
    expect(
      validateMediaFile(
        makeFakeFile('huge.jpg', 'image/jpeg', MAX_PHOTO_SIZE_BYTES + 1),
      ).valid,
    ).toBe(false);
    expect(
      validateMediaFile(
        makeFakeFile('huge.mp4', 'video/mp4', MAX_VIDEO_SIZE_BYTES + 1),
      ).valid,
    ).toBe(false);
  });
});

