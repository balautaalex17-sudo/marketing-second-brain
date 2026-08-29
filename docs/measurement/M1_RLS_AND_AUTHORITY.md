# Measurement M1 RLS and Authority

## RLS model

**Row-level security (RLS)** is PostgreSQL's rule system for deciding which rows a signed-in actor
may see or change. Every private M1 table enables RLS and scopes policies with the existing
`is_business_member(tenant_id, business_id)` and
`has_business_role(tenant_id, business_id, roles)` helpers.

Expected authority:

- viewers read business-scoped canonical/approved records but cannot stage or mutate data;
- editors create their own manual import runs, stage untrusted rows, inspect their errors, and
  submit event, metric, and identity definition drafts;
- owner/admin actors approve definition versions, commit eligible imports, append governed identity
  links and attribution claims, create deterministic quality assessments, and create snapshots;
- authenticated clients never directly insert canonical events, finance, attribution, quality,
  watermarks, coverage, or snapshots;
- live connector and broad service-role mutation rights do not exist in M1.

## Governed functions

The narrow functions are `SECURITY DEFINER` only because they must perform an atomic operation
across RLS-protected workflow and canonical tables. Each fixes `search_path` to empty, qualifies
database objects, derives `auth.uid()`, checks active business membership and role, bounds inputs,
locks mutable workflow rows, writes an audit record, and fails closed.

Function execution is revoked from `PUBLIC` and anonymous actors. Table grants provide a second
boundary in addition to RLS.

## Isolation proofs

The 123-assertion pgTAP suite covers RLS on all fourteen tables, cross-tenant read/write,
same-tenant wrong-business read/write, role authority, immutable canonical/definition/snapshot
history, Candidate.6 governed business erasure, and access after tenant membership revocation.
Composite foreign keys also prevent a row or lineage link from combining tenant and business IDs
from different scopes. The erasure helper has no authenticated execution privilege and succeeds
only for Candidate.6's transaction-bound private authorization.
