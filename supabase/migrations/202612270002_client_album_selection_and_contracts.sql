-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612270002 :
-- 1. Validation finale de sélection d'album papier par le couple (album_selections)
-- 2. Contrats publiés & signature électronique client (event_contracts)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.album_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  media_ids uuid[] NOT NULL DEFAULT '{}',
  client_note text,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (album_id, client_id)
);

CREATE INDEX IF NOT EXISTS idx_album_selections_client
  ON public.album_selections (client_id, submitted_at DESC);

ALTER TABLE public.album_selections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS album_selections_client_select ON public.album_selections;
CREATE POLICY album_selections_client_select
  ON public.album_selections FOR SELECT
  TO authenticated
  USING (
    public.is_client_member(client_id)
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  );

DROP POLICY IF EXISTS album_selections_client_insert ON public.album_selections;
CREATE POLICY album_selections_client_insert
  ON public.album_selections FOR INSERT
  TO authenticated
  WITH CHECK (public.is_client_member(client_id));

DROP POLICY IF EXISTS album_selections_client_or_studio_update ON public.album_selections;
CREATE POLICY album_selections_client_or_studio_update
  ON public.album_selections FOR UPDATE
  TO authenticated
  USING (
    public.is_client_member(client_id)
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  )
  WITH CHECK (
    public.is_client_member(client_id)
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  );

GRANT SELECT, INSERT, UPDATE ON public.album_selections TO authenticated;

-- ============================================================================
-- Contrats publiés aux clients & signature électronique
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.event_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  contract_data jsonb NOT NULL,
  is_sent_to_client boolean NOT NULL DEFAULT true,
  client_signed_name text,
  client_signed_at timestamptz,
  client_signed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_contracts_client
  ON public.event_contracts (client_id, is_sent_to_client);

ALTER TABLE public.event_contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_contracts_select ON public.event_contracts;
CREATE POLICY event_contracts_select
  ON public.event_contracts FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (is_sent_to_client = true AND public.is_client_member(client_id))
  );

DROP POLICY IF EXISTS event_contracts_studio_insert ON public.event_contracts;
CREATE POLICY event_contracts_studio_insert
  ON public.event_contracts FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

DROP POLICY IF EXISTS event_contracts_studio_or_client_sign_update ON public.event_contracts;
CREATE POLICY event_contracts_studio_or_client_sign_update
  ON public.event_contracts FOR UPDATE
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (is_sent_to_client = true AND public.is_client_member(client_id))
  )
  WITH CHECK (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      is_sent_to_client = true
      AND public.is_client_member(client_id)
      AND client_signed_name IS NOT NULL
      AND char_length(btrim(client_signed_name)) >= 2
      AND client_signed_at IS NOT NULL
    )
  );

DROP POLICY IF EXISTS event_contracts_studio_delete ON public.event_contracts;
CREATE POLICY event_contracts_studio_delete
  ON public.event_contracts FOR DELETE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_contracts TO authenticated;
