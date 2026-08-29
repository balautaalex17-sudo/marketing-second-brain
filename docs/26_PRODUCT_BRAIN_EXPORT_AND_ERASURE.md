# Product Brain Export and Erasure

## Scope

Internal-beta business owners and admins can download a versioned JSON export from the business page. Only a current owner can permanently erase a business, and the owner must type `DELETE <business UUID>` exactly.

The database is the authority for both operations. UI visibility is only a convenience; the RPCs repeat every role and business-scope check.

## What is exported

The `product-brain-business-export-v1` document includes the business and memberships; entities; facts; hypotheses; unknowns; directives; evidence links; extraction candidates; ingestion runs, pages, and items; business sources and source versions; hash-only route tickets; business-scoped claims, playbooks, decisions, lessons, and derived memory records; and related audit rows.

Raw website bodies are not stored, so an export cannot contain them. Route tickets contain hashes and bounded routing metadata, not raw tasks or queries.

## What is deleted

- The business container and its memberships.
- Business facts, hypotheses, unknowns, directives, entities, evidence, and fact-evidence links.
- Extraction candidates and all business ingestion runs, pages, and items.
- Business-owned sources and source versions.
- Business route tickets.
- Business-scoped claims, playbooks, decisions, lessons, memory records, and their dependent relationships.

Deletion runs in one database transaction. Any dependency or authorization failure rolls back the entire operation.

## What is anonymized

Existing business-related audit rows keep their action and timestamp, but lose the actor ID, entity ID, request ID, business ID, and prior metadata. Their metadata becomes only `{"erasure_status":"BUSINESS_CONTENT_REMOVED"}`.

## What is retained

- The tenant account and unrelated tenant or business data.
- Existing audit rows in minimized form.
- One erasure receipt containing a random deletion ID, non-sensitive row counts, the requesting owner ID, timestamp, and retention reason.

## Why it is retained

The minimized audit receipt supports security accountability, abuse investigation, and legal defense without retaining the deleted business content. The actor on the final receipt is retained to prove that a current owner authorized the irreversible operation. Retention duration and legal basis still require human legal approval before a public release.

## Verification

`supabase/tests/007_product_brain_export_and_erasure.test.sql` covers export scope, anonymous and nonmember denial, admin-versus-owner authority, exact confirmation, controlled deletion of append-only evidence, source cleanup, audit anonymization, receipt retention, and tenant survival.
