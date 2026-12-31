-- ==============================================================================
-- Studio Photostar — Module Magasin / Boutique (Appareils photo & Accessoires)
-- Tables : public.shop_products, public.shop_orders
-- Storage : bucket public-shop (images produits publiques, écriture studio)
-- Sécurité : RLS strict, prix & totaux calculés côté serveur, stock atomique
-- ==============================================================================

-- 1. Bucket public pour les photos des produits du magasin
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'public-shop',
  'public-shop',
  true,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 15728640,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

DROP POLICY IF EXISTS public_shop_storage_read ON storage.objects;
DROP POLICY IF EXISTS public_shop_storage_insert ON storage.objects;
DROP POLICY IF EXISTS public_shop_storage_update ON storage.objects;
DROP POLICY IF EXISTS public_shop_storage_delete ON storage.objects;

CREATE POLICY public_shop_storage_read
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'public-shop');

CREATE POLICY public_shop_storage_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'public-shop'
    AND public.has_studio_permission('packages:manage')
  );

CREATE POLICY public_shop_storage_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'public-shop'
    AND public.has_studio_permission('packages:manage')
  )
  WITH CHECK (
    bucket_id = 'public-shop'
    AND public.has_studio_permission('packages:manage')
  );

CREATE POLICY public_shop_storage_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'public-shop'
    AND public.has_studio_permission('packages:manage')
  );

-- 2. Table des produits du magasin
CREATE TABLE IF NOT EXISTS public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 140),
  category text NOT NULL CHECK (
    category IN (
      'cameras',
      'lenses',
      'lighting',
      'tripods_gimbals',
      'audio',
      'storage_bags',
      'drones',
      'accessories'
    )
  ),
  brand text CHECK (brand IS NULL OR char_length(brand) <= 80),
  sku text CHECK (sku IS NULL OR char_length(sku) <= 60),
  condition text NOT NULL DEFAULT 'new' CHECK (condition IN ('new', 'used', 'refurbished')),
  short_description text CHECK (short_description IS NULL OR char_length(short_description) <= 300),
  description text CHECK (description IS NULL OR char_length(description) <= 3000),
  specs text[] NOT NULL DEFAULT '{}'::text[],
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  compare_at_price numeric(12,2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  image_url text,
  storage_path text,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shop_products_published_idx
  ON public.shop_products (is_published, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS shop_products_category_idx
  ON public.shop_products (category);
CREATE INDEX IF NOT EXISTS shop_products_created_by_idx
  ON public.shop_products (created_by);

ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.shop_products FROM anon, authenticated;
GRANT SELECT ON public.shop_products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_products TO authenticated;

DROP POLICY IF EXISTS shop_products_select_visible ON public.shop_products;
DROP POLICY IF EXISTS shop_products_insert_studio ON public.shop_products;
DROP POLICY IF EXISTS shop_products_update_studio ON public.shop_products;
DROP POLICY IF EXISTS shop_products_delete_studio ON public.shop_products;

CREATE POLICY shop_products_select_visible
  ON public.shop_products FOR SELECT
  TO anon, authenticated
  USING (
    is_published = true
    OR public.has_studio_permission('packages:manage')
  );

CREATE POLICY shop_products_insert_studio
  ON public.shop_products FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('packages:manage'));

CREATE POLICY shop_products_update_studio
  ON public.shop_products FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

CREATE POLICY shop_products_delete_studio
  ON public.shop_products FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

-- 3. Table des commandes magasin (paiement à la livraison / retrait studio)
CREATE TABLE IF NOT EXISTS public.shop_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE DEFAULT (
    'PS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) >= 2 AND char_length(customer_name) <= 120),
  customer_phone text NOT NULL CHECK (char_length(trim(customer_phone)) >= 8 AND char_length(customer_phone) <= 32),
  customer_email text CHECK (customer_email IS NULL OR char_length(customer_email) <= 254),
  wilaya text NOT NULL CHECK (char_length(trim(wilaya)) >= 2 AND char_length(wilaya) <= 100),
  commune text NOT NULL CHECK (char_length(trim(commune)) >= 2 AND char_length(commune) <= 100),
  address text CHECK (address IS NULL OR char_length(address) <= 300),
  delivery_method text NOT NULL DEFAULT 'delivery' CHECK (delivery_method IN ('delivery', 'pickup')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0),
  total_amount numeric(12,2) NOT NULL CHECK (total_amount >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')
  ),
  admin_notes text CHECK (admin_notes IS NULL OR char_length(admin_notes) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shop_orders_status_created_idx
  ON public.shop_orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS shop_orders_created_idx
  ON public.shop_orders (created_at DESC);

ALTER TABLE public.shop_orders ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.shop_orders FROM anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.shop_orders TO authenticated;

DROP POLICY IF EXISTS shop_orders_select_studio ON public.shop_orders;
DROP POLICY IF EXISTS shop_orders_update_studio ON public.shop_orders;
DROP POLICY IF EXISTS shop_orders_delete_studio ON public.shop_orders;

CREATE POLICY shop_orders_select_studio
  ON public.shop_orders FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('bookings:read'));

CREATE POLICY shop_orders_update_studio
  ON public.shop_orders FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('bookings:write'))
  WITH CHECK (public.has_studio_permission('bookings:write'));

CREATE POLICY shop_orders_delete_studio
  ON public.shop_orders FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('bookings:write'));

