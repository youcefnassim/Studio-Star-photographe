-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612270001 : DATES RÉSERVÉES (CALENDRIER)
-- Description : Fonction publique sécurisée retournant uniquement les dates
-- déjà occupées (sans aucune donnée personnelle client) pour informer les
-- visiteurs sur /booking.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_booked_event_dates()
RETURNS TABLE (event_date date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT e.event_date
  FROM public.events e
  WHERE e.status IN ('planned', 'in_progress', 'editing', 'published', 'completed')
    AND e.event_date >= CURRENT_DATE
  ORDER BY e.event_date ASC;
$$;

REVOKE ALL ON FUNCTION public.get_booked_event_dates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_booked_event_dates() TO anon, authenticated;

