-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240001 : AVIS CLIENTS (TESTIMONIALS)
-- Description : Table publique modérée pour recueillir et publier les avis.
-- Sécurité : Les visiteurs peuvent soumettre un avis uniquement avec
-- is_approved = false ; seuls owner/admin peuvent approuver ou supprimer.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 2 AND 100),
  event_label text CHECK (event_label IS NULL OR char_length(btrim(event_label)) <= 100),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  quote text NOT NULL CHECK (char_length(btrim(quote)) BETWEEN 10 AND 800),
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_testimonials_approved_created
  ON public.testimonials (is_approved, created_at DESC);

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS testimonials_public_read_approved ON public.testimonials;
CREATE POLICY testimonials_public_read_approved
  ON public.testimonials
  FOR SELECT
  TO anon, authenticated
  USING (is_approved = true);

DROP POLICY IF EXISTS testimonials_public_insert_pending ON public.testimonials;
CREATE POLICY testimonials_public_insert_pending
  ON public.testimonials
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (is_approved = false);

DROP POLICY IF EXISTS testimonials_admin_all ON public.testimonials;
CREATE POLICY testimonials_admin_all
  ON public.testimonials
  FOR ALL
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'))
  WITH CHECK (public.is_studio_role('owner', 'admin'));

GRANT SELECT, INSERT ON public.testimonials TO anon, authenticated;
GRANT UPDATE, DELETE ON public.testimonials TO authenticated;

