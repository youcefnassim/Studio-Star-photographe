-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612270004 : DURCISSEMENT SÉCURITÉ GLOBAL
-- Description :
--   1. Révoque EXECUTE public/anon/authenticated sur public.rls_auto_enable().
--   2. Exclut les événements archivés dans get_booked_event_dates() + search_path figé.
--   3. Protège l'intégrité des contrats clients (event_contracts) contre toute
--      altération de contract_data, re-signature ou usurpation client_signed_by.
--   4. Protège album_selections contre l'auto-approbation et les liens cross-clients.
--   5. Empêche photographer/editor de réassigner album.event_id ou d'archiver un album.
--   6. Indexe audit_logs(action, created_at) pour le rate-limiting IP anti-spam.
-- ============================================================================

-- 1. Révoquer l'appel RPC direct de rls_auto_enable() pour anon / authenticated / PUBLIC
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
  ) THEN
    REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- 2. Durcir get_booked_event_dates() : exclure les événements archivés
CREATE OR REPLACE FUNCTION public.get_booked_event_dates()
RETURNS TABLE (event_date date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT e.event_date
  FROM public.events e
  WHERE e.is_archived = false
    AND e.status IN ('planned', 'in_progress', 'editing', 'published', 'completed')
    AND e.event_date >= CURRENT_DATE
  ORDER BY e.event_date ASC;
$$;

REVOKE ALL ON FUNCTION public.get_booked_event_dates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booked_event_dates() TO anon, authenticated, service_role;

-- 3. Protection stricte des contrats (event_contracts)
CREATE OR REPLACE FUNCTION public.protect_event_contract_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_client_id uuid;
BEGIN
  SELECT client_id INTO v_event_client_id
  FROM public.events
  WHERE id = NEW.event_id;

  IF v_event_client_id IS NULL OR v_event_client_id <> NEW.client_id THEN
    RAISE EXCEPTION 'Le contrat doit correspondre au client propriétaire de l''événement.';
  END IF;

  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF public.is_studio_role('owner', 'admin', 'manager') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Seul le studio peut créer un contrat.';
  END IF;

  -- Un client ne peut signer que si le contrat lui est envoyé et n'est pas déjà signé
  IF OLD.is_sent_to_client IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ce contrat n''est pas ouvert à la signature client.';
  END IF;

  IF OLD.client_signed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Ce contrat a déjà été signé et ne peut plus être modifié.';
  END IF;

  IF NEW.event_id IS DISTINCT FROM OLD.event_id
     OR NEW.client_id IS DISTINCT FROM OLD.client_id
     OR NEW.contract_data IS DISTINCT FROM OLD.contract_data
     OR NEW.is_sent_to_client IS DISTINCT FROM OLD.is_sent_to_client
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Les clauses et références du contrat sont immuables côté client.';
  END IF;

  IF NEW.client_signed_by IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'L''identifiant de signature doit correspondre à l''utilisateur connecté.';
  END IF;

  IF NEW.client_signed_name IS NULL
     OR char_length(btrim(NEW.client_signed_name)) < 2
     OR NEW.client_signed_at IS NULL THEN
    RAISE EXCEPTION 'Nom complet et date de signature requis.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_event_contracts_protect ON public.event_contracts;
CREATE TRIGGER trg_event_contracts_protect
  BEFORE INSERT OR UPDATE ON public.event_contracts
  FOR EACH ROW EXECUTE FUNCTION public.protect_event_contract_columns();

REVOKE ALL ON FUNCTION public.protect_event_contract_columns() FROM PUBLIC, anon, authenticated;

-- 4. Protection stricte de album_selections (pas d'auto-approbation client, album publié du même couple)
CREATE OR REPLACE FUNCTION public.protect_album_selection_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_album_client_id uuid;
BEGIN
  SELECT e.client_id INTO v_album_client_id
  FROM public.albums a
  JOIN public.events e ON e.id = a.event_id
  WHERE a.id = NEW.album_id;

  IF v_album_client_id IS NULL OR v_album_client_id <> NEW.client_id THEN
    RAISE EXCEPTION 'L''album sélectionné n''appartient pas à ce dossier client.';
  END IF;

  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor') THEN
    RETURN NEW;
  END IF;

  -- Côté client : uniquement sur album publié, soumission à son propre nom, jamais d'auto-approbation
  IF NOT public.is_client_for_published_album(NEW.album_id) THEN
    RAISE EXCEPTION 'La sélection n''est autorisée que sur un album publié de votre dossier.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'approved' THEN
      RAISE EXCEPTION 'Cette sélection a déjà été validée par le studio.';
    END IF;
    IF NEW.album_id IS DISTINCT FROM OLD.album_id OR NEW.client_id IS DISTINCT FROM OLD.client_id THEN
      RAISE EXCEPTION 'Impossible de modifier les références de la sélection.';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM 'submitted' THEN
    RAISE EXCEPTION 'Seul le studio peut approuver une sélection d''album.';
  END IF;

  IF NEW.submitted_by IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'L''auteur de la sélection doit correspondre à l''utilisateur connecté.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_album_selections_protect ON public.album_selections;
CREATE TRIGGER trg_album_selections_protect
  BEFORE INSERT OR UPDATE ON public.album_selections
  FOR EACH ROW EXECUTE FUNCTION public.protect_album_selection_columns();

REVOKE ALL ON FUNCTION public.protect_album_selection_columns() FROM PUBLIC, anon, authenticated;

-- 5. Renforcer protect_album_publication : empêcher réassignation event_id ou archivage par photographe/monteur
CREATE OR REPLACE FUNCTION public.protect_album_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_role text;
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_studio_role();

  IF TG_OP = 'UPDATE' THEN
    IF NEW.event_id IS DISTINCT FROM OLD.event_id
       AND v_actor_role NOT IN ('owner', 'admin', 'manager') THEN
      RAISE EXCEPTION 'Seuls owner, admin ou manager peuvent déplacer un album vers un autre événement.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF (NEW.status IN ('published', 'archived') OR OLD.status IN ('published', 'archived'))
         AND v_actor_role NOT IN ('owner', 'admin', 'manager') THEN
        RAISE EXCEPTION 'Seuls owner, admin ou manager peuvent publier, dépublier ou archiver un album.';
      END IF;

      IF NEW.status = 'published' AND OLD.status <> 'published' AND NEW.published_at IS NULL THEN
        NEW.published_at = timezone('utc', now());
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_album_publication() FROM PUBLIC, anon, authenticated;

-- 6. Index sur audit_logs pour accélérer le rate-limiting anti-spam par action/date
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
  ON public.audit_logs (action, created_at DESC);