-- 4. Fonction interne (service_role uniquement) pour création atomique de commande
--    Empêche toute manipulation de prix côté client et tout sur-vente concurrent.
CREATE OR REPLACE FUNCTION public.create_shop_order_atomic(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_wilaya text,
  p_commune text,
  p_address text,
  p_delivery_method text,
  p_notes text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_req_item jsonb;
  v_product_id uuid;
  v_qty integer;
  v_prod record;
  v_line_total numeric(12,2);
  v_total numeric(12,2) := 0;
  v_snapshot jsonb := '[]'::jsonb;
  v_order public.shop_orders%ROWTYPE;
  v_seen uuid[] := '{}'::uuid[];
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Le panier est vide.';
  END IF;

  IF jsonb_array_length(p_items) > 20 THEN
    RAISE EXCEPTION 'Maximum 20 articles différents par commande.';
  END IF;

  FOR v_req_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_req_item->>'product_id')::uuid;
    v_qty := (v_req_item->>'quantity')::integer;

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty < 1 OR v_qty > 20 THEN
      RAISE EXCEPTION 'Article ou quantité invalide.';
    END IF;

    IF v_product_id = ANY(v_seen) THEN
      RAISE EXCEPTION 'Article en double dans la commande.';
    END IF;
    v_seen := array_append(v_seen, v_product_id);

    SELECT id, name, price, stock_quantity, is_published, image_url
    INTO v_prod
    FROM public.shop_products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND OR v_prod.is_published IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Un produit sélectionné n’est plus disponible.';
    END IF;

    IF v_prod.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Stock insuffisant pour « % » (% disponible(s)).', v_prod.name, v_prod.stock_quantity;
    END IF;

    UPDATE public.shop_products
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = now()
    WHERE id = v_prod.id;

    v_line_total := round(v_prod.price * v_qty, 2);
    v_total := v_total + v_line_total;

    v_snapshot := v_snapshot || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_prod.id,
        'name', v_prod.name,
        'unit_price', v_prod.price,
        'quantity', v_qty,
        'line_total', v_line_total,
        'image_url', v_prod.image_url
      )
    );
  END LOOP;

  INSERT INTO public.shop_orders (
    customer_name,
    customer_phone,
    customer_email,
    wilaya,
    commune,
    address,
    delivery_method,
    notes,
    items,
    total_amount,
    status
  ) VALUES (
    trim(p_customer_name),
    trim(p_customer_phone),
    NULLIF(trim(COALESCE(p_customer_email, '')), ''),
    trim(p_wilaya),
    trim(p_commune),
    NULLIF(trim(COALESCE(p_address, '')), ''),
    COALESCE(NULLIF(trim(p_delivery_method), ''), 'delivery'),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    v_snapshot,
    v_total,
    'pending'
  )
  RETURNING * INTO v_order;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_code', v_order.order_code,
    'total_amount', v_order.total_amount,
    'items', v_order.items,
    'status', v_order.status,
    'created_at', v_order.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_shop_order_atomic(text, text, text, text, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_shop_order_atomic(text, text, text, text, text, text, text, text, jsonb) TO service_role;

-- 5. Trigger : restock automatique en cas d'annulation / réactivation d'une commande
CREATE OR REPLACE FUNCTION public.handle_shop_order_status_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item jsonb;
  v_product_id uuid;
  v_qty integer;
  v_prod record;
BEGIN
  NEW.updated_at := now();

  IF OLD.status <> 'cancelled' AND NEW.status = 'cancelled' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(NEW.items)
    LOOP
      v_product_id := NULLIF(v_item->>'product_id', '')::uuid;
      v_qty := GREATEST(0, COALESCE((v_item->>'quantity')::integer, 0));
      IF v_product_id IS NOT NULL AND v_qty > 0 THEN
        UPDATE public.shop_products
        SET stock_quantity = stock_quantity + v_qty,
            updated_at = now()
        WHERE id = v_product_id;
      END IF;
    END LOOP;
  ELSIF OLD.status = 'cancelled' AND NEW.status <> 'cancelled' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(NEW.items)
    LOOP
      v_product_id := NULLIF(v_item->>'product_id', '')::uuid;
      v_qty := GREATEST(0, COALESCE((v_item->>'quantity')::integer, 0));
      IF v_product_id IS NOT NULL AND v_qty > 0 THEN
        SELECT id, name, stock_quantity
        INTO v_prod
        FROM public.shop_products
        WHERE id = v_product_id
        FOR UPDATE;

        IF FOUND THEN
          IF v_prod.stock_quantity < v_qty THEN
            RAISE EXCEPTION 'Stock insuffisant pour réactiver la commande (« % » : % disponible(s)).', v_prod.name, v_prod.stock_quantity;
          END IF;
          UPDATE public.shop_products
          SET stock_quantity = stock_quantity - v_qty,
              updated_at = now()
          WHERE id = v_product_id;
        END IF;
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_shop_order_status_stock() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_shop_order_status_stock ON public.shop_orders;
CREATE TRIGGER trg_shop_order_status_stock
  BEFORE UPDATE OF status ON public.shop_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_shop_order_status_stock();

