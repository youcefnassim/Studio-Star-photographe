import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import { PUBLIC_HERO_IMAGE } from '@/features/public/data/publicEditorialContent';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';

export type SiteMediaSlotKey =
  | 'hero_image'
  | 'home_studio_image'
  | 'about_image'
  | 'contact_location_image';

export interface SiteMediaSlotRow {
  slot_key: SiteMediaSlotKey;
  image_url: string;
  storage_path: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface SiteMediaSlotMeta {
  key: SiteMediaSlotKey;
  label: string;
  description: string;
  defaultUrl: string;
}

export const SITE_MEDIA_SLOTS_META: SiteMediaSlotMeta[] = [
  {
    key: 'hero_image',
    label: 'Bannière principale (Accueil)',
    description: 'Grande photo plein écran tout en haut de la page d’accueil.',
    defaultUrl: PUBLIC_HERO_IMAGE,
  },
  {
    key: 'home_studio_image',
    label: 'Présentation du studio (Accueil)',
    description: 'Visuel affiché dans la section « La Maison Studio Photostar ».',
    defaultUrl: photostarLogo,
  },
  {
    key: 'about_image',
    label: 'Page À propos (Le Studio)',
    description: 'Visuel principal de la page « Le Studio » (/about).',
    defaultUrl: photostarLogo,
  },
  {
    key: 'contact_location_image',
    label: 'Carte localisation (Contact)',
    description: 'Visuel rond de la carte cliquable Google Maps (/contact).',
    defaultUrl: photostarLogo,
  },
];

const PORTFOLIO_BUCKET = 'public-portfolio';
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const VALID_SLOT_KEYS = new Set<SiteMediaSlotKey>(
  SITE_MEDIA_SLOTS_META.map((s) => s.key),
);
const MAX_SLOT_FILE_BYTES = 15 * 1024 * 1024;

export type SiteMediaSlotsMap = Record<SiteMediaSlotKey, SiteMediaSlotRow | null>;

const EMPTY_SLOTS_MAP: SiteMediaSlotsMap = {
  hero_image: null,
  home_studio_image: null,
  about_image: null,
  contact_location_image: null,
};

export async function fetchSiteMediaSlots(): Promise<SiteMediaSlotsMap> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return { ...EMPTY_SLOTS_MAP };
  }

  const { data, error } = await supabase
    .from('site_media_slots')
    .select('slot_key, image_url, storage_path, updated_by, updated_at');

  if (error || !data) {
    return { ...EMPTY_SLOTS_MAP };
  }

  const result: SiteMediaSlotsMap = { ...EMPTY_SLOTS_MAP };
  for (const row of data as SiteMediaSlotRow[]) {
    result[row.slot_key] = row;
  }
  return result;
}

export async function upsertSiteMediaSlot(
  slotKey: SiteMediaSlotKey,
  file: File,
  updatedBy?: string | null,
  previousStoragePath?: string | null,
): Promise<SiteMediaSlotRow> {
  if (!VALID_SLOT_KEYS.has(slotKey)) {
    throw new Error('Emplacement média invalide.');
  }

  const supabase = requireSupabaseClient();
  const normalizedMime = file.type.trim().toLowerCase();
  const ext = MIME_TO_EXT[normalizedMime];

  if (!ext) {
    throw new Error('Format non supporté. Utilisez JPG, PNG, WebP ou AVIF.');
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new Error('Le fichier image est vide.');
  }
  if (file.size > MAX_SLOT_FILE_BYTES) {
    throw new Error('Image trop volumineuse (maximum 15 Mo).');
  }

  const storagePath = `site-slots/${slotKey}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PORTFOLIO_BUCKET)
    .upload(storagePath, file, {
      contentType: normalizedMime,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Échec de l’upload : ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(PORTFOLIO_BUCKET)
    .getPublicUrl(storagePath);

  const { data, error: upsertError } = await supabase
    .from('site_media_slots')
    .upsert(
      {
        slot_key: slotKey,
        image_url: urlData.publicUrl,
        storage_path: storagePath,
        updated_by: updatedBy ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'slot_key' },
    )
    .select('slot_key, image_url, storage_path, updated_by, updated_at')
    .single();

  if (upsertError) {
    const { error: rmErr } = await supabase.storage
      .from(PORTFOLIO_BUCKET)
      .remove([storagePath]);
    if (rmErr) {
      console.warn('Échec nettoyage slot storage:', rmErr.message);
    }
    throw new Error(upsertError.message);
  }

  if (previousStoragePath && previousStoragePath !== storagePath) {
    const { error: rmPrevErr } = await supabase.storage
      .from(PORTFOLIO_BUCKET)
      .remove([previousStoragePath]);
    if (rmPrevErr) {
      console.warn('Échec suppression ancien slot storage:', rmPrevErr.message);
    }
  }

  return data as SiteMediaSlotRow;
}

export async function resetSiteMediaSlot(
  slotKey: SiteMediaSlotKey,
  previousStoragePath?: string | null,
): Promise<void> {
  const supabase = requireSupabaseClient();

  const { error } = await supabase
    .from('site_media_slots')
    .delete()
    .eq('slot_key', slotKey);

  if (error) {
    throw new Error(error.message);
  }

  if (previousStoragePath) {
    const { error: rmErr } = await supabase.storage
      .from(PORTFOLIO_BUCKET)
      .remove([previousStoragePath]);
    if (rmErr) {
      console.warn('Échec suppression slot storage:', rmErr.message);
    }
  }
}

