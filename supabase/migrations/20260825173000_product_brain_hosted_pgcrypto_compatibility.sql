-- Hosted Supabase installs pgcrypto in the protected extensions schema.
-- Keep the Product functions' search paths fixed while allowing their
-- unqualified digest() calls to resolve consistently in local and hosted DBs.

alter function public.record_user_correction_evidence(uuid, text, uuid, text, jsonb)
  set search_path = public, extensions, pg_temp;

alter function public.load_product_brain_context(uuid, text, text, text, integer)
  set search_path = public, extensions, pg_temp;

