-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612280001 : ACCÈS LIMITÉS PAR MEMBRE
-- Description :
--   1. Ajoute `permissions text[] DEFAULT NULL` sur `studio_members` et
--      `team_invitations` pour permettre à l'owner d'accorder des accès
--      limités et granulaires à chaque collaborateur.
--   2. Ajoute `public.has_studio_permission(text)` (SECURITY DEFINER) pour
--      vérifier les accès côté PostgreSQL RLS (jamais uniquement côté UI).
--   3. Protège la colonne `permissions` contre toute auto-escalade.
--   4. Met à jour les politiques RLS et triggers pour appliquer ces limites.
-- ============================================================================

-- 1. Colonnes de permissions granulaires (NULL = matrice standard du rôle)
ALTER TABLE public.studio_members
  ADD COLUMN IF NOT EXISTS permissions text[] DEFAULT NULL;

ALTER TABLE public.team_invitations
  ADD COLUMN IF NOT EXISTS permissions text[] DEFAULT NULL;

-- Contrainte : seules les permissions non-owner sont assignables explicitement
ALTER TABLE public.studio_members
  DROP CONSTRAINT IF EXISTS chk_studio_members_permissions_valid;
ALTER TABLE public.studio_members
  ADD CONSTRAINT chk_studio_members_permissions_valid
  CHECK (
    permissions IS NULL
    OR (
      NOT ('studio:settings:manage' = ANY(permissions))
      AND NOT ('team:roles:assign_owner' = ANY(permissions))
      AND permissions <@ ARRAY[
        'bookings:read', 'bookings:write',
        'clients:read', 'clients:write',
        'events:read_all', 'events:read_assigned', 'events:write',
        'albums:publish', 'media:upload', 'media:organize',
        'packages:manage', 'payments:read', 'payments:write',
        'team:manage', 'audit_logs:read'
      ]::text[]
    )
  );

ALTER TABLE public.team_invitations
  DROP CONSTRAINT IF EXISTS chk_team_invitations_permissions_valid;
ALTER TABLE public.team_invitations
  ADD CONSTRAINT chk_team_invitations_permissions_valid
  CHECK (
    permissions IS NULL
    OR (
      NOT ('studio:settings:manage' = ANY(permissions))
      AND NOT ('team:roles:assign_owner' = ANY(permissions))
      AND permissions <@ ARRAY[
        'bookings:read', 'bookings:write',
        'clients:read', 'clients:write',
        'events:read_all', 'events:read_assigned', 'events:write',
        'albums:publish', 'media:upload', 'media:organize',
        'packages:manage', 'payments:read', 'payments:write',
        'team:manage', 'audit_logs:read'
      ]::text[]
    )
  );

