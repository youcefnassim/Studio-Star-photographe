-- ============================================================================
-- Studio Photostar — Migration 202612290001
-- Correctifs complets sécurité, intégrité RLS/triggers, RPC atomiques & index
-- Couvre : C1, C2, C3, C4, C7, C8, E7, E8, E9, E12, E28, M14, M23, F9 + Advisors
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. C3 : Séparer client_internal_notes_studio_all par opération
--    (empêche un lecteur clients:read seul de faire DELETE)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS client_internal_notes_studio_all ON public.client_internal_notes;

CREATE POLICY client_internal_notes_select
  ON public.client_internal_notes FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('clients:read'));

CREATE POLICY client_internal_notes_insert
  ON public.client_internal_notes FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('clients:write'));

CREATE POLICY client_internal_notes_update
  ON public.client_internal_notes FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('clients:write'))
  WITH CHECK (public.has_studio_permission('clients:write'));

CREATE POLICY client_internal_notes_delete
  ON public.client_internal_notes FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('clients:write'));

-- ----------------------------------------------------------------------------
-- 2. C2 & F9 : Durcir protect_studio_member_escalation()
--    - Empêche un non-owner avec team:manage de créer/promouvoir un admin
--      ou d'attribuer des permissions qu'il ne possède pas lui-même
--    - Remplace auth.role() (déprécié) par auth.jwt() ->> 'role'
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_studio_member_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_actor_role text;
  v_perm text;
BEGIN
  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_studio_role();

  IF NOT public.has_studio_permission('team:manage') THEN
    RAISE EXCEPTION 'Autorisation insuffisante pour gérer l''équipe studio.';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.profile_id = (select auth.uid()) AND (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.permissions IS DISTINCT FROM OLD.permissions
  ) THEN
    RAISE EXCEPTION 'Un membre ne peut pas modifier son propre rôle, statut ou ses permissions.';
  END IF;

  IF v_actor_role <> 'owner' THEN
    IF NEW.role IN ('owner', 'admin')
       OR (TG_OP = 'UPDATE' AND OLD.role IN ('owner', 'admin')) THEN
      RAISE EXCEPTION 'Seul un owner peut créer ou modifier un rôle owner ou admin.';
    END IF;

    IF NEW.permissions IS NULL THEN
      RAISE EXCEPTION 'Un gestionnaire non-owner doit spécifier une liste explicite de permissions.';
    END IF;

    FOREACH v_perm IN ARRAY NEW.permissions LOOP
      IF NOT public.has_studio_permission(v_perm) THEN
        RAISE EXCEPTION 'Escalade interdite : vous ne possédez pas la permission %.', v_perm;
      END IF;
    END LOOP;
  END IF;

  IF NEW.role = 'owner' THEN
    NEW.permissions := NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. C4 & F9 : Protéger storage_key_preview, storage_key_thumbnail + NULL-safe
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_media_storage_keys()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.storage_provider IS DISTINCT FROM OLD.storage_provider
     OR NEW.storage_key_original IS DISTINCT FROM OLD.storage_key_original
     OR NEW.storage_key_preview IS DISTINCT FROM OLD.storage_key_preview
     OR NEW.storage_key_thumbnail IS DISTINCT FROM OLD.storage_key_thumbnail
     OR NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by
     OR NEW.album_id IS DISTINCT FROM OLD.album_id
     OR NEW.event_id IS DISTINCT FROM OLD.event_id THEN
    RAISE EXCEPTION 'Les clés de stockage R2 et l''auteur d''importation sont immuables côté client.';
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. C7, C8, M23 & F9 : Aligner protect_event_contract_columns() sur events:write,
--    verrouiller les contrats déjà signés et forcer l'horodatage serveur
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_event_contract_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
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

  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF public.has_studio_permission('events:write') THEN
    IF TG_OP = 'UPDATE' AND OLD.client_signed_at IS NOT NULL THEN
      IF NEW.contract_data IS DISTINCT FROM OLD.contract_data
         AND NEW.client_signed_at IS NOT NULL THEN
        RAISE EXCEPTION 'Un contrat déjà signé ne peut pas être modifié sans réinitialiser la signature.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Seul le studio peut créer un contrat.';
  END IF;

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

  IF NEW.client_signed_by IS DISTINCT FROM (select auth.uid()) THEN
    RAISE EXCEPTION 'L''identifiant de signature doit correspondre à l''utilisateur connecté.';
  END IF;

  IF NEW.client_signed_name IS NULL
     OR char_length(btrim(NEW.client_signed_name)) < 2 THEN
    RAISE EXCEPTION 'Nom complet requis pour signer le contrat.';
  END IF;

  NEW.client_signed_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. E7, E8 & F9 : Aligner profiles, favorites, notifications et triggers associés
