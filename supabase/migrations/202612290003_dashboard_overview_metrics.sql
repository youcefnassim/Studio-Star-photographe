-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612290003 : MÉTRIQUES AVANCÉES DU DASHBOARD
-- Étend public.get_admin_dashboard_kpis(p_today date) avec :
--   - Aperçu financier exact (revenu attendu, encaissé, solde restant,
--     trop-perçu éventuel, pourcentage d'avancement cohérent)
--   - Alertes opérationnelles réelles (événements sans équipe assignée,
--     albums en brouillon, uploads médias échoués, invitations en attente)
-- Respecte strictement has_studio_permission(...) côté serveur.
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_admin_dashboard_kpis(date);

CREATE FUNCTION public.get_admin_dashboard_kpis(p_today date DEFAULT CURRENT_DATE)
RETURNS TABLE(
  bookings_count bigint,
  pending_bookings_count bigint,
  upcoming_events_count bigint,
  completed_events_count bigint,
  published_albums_count bigint,
  expected_revenue numeric,
  collected_revenue numeric,
  remaining_balance numeric,
  overpaid_amount numeric,
  payment_progress_pct numeric,
  unassigned_events_count bigint,
  draft_albums_count bigint,
  failed_media_count bigint,
  pending_client_invitations_count bigint,
  pending_team_invitations_count bigint
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_can_bookings boolean := public.has_studio_permission('bookings:read');
  v_can_clients boolean := public.has_studio_permission('clients:read');
  v_can_team boolean := public.has_studio_permission('team:manage');
  v_can_events_all boolean := public.has_studio_permission('events:read_all');
  v_can_events_assigned boolean := public.has_studio_permission('events:read_assigned');
  v_can_payments boolean := public.has_studio_permission('payments:read');
  v_can_albums boolean := v_can_events_all OR v_can_events_assigned OR public.has_studio_permission('media:organize');
  v_can_media boolean := v_can_albums OR public.has_studio_permission('media:upload');
  v_expected numeric(12, 2) := 0;
  v_collected numeric(12, 2) := 0;
  v_remaining numeric(12, 2) := 0;
  v_overpaid numeric(12, 2) := 0;
BEGIN
  IF NOT public.is_studio_role('owner', 'admin', 'manager', 'photographer', 'editor') THEN
    RAISE EXCEPTION 'Accès réservé à l''équipe studio.';
  END IF;

  IF v_can_payments THEN
    SELECT
      COALESCE(SUM(e.agreed_price), 0)::numeric(12, 2),
      COALESCE(SUM(COALESCE(ep.paid_sum, 0)), 0)::numeric(12, 2),
      COALESCE(SUM(GREATEST(0, e.agreed_price - COALESCE(ep.paid_sum, 0))), 0)::numeric(12, 2),
      COALESCE(SUM(GREATEST(0, COALESCE(ep.paid_sum, 0) - e.agreed_price)), 0)::numeric(12, 2)
    INTO v_expected, v_collected, v_remaining, v_overpaid
    FROM public.events e
    LEFT JOIN (
      SELECT event_id, SUM(amount) AS paid_sum
      FROM public.payments
      WHERE status = 'paid'
      GROUP BY event_id
    ) ep ON ep.event_id = e.id
    WHERE e.is_archived = false
      AND e.status <> 'cancelled';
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
    v_expected,
    v_collected,
    v_remaining,
    v_overpaid,
    CASE
      WHEN v_can_payments AND v_expected > 0
        THEN LEAST(100, GREATEST(0, ROUND(((v_expected - v_remaining) / v_expected) * 100, 1)))
      ELSE 0
    END,
    CASE WHEN v_can_events_all THEN (
      SELECT count(*)
      FROM public.events e
      WHERE e.is_archived = false
        AND e.status NOT IN ('cancelled', 'completed')
        AND e.event_date >= p_today
        AND NOT EXISTS (
          SELECT 1 FROM public.event_assignments ea WHERE ea.event_id = e.id
        )
    ) ELSE 0 END,
    CASE WHEN v_can_albums THEN (
      SELECT count(*)
      FROM public.albums a
      JOIN public.events e ON e.id = a.event_id
      WHERE a.status = 'draft'
        AND e.is_archived = false
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_media THEN (
      SELECT count(*)
      FROM public.media m
      JOIN public.events e ON e.id = m.event_id
      WHERE m.processing_status = 'failed'
        AND m.is_archived = false
        AND e.is_archived = false
        AND (v_can_events_all OR public.is_assigned_to_event(e.id))
    ) ELSE 0 END,
    CASE WHEN v_can_clients THEN (
      SELECT count(*)
      FROM public.client_invitations ci
      JOIN public.clients c ON c.id = ci.client_id
      WHERE ci.status = 'pending'
        AND c.is_archived = false
    ) ELSE 0 END,
    CASE WHEN v_can_team THEN (
      SELECT count(*)
      FROM public.team_invitations ti
      WHERE ti.status = 'pending'
    ) ELSE 0 END
  INTO
    bookings_count,
    pending_bookings_count,
    upcoming_events_count,
    completed_events_count,
    published_albums_count,
    expected_revenue,
    collected_revenue,
    remaining_balance,
    overpaid_amount,
    payment_progress_pct,
    unassigned_events_count,
    draft_albums_count,
    failed_media_count,
    pending_client_invitations_count,
    pending_team_invitations_count;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_kpis(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_kpis(date) TO authenticated;

