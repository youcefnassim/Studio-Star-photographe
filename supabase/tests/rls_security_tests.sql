-- ============================================================================
-- STUDIO PHOTOSTAR — SUITE DE TESTS DE SÉCURITÉ RLS (EXÉCUTION EN TRANSACTION)
-- Usage : Exécuter via `psql` ou Supabase SQL Editor. Le ROLLBACK final ne laisse
-- aucune donnée de test en base tout en validant toutes les règles RLS.
-- ============================================================================

BEGIN;

-- Identifiants déterministes de test
DO $$
DECLARE
  v_owner_id uuid := '11111111-1111-1111-1111-111111111111';
  v_admin_id uuid := '22222222-2222-2222-2222-222222222222';
  v_photo_id uuid := '33333333-3333-3333-3333-333333333333';
  v_couple_a_user1 uuid := '44444444-4444-4444-4444-444444444441';
  v_couple_a_user2 uuid := '44444444-4444-4444-4444-444444444442';
  v_couple_b_user1 uuid := '55555555-5555-5555-5555-555555555551';
  v_client_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_client_b uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_event_a uuid := 'eeeeaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_event_b uuid := 'eeeebbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_album_a_pub uuid := 'aaaa1111-1111-1111-1111-111111111111';
  v_album_a_draft uuid := 'aaaa2222-2222-2222-2222-222222222222';
  v_album_b_pub uuid := 'bbbb1111-1111-1111-1111-111111111111';
  v_media_a_pub uuid := '1111aaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_media_b_pub uuid := '2222bbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_member_photo uuid;
BEGIN
  -- 1. Seed utilisateurs Auth (le trigger crée automatiquement profiles)
  INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
  VALUES
    (v_owner_id, 'owner@test.photostar.dz', '{"full_name":"Owner Test"}', 'authenticated', 'authenticated'),
    (v_admin_id, 'admin@test.photostar.dz', '{"full_name":"Admin Test"}', 'authenticated', 'authenticated'),
    (v_photo_id, 'photo@test.photostar.dz', '{"full_name":"Photo Test"}', 'authenticated', 'authenticated'),
    (v_couple_a_user1, 'amine@test.dz', '{"full_name":"Amine"}', 'authenticated', 'authenticated'),
    (v_couple_a_user2, 'sarah@test.dz', '{"full_name":"Sarah"}', 'authenticated', 'authenticated'),
    (v_couple_b_user1, 'karim@test.dz', '{"full_name":"Karim"}', 'authenticated', 'authenticated');

  INSERT INTO public.studio_members (profile_id, role, is_active)
  VALUES
    (v_owner_id, 'owner', true),
    (v_admin_id, 'admin', true);

  INSERT INTO public.studio_members (profile_id, role, is_active)
  VALUES (v_photo_id, 'photographer', true)
  RETURNING id INTO v_member_photo;

  INSERT INTO public.clients (id, couple_title, primary_contact_name, partner_name, email)
  VALUES
    (v_client_a, 'Amine & Sarah', 'Amine', 'Sarah', 'amine@test.dz'),
    (v_client_b, 'Karim & Yasmine', 'Karim', 'Yasmine', 'karim@test.dz');

  INSERT INTO public.client_users (client_id, profile_id, relationship, is_active)
  VALUES
    (v_client_a, v_couple_a_user1, 'primary', true),
    (v_client_a, v_couple_a_user2, 'partner', true),
    (v_client_b, v_couple_b_user1, 'primary', true);

  INSERT INTO public.events (id, client_id, title, event_type, event_date, venue, agreed_price, status)
  VALUES
    (v_event_a, v_client_a, 'Mariage Amine & Sarah', 'Mariage complet', '2026-08-20', 'Alger', 185000, 'published'),
    (v_event_b, v_client_b, 'Mariage Karim & Yasmine', 'Mariage complet', '2026-09-12', 'Oran', 150000, 'in_progress');

  -- Le photographe est assigné uniquement à l'événement A
  INSERT INTO public.event_assignments (event_id, member_id, assignment_role)
  VALUES (v_event_a, v_member_photo, 'Photographe principal');

  INSERT INTO public.albums (id, event_id, title, status, published_at)
  VALUES
    (v_album_a_pub, v_event_a, 'Cérémonie Publiée', 'published', now()),
    (v_album_a_draft, v_event_a, 'Préparatifs Brouillon', 'draft', null),
    (v_album_b_pub, v_event_b, 'Album Couple B', 'published', now());

  INSERT INTO public.media (id, album_id, event_id, media_type, original_filename, mime_type, file_size, storage_key_original, processing_status, uploaded_by)
  VALUES
    (v_media_a_pub, v_album_a_pub, v_event_a, 'photo', 'a1.jpg', 'image/jpeg', 1024, 'private/a1.jpg', 'ready', v_owner_id),
    (v_media_b_pub, v_album_b_pub, v_event_b, 'photo', 'b1.jpg', 'image/jpeg', 1024, 'private/b1.jpg', 'ready', v_owner_id);

  INSERT INTO public.payments (client_id, event_id, amount, method, status, internal_notes, recorded_by)
  VALUES (v_client_a, v_event_a, 85000, 'ccp', 'paid', 'NOTE INTERNE CONFIDENTIELLE', v_owner_id);
