# Candidate 5 Luna website implementation

## Scope

This lane implements the application/runtime bridge for PB-C5-001,
PB-C5-006, PB-C5-007, and PB-C5-008. The request service now validates a
canonical HTTPS URL and a bounded batch size (1 through 25), creates the
durable authenticated ingestion run, and sends an Inngest event containing
only the run UUID. No website fetch, source write, candidate write, or raw
body handling occurs on the request path.

## Runtime contract

`create_product_brain_website_ingestion_run` is the authenticated boundary.
The service sends separate `USER_ATTESTED` processing and robots metadata and
sets domain ownership to `UNVERIFIED`/`NONE`; user attestation is never
translated into first-party rights. The response exposes the run UUID and
truthful queue/provenance flags immediately.

The worker claims the run through the service-role-only claim RPC, derives a
PB2 authorization with `max_pages: 1`, and passes the requested 1/15/25 page
batch only to the bounded extraction scheduler. Every page is checkpointed
through the narrow service-role RPC with SHA-256 content hash, parser and
provenance metadata, review-gated candidate payloads, and explicit
`body_stored: false`/`raw_html_retained: false`. Candidate payloads contain no
authority, approval, rights, raw-body, or prompt-instruction fields. Sources
remain `REFERENCE_ONLY`, and no authoritative fact write is reachable from
website extraction.

The run UUID is the Inngest idempotency key. A process-local in-flight guard
coalesces concurrent deliveries; database checkpoint upserts and terminal
finish semantics make sequential replay safe. Retryable worker errors record
the narrow retry RPC and rethrow for Inngest retry. Cancellation errors are
terminalized as `CANCELLED`; a run claimed as cancelled/failed/succeeded never
stages a page.

## Confirmation boundary

Candidate review continues to call `review_product_brain_candidate`. The
`CONFIRM` disposition therefore creates only the migration-owned
`USER_CONFIRMATION` evidence and returns the candidate UUID. Explicit fact
promotion is a separate authenticated wrapper over
`confirm_product_fact_from_evidence`; candidate review never invokes it.
Loaded confirmation records preserve `confirmationEvidenceId` when supplied.

## Verification

The website service, worker, and confirmation unit suites pass together (14
tests). The worker suite covers one-page transport authorization, raw-body
exclusion, concurrent replay, retry after partial failure, and cancellation.
Repository typecheck currently reports an unrelated concurrent context-builder
export mismatch in `tests/unit/product-brain-routing-context.test.ts`; this
lane does not edit that file.

## Parent integration assumptions

The worker adapter expects claim JSON's `run_id` (or a nested equivalent) and
normalizes it to `id`; claim JSON must include canonical URL, requested page
limit, separate processing/domain/robots objects, and prior source versions.
The checkpoint RPC accepts an array of objects shaped as
`candidate_type`, object `payload`, `confidence`, `prompt_injection_flags`,
and optional `source_locator`. Finish is idempotent for terminal runs. The
parent migration remains responsible for authenticated membership checks,
service-role grants, RLS, and the `USER_CONFIRMATION` evidence trigger.
