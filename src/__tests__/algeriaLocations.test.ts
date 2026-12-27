import { describe, expect, it } from 'vitest';
import {
  ALGERIA_WILAYAS,
  getCommuneLabel,
  getWilayaLabel,
} from '@/data/algeriaLocations';

describe('Référentiel des 69 wilayas et communes d’Algérie', () => {
  it('contient exactement les 69 wilayas numérotées de 1 à 69 et 1541 communes', () => {
    expect(ALGERIA_WILAYAS).toHaveLength(69);
    expect(ALGERIA_WILAYAS.map((w) => w.code)).toEqual(
      Array.from({ length: 69 }, (_, i) => i + 1),
    );

    const totalCommunes = ALGERIA_WILAYAS.reduce(
      (sum, w) => sum + w.communes.length,
      0,
    );
    expect(totalCommunes).toBe(1541);
    expect(ALGERIA_WILAYAS.every((w) => w.communes.length > 0)).toBe(true);
  });

  it('inclut les nouvelles wilayas 59 à 69 ainsi que Tlemcen / Maghnia', () => {
    const tlemcen = ALGERIA_WILAYAS.find((w) => w.code === 13);
    expect(tlemcen?.name_fr).toBe('Tlemcen');
    expect(tlemcen?.communes.some((c) => c.fr === 'Maghnia')).toBe(true);

    const aflou = ALGERIA_WILAYAS.find((w) => w.code === 59);
    const elAbiodh = ALGERIA_WILAYAS.find((w) => w.code === 69);
    expect(aflou?.name_fr).toBe('Aflou');
    expect(elAbiodh?.name_fr).toBe('El Abiodh Sidi Cheikh');

    if (tlemcen) {
      expect(getWilayaLabel(tlemcen, 'fr')).toBe('13 — Tlemcen');
      expect(getWilayaLabel(tlemcen, 'ar')).toBe('13 — تلمسان');
      const maghnia = tlemcen.communes.find((c) => c.fr === 'Maghnia');
      expect(maghnia).toBeDefined();
      if (maghnia) {
        expect(getCommuneLabel(maghnia, 'ar')).toBe('مغنية');
      }
    }
  });
});

