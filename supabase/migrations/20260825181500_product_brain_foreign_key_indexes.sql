-- Cover every Product Brain foreign key reported by the hosted Supabase
-- performance advisor. These indexes support referential checks and scoped
-- cleanup without changing authority or retrieval behavior.

create index if not exists business_directives_business_fk_idx
  on public.business_directives (business_id, tenant_id);
create index if not exists business_directives_created_by_fk_idx
  on public.business_directives (created_by);
create index if not exists business_directives_reviewed_by_fk_idx
  on public.business_directives (reviewed_by);

create index if not exists business_entities_business_fk_idx
  on public.business_entities (business_id, tenant_id);
create index if not exists business_entities_created_by_fk_idx
  on public.business_entities (created_by);
create index if not exists business_entities_updated_by_fk_idx
  on public.business_entities (updated_by);

create index if not exists business_evidence_business_fk_idx
  on public.business_evidence (business_id, tenant_id);
create index if not exists business_evidence_created_by_fk_idx
  on public.business_evidence (created_by);
create index if not exists business_evidence_reviewer_fk_idx
  on public.business_evidence (reviewer_id);

create index if not exists business_fact_evidence_fact_scope_fk_idx
  on public.business_fact_evidence (business_fact_id, tenant_id, business_id);
create index if not exists business_fact_evidence_evidence_scope_fk_idx
  on public.business_fact_evidence (evidence_id, tenant_id, business_id);
create index if not exists business_facts_primary_evidence_fk_idx
  on public.business_facts (primary_evidence_id, tenant_id, business_id);
create index if not exists business_facts_subject_entity_fk_idx
  on public.business_facts (subject_entity_id, tenant_id, business_id);
create index if not exists business_hypotheses_subject_entity_fk_idx
  on public.business_hypotheses (subject_entity_id, tenant_id, business_id);

create index if not exists business_memberships_business_fk_idx
  on public.business_memberships (business_id, tenant_id);

create index if not exists business_unknowns_business_fk_idx
  on public.business_unknowns (business_id, tenant_id);
create index if not exists business_unknowns_created_by_fk_idx
  on public.business_unknowns (created_by);
create index if not exists business_unknowns_resolved_fact_fk_idx
  on public.business_unknowns (resolved_by_fact_id, tenant_id, business_id);
create index if not exists business_unknowns_subject_entity_fk_idx
  on public.business_unknowns (subject_entity_id, tenant_id, business_id);
create index if not exists business_unknowns_updated_by_fk_idx
  on public.business_unknowns (updated_by);

create index if not exists extraction_candidates_business_fk_idx
  on public.extraction_candidates (business_id, tenant_id);
create index if not exists extraction_candidates_correction_fk_idx
  on public.extraction_candidates (correction_evidence_id, tenant_id, business_id);
create index if not exists extraction_candidates_item_scope_fk_idx
  on public.extraction_candidates (ingestion_item_id, tenant_id, business_id);
create index if not exists extraction_candidates_reviewed_by_fk_idx
  on public.extraction_candidates (reviewed_by);

create index if not exists ingestion_items_business_fk_idx
  on public.ingestion_items (business_id, tenant_id);
create index if not exists ingestion_items_run_scope_fk_idx
  on public.ingestion_items (ingestion_run_id, tenant_id, business_id);
create index if not exists ingestion_items_source_version_fk_idx
  on public.ingestion_items (source_version_id);

create index if not exists ingestion_runs_business_fk_idx
  on public.ingestion_runs (business_id, tenant_id);
create index if not exists ingestion_runs_requested_by_fk_idx
  on public.ingestion_runs (requested_by);

create index if not exists professional_releases_approved_by_fk_idx
  on public.professional_brain_releases (approved_by);

