import type { BadgeTone } from '@/components/ui/Badge';
import type { Database } from '@/types/database.types';

export type ShopCategory =
  | 'cameras'
  | 'lenses'
  | 'lighting'
  | 'tripods_gimbals'
  | 'audio'
  | 'storage_bags'
  | 'drones'
  | 'accessories';

export type ShopCondition = 'new' | 'used' | 'refurbished';

export type ShopOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type ShopDeliveryMethod = 'delivery' | 'pickup';

export type ShopProductRow =
  Database['public']['Tables']['shop_products']['Row'];

export type ShopOrderRow = Database['public']['Tables']['shop_orders']['Row'];

export interface ShopOrderItemSnapshot {
  product_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  image_url: string | null;
}

export interface ShopCartItem {
  productId: string;
  quantity: number;
}

export interface SubmitShopOrderPayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  wilaya: string;
  commune: string;
  address?: string;
  delivery_method: ShopDeliveryMethod;
  notes?: string;
  items: Array<{ product_id: string; quantity: number }>;
  turnstile_token?: string;
  honeypot?: string;
}

export interface ShopPublicConfig {
  whatsappEnabled: boolean;
  whatsappNumber: string | null;
}

export interface SubmitShopOrderResult {
  orderId: string;
  orderCode: string;
  totalAmount: number;
  items: ShopOrderItemSnapshot[];
  status: ShopOrderStatus;
  whatsappUrl: string | null;
  emailDelivered: boolean;
}

export const SHOP_CATEGORIES: readonly ShopCategory[] = [
  'cameras',
  'lenses',
  'lighting',
  'tripods_gimbals',
  'audio',
  'storage_bags',
  'drones',
  'accessories',
] as const;

export const SHOP_CONDITIONS: readonly ShopCondition[] = [
  'new',
  'used',
  'refurbished',
] as const;

export const SHOP_ORDER_STATUSES: readonly ShopOrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
] as const;

export const SHOP_ORDER_STATUS_TONE: Record<ShopOrderStatus, BadgeTone> = {
  pending: 'warning',
  confirmed: 'champagne',
  preparing: 'ivory',
  shipped: 'champagne',
  delivered: 'success',
  cancelled: 'danger',
};

export function parseOrderItems(raw: unknown): ShopOrderItemSnapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
    .map((item) => ({
      product_id: String(item.product_id ?? ''),
      name: String(item.name ?? 'Article'),
      unit_price: Number(item.unit_price ?? 0),
      quantity: Number(item.quantity ?? 0),
      line_total: Number(item.line_total ?? 0),
      image_url:
        typeof item.image_url === 'string' && item.image_url
          ? item.image_url
          : null,
    }));
}

export function computeDiscountPercent(
  price: number,
  compareAtPrice: number | null | undefined,
): number | null {
  if (
    compareAtPrice === null ||
    compareAtPrice === undefined ||
    !Number.isFinite(compareAtPrice) ||
    !Number.isFinite(price) ||
    compareAtPrice <= price ||
    compareAtPrice <= 0
  ) {
    return null;
  }
  const pct = Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
  return pct > 0 ? pct : null;
}

export function computeCartSummary(
  cart: readonly ShopCartItem[],
  products: readonly ShopProductRow[],
): {
  lines: Array<{ product: ShopProductRow; quantity: number; lineTotal: number }>;
  itemCount: number;
  subtotal: number;
} {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lines: Array<{
    product: ShopProductRow;
    quantity: number;
    lineTotal: number;
  }> = [];
  let itemCount = 0;
  let subtotal = 0;

  for (const entry of cart) {
    const product = productMap.get(entry.productId);
    if (!product || !product.is_published || product.stock_quantity <= 0) {
      continue;
    }
    const clampedQty = Math.min(
      Math.max(1, Math.floor(entry.quantity)),
      product.stock_quantity,
      20,
    );
    const lineTotal = Math.round(Number(product.price) * clampedQty * 100) / 100;
    lines.push({ product, quantity: clampedQty, lineTotal });
    itemCount += clampedQty;
    subtotal += lineTotal;
  }

  return { lines, itemCount, subtotal };
}

export function parseSpecsLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20);
}