-- 2. Fonction d'autorisation granulaire côté serveur (RLS & RPC)
CREATE OR REPLACE FUNCTION public.has_studio_permission(p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.studio_members sm
    JOIN public.profiles p ON p.id = sm.profile_id
    WHERE sm.profile_id = auth.uid()
      AND sm.is_active = true
      AND p.is_active = true
      AND (
        sm.role = 'owner'
        OR (
          sm.permissions IS NOT NULL
          AND p_permission = ANY(sm.permissions)
          AND p_permission NOT IN ('studio:settings:manage', 'team:roles:assign_owner')
        )
        OR (
          sm.permissions IS NULL
          AND (
            (sm.role = 'admin' AND p_permission IN (
              'team:manage', 'clients:read', 'clients:write',
              'bookings:read', 'bookings:write',
              'events:read_all', 'events:read_assigned', 'events:write',
              'albums:publish', 'media:upload', 'media:organize',
              'packages:manage', 'payments:read', 'payments:write',
              'audit_logs:read'
            ))
            OR (sm.role = 'manager' AND p_permission IN (
              'clients:read', 'clients:write',
              'bookings:read', 'bookings:write',
              'events:read_all', 'events:read_assigned', 'events:write',
              'albums:publish', 'payments:read', 'payments:write'
            ))
            OR (sm.role IN ('photographer', 'editor') AND p_permission IN (
              'events:read_assigned', 'media:upload', 'media:organize'
            ))
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.has_studio_permission(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_studio_permission(text) TO authenticated, service_role;

-- 3. Renforcer les triggers anti-escalade
CREATE OR REPLACE FUNCTION public.protect_studio_member_escalation()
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

  IF NOT public.has_studio_permission('team:manage') THEN
    RAISE EXCEPTION 'Autorisation insuffisante pour gérer l''équipe studio.';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.profile_id = auth.uid() AND (
    NEW.role <> OLD.role
    OR NEW.is_active <> OLD.is_active
    OR NEW.permissions IS DISTINCT FROM OLD.permissions
  ) THEN
    RAISE EXCEPTION 'Un membre ne peut pas modifier son propre rôle, statut ou ses permissions.';
  END IF;

  IF v_actor_role <> 'owner' THEN
    IF NEW.role = 'owner' OR (TG_OP = 'UPDATE' AND OLD.role = 'owner') THEN
      RAISE EXCEPTION 'Seul un owner peut créer ou modifier un rôle owner.';
    END IF;
  END IF;

  IF NEW.role = 'owner' THEN
    NEW.permissions := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_studio_member_escalation() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.protect_album_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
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

      IF NEW.status = 'published' AND OLD.status <> 'published' AND NEW.published_at IS NULL THEN
        NEW.published_at = timezone('utc', now());
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_album_publication() FROM PUBLIC, anon, authenticated;

-- Audit aussi les changements de permissions sur studio_members
CREATE OR REPLACE FUNCTION public.audit_sensitive_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_metadata jsonb := NULL;
BEGIN
  IF TG_TABLE_NAME = 'payments' THEN
    v_metadata := jsonb_build_object(
      'event_id', NEW.event_id,
      'amount', NEW.amount,
      'method', NEW.method,
      'status', NEW.status
    );
  ELSIF TG_TABLE_NAME = 'studio_members' THEN
    v_metadata := jsonb_build_object(
      'profile_id', NEW.profile_id,
      'role', NEW.role,
      'is_active', NEW.is_active,
      'permissions', NEW.permissions
    );
  ELSIF TG_TABLE_NAME = 'albums' THEN
    v_metadata := jsonb_build_object(
      'event_id', NEW.event_id,
      'status', NEW.status
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    auth.uid(),
    TG_TABLE_NAME || '.' || lower(TG_OP),
    TG_TABLE_NAME,
    NEW.id,
    v_metadata
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_sensitive_changes() FROM PUBLIC, anon, authenticated;

-- 4. Mettre à jour les politiques RLS pour respecter has_studio_permission(...)
-- STUDIO_MEMBERS & TEAM_INVITATIONS
DROP POLICY IF EXISTS studio_members_insert_admin ON public.studio_members;
CREATE POLICY studio_members_insert_admin
  ON public.studio_members FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('team:manage'));

DROP POLICY IF EXISTS studio_members_update_admin ON public.studio_members;
CREATE POLICY studio_members_update_admin
  ON public.studio_members FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('team:manage'))
  WITH CHECK (public.has_studio_permission('team:manage'));

DROP POLICY IF EXISTS team_invitations_select_admin ON public.team_invitations;
CREATE POLICY team_invitations_select_admin
  ON public.team_invitations FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('team:manage'));

DROP POLICY IF EXISTS team_invitations_update_revoke_admin ON public.team_invitations;
CREATE POLICY team_invitations_update_revoke_admin
  ON public.team_invitations FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('team:manage'))
  WITH CHECK (public.has_studio_permission('team:manage') AND status = 'revoked');

-- CLIENTS & NOTES & INVITATIONS CLIENTS
DROP POLICY IF EXISTS clients_select ON public.clients;
CREATE POLICY clients_select
  ON public.clients FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('clients:read')
    OR public.is_assigned_to_client(id)
    OR public.is_client_member(id)
  );

DROP POLICY IF EXISTS clients_insert_studio ON public.clients;
CREATE POLICY clients_insert_studio
  ON public.clients FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('clients:write'));

DROP POLICY IF EXISTS clients_update_studio ON public.clients;
CREATE POLICY clients_update_studio
  ON public.clients FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('clients:write'))
  WITH CHECK (public.has_studio_permission('clients:write'));

DROP POLICY IF EXISTS client_internal_notes_studio_all ON public.client_internal_notes;
CREATE POLICY client_internal_notes_studio_all
  ON public.client_internal_notes FOR ALL
  TO authenticated
  USING (public.has_studio_permission('clients:read'))
  WITH CHECK (public.has_studio_permission('clients:write'));

DROP POLICY IF EXISTS client_users_select ON public.client_users;
CREATE POLICY client_users_select
  ON public.client_users FOR SELECT
  TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.is_client_member(client_id)
    OR public.has_studio_permission('clients:read')
  );

DROP POLICY IF EXISTS client_users_update_studio ON public.client_users;
CREATE POLICY client_users_update_studio
  ON public.client_users FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('clients:write'))
  WITH CHECK (public.has_studio_permission('clients:write'));

DROP POLICY IF EXISTS client_invitations_select_studio ON public.client_invitations;
CREATE POLICY client_invitations_select_studio
  ON public.client_invitations FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('clients:read'));