--    + (select auth.uid()) pour éliminer auth_rls_initplan
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_actor_role text;
  v_target_studio_role text;
BEGIN
  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_studio_role();

  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'La modification directe de l''email du profil est interdite.';
  END IF;

  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF NOT public.has_studio_permission('team:manage') OR NEW.id = (select auth.uid()) THEN
      RAISE EXCEPTION 'Autorisation insuffisante pour activer/désactiver un profil.';
    END IF;

    SELECT role INTO v_target_studio_role
    FROM public.studio_members
    WHERE profile_id = OLD.id;

    IF v_target_studio_role IN ('owner', 'admin') AND v_actor_role <> 'owner' THEN
      RAISE EXCEPTION 'Seul un propriétaire (owner) peut modifier le statut d''un owner ou admin.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS profiles_select_own_or_studio ON public.profiles;
CREATE POLICY profiles_select_own_or_studio
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR public.has_studio_permission('clients:read')
    OR public.has_studio_permission('team:manage')
    OR public.has_studio_permission('audit_logs:read')
    OR (
      public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
      AND EXISTS (
        SELECT 1
        FROM public.studio_members sm
        WHERE sm.profile_id = profiles.id
      )
    )
    OR EXISTS (
      SELECT 1
      FROM public.client_users cu_self
      JOIN public.client_users cu_other ON cu_self.client_id = cu_other.client_id
      WHERE cu_self.profile_id = (select auth.uid())
        AND cu_self.is_active = true
        AND cu_other.profile_id = profiles.id
        AND cu_other.is_active = true
    )
  );

DROP POLICY IF EXISTS profiles_update_own_or_admin ON public.profiles;
CREATE POLICY profiles_update_own_or_admin
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    (id = (select auth.uid()) AND is_active = true)
    OR public.has_studio_permission('team:manage')
  )
  WITH CHECK (
    (id = (select auth.uid()) AND is_active = true)
    OR public.has_studio_permission('team:manage')
  );

DROP POLICY IF EXISTS studio_members_select ON public.studio_members;
CREATE POLICY studio_members_select
  ON public.studio_members FOR SELECT
  TO authenticated
  USING (
    profile_id = (select auth.uid())
    OR public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor')
  );

DROP POLICY IF EXISTS client_users_select ON public.client_users;
CREATE POLICY client_users_select
  ON public.client_users FOR SELECT
  TO authenticated
  USING (
    profile_id = (select auth.uid())
    OR public.is_client_member(client_id)
    OR public.has_studio_permission('clients:read')
  );

DROP POLICY IF EXISTS favorites_select ON public.favorites;
CREATE POLICY favorites_select
  ON public.favorites FOR SELECT
  TO authenticated
  USING (
    profile_id = (select auth.uid())
    OR public.shares_client_dossier_for_album(profile_id, album_id)
    OR public.has_studio_permission('events:read_all')
    OR (
      public.has_studio_permission('events:read_assigned')
      AND EXISTS (
        SELECT 1
        FROM public.albums a
        WHERE a.id = favorites.album_id
          AND public.is_assigned_to_event(a.event_id)
      )
    )
  );

