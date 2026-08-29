-- PostgreSQL requires a newly added enum value to commit before a later
-- migration can use it. Keep this migration immediately before Candidate.5.
alter type public.product_evidence_kind
  add value if not exists 'USER_CONFIRMATION';
