import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Eye,
  EyeOff,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label, Textarea } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import {
  createShopProduct,
  deleteShopOrder,
  deleteShopProduct,
  fetchAdminShopOrders,
  fetchAdminShopProducts,
  updateShopOrder,
  updateShopProduct,
} from '@/features/shop/services/shopService';
import {
  parseOrderItems,
  parseSpecsLines,
  SHOP_CATEGORIES,
  SHOP_CONDITIONS,
  SHOP_ORDER_STATUSES,
  SHOP_ORDER_STATUS_TONE,
  type ShopCategory,
  type ShopCondition,
  type ShopOrderRow,
  type ShopOrderStatus,
  type ShopProductRow,
} from '@/features/shop/types/shop.types';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import { cn } from '@/utils/cn';
import { formatPriceDZD } from '@/utils/format';
import { formatDateFr } from '@/utils/statusLabels';
import { buildWhatsAppUrl } from '@/utils/whatsapp';

interface ProductFormState {
  id: string | null;
  name: string;
  category: '' | ShopCategory;
  brand: string;
  sku: string;
  condition: '' | ShopCondition;
  shortDescription: string;
  description: string;
  specsText: string;
  price: string;
  compareAtPrice: string;
  stockQuantity: string;
  sortOrder: string;
  isFeatured: boolean;
  isPublished: boolean;
  existingImageUrl: string | null;
  existingStoragePath: string | null;
  removeImage: boolean;
}

const EMPTY_FORM: ProductFormState = {
  id: null,
  name: '',
  category: '',
  brand: '',
  sku: '',
  condition: '',
  shortDescription: '',
  description: '',
  specsText: '',
  price: '',
  compareAtPrice: '',
  stockQuantity: '',
  sortOrder: '',
  isFeatured: false,
  isPublished: true,
  existingImageUrl: null,
  existingStoragePath: null,
  removeImage: false,
};

