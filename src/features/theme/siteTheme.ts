import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';

export interface SiteThemeColors {
  preset_key: string;
  obsidian_color: string;
  charcoal_color: string;
  champagne_color: string;
  ivory_color: string;
  beige_color: string;
  stone_gray_color: string;
}

export interface SiteThemePreset {
  key: string;
  label: string;
  subtitle: string;
  colors: Omit<SiteThemeColors, 'preset_key'>;
}

export const DEFAULT_SITE_THEME: SiteThemeColors = {
  preset_key: 'obsidian_champagne',
  obsidian_color: '#111111',
  charcoal_color: '#1C1C1C',
  champagne_color: '#C9A96E',
  ivory_color: '#F8F6F2',
  beige_color: '#E8DDCA',
  stone_gray_color: '#999999',
};

export const SITE_THEME_PRESETS: readonly SiteThemePreset[] = [
  {
    key: 'obsidian_champagne',
    label: 'Obsidian & Champagne',
    subtitle: 'Signature originale Studio Photostar',
    colors: {
      obsidian_color: '#111111',
      charcoal_color: '#1C1C1C',
      champagne_color: '#C9A96E',
      ivory_color: '#F8F6F2',
      beige_color: '#E8DDCA',
      stone_gray_color: '#999999',
    },
  },
  {
    key: 'emerald_royal_gold',
    label: 'Émeraude & Or Royal',
    subtitle: 'Vert profond éditorial et or chaud',
    colors: {
      obsidian_color: '#0D1B17',
      charcoal_color: '#152822',
      champagne_color: '#D4AF37',
      ivory_color: '#F6F7F4',
      beige_color: '#DCE5DF',
      stone_gray_color: '#7E8F87',
    },
  },
  {
    key: 'bordeaux_copper',
    label: 'Bordeaux & Cuivre',
    subtitle: 'Velours grenat romantique et cuivre doux',
    colors: {
      obsidian_color: '#1B0F14',
      charcoal_color: '#29171E',
      champagne_color: '#C88D6B',
      ivory_color: '#FAF6F4',
      beige_color: '#EADBD6',
      stone_gray_color: '#968388',
    },
  },
  {
    key: 'midnight_platinum',
    label: 'Bleu Nuit & Platine',
    subtitle: 'Cérémonie nocturne et or blanc',
    colors: {
      obsidian_color: '#0E1422',
      charcoal_color: '#182136',
      champagne_color: '#B89F72',
      ivory_color: '#F4F6FA',
      beige_color: '#DCE2EE',
      stone_gray_color: '#848FA6',
    },
  },
  {
    key: 'espresso_terracotta',
    label: 'Espresso & Terracotta',
    subtitle: 'Chaleur méditerranéenne & lin naturel',
    colors: {
      obsidian_color: '#1F1815',
      charcoal_color: '#2E2420',
      champagne_color: '#C07A57',
      ivory_color: '#FAF7F2',
      beige_color: '#EBDDD3',
      stone_gray_color: '#96857D',
    },
  },
];