DROP POLICY IF EXISTS client_invitations_update_revoke_studio ON public.client_invitations;
CREATE POLICY client_invitations_update_revoke_studio
  ON public.client_invitations FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('clients:write'))
  WITH CHECK (public.has_studio_permission('clients:write') AND status = 'revoked');

-- PACKAGES, PORTFOLIO, SITE SLOTS, SITE THEME, TESTIMONIALS
DROP POLICY IF EXISTS packages_select_studio_all ON public.packages;
CREATE POLICY packages_select_studio_all
  ON public.packages FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS packages_insert_admin ON public.packages;
CREATE POLICY packages_insert_admin
  ON public.packages FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS packages_update_admin ON public.packages;
CREATE POLICY packages_update_admin
  ON public.packages FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS portfolio_items_studio_select_all ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_select_all
  ON public.portfolio_items FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS portfolio_items_studio_insert ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_insert
  ON public.portfolio_items FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS portfolio_items_studio_update ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_update
  ON public.portfolio_items FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS portfolio_items_studio_delete ON public.portfolio_items;
CREATE POLICY portfolio_items_studio_delete
  ON public.portfolio_items FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS public_portfolio_storage_insert ON storage.objects;
CREATE POLICY public_portfolio_storage_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'public-portfolio'
    AND public.has_studio_permission('packages:manage')
  );

DROP POLICY IF EXISTS public_portfolio_storage_update ON storage.objects;
CREATE POLICY public_portfolio_storage_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'public-portfolio'
    AND public.has_studio_permission('packages:manage')
  )
  WITH CHECK (
    bucket_id = 'public-portfolio'
    AND public.has_studio_permission('packages:manage')
  );

DROP POLICY IF EXISTS public_portfolio_storage_delete ON storage.objects;
CREATE POLICY public_portfolio_storage_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'public-portfolio'
    AND public.has_studio_permission('packages:manage')
  );

DROP POLICY IF EXISTS site_media_slots_studio_insert ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_insert
  ON public.site_media_slots FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS site_media_slots_studio_update ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_update
  ON public.site_media_slots FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS site_media_slots_studio_delete ON public.site_media_slots;
CREATE POLICY site_media_slots_studio_delete
  ON public.site_media_slots FOR DELETE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS site_theme_admin_insert ON public.site_theme;
CREATE POLICY site_theme_admin_insert
  ON public.site_theme FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS site_theme_admin_update ON public.site_theme;
CREATE POLICY site_theme_admin_update
  ON public.site_theme FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

DROP POLICY IF EXISTS testimonials_admin_all ON public.testimonials;
CREATE POLICY testimonials_admin_all
  ON public.testimonials FOR ALL
  TO authenticated
  USING (public.has_studio_permission('packages:manage'))
  WITH CHECK (public.has_studio_permission('packages:manage'));

-- BOOKINGS
DROP POLICY IF EXISTS bookings_select_studio ON public.bookings;
CREATE POLICY bookings_select_studio
  ON public.bookings FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('bookings:read'));

DROP POLICY IF EXISTS bookings_update_studio ON public.bookings;
CREATE POLICY bookings_update_studio
  ON public.bookings FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('bookings:write'))
  WITH CHECK (public.has_studio_permission('bookings:write'));

-- EVENTS, EVENT_ASSIGNMENTS, EVENT_CONTRACTS
DROP POLICY IF EXISTS events_select ON public.events;
CREATE POLICY events_select
  ON public.events FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('events:read_all')
    OR (public.has_studio_permission('events:read_assigned') AND public.is_assigned_to_event(id))
    OR (is_archived = false AND public.is_client_member(client_id))
  );

DROP POLICY IF EXISTS events_insert_studio ON public.events;
CREATE POLICY events_insert_studio
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('events:write'));

DROP POLICY IF EXISTS events_update_studio ON public.events;
CREATE POLICY events_update_studio
  ON public.events FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('events:write'))
  WITH CHECK (public.has_studio_permission('events:write'));

DROP POLICY IF EXISTS event_assignments_select ON public.event_assignments;
CREATE POLICY event_assignments_select
  ON public.event_assignments FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('events:read_all')
    OR (public.has_studio_permission('events:read_assigned') AND public.is_assigned_to_event(event_id))
  );

DROP POLICY IF EXISTS event_assignments_manage_studio ON public.event_assignments;
CREATE POLICY event_assignments_manage_studio
  ON public.event_assignments FOR ALL
  TO authenticated
  USING (public.has_studio_permission('events:write'))
  WITH CHECK (public.has_studio_permission('events:write'));

