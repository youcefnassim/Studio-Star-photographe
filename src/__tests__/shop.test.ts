import { describe, expect, it } from 'vitest';
import {
  computeCartSummary,
  computeDiscountPercent,
  parseOrderItems,
  parseSpecsLines,
  type ShopProductRow,
} from '@/features/shop/types/shop.types';

const SAMPLE_PRODUCTS: ShopProductRow[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Sony A7 IV',
    category: 'cameras',
    brand: 'Sony',
    sku: 'SN-A7IV',
    condition: 'new',
    short_description: 'Hybride plein format',
    description: null,
    specs: ['33 MP', '4K 60fps'],
    price: 380000,
    compare_at_price: 420000,
    stock_quantity: 2,
    image_url: null,
    storage_path: null,
    is_featured: true,
    is_published: true,
    sort_order: 0,
    created_by: null,
    created_at: '2026-12-31T00:00:00Z',
    updated_at: '2026-12-31T00:00:00Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Godox AD200 Pro',
    category: 'lighting',
    brand: 'Godox',
    sku: null,
    condition: 'new',
    short_description: null,
    description: null,
    specs: [],
    price: 65000,
    compare_at_price: null,
    stock_quantity: 0,
    image_url: null,
    storage_path: null,
    is_featured: false,
    is_published: true,
    sort_order: 1,
    created_by: null,
    created_at: '2026-12-31T00:00:00Z',
    updated_at: '2026-12-31T00:00:00Z',
  },
];

describe('shop helpers', () => {
  it('computes discount percentage accurately', () => {
    expect(computeDiscountPercent(380000, 420000)).toBe(10);
    expect(computeDiscountPercent(65000, null)).toBeNull();
    expect(computeDiscountPercent(65000, 60000)).toBeNull();
  });

  it('clamps cart quantities to stock and skips out-of-stock products', () => {
    const summary = computeCartSummary(
      [
        { productId: SAMPLE_PRODUCTS[0].id, quantity: 5 },
        { productId: SAMPLE_PRODUCTS[1].id, quantity: 1 },
      ],
      SAMPLE_PRODUCTS,
    );
    expect(summary.lines).toHaveLength(1);
    expect(summary.itemCount).toBe(2);
    expect(summary.subtotal).toBe(760000);
  });

  it('parses specs lines and order item snapshots safely', () => {
    expect(parseSpecsLines('  33 MP \n\n 4K 60fps  ')).toEqual([
      '33 MP',
      '4K 60fps',
    ]);
    expect(parseOrderItems('invalid')).toEqual([]);
    expect(
      parseOrderItems([
        {
          product_id: 'abc',
          name: 'Batterie',
          unit_price: '4500',
          quantity: '2',
          line_total: '9000',
          image_url: null,
        },
      ]),
    ).toEqual([
      {
        product_id: 'abc',
        name: 'Batterie',
        unit_price: 4500,
        quantity: 2,
        line_total: 9000,
        image_url: null,
      },
    ]);
  });
});

