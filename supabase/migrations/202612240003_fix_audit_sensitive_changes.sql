-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612240003 : FIX AUDIT TRIGGER
-- Description : Remplace le CASE unique par IF/ELSIF dans
-- public.audit_sensitive_changes() afin d'éviter l'erreur PostgreSQL 42703
-- (record "new" has no field "event_id") sur studio_members.
-- ============================================================================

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
      'is_active', NEW.is_active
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

REVOKE EXECUTE ON FUNCTION public.audit_sensitive_changes() FROM PUBLIC, anon, authenticated;

