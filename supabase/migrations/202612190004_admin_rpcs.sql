-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 0004 : RPC ATOMIQUE DE CONVERSION RÉSERVATION
-- Description : Convertit une réservation en événement + dossier client dans
-- une transaction atomique vérifiée côté serveur (owner/admin/manager).
-- ============================================================================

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
  IF NOT public.is_studio_role('owner', 'admin', 'manager') THEN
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

  -- Réutiliser client_id existant ou rechercher/créer le dossier couple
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

