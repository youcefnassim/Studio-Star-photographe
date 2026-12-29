import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkLeakedPasswordClient } from '@/features/auth/utils/leakedPassword';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checkLeakedPasswordClient (HaveIBeenPwned k-anonymity)', () => {
  it('détecte un mot de passe compromis sans envoyer son hash complet', async () => {
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6');
      return new Response(
        '00000000000000000000000000000000000:0\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:4200\r\n',
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await checkLeakedPasswordClient('password');
    expect(res).toEqual({ breached: true, checked: true, count: 4200 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('autorise un mot de passe non compromis et ignore les lignes de padding (count = 0)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response('1E4C9B93F3F0682250B6CF8331B7EE68FD8:0\r\n', {
          status: 200,
        }),
      ),
    );

    const res = await checkLeakedPasswordClient('password');
    expect(res).toEqual({ breached: false, checked: true, count: 0 });
  });

  it('bascule en fail-open si HIBP est indisponible', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );

    const res = await checkLeakedPasswordClient('UniquePhotoStar2026');
    expect(res).toEqual({ breached: false, checked: false, count: 0 });
  });
});

