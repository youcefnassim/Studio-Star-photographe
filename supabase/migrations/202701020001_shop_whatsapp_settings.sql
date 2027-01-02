-- ==============================================================================
-- Studio Photostar — Configuration publique WhatsApp du Magasin
-- Permet à l'owner de configurer et activer/désactiver le WhatsApp des commandes
-- depuis Admin -> Paramètres Studio sans exposer studio_settings (TTL R2, etc.).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.shop_public_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  whatsapp_enabled boolean NOT NULL DEFAULT true,
  whatsapp_number text CHECK (
    whatsapp_number IS NULL OR char_length(whatsapp_number) <= 32
  ),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS shop_public_config_updated_by_idx
  ON public.shop_public_config (updated_by);

INSERT INTO public.shop_public_config (id, whatsapp_enabled, whatsapp_number)
SELECT true, true, contact_phone
FROM public.studio_settings
WHERE id = true
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.shop_public_config ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.shop_public_config FROM anon, authenticated;
GRANT SELECT ON public.shop_public_config TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.shop_public_config TO authenticated;

DROP POLICY IF EXISTS shop_public_config_select_public ON public.shop_public_config;
DROP POLICY IF EXISTS shop_public_config_insert_owner ON public.shop_public_config;
DROP POLICY IF EXISTS shop_public_config_update_owner ON public.shop_public_config;
DROP POLICY IF EXISTS shop_public_config_delete_owner ON public.shop_public_config;

CREATE POLICY shop_public_config_select_public
  ON public.shop_public_config FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY shop_public_config_insert_owner
  ON public.shop_public_config FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner'));

CREATE POLICY shop_public_config_update_owner
  ON public.shop_public_config FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner'))
  WITH CHECK (public.is_studio_role('owner'));

CREATE POLICY shop_public_config_delete_owner
  ON public.shop_public_config FOR DELETE
  TO authenticated
  USING (public.is_studio_role('owner'));