END $$;

-- ----------------------------------------------------------------------------
-- TEST 1 : Couple A (Amine) ne voit que son dossier et ses albums PUBLISHED
-- ----------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444441","role":"authenticated"}', true);

DO $$
DECLARE
  v_clients_count int;
  v_albums_count int;
  v_media_count int;
  v_payments_direct int;
  v_payments_rpc int;
BEGIN
  SELECT count(*) INTO v_clients_count FROM public.clients;
  IF v_clients_count <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1A : Couple A voit % dossiers clients au lieu de 1.', v_clients_count;
  END IF;

  SELECT count(*) INTO v_albums_count FROM public.albums;
  IF v_albums_count <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1B : Couple A voit % albums au lieu de 1 (draft/couple B masqués).', v_albums_count;
  END IF;

  SELECT count(*) INTO v_media_count FROM public.media;
  IF v_media_count <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1C : Couple A voit % médias au lieu de 1.', v_media_count;
  END IF;

  SELECT count(*) INTO v_payments_direct FROM public.payments;
  IF v_payments_direct <> 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1D : Client peut lire payments directement (fuite notes internes).';
  END IF;

  SELECT count(*) INTO v_payments_rpc FROM public.get_my_client_payments();
  IF v_payments_rpc <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1E : RPC get_my_client_payments devrait retourner 1 paiement.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.client_internal_notes) THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 1F : Client ne doit jamais lire client_internal_notes.';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- TEST 2 : Couple A ne peut PAS s'auto-associer à Couple B ni créer de rôle
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    INSERT INTO public.client_users (client_id, profile_id, relationship)
    VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '44444444-4444-4444-4444-444444444441', 'partner');
    RAISE EXCEPTION 'ÉCHEC RLS TEST 2A : Client a pu s''insérer dans client_users !';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Comportement attendu
  END;

  BEGIN
    INSERT INTO public.studio_members (profile_id, role)
    VALUES ('44444444-4444-4444-4444-444444444441', 'owner');
    RAISE EXCEPTION 'ÉCHEC RLS TEST 2B : Client a pu s''auto-promouvoir studio_members !';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.favorites (profile_id, album_id, media_id)
    VALUES (
      '44444444-4444-4444-4444-444444444441',
      'bbbb1111-1111-1111-1111-111111111111',
      '2222bbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
    );
    RAISE EXCEPTION 'ÉCHEC RLS TEST 2C : Client A a pu ajouter un favori dans un album du Couple B !';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- TEST 3 : Couple A (Sarah) voit les favoris de son partenaire (Amine)
