-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240006 : PORTFOLIO PUBLIC ADMINISTRABLE
-- Description : Table public.portfolio_items + bucket Storage public-portfolio
-- permettant à l'admin/owner/manager d'ajouter, trier, publier et supprimer
-- les photos du portfolio public depuis le dashboard /admin/portfolio.
-- Sécurité : Séparation stricte des albums privés clients. Seuls owner, admin
-- et manager peuvent modifier la table et le bucket public-portfolio.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.portfolio_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (
    category IN ('mariages', 'engagement', 'couple', 'portraits', 'evenements')
  ),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  location text CHECK (
    location IS NULL OR char_length(btrim(location)) <= 120
  ),
  image_url text NOT NULL CHECK (char_length(btrim(image_url)) > 0),
  storage_path text,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_items_published_order
  ON public.portfolio_items (is_published, sort_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portfolio_items_category
  ON public.portfolio_items (category, is_published);

ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS portfolio_items_public_read_published ON public.portfolio_items;
CREATE POLICY portfolio_items_public_read_published
  ON public.portfolio_items
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS portfolio_items_studio_select_all ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_select_all
  ON public.portfolio_items
  FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS portfolio_items_studio_insert ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_insert
  ON public.portfolio_items
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS portfolio_items_studio_update ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_update
  ON public.portfolio_items
  FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS portfolio_items_studio_delete ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_delete
  ON public.portfolio_items
  FOR DELETE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

GRANT SELECT ON public.portfolio_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.portfolio_items TO authenticated;

-- Bucket Storage dédié uniquement aux visuels publics du portfolio
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'public-portfolio',
  'public-portfolio',
  true,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS public_portfolio_storage_read ON storage.objects;
CREATE POLICY public_portfolio_storage_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'public-portfolio');

DROP POLICY IF EXISTS public_portfolio_storage_insert ON storage.objects;
CREATE POLICY public_portfolio_storage_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'public-portfolio'
    AND public.is_studio_role('owner', 'admin', 'manager')
  );

DROP POLICY IF EXISTS public_portfolio_storage_update ON storage.objects;
CREATE POLICY public_portfolio_storage_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'public-portfolio'
    AND public.is_studio_role('owner', 'admin', 'manager')
  )
  WITH CHECK (
    bucket_id = 'public-portfolio'
    AND public.is_studio_role('owner', 'admin', 'manager')
  );

DROP POLICY IF EXISTS public_portfolio_storage_delete ON storage.objects;
CREATE POLICY public_portfolio_storage_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'public-portfolio'
    AND public.is_studio_role('owner', 'admin', 'manager')
  );

