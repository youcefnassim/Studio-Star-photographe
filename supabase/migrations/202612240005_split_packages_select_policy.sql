-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240005 : SPLIT PACKAGES RLS POLICY
-- Description : Sépare la lecture publique (is_active = true) de la lecture
-- studio afin que le rôle anon n'appelle jamais public.is_studio_role().
-- ============================================================================

DROP POLICY IF EXISTS packages_select_public_or_admin ON public.packages;
DROP POLICY IF EXISTS packages_select_public_active ON public.packages;
DROP POLICY IF EXISTS packages_select_studio_all ON public.packages;

CREATE POLICY packages_select_public_active
  ON public.packages FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY packages_select_studio_all
  ON public.packages FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

