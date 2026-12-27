-- ============================================================================
-- STUDIO PHOTOSTAR — MIGRATION 202612270003 : DROITS SERVICE_ROLE (EDGE FUNCTIONS)
-- Description : Les nouveaux projets Supabase n'accordent plus automatiquement
-- les privilèges sur public.* à service_role. Sans ces GRANT, les Edge Functions
-- utilisant SUPABASE_SERVICE_ROLE_KEY reçoivent HTTP 403.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;

