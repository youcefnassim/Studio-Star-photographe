import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { ROUTES } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label, Textarea } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import { TurnstileWidget } from '@/components/ui/TurnstileWidget';
import {
  ALGERIA_WILAYAS,
  getCommuneLabel,
  getWilayaLabel,
} from '@/data/algeriaLocations';
import { getLocalizedStudioContact } from '@/features/public/data/publicEditorialContent';
import {
  fetchPublicShopProducts,
  fetchShopPublicConfig,
  submitShopOrder,
} from '@/features/shop/services/shopService';
import {
  computeCartSummary,
  computeDiscountPercent,
  SHOP_CATEGORIES,
  SHOP_CONDITIONS,
  type ShopCartItem,
  type ShopCategory,
  type ShopCondition,
  type ShopDeliveryMethod,
  type ShopProductRow,
  type SubmitShopOrderResult,
} from '@/features/shop/types/shop.types';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { env } from '@/lib/env';
import { cn } from '@/utils/cn';
import { formatPriceDZD } from '@/utils/format';
import { buildWhatsAppUrl } from '@/utils/whatsapp';

const CART_STORAGE_KEY = 'studio_photostar_shop_cart_v1';

type SortMode = 'featured' | 'price_asc' | 'price_desc' | 'newest';

function loadInitialCart(): ShopCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ShopCartItem =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as ShopCartItem).productId === 'string' &&
              Number.isInteger((item as ShopCartItem).quantity) &&
              (item as ShopCartItem).quantity > 0,
          ),
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

function saveCart(next: ShopCartItem[]) {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Stockage local indisponible (navigation privée stricte)
  }
}