DROP POLICY IF EXISTS favorites_insert_own_published ON public.favorites;
CREATE POLICY favorites_insert_own_published
  ON public.favorites FOR INSERT
  TO authenticated
  WITH CHECK (
    profile_id = (select auth.uid())
    AND public.is_client_for_published_album(album_id)
    AND EXISTS (
      SELECT 1
      FROM public.media m
      WHERE m.id = favorites.media_id
        AND m.album_id = favorites.album_id
        AND m.is_archived = false
        AND m.processing_status = 'ready'
    )
  );

DROP POLICY IF EXISTS favorites_delete_own ON public.favorites;
CREATE POLICY favorites_delete_own
  ON public.favorites FOR DELETE
  TO authenticated
  USING (profile_id = (select auth.uid()));

DROP POLICY IF EXISTS notifications_select_own_or_admin ON public.notifications;
CREATE POLICY notifications_select_own_or_admin
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    recipient_id = (select auth.uid())
    OR public.has_studio_permission('audit_logs:read')
  );

DROP POLICY IF EXISTS notifications_update_own_read ON public.notifications;
CREATE POLICY notifications_update_own_read
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (recipient_id = (select auth.uid()))
  WITH CHECK (recipient_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.protect_notification_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.recipient_id IS DISTINCT FROM OLD.recipient_id
     OR NEW.type IS DISTINCT FROM OLD.type
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.body IS DISTINCT FROM OLD.body
     OR NEW.action_url IS DISTINCT FROM OLD.action_url THEN
    RAISE EXCEPTION 'Seul le statut de lecture d''une notification peut être modifié.';
  END IF;

  IF NEW.is_read = true AND OLD.is_read = false AND NEW.read_at IS NULL THEN
    NEW.read_at = timezone('utc', now());
  END IF;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS payments_insert_finance ON public.payments;
CREATE POLICY payments_insert_finance
  ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_studio_permission('payments:write')
    AND recorded_by = (select auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 6. E8 & F9 : protect_album_selection_columns() et protect_album_publication()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_album_selection_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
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

  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF public.has_studio_permission('events:write')
     OR public.has_studio_permission('media:organize') THEN
    RETURN NEW;
  END IF;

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

  IF NEW.submitted_by IS DISTINCT FROM (select auth.uid()) THEN
    RAISE EXCEPTION 'L''auteur de la sélection doit correspondre à l''utilisateur connecté.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_album_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF (select auth.jwt() ->> 'role') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.event_id IS DISTINCT FROM OLD.event_id
       AND NOT public.has_studio_permission('events:write') THEN
      RAISE EXCEPTION 'Autorisation insuffisante pour déplacer un album vers un autre événement.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF (NEW.status IN ('published', 'archived') OR OLD.status IN ('published', 'archived'))
         AND NOT public.has_studio_permission('albums:publish') THEN
        RAISE EXCEPTION 'Autorisation insuffisante pour publier, dépublier ou archiver un album.';
      END IF;

      IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published' THEN
        IF NOT EXISTS (
          SELECT 1
          FROM public.media m
          WHERE m.album_id = NEW.id
            AND m.processing_status = 'ready'
            AND m.is_archived = false
        ) THEN
          RAISE EXCEPTION 'Impossible de publier un album vide sans média prêt.';
        END IF;

        IF NEW.published_at IS NULL THEN
          NEW.published_at = timezone('utc', now());
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. E12 : Durcir protect_paid_payment_fields() + exposer overpaid_amount
--    (n'altère PAS les paiements existants ; protège les opérations futures)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_paid_payment_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_event_client_id uuid;
  v_agreed_price numeric(12, 2);
  v_already_paid numeric(12, 2);
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT client_id, agreed_price
      INTO v_event_client_id, v_agreed_price
    FROM public.events
    WHERE id = NEW.event_id;

    IF v_event_client_id IS NULL OR v_event_client_id <> NEW.client_id THEN
      RAISE EXCEPTION 'Le paiement doit correspondre au client propriétaire de l''événement.';
    END IF;

    IF NEW.status = 'paid' AND v_agreed_price > 0 THEN
      SELECT COALESCE(SUM(amount), 0)::numeric(12, 2)
        INTO v_already_paid
      FROM public.payments
      WHERE event_id = NEW.event_id
        AND status = 'paid';

      IF (v_already_paid + NEW.amount) > v_agreed_price THEN
        RAISE EXCEPTION 'Ce paiement ferait dépasser le prix convenu de l''événement (% DZD déjà encaissés sur % DZD).',
          v_already_paid, v_agreed_price;
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  IF OLD.status = 'paid' THEN
    IF NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.client_id IS DISTINCT FROM OLD.client_id
       OR NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.method IS DISTINCT FROM OLD.method
       OR NEW.payment_date IS DISTINCT FROM OLD.payment_date
       OR NEW.recorded_by IS DISTINCT FROM OLD.recorded_by THEN
      RAISE EXCEPTION 'Un paiement encaissé ne peut être modifié. Utilisez un statut refunded ou cancelled.';
    END IF;

    IF NEW.status = 'pending' THEN
      RAISE EXCEPTION 'Un paiement déjà encaissé ne peut pas repasser au statut pending.';
    END IF;
  END IF;

  IF NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
    SELECT agreed_price INTO v_agreed_price
    FROM public.events
    WHERE id = NEW.event_id;

    IF v_agreed_price > 0 THEN
      SELECT COALESCE(SUM(amount), 0)::numeric(12, 2)
        INTO v_already_paid
      FROM public.payments
      WHERE event_id = NEW.event_id
        AND status = 'paid'
        AND id <> NEW.id;

      IF (v_already_paid + NEW.amount) > v_agreed_price THEN
        RAISE EXCEPTION 'Ce paiement ferait dépasser le prix convenu de l''événement (% DZD déjà encaissés sur % DZD).',
          v_already_paid, v_agreed_price;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.get_event_payment_summary(uuid);
CREATE FUNCTION public.get_event_payment_summary(p_event_id uuid)
RETURNS TABLE(
  event_id uuid,
  agreed_price numeric,
  total_paid numeric,
  remaining_balance numeric,
  overpaid_amount numeric
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF NOT (
    public.has_studio_permission('payments:read')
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
    )::numeric(12, 2) AS remaining_balance,
    GREATEST(
      0,
      COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'paid'), 0) - e.agreed_price
    )::numeric(12, 2) AS overpaid_amount
  FROM public.events e
  LEFT JOIN public.payments p ON p.event_id = e.id
  WHERE e.id = p_event_id
  GROUP BY e.id, e.agreed_price;
END;
$$;

REVOKE ALL ON FUNCTION public.get_event_payment_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_payment_summary(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 8. C1 & E9 : RPC transactionnelle accept_invitation_atomic (service_role only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_invitation_atomic(
  p_kind text,
  p_invitation_id uuid,
  p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_client_inv public.client_invitations%ROWTYPE;
  v_team_inv public.team_invitations%ROWTYPE;
  v_profile_active boolean;
  v_client_archived boolean;
  v_existing_member_id uuid;
  v_existing_client_user_id uuid;
BEGIN
  SELECT is_active INTO v_profile_active
  FROM public.profiles
  WHERE id = p_user_id;

  IF v_profile_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ce compte utilisateur est désactivé ou introuvable.';
  END IF;

  IF p_kind = 'client' THEN
    SELECT * INTO v_client_inv
    FROM public.client_invitations
    WHERE id = p_invitation_id
    FOR UPDATE;

    IF v_client_inv.id IS NULL THEN
      RAISE EXCEPTION 'Invitation client introuvable.';
    END IF;

    IF v_client_inv.status <> 'pending' THEN
      RAISE EXCEPTION 'Cette invitation n''est plus active (%).', v_client_inv.status;
    END IF;

    IF v_client_inv.expires_at < timezone('utc', now()) THEN
      UPDATE public.client_invitations SET status = 'expired' WHERE id = p_invitation_id;
      RAISE EXCEPTION 'Cette invitation a expiré.';
    END IF;

    SELECT is_archived INTO v_client_archived
    FROM public.clients
    WHERE id = v_client_inv.client_id;

    IF v_client_archived IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'Le dossier client associé est archivé ou introuvable.';
    END IF;

    SELECT id INTO v_existing_client_user_id
    FROM public.client_users
    WHERE client_id = v_client_inv.client_id
      AND profile_id = p_user_id;

    IF v_existing_client_user_id IS NOT NULL THEN
      RAISE EXCEPTION 'Ce compte est déjà rattaché à ce dossier client (ou son accès a été désactivé).';
    END IF;

    INSERT INTO public.client_users (client_id, profile_id, relationship, is_active)
    VALUES (v_client_inv.client_id, p_user_id, v_client_inv.relationship, true);

    UPDATE public.client_invitations
    SET status = 'accepted',
        accepted_at = timezone('utc', now()),
        accepted_by = p_user_id
    WHERE id = p_invitation_id;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (p_user_id, 'client_invitation.accepted', 'client_invitations', p_invitation_id, jsonb_build_object('kind', 'client'));

  ELSIF p_kind = 'team' THEN
    SELECT * INTO v_team_inv
    FROM public.team_invitations
    WHERE id = p_invitation_id
    FOR UPDATE;

    IF v_team_inv.id IS NULL THEN
      RAISE EXCEPTION 'Invitation équipe introuvable.';
    END IF;

    IF v_team_inv.status <> 'pending' THEN
      RAISE EXCEPTION 'Cette invitation n''est plus active (%).', v_team_inv.status;
    END IF;

    IF v_team_inv.expires_at < timezone('utc', now()) THEN
      UPDATE public.team_invitations SET status = 'expired' WHERE id = p_invitation_id;
      RAISE EXCEPTION 'Cette invitation a expiré.';
    END IF;

    SELECT id INTO v_existing_member_id
    FROM public.studio_members
    WHERE profile_id = p_user_id;

    IF v_existing_member_id IS NOT NULL THEN
      RAISE EXCEPTION 'Ce compte appartient déjà à l''équipe studio. Modifiez son rôle depuis /admin/team.';
    END IF;

    INSERT INTO public.studio_members (profile_id, role, permissions, is_active, invited_by)
    VALUES (
      p_user_id,
      v_team_inv.role,
      CASE WHEN v_team_inv.role = 'owner' THEN NULL ELSE v_team_inv.permissions END,
      true,
      v_team_inv.invited_by
    );

    UPDATE public.team_invitations
    SET status = 'accepted',
        accepted_at = timezone('utc', now()),
        accepted_by = p_user_id
    WHERE id = p_invitation_id;

    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (p_user_id, 'team_invitation.accepted', 'team_invitations', p_invitation_id, jsonb_build_object('kind', 'team', 'role', v_team_inv.role));

  ELSE
    RAISE EXCEPTION 'Type d''invitation non supporté.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_invitation_atomic(text, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_invitation_atomic(text, uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.accept_invitation_atomic(text, uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invitation_atomic(text, uuid, uuid) TO service_role;

-- ----------------------------------------------------------------------------
-- 9. E28 : Agrégation KPIs Dashboard côté serveur (sans plafond 1 000 lignes)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_kpis(p_today date DEFAULT CURRENT_DATE)
RETURNS TABLE(
  bookings_count bigint,
  new_bookings_count bigint,
  active_events_count bigint,
  upcoming_events_count bigint,
  published_albums_count bigint,
  collected_revenue numeric,
  remaining_balance numeric
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_can_bookings boolean := public.has_studio_permission('bookings:read');
  v_can_events_all boolean := public.has_studio_permission('events:read_all');
  v_can_events_assigned boolean := public.has_studio_permission('events:read_assigned');
  v_can_payments boolean := public.has_studio_permission('payments:read');
  v_can_albums boolean := v_can_events_all OR v_can_events_assigned OR public.has_studio_permission('media:organize');
BEGIN
  IF NOT public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor') THEN
    RAISE EXCEPTION 'Accès réservé à l''équipe studio.';
  END IF;

  SELECT
    CASE WHEN v_can_bookings THEN (SELECT count(*) FROM public.bookings) ELSE 0 END,
    CASE WHEN v_can_bookings THEN (SELECT count(*) FROM public.bookings WHERE status = 'new') ELSE 0 END,
    CASE WHEN v_can_events_all OR v_can_events_assigned THEN (
      SELECT count(*)
      FROM public.events e
      WHERE e.is_archived = false
        AND e.status NOT IN ('cancelled', 'delivered')
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_events_all OR v_can_events_assigned THEN (
      SELECT count(*)
      FROM public.events e
      WHERE e.is_archived = false
        AND e.status <> 'cancelled'
        AND e.event_date >= p_today
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_albums THEN (
      SELECT count(*)
      FROM public.albums a
      JOIN public.events e ON e.id = a.event_id
      WHERE a.status = 'published'
        AND e.is_archived = false
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_payments THEN (
      SELECT COALESCE(SUM(p.amount), 0)::numeric(12, 2)
      FROM public.payments p
      JOIN public.events e ON e.id = p.event_id
      WHERE p.status = 'paid'
        AND e.is_archived = false
        AND e.status <> 'cancelled'
    ) ELSE 0 END,
    CASE WHEN v_can_payments THEN (
      SELECT COALESCE(SUM(GREATEST(0, e.agreed_price - COALESCE(ep.paid_sum, 0))), 0)::numeric(12, 2)
      FROM public.events e
      LEFT JOIN (
        SELECT event_id, SUM(amount) AS paid_sum
        FROM public.payments
        WHERE status = 'paid'
        GROUP BY event_id
      ) ep ON ep.event_id = e.id
      WHERE e.is_archived = false
        AND e.status <> 'cancelled'
    ) ELSE 0 END
  INTO
    bookings_count,
    new_bookings_count,
    active_events_count,
    upcoming_events_count,
    published_albums_count,
    collected_revenue,
    remaining_balance;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_kpis(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_kpis(date) TO authenticated;

-- ----------------------------------------------------------------------------
-- 10. M14 : Réordonnancement atomique des médias d'un album
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reorder_album_media(
  p_album_id uuid,
  p_media_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_event_id uuid;
BEGIN
  SELECT event_id INTO v_event_id
  FROM public.albums
  WHERE id = p_album_id;

  IF v_event_id IS NULL THEN
    RAISE EXCEPTION 'Album introuvable.';
  END IF;

  IF NOT (
    public.has_studio_permission('events:write')
    OR (
      (public.has_studio_permission('media:organize') OR public.has_studio_permission('media:upload'))
      AND public.is_assigned_to_event(v_event_id)
    )
  ) THEN
    RAISE EXCEPTION 'Autorisation insuffisante pour réordonner les médias de cet album.';
  END IF;

  UPDATE public.media m
  SET sort_order = ordered.idx - 1
  FROM unnest(p_media_ids) WITH ORDINALITY AS ordered(id, idx)
  WHERE m.id = ordered.id
    AND m.album_id = p_album_id;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_album_media(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_album_media(uuid, uuid[]) TO authenticated;

-- ----------------------------------------------------------------------------
-- 11. Advisors Performance : Consolider les 6 multiple_permissive_policies
-- ----------------------------------------------------------------------------
-- event_assignments
DROP POLICY IF EXISTS event_assignments_manage_studio ON public.event_assignments;
CREATE POLICY event_assignments_insert_studio
  ON public.event_assignments FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('events:write'));
CREATE POLICY event_assignments_update_studio
  ON public.event_assignments FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('events:write'))
  WITH CHECK (public.has_studio_permission('events:write'));
CREATE POLICY event_assignments_delete_studio
  ON public.event_assignments FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('events:write'));

-- packages
DROP POLICY IF EXISTS packages_select_public_active ON public.packages;
DROP POLICY IF EXISTS packages_select_studio_all ON public.packages;
CREATE POLICY packages_select_visible
  ON public.packages FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.has_studio_permission('packages:manage'));

-- portfolio_items
DROP POLICY IF EXISTS portfolio_items_public_read_published ON public.portfolio_items;
DROP POLICY IF EXISTS portfolio_items_studio_select_all ON public.portfolio_items;
CREATE POLICY portfolio_items_select_visible
  ON public.portfolio_items FOR SELECT
  TO anon, authenticated
  USING (is_published = true OR public.has_studio_permission('packages:manage'));

-- studio_settings
DROP POLICY IF EXISTS studio_settings_owner_write ON public.studio_settings;
CREATE POLICY studio_settings_owner_insert
  ON public.studio_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_studio_role('owner'));
CREATE POLICY studio_settings_owner_update
  ON public.studio_settings FOR UPDATE
  TO authenticated
  USING (public.is_studio_role('owner'))
  WITH CHECK (public.is_studio_role('owner'));
CREATE POLICY studio_settings_owner_delete
  ON public.studio_settings FOR DELETE
  TO authenticated
  USING (public.is_studio_role('owner'));

-- testimonials
DROP POLICY IF EXISTS testimonials_admin_all ON public.testimonials;
DROP POLICY IF EXISTS testimonials_public_read_approved ON public.testimonials;
DROP POLICY IF EXISTS testimonials_public_insert_pending ON public.testimonials;
CREATE POLICY testimonials_select_visible
  ON public.testimonials FOR SELECT
  TO anon, authenticated
  USING (is_approved = true OR public.has_studio_permission('packages:manage'));
CREATE POLICY testimonials_insert_policy
  ON public.testimonials FOR INSERT
  TO anon, authenticated
  WITH CHECK (is_approved = false OR public.has_studio_permission('packages:manage'));
CREATE POLICY testimonials_update_admin
  ON public.testimonials FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));
CREATE POLICY testimonials_delete_admin
  ON public.testimonials FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

-- ----------------------------------------------------------------------------
-- 12. Advisors Performance : Index couvrants pour les 23 clés étrangères
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_album_selections_submitted_by ON public.album_selections(submitted_by);
CREATE INDEX IF NOT EXISTS idx_albums_cover_media_id ON public.albums(cover_media_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_bookings_client_id ON public.bookings(client_id);
CREATE INDEX IF NOT EXISTS idx_bookings_package_id ON public.bookings(package_id);
CREATE INDEX IF NOT EXISTS idx_client_internal_notes_updated_by ON public.client_internal_notes(updated_by);
CREATE INDEX IF NOT EXISTS idx_client_invitations_accepted_by ON public.client_invitations(accepted_by);
CREATE INDEX IF NOT EXISTS idx_client_invitations_invited_by ON public.client_invitations(invited_by);
CREATE INDEX IF NOT EXISTS idx_clients_created_by ON public.clients(created_by);
CREATE INDEX IF NOT EXISTS idx_event_assignments_assigned_by ON public.event_assignments(assigned_by);
CREATE INDEX IF NOT EXISTS idx_event_contracts_client_signed_by ON public.event_contracts(client_signed_by);
CREATE INDEX IF NOT EXISTS idx_event_contracts_created_by ON public.event_contracts(created_by);
CREATE INDEX IF NOT EXISTS idx_events_package_id ON public.events(package_id);
CREATE INDEX IF NOT EXISTS idx_favorites_media_id ON public.favorites(media_id);
CREATE INDEX IF NOT EXISTS idx_media_uploaded_by ON public.media(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_payments_recorded_by ON public.payments(recorded_by);
CREATE INDEX IF NOT EXISTS idx_portfolio_items_created_by ON public.portfolio_items(created_by);
CREATE INDEX IF NOT EXISTS idx_site_media_slots_updated_by ON public.site_media_slots(updated_by);
CREATE INDEX IF NOT EXISTS idx_site_theme_updated_by ON public.site_theme(updated_by);
CREATE INDEX IF NOT EXISTS idx_studio_members_invited_by ON public.studio_members(invited_by);
CREATE INDEX IF NOT EXISTS idx_studio_settings_updated_by ON public.studio_settings(updated_by);
CREATE INDEX IF NOT EXISTS idx_team_invitations_accepted_by ON public.team_invitations(accepted_by);
CREATE INDEX IF NOT EXISTS idx_team_invitations_invited_by ON public.team_invitations(invited_by);