export function AdminShopPage() {
  const { profile, studioRole, studioPermissions } = useAuth();
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canManageProducts = hasStudioPermission(
    studioRole,
    'packages:manage',
    studioPermissions,
  );
  const canReadOrders = hasStudioPermission(
    studioRole,
    'bookings:read',
    studioPermissions,
  );
  const canWriteOrders = hasStudioPermission(
    studioRole,
    'bookings:write',
    studioPermissions,
  );

  const [activeTab, setActiveTab] = useState<'products' | 'orders'>(() =>
    canManageProducts ? 'products' : 'orders',
  );
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ShopCategory>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | ShopOrderStatus>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [productToDelete, setProductToDelete] = useState<ShopProductRow | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<ShopOrderRow | null>(null);
  const [noteOrder, setNoteOrder] = useState<ShopOrderRow | null>(null);
  const [adminNoteDraft, setAdminNoteDraft] = useState('');

  const productsQuery = useQuery({
    queryKey: ['admin-shop-products'],
    queryFn: fetchAdminShopProducts,
    enabled: canManageProducts,
  });

  const ordersQuery = useQuery({
    queryKey: ['admin-shop-orders'],
    queryFn: fetchAdminShopOrders,
    enabled: canReadOrders,
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const orders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);

  const stats = useMemo(() => {
    const lowOrOut = products.filter((p) => p.stock_quantity <= 3).length;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const confirmedRevenue = orders
      .filter((o) =>
        ['confirmed', 'preparing', 'shipped', 'delivered'].includes(o.status),
      )
      .reduce((acc, o) => acc + Number(o.total_amount), 0);
    return {
      totalProducts: products.length,
      lowOrOut,
      pendingOrders,
      confirmedRevenue,
    };
  }, [products, orders]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.brand ?? ''} ${p.sku ?? ''}`.toLowerCase().includes(q);
    });
  }, [products, productSearch, categoryFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return `${o.order_code} ${o.customer_name} ${o.customer_phone} ${o.wilaya} ${o.commune}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const invalidateShop = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-shop-products'] }),
      queryClient.invalidateQueries({ queryKey: ['public-shop-products'] }),
    ]);
  };

  const saveProductMutation = useMutation({
    mutationFn: async () => {
      if (form.name.trim().length < 2) {
        throw new Error('Le nom du produit doit contenir au moins 2 caractères.');
      }
      if (!form.category) {
        throw new Error('Veuillez sélectionner une catégorie.');
      }
      if (!form.condition) {
        throw new Error('Veuillez sélectionner un état.');
      }
      const priceNum = Number(form.price);
      if (form.price.trim() === '' || !Number.isFinite(priceNum) || priceNum < 0) {
        throw new Error('Prix invalide.');
      }
      const stockNum = Number(form.stockQuantity);
      if (
        form.stockQuantity.trim() === '' ||
        !Number.isFinite(stockNum) ||
        stockNum < 0
      ) {
        throw new Error('Stock invalide.');
      }

      const payload = {
        name: form.name.trim(),
        category: form.category,
        brand: form.brand.trim() || null,
        sku: form.sku.trim() || null,
        condition: form.condition,
        short_description: form.shortDescription.trim() || null,
        description: form.description.trim() || null,
        specs: parseSpecsLines(form.specsText),
        price: priceNum,
        compare_at_price: form.compareAtPrice.trim()
          ? Number(form.compareAtPrice)
          : null,
        stock_quantity: Math.floor(stockNum),
        sort_order: form.sortOrder.trim()
          ? Math.floor(Number(form.sortOrder) || 0)
          : 0,
        is_featured: form.isFeatured,
        is_published: form.isPublished,
        imageFile: selectedFile,
        removeImage: form.removeImage,
        createdBy: profile?.id ?? null,
      };

      if (form.id) {
        return updateShopProduct(form.id, payload, form.existingStoragePath);
      }
      return createShopProduct(payload);
    },
    onSuccess: async () => {
      await invalidateShop();
      setFormOpen(false);
      setForm(EMPTY_FORM);
      setSelectedFile(null);
      setPreviewUrl(null);
      notify({
        tone: 'success',
        title: form.id ? 'Produit mis à jour' : 'Produit ajouté au magasin',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Erreur lors de la sauvegarde',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const quickUpdateMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{
        stock_quantity: number;
        is_published: boolean;
        is_featured: boolean;
      }>;
    }) => updateShopProduct(id, patch),
    onSuccess: invalidateShop,
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour refusée',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: (product: ShopProductRow) =>
      deleteShopProduct(product.id, product.storage_path),
    onSuccess: async () => {
      setProductToDelete(null);
      await invalidateShop();
      notify({ tone: 'info', title: 'Produit supprimé' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Suppression impossible',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { status?: ShopOrderStatus; admin_notes?: string | null };
    }) => updateShopOrder(id, patch),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-shop-orders'] }),
        invalidateShop(),
      ]);
      setNoteOrder(null);
      notify({ tone: 'success', title: 'Commande mise à jour' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Mise à jour impossible',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const deleteOrderMutation = useMutation({
    mutationFn: (id: string) => deleteShopOrder(id),
    onSuccess: async () => {
      setOrderToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-shop-orders'] });
      notify({ tone: 'info', title: 'Commande supprimée' });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Suppression impossible',
        description: err instanceof Error ? err.message : undefined,
      });
    },
  });

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormOpen(true);
  };

  const openEditModal = (product: ShopProductRow) => {
    setForm({
      id: product.id,
      name: product.name,
      category: product.category,
      brand: product.brand ?? '',
      sku: product.sku ?? '',
      condition: product.condition,
      shortDescription: product.short_description ?? '',
      description: product.description ?? '',
      specsText: product.specs.join('\n'),
      price: String(product.price),
      compareAtPrice:
        product.compare_at_price === null ? '' : String(product.compare_at_price),
      stockQuantity: String(product.stock_quantity),
      sortOrder: String(product.sort_order),
      isFeatured: product.is_featured,
      isPublished: product.is_published,
      existingImageUrl: product.image_url,
      existingStoragePath: product.storage_path,
      removeImage: false,
    });
    setSelectedFile(null);
    setPreviewUrl(product.image_url);
    setFormOpen(true);
  };

  const handleFileChange = (file: File | null) => {
    setSelectedFile(file);
    if (!file) return;
    setForm((prev) => ({ ...prev, removeImage: false }));
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const categoryOptions: LuxurySelectOption<ShopCategory>[] = SHOP_CATEGORIES.map(
    (c) => ({ value: c, label: t.shop.categories[c] }),
  );
  const categoryFilterOptions: LuxurySelectOption<'all' | ShopCategory>[] = [
    { value: 'all', label: t.shop.allCategories },
    ...categoryOptions,
  ];
  const conditionOptions: LuxurySelectOption<ShopCondition>[] = SHOP_CONDITIONS.map(
    (c) => ({ value: c, label: t.shop.conditions[c] }),
  );
  const orderStatusOptions: LuxurySelectOption<ShopOrderStatus>[] =
    SHOP_ORDER_STATUSES.map((s) => ({ value: s, label: t.shop.orderStatus[s] }));
  const orderStatusFilterOptions: LuxurySelectOption<'all' | ShopOrderStatus>[] = [
    { value: 'all', label: 'Tous les statuts' },
    ...orderStatusOptions,
  ];

  if (!canManageProducts && !canReadOrders) {
    return (
      <EmptyState
        title="Accès non autorisé"
        description="Vous n’avez pas la permission d’accéder à la gestion du magasin."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            E-Commerce Studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Magasin — Appareils &amp; Accessoires
          </h1>
        </div>
        {canManageProducts && (
          <Button
            variant="champagne"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Ajouter un produit
          </Button>
        )}
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              Produits
            </p>
            <p className="mt-1 font-display text-3xl font-medium text-obsidian">
              {stats.totalProducts}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              Stock faible / rupture
            </p>
            <p className="mt-1 font-display text-3xl font-medium text-warning">
              {stats.lowOrOut}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              Commandes en attente
            </p>
            <p className="mt-1 font-display text-3xl font-medium text-obsidian">
              {stats.pendingOrders}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              CA confirmé / livré
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-champagne-deep sm:text-3xl">
              {formatPriceDZD(stats.confirmedRevenue, locale)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap gap-2 border-b border-border-light pb-3">
        {canManageProducts && (
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer',
              activeTab === 'products'
                ? 'border-obsidian bg-obsidian text-champagne-soft'
                : 'border-border-light bg-white text-obsidian/75 hover:border-champagne',
            )}
          >
            <Package className="h-3.5 w-3.5" />
            Produits ({products.length})
          </button>
        )}
        {canReadOrders && (
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer',
              activeTab === 'orders'
                ? 'border-obsidian bg-obsidian text-champagne-soft'
                : 'border-border-light bg-white text-obsidian/75 hover:border-champagne',
            )}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Commandes ({orders.length})
            {stats.pendingOrders > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-champagne px-1.5 text-[10px] font-bold text-obsidian">
                {stats.pendingOrders}
              </span>
            )}
          </button>
        )}
      </div>

      {/* ONGLET PRODUITS */}
      {activeTab === 'products' && canManageProducts && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-7">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-gray" />
              <Input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Rechercher par nom, marque ou SKU..."
                className="ps-9"
              />
            </div>
            <div className="md:col-span-5">
              <LuxurySelect
                value={categoryFilter}
                options={categoryFilterOptions}
                onChange={(val) => setCategoryFilter(val)}
              />
            </div>
          </div>

          {productsQuery.isLoading && <LoadingState rows={4} />}
          {productsQuery.isError && (
            <ErrorState
              description={
                productsQuery.error instanceof Error
                  ? productsQuery.error.message
                  : 'Impossible de charger les produits.'
              }
              onRetry={() => void productsQuery.refetch()}
            />
          )}

          {!productsQuery.isLoading &&
            !productsQuery.isError &&
            filteredProducts.length === 0 && (
              <EmptyState
                title="Aucun produit"
                description="Ajoutez vos appareils photo, objectifs, flashs ou accessoires."
                action={
                  <Button variant="champagne" onClick={openCreateModal}>
                    Ajouter un produit
                  </Button>
                }
              />
            )}

          {!productsQuery.isLoading &&
            !productsQuery.isError &&
            filteredProducts.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => (
                  <Card key={product.id} className="overflow-hidden">
                    <div className="flex gap-3 p-4">
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-sm border border-border-light bg-surface-muted">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-stone-gray/50">
                            <Camera className="h-7 w-7" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="ivory">
                            {t.shop.categories[product.category]}
                          </Badge>
                          <Badge tone="obsidian">
                            {t.shop.conditions[product.condition]}
                          </Badge>
                          {!product.is_published && (
                            <Badge tone="neutral">Masqué</Badge>
                          )}
                        </div>
                        <h3 className="mt-1.5 truncate font-display text-lg font-medium text-obsidian">
                          {product.name}
                        </h3>
                        <p className="text-xs text-stone-gray">
                          {product.brand || '—'}
                          {product.sku ? ` · ${product.sku}` : ''}
                        </p>
                        <div className="mt-1.5 flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-obsidian">
                            {formatPriceDZD(Number(product.price), locale)}
                          </span>
                          {product.compare_at_price !== null &&
                            Number(product.compare_at_price) >
                              Number(product.price) && (
                              <span className="text-[11px] text-stone-gray line-through">
                                {formatPriceDZD(
                                  Number(product.compare_at_price),
                                  locale,
                                )}
                              </span>
                            )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-light bg-ivory/40 px-4 py-2.5">
                      <div className="inline-flex items-center gap-1.5 text-xs">
                        <span className="text-stone-gray">Stock:</span>
                        <button
                          type="button"
                          disabled={
                            product.stock_quantity <= 0 ||
                            quickUpdateMutation.isPending
                          }
                          onClick={() =>
                            quickUpdateMutation.mutate({
                              id: product.id,
                              patch: {
                                stock_quantity: Math.max(
                                  0,
                                  product.stock_quantity - 1,
                                ),
                              },
                            })
                          }
                          className="rounded-sm border border-border-light bg-white p-1 hover:border-champagne disabled:opacity-40 cursor-pointer"
                          aria-label="Diminuer le stock"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          className={cn(
                            'min-w-6 text-center font-semibold',
                            product.stock_quantity <= 0
                              ? 'text-danger'
                              : product.stock_quantity <= 3
                                ? 'text-warning'
                                : 'text-obsidian',
                          )}
                        >
                          {product.stock_quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quickUpdateMutation.isPending}
                          onClick={() =>
                            quickUpdateMutation.mutate({
                              id: product.id,
                              patch: {
                                stock_quantity: product.stock_quantity + 1,
                              },
                            })
                          }
                          className="rounded-sm border border-border-light bg-white p-1 hover:border-champagne disabled:opacity-40 cursor-pointer"
                          aria-label="Augmenter le stock"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title={product.is_featured ? 'Retirer vedette' : 'Mettre en vedette'}
                          onClick={() =>
                            quickUpdateMutation.mutate({
                              id: product.id,
                              patch: { is_featured: !product.is_featured },
                            })
                          }
                          className={cn(
                            'rounded-sm p-1.5 transition-colors cursor-pointer',
                            product.is_featured
                              ? 'text-champagne-deep bg-champagne/15'
                              : 'text-stone-gray hover:bg-surface-muted',
                          )}
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={product.is_published ? 'Masquer' : 'Publier'}
                          onClick={() =>
                            quickUpdateMutation.mutate({
                              id: product.id,
                              patch: { is_published: !product.is_published },
                            })
                          }
                          className="rounded-sm p-1.5 text-stone-gray transition-colors hover:bg-surface-muted hover:text-obsidian cursor-pointer"
                        >
                          {product.is_published ? (
                            <Eye className="h-3.5 w-3.5 text-success" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Modifier"
                          onClick={() => openEditModal(product)}
                          className="rounded-sm p-1.5 text-stone-gray transition-colors hover:bg-surface-muted hover:text-obsidian cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Supprimer"
                          onClick={() => setProductToDelete(product)}
                          className="rounded-sm p-1.5 text-stone-gray transition-colors hover:bg-danger/10 hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
        </div>
      )}

      {/* ONGLET COMMANDES */}
      {activeTab === 'orders' && canReadOrders && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-7">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-gray" />
              <Input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Rechercher par référence, client, téléphone ou wilaya..."
                className="ps-9"
              />
            </div>
            <div className="md:col-span-5">
              <LuxurySelect
                value={orderStatusFilter}
                options={orderStatusFilterOptions}
                onChange={(val) => setOrderStatusFilter(val)}
              />
            </div>
          </div>

          {ordersQuery.isLoading && <LoadingState rows={4} />}
          {ordersQuery.isError && (
            <ErrorState
              description={
                ordersQuery.error instanceof Error
                  ? ordersQuery.error.message
                  : 'Impossible de charger les commandes.'
              }
              onRetry={() => void ordersQuery.refetch()}
            />
          )}

          {!ordersQuery.isLoading &&
            !ordersQuery.isError &&
            filteredOrders.length === 0 && (
              <EmptyState
                title="Aucune commande"
                description="Les commandes passées depuis le magasin public apparaîtront ici."
              />
            )}

          {!ordersQuery.isLoading &&
            !ordersQuery.isError &&
            filteredOrders.length > 0 && (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const items = parseOrderItems(order.items);
                  const waHref = buildWhatsAppUrl(
                    order.customer_phone,
                    `Bonjour ${order.customer_name}, concernant votre commande ${order.order_code} chez Studio Photostar (${formatPriceDZD(Number(order.total_amount), locale)})...`,
                  );
                  return (
                    <Card key={order.id}>
                      <CardContent className="space-y-4 p-5">
                        <div className="flex flex-col justify-between gap-3 border-b border-border-light pb-3 sm:flex-row sm:items-start">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-semibold text-obsidian">
                                {order.order_code}
                              </span>
                              <Badge tone={SHOP_ORDER_STATUS_TONE[order.status]}>
                                {t.shop.orderStatus[order.status]}
                              </Badge>
                              <Badge tone="ivory">
                                {order.delivery_method === 'pickup'
                                  ? t.shop.deliveryPickup
                                  : t.shop.deliveryHome}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-stone-gray">
                              {formatDateFr(order.created_at, locale)}
                            </p>
                          </div>

                          <div className="text-start sm:text-end">
                            <p className="text-xl font-semibold text-obsidian">
                              {formatPriceDZD(Number(order.total_amount), locale)}
                            </p>
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-12">
                          <div className="space-y-1 text-xs text-obsidian/85 md:col-span-5">
                            <p className="text-sm font-semibold text-obsidian">
                              {order.customer_name}
                            </p>
                            <p dir="ltr">{order.customer_phone}</p>
                            {order.customer_email && (
                              <p dir="ltr" className="text-stone-gray">
                                {order.customer_email}
                              </p>
                            )}
                            <p className="text-stone-gray">
                              {order.wilaya} — {order.commune}
                              {order.address ? ` (${order.address})` : ''}
                            </p>
                            {order.notes && (
                              <p className="mt-2 rounded-sm bg-ivory px-2.5 py-1.5 text-obsidian/75">
                                « {order.notes} »
                              </p>
                            )}
                            {order.admin_notes && (
                              <p className="mt-1.5 rounded-sm border border-champagne/30 bg-champagne/10 px-2.5 py-1.5 text-obsidian">
                                Note admin : {order.admin_notes}
                              </p>
                            )}
                          </div>

                          <div className="md:col-span-7">
                            <ul className="divide-y divide-border-light rounded-sm border border-border-light bg-ivory/40 px-3 text-xs">
                              {items.map((item, idx) => (
                                <li
                                  key={`${item.product_id}-${idx}`}
                                  className="flex items-center justify-between gap-2 py-2"
                                >
                                  <span>
                                    <strong>{item.quantity}×</strong> {item.name}
                                  </span>
                                  <span className="shrink-0 font-medium">
                                    {formatPriceDZD(item.line_total, locale)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light pt-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-[#25D366] px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-white transition-opacity hover:opacity-90"
                              >
                                <WhatsAppIcon className="h-3.5 w-3.5" />
                                WhatsApp
                              </a>
                            )}
                            {canWriteOrders && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setNoteOrder(order);
                                  setAdminNoteDraft(order.admin_notes ?? '');
                                }}
                              >
                                Note interne
                              </Button>
                            )}
                          </div>

                          {canWriteOrders && (
                            <div className="flex items-center gap-2">
                              <div className="w-44">
                                <LuxurySelect
                                  value={order.status}
                                  options={orderStatusOptions}
                                  onChange={(nextStatus) =>
                                    updateOrderMutation.mutate({
                                      id: order.id,
                                      patch: { status: nextStatus },
                                    })
                                  }
                                />
                              </div>
                              <button
                                type="button"
                                title="Supprimer"
                                onClick={() => setOrderToDelete(order)}
                                className="rounded-sm p-2 text-stone-gray transition-colors hover:bg-danger/10 hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
        </div>
      )}

      {/* Modale ajout / modification produit */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={form.id ? 'Modifier le produit' : 'Nouveau produit magasin'}
        size="lg"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveProductMutation.mutate();
          }}
        >
          {/* Image */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="h-28 w-36 shrink-0 overflow-hidden rounded-md border border-border-light bg-surface-muted">
              {previewUrl && !form.removeImage ? (
                <img
                  src={previewUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-stone-gray/60">
                  <Camera className="h-8 w-8" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Upload className="h-3.5 w-3.5" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {previewUrl && !form.removeImage
                    ? 'Remplacer la photo'
                    : 'Choisir une photo'}
                </Button>
                {previewUrl && !form.removeImage && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl(null);
                      setForm((prev) => ({ ...prev, removeImage: true }));
                    }}
                  >
                    Retirer
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-stone-gray">
                JPG, PNG, WebP ou AVIF — 15 Mo maximum.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="prod-name">Nom du produit *</Label>
              <Input
                id="prod-name"
                required
                minLength={2}
                maxLength={140}
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label>Catégorie *</Label>
              <LuxurySelect
                value={form.category}
                options={categoryOptions}
                placeholder=" "
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, category: val as ShopCategory }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label>État *</Label>
              <LuxurySelect
                value={form.condition}
                options={conditionOptions}
                placeholder=" "
                onChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    condition: val as ShopCondition,
                  }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-brand">Marque</Label>
              <Input
                id="prod-brand"
                maxLength={80}
                value={form.brand}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, brand: e.target.value }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-sku">Référence / SKU</Label>
              <Input
                id="prod-sku"
                maxLength={60}
                value={form.sku}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sku: e.target.value }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-price">Prix (DA) *</Label>
              <Input
                id="prod-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={form.price}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, price: e.target.value }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-compare">Ancien prix barré (DA, optionnel)</Label>
              <Input
                id="prod-compare"
                type="number"
                min={0}
                step="0.01"
                value={form.compareAtPrice}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    compareAtPrice: e.target.value,
                  }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-stock">Stock disponible *</Label>
              <Input
                id="prod-stock"
                type="number"
                min={0}
                step={1}
                required
                value={form.stockQuantity}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    stockQuantity: e.target.value,
                  }))
                }
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="prod-sort">Ordre d’affichage</Label>
              <Input
                id="prod-sort"
                type="number"
                step={1}
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sortOrder: e.target.value }))
                }
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="prod-short">Résumé court</Label>
            <Input
              id="prod-short"
              maxLength={300}
              value={form.shortDescription}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  shortDescription: e.target.value,
                }))
              }
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="prod-desc">Description complète</Label>
            <Textarea
              id="prod-desc"
              rows={3}
              maxLength={3000}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="prod-specs">
              Caractéristiques (1 par ligne)
            </Label>
            <Textarea
              id="prod-specs"
              rows={3}
              value={form.specsText}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, specsText: e.target.value }))
              }
              className="mt-1"
            />
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="accent-champagne"
              />
              Publier sur le site
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))
                }
                className="accent-champagne"
              />
              Mettre en vedette
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={saveProductMutation.isPending}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale note interne commande */}
      <Modal
        open={Boolean(noteOrder)}
        onClose={() => setNoteOrder(null)}
        title={`Note interne — ${noteOrder?.order_code ?? ''}`}
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!noteOrder) return;
            updateOrderMutation.mutate({
              id: noteOrder.id,
              patch: { admin_notes: adminNoteDraft.trim() || null },
            });
          }}
        >
          <Textarea
            rows={4}
            maxLength={1000}
            value={adminNoteDraft}
            onChange={(e) => setAdminNoteDraft(e.target.value)}
          />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNoteOrder(null)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={updateOrderMutation.isPending}
            >
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(productToDelete)}
        onClose={() => setProductToDelete(null)}
        onConfirm={() => {
          if (productToDelete) deleteProductMutation.mutate(productToDelete);
        }}
        title="Supprimer ce produit ?"
        description={`Le produit « ${productToDelete?.name ?? ''} » sera supprimé définitivement du magasin.`}
        confirmLabel="Supprimer"
        isLoading={deleteProductMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(orderToDelete)}
        onClose={() => setOrderToDelete(null)}
        onConfirm={() => {
          if (orderToDelete) deleteOrderMutation.mutate(orderToDelete.id);
        }}
        title="Supprimer cette commande ?"
        description={`La commande ${orderToDelete?.order_code ?? ''} sera supprimée définitivement.`}
        confirmLabel="Supprimer"
        isLoading={deleteOrderMutation.isPending}
      />
    </div>
  );
}
