-- Forward-only correction for the already-applied 20260821182816 Phase 3 migration.
-- RLS still determines which draft source an authenticated tenant member may edit.
grant update (
  store_metadata,
  store_original_summary,
  store_short_excerpt,
  store_full_text,
  create_embeddings,
  fine_tune,
  redistribute,
  commercial_internal_use
) on table public.sources to authenticated;
