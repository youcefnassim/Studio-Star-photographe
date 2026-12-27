-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612270005 : THÈME & COULEURS DU SITE VITRINE
-- Description : Table publique singleton public.site_theme permettant au
-- fondateur/admin de personnaliser en temps réel la palette du site vitrine
-- depuis le dashboard admin, avec validation stricte des codes hexadécimaux.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.site_theme (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  preset_key text NOT NULL DEFAULT 'obsidian_champagne' CHECK (char_length(btrim(preset_key)) BETWEEN 2 AND 60),
  obsidian_color text NOT NULL DEFAULT '#111111' CHECK (obsidian_color ~ '^#[0-9A-Fa-f]{6}$'),
  charcoal_color text NOT NULL DEFAULT '#1C1C1C' CHECK (charcoal_color ~ '^#[0-9A-Fa-f]{6}$'),
  champagne_color text NOT NULL DEFAULT '#C9A96E' CHECK (champagne_color ~ '^#[0-9A-Fa-f]{6}$'),
  ivory_color text NOT NULL DEFAULT '#F8F6F2' CHECK (ivory_color ~ '^#[0-9A-Fa-f]{6}$'),
  beige_color text NOT NULL DEFAULT '#E8DDCA' CHECK (beige_color ~ '^#[0-9A-Fa-f]{6}$'),
  stone_gray_color text NOT NULL DEFAULT '#999999' CHECK (stone_gray_color ~ '^#[0-9A-Fa-f]{6}$'),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_site_theme_updated_at ON public.site_theme;
CREATE TRIGGER trg_site_theme_updated_at
  BEFORE UPDATE ON public.site_theme
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.site_theme (
  id,
  preset_key,
  obsidian_color,
  charcoal_color,
  champagne_color,
  ivory_color,
  beige_color,
  stone_gray_color
)
VALUES (
  true,
  'obsidian_champagne',
  '#111111',
  '#1C1C1C',
  '#C9A96E',
  '#F8F6F2',
  '#E8DDCA',
  '#999999'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_theme ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_theme_public_read ON public.site_theme;
CREATE POLICY site_theme_public_read
  ON public.site_theme
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS site_theme_admin_insert ON public.site_theme;
CREATE POLICY site_theme_admin_insert
  ON public.site_theme
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin'));

DROP POLICY IF EXISTS site_theme_admin_update ON public.site_theme;
CREATE POLICY site_theme_admin_update
  ON public.site_theme
  FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'))
  WITH CHECK (public.is_studio_role('owner', 'admin'));

GRANT SELECT ON public.site_theme TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_theme TO authenticated;