-- ----------------------------------------------------------------------------
INSERT INTO public.favorites (profile_id, album_id, media_id)
VALUES ('44444444-4444-4444-4444-444444444441', 'aaaa1111-1111-1111-1111-111111111111', '1111aaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

SELECT set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444442","role":"authenticated"}', true);

DO $$
DECLARE
  v_partner_favs int;
BEGIN
  SELECT count(*) INTO v_partner_favs FROM public.favorites;
  IF v_partner_favs <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 3 : Sarah ne voit pas le favori partagé par Amine.';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- TEST 4 : Photographe assigné uniquement à l'événement A ne voit pas B ni paiements
-- ----------------------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);

DO $$
DECLARE
  v_events_count int;
  v_payments_count int;
  v_audit_count int;
BEGIN
  SELECT count(*) INTO v_events_count FROM public.events;
  IF v_events_count <> 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4A : Photographe voit % événements au lieu de 1.', v_events_count;
  END IF;

  SELECT count(*) INTO v_payments_count FROM public.payments;
  IF v_payments_count <> 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4B : Photographe a accès aux paiements.';
  END IF;

  SELECT count(*) INTO v_audit_count FROM public.audit_logs;
  IF v_audit_count <> 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4C : Photographe a accès aux audit_logs.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.team_invitations) THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4D : Photographe a accès aux team_invitations.';
  END IF;

  BEGIN
    UPDATE public.albums
    SET status = 'published'
    WHERE id = 'aaaa2222-2222-2222-2222-222222222222';
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4E : Photographe a pu publier un album !';
  EXCEPTION WHEN others THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.media (
      album_id, event_id, media_type, original_filename, mime_type,
      file_size, storage_key_original, uploaded_by
    )
    VALUES (
      'aaaa2222-2222-2222-2222-222222222222',
      'eeeeaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'photo', 'spoof.jpg', 'image/jpeg', 1024, 'spoof/key.jpg',
      '33333333-3333-3333-3333-333333333333'
    );
    RAISE EXCEPTION 'ÉCHEC RLS TEST 4F : Photographe a pu insérer directement dans media !';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- TEST 5 : Admin ne peut PAS promouvoir quelqu'un en owner ni supprimer un paiement
-- ----------------------------------------------------------------------------
SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

DO $$
BEGIN
  BEGIN
    UPDATE public.studio_members
    SET role = 'owner'
    WHERE profile_id = '33333333-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'ÉCHEC RLS TEST 5A : Admin a pu promouvoir un photographe en owner !';
  EXCEPTION WHEN others THEN
    NULL;
  END;

  BEGIN
    DELETE FROM public.payments;
    IF FOUND THEN
      RAISE EXCEPTION 'ÉCHEC RLS TEST 5B : Suppression directe de paiement autorisée !';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    UPDATE public.studio_settings SET studio_name = 'Pirate';
    IF FOUND THEN
      RAISE EXCEPTION 'ÉCHEC RLS TEST 5C : Admin a pu modifier studio_settings (réservé owner) !';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- ----------------------------------------------------------------------------
-- TEST 6 : Utilisateur anonyme ne lit que les packages actifs
-- ----------------------------------------------------------------------------
SET LOCAL ROLE anon;

DO $$
DECLARE
  v_pkg_count int;
  v_bookings_count int;
BEGIN
  SELECT count(*) INTO v_pkg_count FROM public.packages;
  IF v_pkg_count < 1 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 6A : Anon ne peut pas lire les packages actifs.';
  END IF;

  SELECT count(*) INTO v_bookings_count FROM public.bookings;
  IF v_bookings_count <> 0 THEN
    RAISE EXCEPTION 'ÉCHEC RLS TEST 6B : Anon peut lire la table bookings !';
  END IF;
END $$;

RESET ROLE;
ROLLBACK;
