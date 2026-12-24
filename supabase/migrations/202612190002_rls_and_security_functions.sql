-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 0002 : SÉCURITÉ RLS & FONCTIONS SERVEUR
-- Description : Fonctions d'autorisation SECURITY DEFINER (search_path figé),
-- politiques RLS sur toutes les tables, protection anti-escalade et RPC finances.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. FONCTIONS D'AUTORISATION SÉCURISÉES (basées exclusivement sur auth.uid())
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_profile()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.current_studio_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT sm.role
  FROM public.studio_members sm
  JOIN public.profiles p ON p.id = sm.profile_id
  WHERE sm.profile_id = auth.uid()
    AND sm.is_active = true
    AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_studio_role(VARIADIC p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(public.current_studio_role() = ANY(p_roles), false);
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_to_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.event_assignments ea
    JOIN public.studio_members sm ON sm.id = ea.member_id
    JOIN public.profiles p ON p.id = sm.profile_id
    WHERE ea.event_id = p_event_id
      AND sm.profile_id = auth.uid()
      AND sm.is_active = true
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_to_client(p_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    JOIN public.event_assignments ea ON ea.event_id = e.id
    JOIN public.studio_members sm ON sm.id = ea.member_id
    JOIN public.profiles p ON p.id = sm.profile_id
    WHERE e.client_id = p_client_id
      AND sm.profile_id = auth.uid()
      AND sm.is_active = true
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_client_member(p_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.client_users cu
    JOIN public.clients c ON c.id = cu.client_id
    JOIN public.profiles p ON p.id = cu.profile_id
    WHERE cu.client_id = p_client_id
      AND cu.profile_id = auth.uid()
      AND cu.is_active = true
      AND c.is_archived = false
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_client_for_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    WHERE e.id = p_event_id
      AND e.is_archived = false
      AND public.is_client_member(e.client_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_client_for_published_album(p_album_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.albums a
    WHERE a.id = p_album_id
      AND a.status = 'published'
      AND public.is_client_for_event(a.event_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_client_dossier_for_album(
  p_owner_profile_id uuid,
  p_album_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_client_for_published_album(p_album_id)
    AND EXISTS (
      SELECT 1
      FROM public.albums a
      JOIN public.events e ON e.id = a.event_id
      JOIN public.client_users cu_me ON cu_me.client_id = e.client_id
      JOIN public.client_users cu_partner ON cu_partner.client_id = e.client_id
      WHERE a.id = p_album_id
        AND cu_me.profile_id = auth.uid()
        AND cu_me.is_active = true
        AND cu_partner.profile_id = p_owner_profile_id
        AND cu_partner.is_active = true
    );
$$;

-- Restreindre les droits d'exécution aux rôles Supabase légitimes
REVOKE ALL ON FUNCTION public.is_active_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_studio_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_studio_role(text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_assigned_to_event(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_assigned_to_client(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_client_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_client_for_event(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_client_for_published_album(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.shares_client_dossier_for_album(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_active_profile() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_studio_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_studio_role(text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_assigned_to_event(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_assigned_to_client(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_client_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_client_for_event(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_client_for_published_album(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shares_client_dossier_for_album(uuid, uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. TRIGGERS ANTI-ESCALADE ET TRAÇABILITÉ AUTOMATIQUE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_target_studio_role text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_role := public.current_studio_role();

  IF NEW.email <> OLD.email THEN
    RAISE EXCEPTION 'La modification directe de l''email du profil est interdite.';
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF v_role NOT IN ('owner', 'admin') OR NEW.id = auth.uid() THEN
      RAISE EXCEPTION 'Autorisation insuffisante pour activer/désactiver un profil.';
    END IF;

    SELECT role INTO v_target_studio_role
    FROM public.studio_members
    WHERE profile_id = OLD.id;

    IF v_target_studio_role = 'owner' AND v_role <> 'owner' THEN
      RAISE EXCEPTION 'Seul un propriétaire (owner) peut modifier le statut d''un owner.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect ON public.profiles;
CREATE TRIGGER trg_profiles_protect
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

CREATE OR REPLACE FUNCTION public.protect_studio_member_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_role text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_studio_role();

  IF v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Autorisation insuffisante pour gérer l''équipe studio.';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.profile_id = auth.uid() AND (NEW.role <> OLD.role OR NEW.is_active <> OLD.is_active) THEN
    RAISE EXCEPTION 'Un membre ne peut pas modifier son propre rôle ou statut.';
  END IF;

  IF v_actor_role <> 'owner' THEN
    IF NEW.role = 'owner' OR (TG_OP = 'UPDATE' AND OLD.role = 'owner') THEN
      RAISE EXCEPTION 'Seul un owner peut créer ou modifier un rôle owner.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_studio_members_protect ON public.studio_members;
CREATE TRIGGER trg_studio_members_protect
  BEFORE INSERT OR UPDATE ON public.studio_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_studio_member_escalation();

CREATE OR REPLACE FUNCTION public.protect_album_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_role text;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_studio_role();

  IF TG_OP = 'UPDATE' AND (NEW.status IS DISTINCT FROM OLD.status) THEN
    IF (NEW.status = 'published' OR OLD.status = 'published')
       AND v_actor_role NOT IN ('owner', 'admin', 'manager') THEN
      RAISE EXCEPTION 'Seuls owner, admin ou manager peuvent publier ou dépublier un album.';
    END IF;

    IF NEW.status = 'published' AND OLD.status <> 'published' AND NEW.published_at IS NULL THEN
      NEW.published_at = timezone('utc', now());
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_albums_protect_publication ON public.albums;
CREATE TRIGGER trg_albums_protect_publication
  BEFORE UPDATE ON public.albums
  FOR EACH ROW EXECUTE FUNCTION public.protect_album_publication();

CREATE OR REPLACE FUNCTION public.protect_media_storage_keys()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.storage_provider <> OLD.storage_provider
     OR NEW.storage_key_original <> OLD.storage_key_original
     OR NEW.uploaded_by <> OLD.uploaded_by
     OR NEW.album_id <> OLD.album_id
     OR NEW.event_id <> OLD.event_id THEN
    RAISE EXCEPTION 'Les clés de stockage R2 et l''auteur d''importation sont immuables côté client.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_media_protect_keys ON public.media;
CREATE TRIGGER trg_media_protect_keys
  BEFORE UPDATE ON public.media
  FOR EACH ROW EXECUTE FUNCTION public.protect_media_storage_keys();

-- Trigger d'audit automatique sur paiements et rôles studio
CREATE OR REPLACE FUNCTION public.audit_sensitive_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    auth.uid(),
    TG_TABLE_NAME || '.' || lower(TG_OP),
    TG_TABLE_NAME,
    NEW.id,
    CASE
      WHEN TG_TABLE_NAME = 'payments' THEN
        jsonb_build_object('event_id', NEW.event_id, 'amount', NEW.amount, 'method', NEW.method, 'status', NEW.status)
      WHEN TG_TABLE_NAME = 'studio_members' THEN
        jsonb_build_object('profile_id', NEW.profile_id, 'role', NEW.role, 'is_active', NEW.is_active)
      WHEN TG_TABLE_NAME = 'albums' THEN
        jsonb_build_object('event_id', NEW.event_id, 'status', NEW.status)
      ELSE NULL
    END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_payments ON public.payments;
CREATE TRIGGER trg_audit_payments
  AFTER INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

DROP TRIGGER IF EXISTS trg_audit_studio_members ON public.studio_members;
CREATE TRIGGER trg_audit_studio_members
  AFTER INSERT OR UPDATE ON public.studio_members
  FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_changes();

DROP TRIGGER IF EXISTS trg_audit_albums_status ON public.albums;
CREATE TRIGGER trg_audit_albums_status
  AFTER UPDATE OF status ON public.albums
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.audit_sensitive_changes();

-- ----------------------------------------------------------------------------
-- 3. ACTIVATION ET FORÇAGE DE ROW LEVEL SECURITY SUR TOUTES LES TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. POLITIQUES RLS PAR TABLE
-- ----------------------------------------------------------------------------

-- PROFILES
CREATE POLICY profiles_select_own_or_studio
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
    OR EXISTS (
      SELECT 1
      FROM public.client_users cu_self
      JOIN public.client_users cu_other ON cu_self.client_id = cu_other.client_id
      WHERE cu_self.profile_id = auth.uid()
        AND cu_self.is_active = true
        AND cu_other.profile_id = profiles.id
        AND cu_other.is_active = true
    )
  );

CREATE POLICY profiles_update_own_or_admin
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    (id = auth.uid() AND is_active = true)
    OR public.is_studio_role('owner', 'admin')
  )
  WITH CHECK (
    (id = auth.uid() AND is_active = true)
    OR public.is_studio_role('owner', 'admin')
  );

-- STUDIO_MEMBERS
CREATE POLICY studio_members_select
  ON public.studio_members FOR SELECT
  TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  );

CREATE POLICY studio_members_insert_admin
  ON public.studio_members FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin'));

CREATE POLICY studio_members_update_admin
  ON public.studio_members FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'))
  WITH CHECK (public.is_studio_role('owner', 'admin'));

-- TEAM_INVITATIONS
CREATE POLICY team_invitations_select_admin
  ON public.team_invitations FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'));

CREATE POLICY team_invitations_update_revoke_admin
  ON public.team_invitations FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'))
  WITH CHECK (public.is_studio_role('owner', 'admin') AND status = 'revoked');

-- CLIENTS
CREATE POLICY clients_select
  ON public.clients FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_assigned_to_client(id)
    OR public.is_client_member(id)
  );

CREATE POLICY clients_insert_studio
  ON public.clients FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

CREATE POLICY clients_update_studio
  ON public.clients FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- CLIENT_INTERNAL_NOTES (strictement studio)
CREATE POLICY client_internal_notes_studio_all
  ON public.client_internal_notes FOR ALL
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- CLIENT_USERS (INSERT bloqué côté client : uniquement service_role via accept-invitation)
CREATE POLICY client_users_select
  ON public.client_users FOR SELECT
  TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.is_client_member(client_id)
    OR public.is_studio_role('owner', 'admin', 'manager')
  );

CREATE POLICY client_users_update_studio
  ON public.client_users FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- CLIENT_INVITATIONS (INSERT via Edge Function invite-client ; révocation autorisée studio)
CREATE POLICY client_invitations_select_studio
  ON public.client_invitations FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

CREATE POLICY client_invitations_update_revoke_studio
  ON public.client_invitations FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager') AND status = 'revoked');

-- PACKAGES
CREATE POLICY packages_select_public_or_admin
  ON public.packages FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    OR public.is_studio_role('owner', 'admin', 'manager')
  );

CREATE POLICY packages_insert_admin
  ON public.packages FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin'));

CREATE POLICY packages_update_admin
  ON public.packages FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'))
  WITH CHECK (public.is_studio_role('owner', 'admin'));

-- BOOKINGS (INSERT public uniquement via Edge Function create-booking service_role)
CREATE POLICY bookings_select_studio
  ON public.bookings FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

CREATE POLICY bookings_update_studio
  ON public.bookings FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- EVENTS
CREATE POLICY events_select
  ON public.events FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_assigned_to_event(id)
    OR (is_archived = false AND public.is_client_member(client_id))
  );

CREATE POLICY events_insert_studio
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

CREATE POLICY events_update_studio
  ON public.events FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- EVENT_ASSIGNMENTS
CREATE POLICY event_assignments_select
  ON public.event_assignments FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_assigned_to_event(event_id)
  );

CREATE POLICY event_assignments_manage_studio
  ON public.event_assignments FOR ALL
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- ALBUMS
CREATE POLICY albums_select
  ON public.albums FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_assigned_to_event(event_id)
    OR (status = 'published' AND public.is_client_for_event(event_id))
  );

CREATE POLICY albums_insert_studio
  ON public.albums FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      public.is_studio_role('photographer', 'editor')
      AND public.is_assigned_to_event(event_id)
      AND status = 'draft'
    )
  );

CREATE POLICY albums_update_studio
  ON public.albums FOR UPDATE
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      public.is_studio_role('photographer', 'editor')
      AND public.is_assigned_to_event(event_id)
    )
  )
  WITH CHECK (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      public.is_studio_role('photographer', 'editor')
      AND public.is_assigned_to_event(event_id)
    )
  );

-- MEDIA (INSERT réservé à service_role via Edge Function create-upload pour générer les clés R2 côté serveur)
CREATE POLICY media_select
  ON public.media FOR SELECT
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_assigned_to_event(event_id)
    OR (
      is_archived = false
      AND processing_status = 'ready'
      AND public.is_client_for_published_album(album_id)
    )
  );

CREATE POLICY media_update_studio
  ON public.media FOR UPDATE
  TO authenticated
  USING (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      public.is_studio_role('photographer', 'editor')
      AND public.is_assigned_to_event(event_id)
    )
  )
  WITH CHECK (
    public.is_studio_role('owner', 'admin', 'manager')
    OR (
      public.is_studio_role('photographer', 'editor')
      AND public.is_assigned_to_event(event_id)
    )
  );

-- FAVORITES
CREATE POLICY favorites_select
  ON public.favorites FOR SELECT
  TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.shares_client_dossier_for_album(profile_id, album_id)
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  );

CREATE POLICY favorites_insert_own_published
  ON public.favorites FOR INSERT
  TO authenticated
  WITH CHECK (
    profile_id = auth.uid()
    AND public.is_client_for_published_album(favorites.album_id)
    AND EXISTS (
      SELECT 1
      FROM public.media m
      WHERE m.id = favorites.media_id
        AND m.album_id = favorites.album_id
        AND m.is_archived = false
        AND m.processing_status = 'ready'
    )
  );

CREATE POLICY favorites_delete_own
  ON public.favorites FOR DELETE
  TO authenticated
  USING (profile_id = auth.uid());

-- PAYMENTS (lecture directe strictement limitée aux rôles finances ; DELETE bloqué pour tous)
CREATE POLICY payments_select_finance
  ON public.payments FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'));

CREATE POLICY payments_insert_finance
  ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_studio_role('owner', 'admin', 'manager')
    AND recorded_by = auth.uid()
  );

CREATE POLICY payments_update_finance
  ON public.payments FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager'))
  WITH CHECK (public.is_studio_role('owner', 'admin', 'manager'));

-- NOTIFICATIONS
CREATE OR REPLACE FUNCTION public.protect_notification_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.recipient_id <> OLD.recipient_id
     OR NEW.type <> OLD.type
     OR NEW.title <> OLD.title
     OR NEW.body <> OLD.body
     OR NEW.action_url IS DISTINCT FROM OLD.action_url THEN
    RAISE EXCEPTION 'Seul le statut de lecture d''une notification peut être modifié.';
  END IF;

  IF NEW.is_read = true AND OLD.is_read = false AND NEW.read_at IS NULL THEN
    NEW.read_at = timezone('utc', now());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_protect ON public.notifications;
CREATE TRIGGER trg_notifications_protect
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.protect_notification_columns();

CREATE POLICY notifications_select_own_or_admin
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    recipient_id = auth.uid()
    OR public.is_studio_role('owner', 'admin')
  );

