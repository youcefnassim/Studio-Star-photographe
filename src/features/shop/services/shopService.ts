import { isSupabaseConfigured } from '@/lib/env';
import { getSupabaseClient, requireSupabaseClient } from '@/lib/supabase/client';
import {
  normalizeEdgeFunctionError,
  normalizeServiceError,
  ServiceError,
} from '@/services/supabaseService';
import type { Database } from '@/types/database.types';
import type {
  ShopCategory,
  ShopCondition,
  ShopOrderRow,
  ShopOrderStatus,
  ShopProductRow,
  ShopPublicConfig,
  SubmitShopOrderPayload,
  SubmitShopOrderResult,
} from '@/features/shop/types/shop.types';

const SHOP_BUCKET = 'public-shop';
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const MAX_PRODUCT_IMAGE_BYTES = 15 * 1024 * 1024;

export interface UpsertShopProductInput {
  name: string;
  category: ShopCategory;
  brand?: string | null;
  sku?: string | null;
  condition: ShopCondition;
  short_description?: string | null;
  description?: string | null;
  specs: string[];
  price: number;
  compare_at_price?: number | null;
  stock_quantity: number;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  imageFile?: File | null;
  removeImage?: boolean;
  createdBy?: string | null;
}

async function uploadProductImage(
  file: File,
  category: ShopCategory,
): Promise<{ publicUrl: string; storagePath: string }> {
  const supabase = requireSupabaseClient();
  const normalizedMime = file.type.trim().toLowerCase();
  const ext = MIME_TO_EXT[normalizedMime];
  if (!ext) {
    throw new ServiceError(
      'Format image non supporté. Utilisez JPG, PNG, WebP ou AVIF.',
    );
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new ServiceError('Le fichier image est vide.');
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ServiceError('Image trop volumineuse (maximum 15 Mo).');
  }

  const safeBase = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .slice(0, 48);
  const storagePath = `${category}/${Date.now()}-${safeBase || 'product'}.${ext}`;

  const { error } = await supabase.storage
    .from(SHOP_BUCKET)
    .upload(storagePath, file, {
      contentType: normalizedMime,
      upsert: false,
    });

  if (error) {
    throw normalizeServiceError(error, "Échec de l'upload de l'image produit.");
  }

  const { data } = supabase.storage.from(SHOP_BUCKET).getPublicUrl(storagePath);
  return { publicUrl: data.publicUrl, storagePath };
}

async function removeStorageObject(storagePath: string | null | undefined) {
  if (!storagePath) return;
  const supabase = requireSupabaseClient();
  const { error } = await supabase.storage
    .from(SHOP_BUCKET)
    .remove([storagePath]);
  if (error) {
    console.warn('Échec nettoyage image produit storage:', error.message);
  }
}

export async function fetchPublicShopProducts(): Promise<ShopProductRow[]> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('shop_products')
    .select('*')
    .eq('is_published', true)
    .order('is_featured', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger les produits du magasin.',
    );
  }

  return (data ?? []).map((row) => ({
    ...row,
    price: Number(row.price),
    compare_at_price:
      row.compare_at_price === null ? null : Number(row.compare_at_price),
  }));
}

export async function submitShopOrder(
  payload: SubmitShopOrderPayload,
): Promise<SubmitShopOrderResult> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.functions.invoke<SubmitShopOrderResult>(
    'create-shop-order',
    { body: payload },
  );

  if (error) {
    throw await normalizeEdgeFunctionError(
      error,
      "Impossible d'enregistrer votre commande.",
    );
  }
  if (!data?.orderCode) {
    throw new ServiceError('Réponse invalide lors de la commande.');
  }
  return data;
}

export async function fetchAdminShopProducts(): Promise<ShopProductRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('shop_products')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger le catalogue magasin.',
    );
  }

  return (data ?? []).map((row) => ({
    ...row,
    price: Number(row.price),
    compare_at_price:
      row.compare_at_price === null ? null : Number(row.compare_at_price),
  }));
}

export async function createShopProduct(
  input: UpsertShopProductInput,
): Promise<ShopProductRow> {
  const supabase = requireSupabaseClient();

  let uploaded: { publicUrl: string; storagePath: string } | null = null;
  if (input.imageFile) {
    uploaded = await uploadProductImage(input.imageFile, input.category);
  }

  const { data, error } = await supabase
    .from('shop_products')
    .insert({
      name: input.name.trim(),
      category: input.category,
      brand: input.brand?.trim() || null,
      sku: input.sku?.trim() || null,
      condition: input.condition,
      short_description: input.short_description?.trim() || null,
      description: input.description?.trim() || null,
      specs: input.specs,
      price: Math.max(0, Number(input.price)),
      compare_at_price:
        input.compare_at_price !== null &&
        input.compare_at_price !== undefined &&
        Number.isFinite(Number(input.compare_at_price)) &&
        Number(input.compare_at_price) > 0
          ? Number(input.compare_at_price)
          : null,
      stock_quantity: Math.max(0, Math.floor(Number(input.stock_quantity))),
      image_url: uploaded?.publicUrl ?? null,
      storage_path: uploaded?.storagePath ?? null,
      is_featured: input.is_featured,
      is_published: input.is_published,
      sort_order: Math.floor(Number(input.sort_order) || 0),
      created_by: input.createdBy ?? null,
    })
    .select('*')
    .single();

  if (error) {
    if (uploaded) {
      await removeStorageObject(uploaded.storagePath);
    }
    throw normalizeServiceError(error, 'Impossible de créer ce produit.');
  }

  return {
    ...data,
    price: Number(data.price),
    compare_at_price:
      data.compare_at_price === null ? null : Number(data.compare_at_price),
  };
}

