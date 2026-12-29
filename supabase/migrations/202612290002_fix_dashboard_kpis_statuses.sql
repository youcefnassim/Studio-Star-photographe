-- Alignement des statuts réels dans get_admin_dashboard_kpis ('pending', 'completed')
DROP FUNCTION IF EXISTS public.get_admin_dashboard_kpis(date);

CREATE FUNCTION public.get_admin_dashboard_kpis(p_today date DEFAULT CURRENT_DATE)
RETURNS TABLE(
  bookings_count bigint,
  pending_bookings_count bigint,
  upcoming_events_count bigint,
  completed_events_count bigint,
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
    CASE WHEN v_can_bookings THEN (SELECT count(*) FROM public.bookings WHERE status = 'pending') ELSE 0 END,
    CASE WHEN v_can_events_all OR v_can_events_assigned THEN (
      SELECT count(*)
      FROM public.events e
      WHERE e.is_archived = false
        AND e.status NOT IN ('cancelled', 'completed')
        AND e.event_date >= p_today
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_events_all OR v_can_events_assigned THEN (
      SELECT count(*)
      FROM public.events e
      WHERE e.is_archived = false
        AND e.status = 'completed'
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
    pending_bookings_count,
    upcoming_events_count,
    completed_events_count,
    published_albums_count,
    collected_revenue,
    remaining_balance;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_kpis(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_kpis(date) TO authenticated;

