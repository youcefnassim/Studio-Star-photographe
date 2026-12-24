-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 0001 : SCHÉMA POSTGRESQL INITIAL
-- Description : Tables normalisées, clés primaires UUID, relations, contraintes,
-- index et triggers de protection/horodatage.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- FONCTION UTILITAIRE : HORODATAGE AUTOMATIQUE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (liée à auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text,
  avatar_key text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles (lower(email));

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Création automatique du profil lors de la création d'un utilisateur Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (
    NEW.id,
    lower(COALESCE(NEW.email, '')),
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'utilisateur'), '@', 1)),
    true
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 2. STUDIO_MEMBERS & TEAM_INVITATIONS (Équipe interne et rôles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.studio_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'manager', 'photographer', 'editor')),
  specialty text,
  is_active boolean NOT NULL DEFAULT true,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_studio_members_role_active
  ON public.studio_members (role, is_active);

CREATE TRIGGER trg_studio_members_updated_at
  BEFORE UPDATE ON public.studio_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'manager', 'photographer', 'editor')),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_team_invitations_email_status
  ON public.team_invitations (lower(email), status);

-- ----------------------------------------------------------------------------
-- 3. CLIENTS, CLIENT_USERS (N:M couple) & CLIENT_INVITATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_title text NOT NULL,
  primary_contact_name text NOT NULL,
  partner_name text,
  email text NOT NULL,
  phone text,
  city text,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_clients_archived_created
  ON public.clients (is_archived, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clients_email_lower
  ON public.clients (lower(email));

CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Notes internes CRM isolées pour éviter toute exposition accidentelle aux clients
CREATE TABLE IF NOT EXISTS public.client_internal_notes (
  client_id uuid PRIMARY KEY REFERENCES public.clients(id) ON DELETE CASCADE,
  notes text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_client_internal_notes_updated_at
  BEFORE UPDATE ON public.client_internal_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.client_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'partner' CHECK (relationship IN ('primary', 'partner', 'family')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (client_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_client_users_profile_active
  ON public.client_users (profile_id, is_active);
CREATE INDEX IF NOT EXISTS idx_client_users_client_active
  ON public.client_users (client_id, is_active);

CREATE TABLE IF NOT EXISTS public.client_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  email text NOT NULL,
  relationship text NOT NULL DEFAULT 'partner' CHECK (relationship IN ('primary', 'partner', 'family')),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_client_invitations_client_status
  ON public.client_invitations (client_id, status);
CREATE INDEX IF NOT EXISTS idx_client_invitations_email_status
  ON public.client_invitations (lower(email), status);

-- ----------------------------------------------------------------------------
-- 4. PACKAGES (Formules & Prestations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  indicative_price numeric(12, 2) NOT NULL CHECK (indicative_price >= 0),
  duration_hours integer NOT NULL CHECK (duration_hours > 0),
  estimated_photos integer NOT NULL DEFAULT 0 CHECK (estimated_photos >= 0),
  includes_video boolean NOT NULL DEFAULT false,
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_packages_active_sort
  ON public.packages (is_active, sort_order);

CREATE TRIGGER trg_packages_updated_at
  BEFORE UPDATE ON public.packages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. BOOKINGS (Demandes publiques — statut initial pending)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  partner_name text,
  email text NOT NULL,
  phone text NOT NULL,
  event_type text NOT NULL,
  event_date date NOT NULL,
  venue text NOT NULL,
  requested_package_note text,
  estimated_budget numeric(12, 2) CHECK (estimated_budget IS NULL OR estimated_budget >= 0),
  message text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'confirmed', 'rejected', 'cancelled')),
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_date
  ON public.bookings (status, event_date);
CREATE INDEX IF NOT EXISTS idx_bookings_email_created
  ON public.bookings (lower(email), created_at DESC);

CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. EVENTS & EVENT_ASSIGNMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  booking_id uuid UNIQUE REFERENCES public.bookings(id) ON DELETE SET NULL,
  package_id uuid REFERENCES public.packages(id) ON DELETE SET NULL,
  title text NOT NULL,
  event_type text NOT NULL,
  event_date date NOT NULL,
  start_time time,
  venue text NOT NULL,
  agreed_price numeric(12, 2) NOT NULL CHECK (agreed_price >= 0),
  notes text,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'editing', 'published', 'completed', 'cancelled')),
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_events_client_date
  ON public.events (client_id, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_status_date
  ON public.events (status, event_date);

CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.event_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.studio_members(id) ON DELETE CASCADE,
  assignment_role text NOT NULL,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (event_id, member_id)
);

CREATE INDEX IF NOT EXISTS idx_event_assignments_member
  ON public.event_assignments (member_id, event_id);

-- ----------------------------------------------------------------------------
-- 7. ALBUMS & MEDIA (Stockage privé Cloudflare R2)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text,
  cover_media_id uuid,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  allow_download boolean NOT NULL DEFAULT true,
  allow_zip_download boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_albums_event_status
  ON public.albums (event_id, status, sort_order);

CREATE TRIGGER trg_albums_updated_at
  BEFORE UPDATE ON public.albums
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL REFERENCES public.albums(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  media_type text NOT NULL CHECK (media_type IN ('photo', 'video')),
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0),
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  storage_provider text NOT NULL DEFAULT 'cloudflare_r2',
  storage_key_original text NOT NULL UNIQUE,
  storage_key_preview text,
  storage_key_thumbnail text,
  processing_status text NOT NULL DEFAULT 'uploading' CHECK (processing_status IN ('uploading', 'processing', 'ready', 'failed', 'archived')),
  sort_order integer NOT NULL DEFAULT 0,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.albums
  DROP CONSTRAINT IF EXISTS fk_albums_cover_media;
ALTER TABLE public.albums
  ADD CONSTRAINT fk_albums_cover_media
  FOREIGN KEY (cover_media_id) REFERENCES public.media(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_media_album_ready_sort
  ON public.media (album_id, processing_status, is_archived, sort_order);
CREATE INDEX IF NOT EXISTS idx_media_event_type
  ON public.media (event_id, media_type, is_archived);

CREATE TRIGGER trg_media_updated_at
  BEFORE UPDATE ON public.media
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Garantir la cohérence album_id <-> event_id sur chaque média
CREATE OR REPLACE FUNCTION public.validate_media_album_event()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_album_event_id uuid;
BEGIN
  SELECT event_id INTO v_album_event_id
  FROM public.albums
  WHERE id = NEW.album_id;

  IF v_album_event_id IS NULL THEN
    RAISE EXCEPTION 'Album introuvable pour ce média.';
  END IF;

  IF NEW.event_id <> v_album_event_id THEN
    RAISE EXCEPTION 'Le média doit appartenir au même événement que son album.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_media_validate_album_event
  BEFORE INSERT OR UPDATE OF album_id, event_id ON public.media
  FOR EACH ROW EXECUTE FUNCTION public.validate_media_album_event();

-- ----------------------------------------------------------------------------
-- 8. FAVORITES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  album_id uuid NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
  media_id uuid NOT NULL REFERENCES public.media(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (profile_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_profile_album
  ON public.favorites (profile_id, album_id);
CREATE INDEX IF NOT EXISTS idx_favorites_album_media
  ON public.favorites (album_id, media_id);

-- ----------------------------------------------------------------------------
-- 9. PAYMENTS (Paiements manuels traçables)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  method text NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'ccp', 'other')),
  reference text,
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'paid', 'cancelled', 'refunded')),
  internal_notes text,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_payments_event_status
  ON public.payments (event_id, status, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_client_date
  ON public.payments (client_id, payment_date DESC);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Empêcher l'altération rétroactive des montants/méthodes d'un paiement encaissé
CREATE OR REPLACE FUNCTION public.protect_paid_payment_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_event_client_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT client_id INTO v_event_client_id
    FROM public.events
    WHERE id = NEW.event_id;

    IF v_event_client_id IS NULL OR v_event_client_id <> NEW.client_id THEN
      RAISE EXCEPTION 'Le paiement doit correspondre au client propriétaire de l''événement.';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'paid' THEN
    IF NEW.amount <> OLD.amount
       OR NEW.client_id <> OLD.client_id
       OR NEW.event_id <> OLD.event_id
       OR NEW.method <> OLD.method
       OR NEW.payment_date <> OLD.payment_date THEN
      RAISE EXCEPTION 'Un paiement encaissé ne peut être modifié. Utilisez un statut refunded ou cancelled.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_payments_integrity
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.protect_paid_payment_fields();

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS & AUDIT_LOGS & STUDIO_SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN (
    'invitation_received',
    'album_published',
    'new_photos',
    'video_available',
    'payment_recorded',
    'event_updated'
  )),
  title text NOT NULL,
  body text NOT NULL,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
  ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id);

CREATE TABLE IF NOT EXISTS public.studio_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  studio_name text NOT NULL DEFAULT 'Studio Photostar',
  contact_email text NOT NULL DEFAULT 'contact@studiophotostar.dz',
  contact_phone text NOT NULL DEFAULT '+213 550 00 00 00',
  city text NOT NULL DEFAULT 'Alger',
  currency_code text NOT NULL DEFAULT 'DZD',
  signed_url_ttl_seconds integer NOT NULL DEFAULT 900 CHECK (signed_url_ttl_seconds BETWEEN 60 AND 7200),
  allow_client_zip_default boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_studio_settings_updated_at
  BEFORE UPDATE ON public.studio_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

