-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612260001 : PHOTOS GLOBALES DU SITE
-- Description : Table public.site_media_slots permettant à l'admin/owner/manager
-- de remplacer les photos fixes du site (Hero accueil, Studio accueil,
-- À propos, Localisation Contact) depuis /admin/portfolio.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.site_media_slots (
  slot_key text PRIMARY KEY CHECK (
    slot_key IN (
      'hero_image',
      'home_studio_image',
      'about_image',
      'contact_location_image'
    )
  ),
  image_url text NOT NULL CHECK (char_length(btrim(image_url)) > 0),
  storage_path text,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_media_slots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_media_slots_public_read ON public.site_media_slots;
CREATE POLICY site_media_slots_public_read
  ON public.site_media_slots
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS site_media_slots_studio_insert ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_insert
  ON public.site_media_slots
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS site_media_slots_studio_update ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_update
  ON public.site_media_slots
  FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS site_media_slots_studio_delete ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_delete
  ON public.site_media_slots
  FOR DELETE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

GRANT SELECT ON public.site_media_slots TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_media_slots TO authenticated;