export function ShopPage() {
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const contactInfo = getLocalizedStudioContact(locale);

  const [cart, setCart] = useState<ShopCartItem[]>(loadInitialCart);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ShopCategory>('all');
  const [selectedCondition, setSelectedCondition] = useState<'all' | ShopCondition>('all');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [detailProduct, setDetailProduct] = useState<ShopProductRow | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderResult, setOrderResult] = useState<SubmitShopOrderResult | null>(null);

  // Formulaire de commande
  const [deliveryMethod, setDeliveryMethod] = useState<ShopDeliveryMethod>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [selectedWilayaCode, setSelectedWilayaCode] = useState<string>('');
  const [selectedCommune, setSelectedCommune] = useState<string>('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(true);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetTick, setTurnstileResetTick] = useState(0);

  const productsQuery = useQuery({
    queryKey: ['public-shop-products'],
    queryFn: fetchPublicShopProducts,
  });

  const shopConfigQuery = useQuery({
    queryKey: ['shop-public-config'],
    queryFn: fetchShopPublicConfig,
    staleTime: 60_000,
  });

  const whatsappEnabled = shopConfigQuery.data?.whatsappEnabled ?? true;
  const shopWhatsAppPhone =
    shopConfigQuery.data?.whatsappNumber || contactInfo.phoneDisplay;

  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data],
  );

  const updateCart = (updater: (prev: ShopCartItem[]) => ShopCartItem[]) => {
    setCart((prev) => {
      const next = updater(prev);
      saveCart(next);
      return next;
    });
  };

  const cartSummary = useMemo(
    () => computeCartSummary(cart, products),
    [cart, products],
  );

  const addToCart = (product: ShopProductRow, qty = 1) => {
    if (product.stock_quantity <= 0) return;
    updateCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        const nextQty = Math.min(
          existing.quantity + qty,
          product.stock_quantity,
          20,
        );
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: nextQty } : item,
        );
      }
      if (prev.length >= 20) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          quantity: Math.min(Math.max(1, qty), product.stock_quantity, 20),
        },
      ];
    });
    notify({
      tone: 'success',
      title: t.shop.addedToCart,
      description: product.name,
    });
  };

  const setItemQuantity = (product: ShopProductRow, qty: number) => {
    if (qty <= 0) {
      updateCart((prev) => prev.filter((item) => item.productId !== product.id));
      return;
    }
    const clamped = Math.min(qty, product.stock_quantity, 20);
    updateCart((prev) =>
      prev.map((item) =>
        item.productId === product.id ? { ...item, quantity: clamped } : item,
      ),
    );
  };

  const removeFromCart = (productId: string) => {
    updateCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = products.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedCondition !== 'all' && item.condition !== selectedCondition) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        item.name,
        item.brand ?? '',
        item.sku ?? '',
        item.short_description ?? '',
        item.description ?? '',
        t.shop.categories[item.category],
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    const sorted = [...list];
    if (sortMode === 'price_asc') {
      sorted.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortMode === 'price_desc') {
      sorted.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortMode === 'newest') {
      sorted.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    } else {
      sorted.sort((a, b) => {
        if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
        return a.sort_order - b.sort_order;
      });
    }
    return sorted;
  }, [products, search, selectedCategory, selectedCondition, sortMode, t]);

  const conditionOptions: LuxurySelectOption<'all' | ShopCondition>[] = [
    { value: 'all', label: t.shop.allConditions },
    ...SHOP_CONDITIONS.map((c) => ({ value: c, label: t.shop.conditions[c] })),
  ];

  const sortOptions: LuxurySelectOption<SortMode>[] = [
    { value: 'featured', label: t.shop.sortFeatured },
    { value: 'price_asc', label: t.shop.sortPriceAsc },
    { value: 'price_desc', label: t.shop.sortPriceDesc },
    { value: 'newest', label: t.shop.sortNewest },
  ];

  const wilayaOptions = useMemo<LuxurySelectOption<string>[]>(
    () =>
      ALGERIA_WILAYAS.map((w) => ({
        value: String(w.code),
        label: getWilayaLabel(w, locale),
      })),
    [locale],
  );

  const selectedWilayaObj = useMemo(
    () =>
      ALGERIA_WILAYAS.find((w) => String(w.code) === selectedWilayaCode) ?? null,
    [selectedWilayaCode],
  );

  const communeOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    if (!selectedWilayaObj) return [];
    return selectedWilayaObj.communes.map((c) => {
      const label = getCommuneLabel(c, locale);
      return { value: label, label };
    });
  }, [selectedWilayaObj, locale]);

  const orderMutation = useMutation({
    mutationFn: submitShopOrder,
    onSuccess: async (res) => {
      setOrderResult(res);
      updateCart(() => []);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setAddress('');
      setNotes('');
      setHoneypot('');
      setTurnstileToken(null);
      setTurnstileResetTick((tick) => tick + 1);
      if (autoOpenWhatsApp && res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      await queryClient.invalidateQueries({ queryKey: ['public-shop-products'] });
      notify({
        tone: 'success',
        title: t.shop.orderSuccessTitle,
        description: `${t.shop.orderRefLabel}: ${res.orderCode}`,
      });
    },
    onError: (err) => {
      setTurnstileToken(null);
      setTurnstileResetTick((tick) => tick + 1);
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const directCartWhatsAppUrl = useMemo(() => {
    if (!whatsappEnabled || cartSummary.lines.length === 0) return '';
    const lines = [
      'Bonjour Studio Photostar,',
      'Je souhaite commander les articles suivants depuis le magasin :',
      ...cartSummary.lines.map(
        (line) =>
          `• ${line.quantity}× ${line.product.name} (${formatPriceDZD(line.lineTotal, locale)})`,
      ),
      `Total estimé : ${formatPriceDZD(cartSummary.subtotal, locale)}`,
      ...(selectedWilayaObj
        ? [
            `Lieu : ${selectedWilayaObj.name_fr}${selectedCommune ? ` — ${selectedCommune}` : ''}`,
          ]
        : []),
      ...(customerName.trim() ? [`Nom : ${customerName.trim()}`] : []),
      ...(customerPhone.trim() ? [`Tél : ${customerPhone.trim()}`] : []),
    ];
    return buildWhatsAppUrl(shopWhatsAppPhone, lines.join('\n'));
  }, [
    whatsappEnabled,
    cartSummary,
    locale,
    selectedWilayaObj,
    selectedCommune,
    customerName,
    customerPhone,
    shopWhatsAppPhone,
  ]);

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartSummary.lines.length === 0) return;
    if (!selectedWilayaObj || !selectedCommune) {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: t.shop.wilayaLabel,
      });
      return;
    }
    if (env.turnstileSiteKey && !turnstileToken) {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: t.booking.turnstileActive,
      });
      return;
    }

    orderMutation.mutate({
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      customer_email: customerEmail.trim() || undefined,
      wilaya: selectedWilayaObj.name_fr,
      commune: selectedCommune,
      address: address.trim() || undefined,
      delivery_method: deliveryMethod,
      notes: notes.trim() || undefined,
      items: cartSummary.lines.map((line) => ({
        product_id: line.product.id,
        quantity: line.quantity,
      })),
      turnstile_token: turnstileToken ?? undefined,
      honeypot,
    });
  };

  const renderStockBadge = (stock: number) => {
    if (stock <= 0) {
      return <Badge tone="danger">{t.shop.outOfStock}</Badge>;
    }
    if (stock <= 3) {
      return (
        <Badge tone="warning">
          {t.shop.lowStock} ({stock})
        </Badge>
      );
    }
    return <Badge tone="success">{t.shop.inStock}</Badge>;
  };

  const openCartModal = () => {
    setOrderResult(null);
    setCartOpen(true);
  };

  return (
    <div className="bg-ivory">
      {/* Bannière éditoriale */}
      <section className="bg-obsidian py-16 text-ivory sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-end lg:px-8">
          <div>
            <Badge tone="champagne">{t.shop.badge}</Badge>
            <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium text-ivory sm:text-6xl">
              {t.shop.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-beige/80">
              {t.shop.description}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Button
              variant="champagne"
              size="lg"
              leftIcon={<ShoppingBag className="h-4 w-4" />}
              onClick={openCartModal}
            >
              {t.shop.cartTitle}
              {cartSummary.itemCount > 0 && (
                <span className="ms-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-obsidian px-1.5 text-[10px] font-bold text-champagne-soft">
                  {cartSummary.itemCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      </section>

      {/* Barre de filtres & catalogue */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="space-y-5">
          {/* Catégories */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={cn(
                'shrink-0 rounded-full border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer',
                selectedCategory === 'all'
                  ? 'border-obsidian bg-obsidian text-champagne-soft'
                  : 'border-border-light bg-white text-obsidian/75 hover:border-champagne hover:text-obsidian',
              )}
            >
              {t.shop.allCategories}
            </button>
            {SHOP_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  'shrink-0 rounded-full border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer',
                  selectedCategory === category
                    ? 'border-obsidian bg-obsidian text-champagne-soft'
                    : 'border-border-light bg-white text-obsidian/75 hover:border-champagne hover:text-obsidian',
                )}
              >
                {t.shop.categories[category]}
              </button>
            ))}
          </div>

          {/* Recherche, état, tri */}
          <div className="grid gap-3 rounded-md border border-border-light bg-white p-3.5 shadow-editorial md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-gray" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.shop.searchPlaceholder}
                className="ps-9"
              />
            </div>
            <div className="md:col-span-3">
              <LuxurySelect
                value={selectedCondition}
                options={conditionOptions}
                onChange={(val) => setSelectedCondition(val)}
              />
            </div>
            <div className="md:col-span-3">
              <LuxurySelect
                value={sortMode}
                options={sortOptions}
                onChange={(val) => setSortMode(val)}
              />
            </div>
          </div>
        </div>

        <div className="mt-10">
          {productsQuery.isLoading && <LoadingState rows={6} />}

          {productsQuery.isError && (
            <ErrorState
              description={
                productsQuery.error instanceof Error
                  ? productsQuery.error.message
                  : t.common.errorTitle
              }
              onRetry={() => void productsQuery.refetch()}
            />
          )}

          {!productsQuery.isLoading &&
            !productsQuery.isError &&
            filteredProducts.length === 0 && (
              <EmptyState
                title={t.shop.emptyTitle}
                description={t.shop.emptyDesc}
                action={
                  <Link to={ROUTES.CONTACT}>
                    <Button variant="champagne">{t.shop.emptyCta}</Button>
                  </Link>
                }
              />
            )}

          {!productsQuery.isLoading &&
            !productsQuery.isError &&
            filteredProducts.length > 0 && (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product) => {
                  const discount = computeDiscountPercent(
                    Number(product.price),
                    product.compare_at_price,
                  );
                  const outOfStock = product.stock_quantity <= 0;

                  return (
                    <article
                      key={product.id}
                      className="group flex flex-col overflow-hidden rounded-md border border-border-light bg-white shadow-editorial transition-all duration-200 hover:-translate-y-0.5 hover:border-champagne/60 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDetailProduct(product);
                          setDetailQty(1);
                        }}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted text-start cursor-pointer"
                      >
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-charcoal/5 to-champagne/15 text-stone-gray/60">
                            <Camera className="h-12 w-12" />
                          </div>
                        )}
                        <div className="absolute start-2.5 top-2.5 flex flex-wrap gap-1.5">
                          {product.is_featured && (
                            <Badge tone="champagne" className="gap-1">
                              <Sparkles className="h-3 w-3" />
                              {t.shop.featuredLabel}
                            </Badge>
                          )}
                          {discount && (
                            <Badge tone="danger">-{discount}%</Badge>
                          )}
                        </div>
                        <div className="absolute end-2.5 top-2.5">
                          <Badge tone="obsidian">
                            {t.shop.conditions[product.condition]}
                          </Badge>
                        </div>
                      </button>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-champagne-deep">
                          <span className="truncate">
                            {product.brand || t.shop.categories[product.category]}
                          </span>
                          {renderStockBadge(product.stock_quantity)}
                        </div>

                        <h2 className="mt-2 font-display text-xl font-medium leading-snug text-obsidian">
                          {product.name}
                        </h2>

                        {product.short_description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-gray">
                            {product.short_description}
                          </p>
                        )}

                        <div className="mt-auto pt-4">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-lg font-semibold text-obsidian">
                              {formatPriceDZD(Number(product.price), locale)}
                            </span>
                            {product.compare_at_price !== null &&
                              Number(product.compare_at_price) >
                                Number(product.price) && (
                                <span className="text-xs text-stone-gray line-through">
                                  {formatPriceDZD(
                                    Number(product.compare_at_price),
                                    locale,
                                  )}
                                </span>
                              )}
                          </div>

                          <div className="mt-3 flex gap-2">
                            <Button
                              type="button"
                              variant="champagne"
                              size="sm"
                              className="flex-1"
                              disabled={outOfStock}
                              leftIcon={<ShoppingCart className="h-3.5 w-3.5" />}
                              onClick={() => addToCart(product, 1)}
                            >
                              {outOfStock ? t.shop.outOfStock : t.shop.addToCart}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setDetailProduct(product);
                                setDetailQty(1);
                              }}
                            >
                              {t.shop.viewDetails}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
        </div>
      </section>

      {/* Modale fiche produit */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name ?? ''}
        description={
          detailProduct
            ? `${t.shop.categories[detailProduct.category]}${detailProduct.brand ? ` · ${detailProduct.brand}` : ''}`
            : undefined
        }
        size="lg"
      >
        {detailProduct && (
          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-6">
              <div className="overflow-hidden rounded-md border border-border-light bg-surface-muted aspect-[4/3]">
                {detailProduct.image_url ? (
                  <img
                    src={detailProduct.image_url}
                    alt={detailProduct.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-stone-gray/60">
                    <Camera className="h-14 w-14" />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col space-y-4 md:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="obsidian">
                  {t.shop.conditions[detailProduct.condition]}
                </Badge>
                {renderStockBadge(detailProduct.stock_quantity)}
                {detailProduct.sku && (
                  <Badge tone="ivory">
                    {t.shop.skuLabel}: {detailProduct.sku}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-2.5">
                <p className="text-2xl font-semibold text-obsidian">
                  {formatPriceDZD(Number(detailProduct.price), locale)}
                </p>
                {detailProduct.compare_at_price !== null &&
                  Number(detailProduct.compare_at_price) >
                    Number(detailProduct.price) && (
                    <span className="text-sm text-stone-gray line-through">
                      {formatPriceDZD(
                        Number(detailProduct.compare_at_price),
                        locale,
                      )}
                    </span>
                  )}
              </div>

              {(detailProduct.description || detailProduct.short_description) && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-obsidian/80">
                  {detailProduct.description || detailProduct.short_description}
                </p>
              )}

              {detailProduct.specs.length > 0 && (
                <div className="rounded-md border border-border-light bg-ivory/60 p-3.5">
                  <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-champagne-deep">
                    {t.shop.specsTitle}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-obsidian/85">
                    {detailProduct.specs.map((spec, idx) => (
                      <li key={`${spec}-${idx}`} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-champagne" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {detailProduct.stock_quantity > 0 && (
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-xs font-medium uppercase tracking-[0.1em] text-stone-gray">
                    {t.shop.quantityLabel}
                  </span>
                  <div className="inline-flex items-center rounded-sm border border-border-light bg-white">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="p-2 text-obsidian hover:bg-ivory cursor-pointer"
                      aria-label="-"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold">
                      {detailQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailQty((q) =>
                          Math.min(detailProduct.stock_quantity, 20, q + 1),
                        )
                      }
                      className="p-2 text-obsidian hover:bg-ivory cursor-pointer"
                      aria-label="+"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-auto flex flex-col gap-2 pt-2">
                <Button
                  type="button"
                  variant="champagne"
                  disabled={detailProduct.stock_quantity <= 0}
                  leftIcon={<ShoppingCart className="h-4 w-4" />}
                  onClick={() => {
                    addToCart(detailProduct, detailQty);
                    setDetailProduct(null);
                  }}
                >
                  {detailProduct.stock_quantity <= 0
                    ? t.shop.outOfStock
                    : t.shop.addToCart}
                </Button>
                {whatsappEnabled && (
                  <a
                    href={buildWhatsAppUrl(
                      shopWhatsAppPhone,
                      `Bonjour Studio Photostar, je souhaite des informations sur : ${detailProduct.name} (${formatPriceDZD(Number(detailProduct.price), locale)})`,
                    )}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-border-light bg-white px-4 text-xs font-semibold tracking-[0.12em] uppercase text-obsidian transition-colors hover:border-[#25D366] hover:text-[#128C7E]"
                  >
                    <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                    {t.shop.whatsappInquiry}
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modale Panier & Commande */}
      <Modal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={orderResult ? t.shop.orderSuccessTitle : t.shop.cartTitle}
        description={orderResult ? undefined : t.shop.checkoutNote}
        size="xl"
      >
        {orderResult ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-champagne-deep">
                {t.shop.orderRefLabel}: {orderResult.orderCode}
              </p>
              <h3 className="mt-1 font-display text-3xl font-medium text-obsidian">
                {t.shop.orderSuccessTitle}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-stone-gray">
                {t.shop.orderSuccessDesc}
              </p>
            </div>

            <div className="mx-auto max-w-md rounded-md border border-border-light bg-ivory/60 p-4 text-start text-sm">
              <ul className="divide-y divide-border-light">
                {orderResult.items.map((item) => (
                  <li
                    key={item.product_id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="text-obsidian">
                      {item.quantity}× {item.name}
                    </span>
                    <span className="shrink-0 font-medium text-obsidian">
                      {formatPriceDZD(item.line_total, locale)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between border-t border-border-light pt-3 text-base font-semibold text-obsidian">
                <span>{t.shop.orderTotalLabel}</span>
                <span>{formatPriceDZD(orderResult.totalAmount, locale)}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {orderResult.whatsappUrl && (
                <a
                  href={orderResult.whatsappUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-11 items-center gap-2 rounded-sm bg-[#25D366] px-5 text-xs font-semibold tracking-[0.12em] uppercase text-white transition-opacity hover:opacity-90"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  {t.shop.sendViaWhatsapp}
                </a>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOrderResult(null);
                  setCartOpen(false);
                }}
              >
                {t.shop.continueShopping}
              </Button>
            </div>
          </div>
        ) : cartSummary.lines.length === 0 ? (
          <EmptyState
            title={t.shop.cartEmptyTitle}
            description={t.shop.cartEmptyDesc}
            icon={<Package className="h-10 w-10 text-stone-gray/60" />}
            action={
              <Button variant="champagne" onClick={() => setCartOpen(false)}>
                {t.shop.continueShopping}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Liste articles */}
            <div className="space-y-3 lg:col-span-5">
              <ul className="divide-y divide-border-light rounded-md border border-border-light bg-ivory/40">
                {cartSummary.lines.map(({ product, quantity, lineTotal }) => (
                  <li key={product.id} className="flex gap-3 p-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-sm bg-surface-muted">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-stone-gray/50">
                          <Camera className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-obsidian">
                        {product.name}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {formatPriceDZD(Number(product.price), locale)}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-sm border border-border-light bg-white">
                          <button
                            type="button"
                            onClick={() => setItemQuantity(product, quantity - 1)}
                            className="p-1 text-obsidian hover:bg-ivory cursor-pointer"
                            aria-label="-"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-6 text-center text-xs font-semibold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setItemQuantity(product, quantity + 1)}
                            disabled={quantity >= product.stock_quantity || quantity >= 20}
                            className="p-1 text-obsidian hover:bg-ivory disabled:opacity-40 cursor-pointer"
                            aria-label="+"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-obsidian">
                            {formatPriceDZD(lineTotal, locale)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            className="rounded-sm p-1 text-stone-gray hover:bg-danger/10 hover:text-danger cursor-pointer"
                            aria-label={t.common.close}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between rounded-md border border-champagne/40 bg-champagne/10 px-4 py-3 text-base font-semibold text-obsidian">
                <span>{t.shop.subtotalLabel}</span>
                <span>{formatPriceDZD(cartSummary.subtotal, locale)}</span>
              </div>

              {directCartWhatsAppUrl && (
                <a
                  href={directCartWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-[#25D366] px-4 text-xs font-semibold tracking-[0.1em] uppercase text-white transition-opacity hover:opacity-90"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  {t.shop.orderViaWhatsappDirect}
                </a>
              )}
            </div>

            {/* Formulaire commande */}
            <form
              onSubmit={handleCheckoutSubmit}
              className="space-y-4 lg:col-span-7"
            >
              <h3 className="font-display text-2xl font-medium text-obsidian">
                {t.shop.checkoutTitle}
              </h3>

              {/* Honeypot anti-spam */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="shop-website">Website</label>
                <input
                  id="shop-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* Mode de remise */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('delivery')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-sm border px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer',
                    deliveryMethod === 'delivery'
                      ? 'border-champagne bg-champagne/15 text-obsidian'
                      : 'border-border-light bg-white text-stone-gray hover:border-champagne/50',
                  )}
                >
                  <Truck className="h-4 w-4" />
                  {t.shop.deliveryHome}
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('pickup')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-sm border px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer',
                    deliveryMethod === 'pickup'
                      ? 'border-champagne bg-champagne/15 text-obsidian'
                      : 'border-border-light bg-white text-stone-gray hover:border-champagne/50',
                  )}
                >
                  <Store className="h-4 w-4" />
                  {t.shop.deliveryPickup}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="shop-name">{t.shop.fullNameLabel}</Label>
                  <Input
                    id="shop-name"
                    required
                    minLength={2}
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="shop-phone">{t.shop.phoneLabel}</Label>
                  <Input
                    id="shop-phone"
                    type="tel"
                    required
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="shop-email">{t.shop.emailOptionalLabel}</Label>
                <Input
                  id="shop-email"
                  type="email"
                  dir="ltr"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>{t.shop.wilayaLabel}</Label>
                  <LuxurySelect
                    value={selectedWilayaCode}
                    options={wilayaOptions}
                    placeholder={t.booking.wilayaPlaceholder}
                    searchable
                    searchPlaceholder={t.booking.searchLocationPlaceholder}
                    noResultsLabel={t.booking.noLocationMatch}
                    onChange={(val) => {
                      setSelectedWilayaCode(val);
                      setSelectedCommune('');
                    }}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>{t.shop.communeLabel}</Label>
                  <LuxurySelect
                    value={selectedCommune}
                    options={communeOptions}
                    placeholder={t.booking.communePlaceholder}
                    disabled={!selectedWilayaObj}
                    searchable
                    searchPlaceholder={t.booking.searchLocationPlaceholder}
                    noResultsLabel={t.booking.noLocationMatch}
                    onChange={(val) => setSelectedCommune(val)}
                    className="mt-1"
                  />
                </div>
              </div>

              {deliveryMethod === 'delivery' && (
                <div>
                  <Label htmlFor="shop-address">{t.shop.addressLabel}</Label>
                  <Input
                    id="shop-address"
                    maxLength={300}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}

              {deliveryMethod === 'pickup' && (
                <div className="flex items-start gap-2 rounded-sm border border-champagne/35 bg-champagne/10 px-3 py-2.5 text-xs text-obsidian">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne-deep" />
                  <span>{contactInfo.address}</span>
                </div>
              )}

              <div>
                <Label htmlFor="shop-notes">{t.shop.notesLabel}</Label>
                <Textarea
                  id="shop-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1"
                />
              </div>

              {whatsappEnabled && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-obsidian/85">
                  <input
                    type="checkbox"
                    checked={autoOpenWhatsApp}
                    onChange={(e) => setAutoOpenWhatsApp(e.target.checked)}
                    className="accent-[#25D366]"
                  />
                  <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 text-[#25D366]" />
                  <span>{t.shop.alsoSendWhatsapp}</span>
                </label>
              )}

              <TurnstileWidget
                label={t.booking.turnstileActive}
                resetTick={turnstileResetTick}
                onTokenChange={setTurnstileToken}
              />

              <div className="flex justify-end gap-3 border-t border-border-light pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCartOpen(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="champagne"
                  isLoading={orderMutation.isPending}
                  leftIcon={<ShoppingBag className="h-4 w-4" />}
                >
                  {t.shop.submitOrder}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