CREATE POLICY notifications_update_own_read
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- AUDIT_LOGS (append-only : lecture owner/admin uniquement)
CREATE POLICY audit_logs_select_admin
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin'));

-- STUDIO_SETTINGS (gestion exclusive owner ; lecture équipe active)
CREATE POLICY studio_settings_select_team
  ON public.studio_settings FOR SELECT
  TO authenticated
  USING (public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor'));

CREATE POLICY studio_settings_owner_write
  ON public.studio_settings FOR ALL
  TO authenticated
  USING (public.is_studio_role('owner'))
  WITH CHECK (public.is_studio_role('owner'));

-- ----------------------------------------------------------------------------
-- 5. FONCTIONS RPC FINANCIÈRES SÉCURISÉES (SANS NOTES INTERNES POUR CLIENTS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_client_payments()
RETURNS TABLE (
  id uuid,
  client_id uuid,
  event_id uuid,
  amount numeric,
  payment_date date,
  method text,
  reference text,
  status text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.client_id,
    p.event_id,
    p.amount,
    p.payment_date,
    p.method,
    p.reference,
    p.status,
    p.created_at
  FROM public.payments p
  WHERE public.is_client_member(p.client_id)
  ORDER BY p.payment_date DESC, p.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_event_payment_summary(p_event_id uuid)
RETURNS TABLE (
  event_id uuid,
  agreed_price numeric,
  total_paid numeric,
  remaining_balance numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    public.is_studio_role('owner', 'admin', 'manager')
    OR public.is_client_for_event(p_event_id)
  ) THEN
    RAISE EXCEPTION 'Accès non autorisé au résumé financier de cet événement.';
  END IF;

  RETURN QUERY
  SELECT
    e.id AS event_id,
    e.agreed_price,
    COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'paid'), 0)::numeric(12, 2) AS total_paid,
    GREATEST(
      0,
      e.agreed_price - COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'paid'), 0)
    )::numeric(12, 2) AS remaining_balance
  FROM public.events e
  LEFT JOIN public.payments p ON p.event_id = e.id
  WHERE e.id = p_event_id
  GROUP BY e.id, e.agreed_price;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_client_payments() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_event_payment_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_client_payments() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_event_payment_summary(uuid) TO authenticated;