export async function updateShopProduct(
  id: string,
  input: Partial<UpsertShopProductInput>,
  previousStoragePath?: string | null,
): Promise<ShopProductRow> {
  const supabase = requireSupabaseClient();

  let uploaded: { publicUrl: string; storagePath: string } | null = null;
  if (input.imageFile) {
    uploaded = await uploadProductImage(
      input.imageFile,
      input.category ?? 'accessories',
    );
  }

  const updatePayload: Database['public']['Tables']['shop_products']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) updatePayload.name = input.name.trim();
  if (input.category !== undefined) updatePayload.category = input.category;
  if (input.brand !== undefined) updatePayload.brand = input.brand?.trim() || null;
  if (input.sku !== undefined) updatePayload.sku = input.sku?.trim() || null;
  if (input.condition !== undefined) updatePayload.condition = input.condition;
  if (input.short_description !== undefined) {
    updatePayload.short_description = input.short_description?.trim() || null;
  }
  if (input.description !== undefined) {
    updatePayload.description = input.description?.trim() || null;
  }
  if (input.specs !== undefined) updatePayload.specs = input.specs;
  if (input.price !== undefined) {
    updatePayload.price = Math.max(0, Number(input.price));
  }
  if (input.compare_at_price !== undefined) {
    updatePayload.compare_at_price =
      input.compare_at_price !== null &&
      Number.isFinite(Number(input.compare_at_price)) &&
      Number(input.compare_at_price) > 0
        ? Number(input.compare_at_price)
        : null;
  }
  if (input.stock_quantity !== undefined) {
    updatePayload.stock_quantity = Math.max(
      0,
      Math.floor(Number(input.stock_quantity)),
    );
  }
  if (input.is_featured !== undefined) {
    updatePayload.is_featured = input.is_featured;
  }
  if (input.is_published !== undefined) {
    updatePayload.is_published = input.is_published;
  }
  if (input.sort_order !== undefined) {
    updatePayload.sort_order = Math.floor(Number(input.sort_order) || 0);
  }

  if (uploaded) {
    updatePayload.image_url = uploaded.publicUrl;
    updatePayload.storage_path = uploaded.storagePath;
  } else if (input.removeImage) {
    updatePayload.image_url = null;
    updatePayload.storage_path = null;
  }

  const { data, error } = await supabase
    .from('shop_products')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    if (uploaded) {
      await removeStorageObject(uploaded.storagePath);
    }
    throw normalizeServiceError(error, 'Impossible de modifier ce produit.');
  }

  if ((uploaded || input.removeImage) && previousStoragePath) {
    await removeStorageObject(previousStoragePath);
  }

  return {
    ...data,
    price: Number(data.price),
    compare_at_price:
      data.compare_at_price === null ? null : Number(data.compare_at_price),
  };
}

export async function deleteShopProduct(
  id: string,
  storagePath?: string | null,
): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.from('shop_products').delete().eq('id', id);
  if (error) {
    throw normalizeServiceError(error, 'Impossible de supprimer ce produit.');
  }
  if (storagePath) {
    await removeStorageObject(storagePath);
  }
}

export async function fetchAdminShopOrders(): Promise<ShopOrderRow[]> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('shop_orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de charger les commandes magasin.',
    );
  }

  return (data ?? []).map((row) => ({
    ...row,
    total_amount: Number(row.total_amount),
  }));
}

export async function updateShopOrder(
  id: string,
  patch: { status?: ShopOrderStatus; admin_notes?: string | null },
): Promise<ShopOrderRow> {
  const supabase = requireSupabaseClient();
  const { data, error } = await supabase
    .from('shop_orders')
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de mettre à jour la commande.',
    );
  }

  return {
    ...data,
    total_amount: Number(data.total_amount),
  };
}

export async function deleteShopOrder(id: string): Promise<void> {
  const supabase = requireSupabaseClient();
  const { error } = await supabase.from('shop_orders').delete().eq('id', id);
  if (error) {
    throw normalizeServiceError(error, 'Impossible de supprimer la commande.');
  }
}

export async function fetchShopPublicConfig(): Promise<ShopPublicConfig> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) {
    return { whatsappEnabled: true, whatsappNumber: null };
  }

  const { data, error } = await supabase
    .from('shop_public_config')
    .select('whatsapp_enabled, whatsapp_number')
    .eq('id', true)
    .maybeSingle();

  if (error || !data) {
    return { whatsappEnabled: true, whatsappNumber: null };
  }

  return {
    whatsappEnabled: data.whatsapp_enabled,
    whatsappNumber: data.whatsapp_number?.trim() || null,
  };
}

export async function updateShopPublicConfig(params: {
  whatsappEnabled: boolean;
  whatsappNumber: string | null;
  updatedBy?: string | null;
}): Promise<ShopPublicConfig> {
  const supabase = requireSupabaseClient();
  const cleanNumber = params.whatsappNumber?.trim() || null;

  const { data, error } = await supabase
    .from('shop_public_config')
    .upsert({
      id: true,
      whatsapp_enabled: params.whatsappEnabled,
      whatsapp_number: cleanNumber,
      updated_by: params.updatedBy ?? null,
      updated_at: new Date().toISOString(),
    })
    .select('whatsapp_enabled, whatsapp_number')
    .single();

  if (error) {
    throw normalizeServiceError(
      error,
      'Impossible de sauvegarder la configuration WhatsApp du magasin.',
    );
  }

  return {
    whatsappEnabled: data.whatsapp_enabled,
    whatsappNumber: data.whatsapp_number?.trim() || null,
  };
}

