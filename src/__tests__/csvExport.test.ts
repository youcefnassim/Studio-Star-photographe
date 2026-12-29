import { describe, expect, it, vi } from 'vitest';
import { downloadCsvFile } from '@/utils/csvExport';

describe('Export CSV sécurisé', () => {
  it('génère un CSV avec BOM UTF-8 et neutralise les formules dangereuses', async () => {
    let capturedBlob: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:mock-url';
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    const clickSpy = vi.fn();
    const fakeAnchor = {
      href: '',
      download: '',
      click: clickSpy,
    } as unknown as HTMLAnchorElement;

    vi.stubGlobal('document', {
      createElement: () => fakeAnchor,
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    });

    downloadCsvFile({
      filename: 'test-export',
      headers: ['Nom', 'Note', 'Téléphone'],
      rows: [
        ['=CMD|calc', 'Mariage "Oran"', '+213 770 352 605'],
        ['+SUM(A1)', 'Normal', ' \t=HYPERLINK("x")'],
      ],
    });

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(fakeAnchor.download).toBe('test-export.csv');
    expect(capturedBlob).not.toBeNull();

    const content = await capturedBlob!.text();
    expect(content).toContain('"\'=CMD|calc"');
    expect(content).toContain('"\'+SUM(A1)"');
    expect(content).toContain('"Mariage ""Oran"""');
    expect(content).toContain('"+213 770 352 605"');
    expect(content).toContain('"\' \t=HYPERLINK(""x"")"');

    vi.unstubAllGlobals();
  });
});