DROP POLICY IF EXISTS event_contracts_select ON public.event_contracts;
CREATE POLICY event_contracts_select
  ON public.event_contracts FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('events:write')
    OR (is_sent_to_client = true AND public.is_client_member(client_id))
  );

DROP POLICY IF EXISTS event_contracts_studio_insert ON public.event_contracts;
CREATE POLICY event_contracts_studio_insert
  ON public.event_contracts FOR INSERT
  TO authenticated
  WITH CHECK (public.has_studio_permission('events:write'));

DROP POLICY IF EXISTS event_contracts_studio_or_client_sign_update ON public.event_contracts;
CREATE POLICY event_contracts_studio_or_client_sign_update
  ON public.event_contracts FOR UPDATE
  TO authenticated
  USING (
    public.has_studio_permission('events:write')
    OR (is_sent_to_client = true AND public.is_client_member(client_id))
  )
  WITH CHECK (
    public.has_studio_permission('events:write')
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
  USING (public.has_studio_permission('events:write'));

-- ALBUMS, MEDIA, ALBUM_SELECTIONS
DROP POLICY IF EXISTS albums_select ON public.albums;
CREATE POLICY albums_select
  ON public.albums FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('events:read_all')
    OR (
      (public.has_studio_permission('events:read_assigned') OR public.has_studio_permission('media:organize'))
      AND public.is_assigned_to_event(event_id)
    )
    OR (status = 'published' AND public.is_client_for_event(event_id))
  );

DROP POLICY IF EXISTS albums_insert_studio ON public.albums;
CREATE POLICY albums_insert_studio
  ON public.albums FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_studio_permission('events:write')
    OR (
      public.has_studio_permission('media:organize')
      AND public.is_assigned_to_event(event_id)
      AND status = 'draft'
    )
  );

DROP POLICY IF EXISTS albums_update_studio ON public.albums;
CREATE POLICY albums_update_studio
  ON public.albums FOR UPDATE
  TO authenticated
  USING (
    public.has_studio_permission('events:write')
    OR public.has_studio_permission('albums:publish')
    OR (
      public.has_studio_permission('media:organize')
      AND public.is_assigned_to_event(event_id)
    )
  )
  WITH CHECK (
    public.has_studio_permission('events:write')
    OR public.has_studio_permission('albums:publish')
    OR (
      public.has_studio_permission('media:organize')
      AND public.is_assigned_to_event(event_id)
    )
  );

DROP POLICY IF EXISTS media_select ON public.media;
CREATE POLICY media_select
  ON public.media FOR SELECT
  TO authenticated
  USING (
    public.has_studio_permission('events:read_all')
    OR (
      (public.has_studio_permission('events:read_assigned') OR public.has_studio_permission('media:organize') OR public.has_studio_permission('media:upload'))
      AND public.is_assigned_to_event(event_id)
    )
    OR (
      is_archived = false
      AND processing_status = 'ready'
      AND public.is_client_for_published_album(album_id)
    )
  );

DROP POLICY IF EXISTS media_update_studio ON public.media;
CREATE POLICY media_update_studio
  ON public.media FOR UPDATE
  TO authenticated
  USING (
    public.has_studio_permission('events:write')
    OR (
      (public.has_studio_permission('media:organize') OR public.has_studio_permission('media:upload'))
      AND public.is_assigned_to_event(event_id)
    )
  )
  WITH CHECK (
    public.has_studio_permission('events:write')
    OR (
      (public.has_studio_permission('media:organize') OR public.has_studio_permission('media:upload'))
      AND public.is_assigned_to_event(event_id)
    )
  );

DROP POLICY IF EXISTS album_selections_client_select ON public.album_selections;
CREATE POLICY album_selections_client_select
  ON public.album_selections FOR SELECT
  TO authenticated
  USING (
    public.is_client_member(client_id)
    OR public.has_studio_permission('events:read_all')
    OR public.has_studio_permission('media:organize')
  );

DROP POLICY IF EXISTS album_selections_client_or_studio_update ON public.album_selections;
CREATE POLICY album_selections_client_or_studio_update
  ON public.album_selections FOR UPDATE
  TO authenticated
  USING (
    public.is_client_member(client_id)
    OR public.has_studio_permission('events:write')
    OR public.has_studio_permission('media:organize')
  )
  WITH CHECK (
    public.is_client_member(client_id)
    OR public.has_studio_permission('events:write')
    OR public.has_studio_permission('media:organize')
  );

-- PAYMENTS & AUDIT_LOGS & RPCs
DROP POLICY IF EXISTS payments_select_finance ON public.payments;
CREATE POLICY payments_select_finance
  ON public.payments FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('payments:read'));