const THEME_CACHE_KEY = 'studio-photostar-site-theme';
const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_REGEX.test(value.trim());
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixHexColors(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const w = Math.min(1, Math.max(0, weightB));
  const r = Math.round(r1 * (1 - w) + r2 * w);
  const g = Math.round(g1 * (1 - w) + g2 * w);
  const b = Math.round(b1 * (1 - w) + b2 * w);
  return `#${[r, g, b]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function sanitizeSiteTheme(
  candidate: Partial<SiteThemeColors> | null | undefined,
): SiteThemeColors {
  return {
    preset_key: candidate?.preset_key?.trim() || DEFAULT_SITE_THEME.preset_key,
    obsidian_color: isValidHexColor(candidate?.obsidian_color ?? '')
      ? candidate!.obsidian_color!.toUpperCase()
      : DEFAULT_SITE_THEME.obsidian_color,
    charcoal_color: isValidHexColor(candidate?.charcoal_color ?? '')
      ? candidate!.charcoal_color!.toUpperCase()
      : DEFAULT_SITE_THEME.charcoal_color,
    champagne_color: isValidHexColor(candidate?.champagne_color ?? '')
      ? candidate!.champagne_color!.toUpperCase()
      : DEFAULT_SITE_THEME.champagne_color,
    ivory_color: isValidHexColor(candidate?.ivory_color ?? '')
      ? candidate!.ivory_color!.toUpperCase()
      : DEFAULT_SITE_THEME.ivory_color,
    beige_color: isValidHexColor(candidate?.beige_color ?? '')
      ? candidate!.beige_color!.toUpperCase()
      : DEFAULT_SITE_THEME.beige_color,
    stone_gray_color: isValidHexColor(candidate?.stone_gray_color ?? '')
      ? candidate!.stone_gray_color!.toUpperCase()
      : DEFAULT_SITE_THEME.stone_gray_color,
  };
}

export function applySiteThemeToDocument(themeInput: SiteThemeColors): void {
  if (typeof document === 'undefined') return;
  const theme = sanitizeSiteTheme(themeInput);
  const root = document.documentElement;

  const champagneDeep = mixHexColors(theme.champagne_color, '#000000', 0.16);
  const champagneSoft = mixHexColors(theme.champagne_color, '#FFFFFF', 0.28);
  const surfaceDark = mixHexColors(theme.obsidian_color, theme.charcoal_color, 0.45);
  const surfaceElevated = mixHexColors(theme.charcoal_color, '#FFFFFF', 0.05);
  const surfaceMuted = mixHexColors(theme.ivory_color, theme.beige_color, 0.45);
  const borderLight = mixHexColors(theme.ivory_color, theme.champagne_color, 0.22);
  const borderDark = mixHexColors(theme.charcoal_color, '#FFFFFF', 0.08);

  root.style.setProperty('--color-obsidian', theme.obsidian_color);
  root.style.setProperty('--color-charcoal', theme.charcoal_color);
  root.style.setProperty('--color-champagne', theme.champagne_color);
  root.style.setProperty('--color-champagne-deep', champagneDeep);
  root.style.setProperty('--color-champagne-soft', champagneSoft);
  root.style.setProperty('--color-beige', theme.beige_color);
  root.style.setProperty('--color-ivory', theme.ivory_color);
  root.style.setProperty('--color-stone-gray', theme.stone_gray_color);
  root.style.setProperty('--color-surface-dark', surfaceDark);
  root.style.setProperty('--color-surface-elevated', surfaceElevated);
  root.style.setProperty('--color-surface-muted', surfaceMuted);
  root.style.setProperty('--color-border-light', borderLight);
  root.style.setProperty('--color-border-dark', borderDark);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.obsidian_color);
  }
}

export function readCachedSiteTheme(): SiteThemeColors {
  if (typeof window === 'undefined') return DEFAULT_SITE_THEME;
  try {
    const raw = window.localStorage.getItem(THEME_CACHE_KEY);
    if (!raw) return DEFAULT_SITE_THEME;
    return sanitizeSiteTheme(JSON.parse(raw) as Partial<SiteThemeColors>);
  } catch {
    return DEFAULT_SITE_THEME;
  }
}

export function writeCachedSiteTheme(theme: SiteThemeColors): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(theme));
  } catch {
    // Stockage local indisponible
  }
}

export async function fetchSiteTheme(): Promise<SiteThemeColors> {
  if (!isSupabaseConfigured) {
    return readCachedSiteTheme();
  }
  const supabase = getSupabaseClient();
  if (!supabase) return DEFAULT_SITE_THEME;

  const { data, error } = await supabase
    .from('site_theme')
    .select(
      'preset_key, obsidian_color, charcoal_color, champagne_color, ivory_color, beige_color, stone_gray_color',
    )
    .eq('id', true)
    .maybeSingle();

  if (error || !data) {
    return readCachedSiteTheme();
  }

  const sanitized = sanitizeSiteTheme(data);
  writeCachedSiteTheme(sanitized);
  return sanitized;
}

export async function saveSiteTheme(
  theme: SiteThemeColors,
  updatedBy?: string | null,
): Promise<SiteThemeColors> {
  const sanitized = sanitizeSiteTheme(theme);
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('site_theme')
    .upsert(
      {
        id: true,
        ...sanitized,
        updated_by: updatedBy ?? null,
      },
      { onConflict: 'id' },
    )
    .select(
      'preset_key, obsidian_color, charcoal_color, champagne_color, ivory_color, beige_color, stone_gray_color',
    )
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible d’enregistrer les couleurs du site.',
    );
  }

  const saved = sanitizeSiteTheme(data);
  writeCachedSiteTheme(saved);
  applySiteThemeToDocument(saved);
  return saved;
}

