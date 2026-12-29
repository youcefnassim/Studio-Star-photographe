import {
  getLocalizedPortfolioCategories,
  getLocalizedPortfolioItems,
} from '@/features/public/data/publicEditorialContent';
import type {
  PortfolioCategorySlug,
  PortfolioItem,
} from '@/features/public/types/public.types';
import type { SupportedLocale } from '@/i18n/types';
import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';

export interface DbPortfolioItem {
  id: string;
  category: PortfolioCategorySlug;
  title: string;
  location: string | null;
  image_url: string;
  storage_path: string | null;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const PORTFOLIO_BUCKET = 'public-portfolio';
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const MAX_PORTFOLIO_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

function mapDbRowToPortfolioItem(
  row: DbPortfolioItem,
  categoryLabels: Record<string, string>,
): PortfolioItem {
  return {
    id: row.id,
    category: row.category,
    categoryLabel: categoryLabels[row.category] ?? row.category,
    title: row.title,
    location: row.location ?? '',
    year: String(new Date(row.created_at).getFullYear()),
    imageUrl: row.image_url,
    alt: row.title,
    aspect: 'landscape',
    featured: row.is_featured,
  };
}

export async function fetchPublicPortfolioItems(locale: SupportedLocale): Promise<{
  items: PortfolioItem[];
  source: 'supabase' | 'fallback';
}> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return {
      items: getLocalizedPortfolioItems(locale),
      source: 'fallback',
    };
  }

  const { data, error } = await supabase
    .from('portfolio_items')
    .select(
      'id, category, title, location, image_url, storage_path, is_featured, is_published, sort_order, created_by, created_at, updated_at',
    )
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error || !data || data.length === 0) {
    return {
      items: getLocalizedPortfolioItems(locale),
      source: 'fallback',
    };
  }

  const categoryLabels = Object.fromEntries(
    getLocalizedPortfolioCategories(locale).map((c) => [c.slug, c.label]),
  );

  return {
    items: (data as DbPortfolioItem[]).map((row) =>
      mapDbRowToPortfolioItem(row, categoryLabels),
    ),
    source: 'supabase',
  };
}

export async function fetchAdminPortfolioItems(): Promise<DbPortfolioItem[]> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('portfolio_items')
    .select(
      'id, category, title, location, image_url, storage_path, is_featured, is_published, sort_order, created_by, created_at, updated_at',
    )
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as DbPortfolioItem[];
}

export interface CreatePortfolioItemInput {
  file: File;
  category: PortfolioCategorySlug;
  title: string;
  location?: string;
  isFeatured?: boolean;
  isPublished?: boolean;
  sortOrder?: number;
  createdBy?: string | null;
}

export async function createPortfolioItem(
  input: CreatePortfolioItemInput,
): Promise<DbPortfolioItem> {
  const supabase = requireSupabaseClient();

  const normalizedMime = input.file.type.trim().toLowerCase();
  const ext = MIME_TO_EXT[normalizedMime];
  if (!ext) {
    throw new Error('Format non supporté. Utilisez JPG, PNG, WebP ou AVIF.');
  }

  if (!Number.isFinite(input.file.size) || input.file.size <= 0) {
    throw new Error('Le fichier image est vide.');
  }

  if (input.file.size > MAX_PORTFOLIO_FILE_BYTES) {
    throw new Error('Image trop volumineuse (maximum 15 Mo).');
  }

  const safeBase = input.file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .slice(0, 48);
  const storagePath = `${input.category}/${Date.now()}-${safeBase || 'photo'}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PORTFOLIO_BUCKET)
    .upload(storagePath, input.file, {
      contentType: normalizedMime,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Échec de l’upload : ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(PORTFOLIO_BUCKET)
    .getPublicUrl(storagePath);

  const { data, error: insertError } = await supabase
    .from('portfolio_items')
    .insert({
      category: input.category,
      title: input.title.trim(),
      location: input.location?.trim() || null,
      image_url: urlData.publicUrl,
      storage_path: storagePath,
      is_featured: input.isFeatured ?? false,
      is_published: input.isPublished ?? true,
      sort_order: input.sortOrder ?? 0,
      created_by: input.createdBy ?? null,
    })
    .select(
      'id, category, title, location, image_url, storage_path, is_featured, is_published, sort_order, created_by, created_at, updated_at',
    )
    .single();

  if (insertError) {
    // Nettoyage du fichier orphelin en cas d'erreur d'insertion
    const { error: rmErr } = await supabase.storage
      .from(PORTFOLIO_BUCKET)
      .remove([storagePath]);
    if (rmErr) {
      console.warn('Échec nettoyage portfolio storage:', rmErr.message);
    }
    throw new Error(insertError.message);
  }

  return data as DbPortfolioItem;
}

export async function updatePortfolioItem(
  id: string,
  patch: Partial<
    Pick<
      DbPortfolioItem,
      'category' | 'title' | 'location' | 'is_featured' | 'is_published' | 'sort_order'
    >
  >,
): Promise<DbPortfolioItem> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('portfolio_items')
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(
      'id, category, title, location, image_url, storage_path, is_featured, is_published, sort_order, created_by, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as DbPortfolioItem;
}

export async function deletePortfolioItem(
  id: string,
  storagePath?: string | null,
): Promise<void> {
  const supabase = requireSupabaseClient();

  const { error } = await supabase
    .from('portfolio_items')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(error.message);
  }

  if (storagePath) {
    const { error: rmErr } = await supabase.storage
      .from(PORTFOLIO_BUCKET)
      .remove([storagePath]);
    if (rmErr) {
      console.warn('Échec suppression fichier portfolio storage:', rmErr.message);
    }
  }
}