DROP POLICY IF EXISTS payments_insert_finance ON public.payments;
CREATE POLICY payments_insert_finance
  ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_studio_permission('payments:write')
    AND recorded_by = auth.uid()
  );

DROP POLICY IF EXISTS payments_update_finance ON public.payments;
CREATE POLICY payments_update_finance
  ON public.payments FOR UPDATE
  TO authenticated
  USING (public.has_studio_permission('payments:write'))
  WITH CHECK (public.has_studio_permission('payments:write'));

DROP POLICY IF EXISTS audit_logs_select_admin ON public.audit_logs;
CREATE POLICY audit_logs_select_admin
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.has_studio_permission('audit_logs:read'));

CREATE OR REPLACE FUNCTION public.convert_booking_to_event(
  p_booking_id uuid,
  p_agreed_price numeric,
  p_event_title text DEFAULT NULL,
  p_start_time time DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_client_id uuid;
  v_event_id uuid;
  v_couple_title text;
  v_title text;
BEGIN
  IF NOT (
    public.has_studio_permission('bookings:write')
    AND public.has_studio_permission('events:write')
  ) THEN
    RAISE EXCEPTION 'Autorisation insuffisante pour convertir une réservation.';
  END IF;

  IF p_agreed_price IS NULL OR p_agreed_price < 0 THEN
    RAISE EXCEPTION 'Le prix convenu doit être positif ou nul.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Réservation introuvable.';
  END IF;

  IF v_booking.status IN ('rejected', 'cancelled') THEN
    RAISE EXCEPTION 'Impossible de convertir une réservation refusée ou annulée.';
  END IF;

  SELECT id INTO v_event_id
  FROM public.events
  WHERE booking_id = p_booking_id;

  IF v_event_id IS NOT NULL THEN
    RETURN v_event_id;
  END IF;

  v_client_id := v_booking.client_id;

  IF v_client_id IS NULL THEN
    SELECT id INTO v_client_id
    FROM public.clients
    WHERE lower(email) = lower(v_booking.email)
      AND is_archived = false
    LIMIT 1;
  END IF;

  IF v_client_id IS NULL THEN
    v_couple_title := CASE
      WHEN NULLIF(trim(COALESCE(v_booking.partner_name, '')), '') IS NOT NULL
        THEN trim(v_booking.full_name) || ' & ' || trim(v_booking.partner_name)
      ELSE trim(v_booking.full_name)
    END;

    INSERT INTO public.clients (
      couple_title,
      primary_contact_name,
      partner_name,
      email,
      phone,
      city,
      created_by
    )
    VALUES (
      v_couple_title,
      trim(v_booking.full_name),
      NULLIF(trim(COALESCE(v_booking.partner_name, '')), ''),
      lower(trim(v_booking.email)),
      v_booking.phone,
      v_booking.venue,
      auth.uid()
    )
    RETURNING id INTO v_client_id;
  ELSE
    SELECT couple_title INTO v_couple_title
    FROM public.clients
    WHERE id = v_client_id;
  END IF;

  v_title := COALESCE(
    NULLIF(trim(COALESCE(p_event_title, '')), ''),
    v_booking.event_type || ' — ' || v_couple_title
  );

  INSERT INTO public.events (
    client_id,
    booking_id,
    package_id,
    title,
    event_type,
    event_date,
    start_time,
    venue,
    agreed_price,
    notes,
    status
  )
  VALUES (
    v_client_id,
    v_booking.id,
    v_booking.package_id,
    v_title,
    v_booking.event_type,
    v_booking.event_date,
    p_start_time,
    v_booking.venue,
    p_agreed_price,
    v_booking.message,
    'planned'
  )
  RETURNING id INTO v_event_id;

  UPDATE public.bookings
  SET client_id = v_client_id,
      status = 'confirmed'
  WHERE id = v_booking.id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    auth.uid(),
    'booking.converted_to_event',
    'events',
    v_event_id,
    jsonb_build_object(
      'booking_id', v_booking.id,
      'client_id', v_client_id,
      'agreed_price', p_agreed_price
    )
  );

  RETURN v_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.convert_booking_to_event(uuid, numeric, text, time) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.convert_booking_to_event(uuid, numeric, text, time) TO authenticated;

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
    )::numeric(12, 2) AS remaining_balance
  FROM public.events e
  LEFT JOIN public.payments p ON p.event_id = e.id
  WHERE e.id = p_event_id
  GROUP BY e.id, e.agreed_price;
END;
$$;

REVOKE ALL ON FUNCTION public.get_event_payment_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_payment_summary(uuid) TO authenticated;
