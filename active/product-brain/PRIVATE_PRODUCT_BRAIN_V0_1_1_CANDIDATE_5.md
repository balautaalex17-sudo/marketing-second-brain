# Private Product Brain v0.1.1 Candidate.5

Candidate.5 hardens the existing private Product Brain without changing the
frozen Candidate.4 artifacts. PostgreSQL and authenticated server state remain
authoritative.

## Implemented controls

- Active tenant membership is required for every business membership; tenant
  revocation cascades immediately.
- Business membership role controls Product Brain UI and database authority.
- Website ingestion queues an asynchronous run, limits batches to 1-25 pages,
  keeps every transport authorization one-page scoped, and stores no raw body.
- User attestation permits processing only. Domain ownership stays
  `UNVERIFIED`; Candidate.5 sources stay `OTHER`/`REFERENCE_ONLY`.
- Runs own mutable staging rows, retries are idempotent, and one run cannot
  fail or cancel another run's candidates.
- Candidate review creates evidence but does not create a fact. Only an owner
  or admin can separately confirm evidence into a fact.
- One server-built multi-problem route plan drives retrieval and output. A
  five-minute actor/business/task/query-bound ticket prevents authenticated
  callers from supplying route arrays directly.
- Eligible contradiction and qualification records pass their own release,
  rights, freshness, evidence, and applicability gates.
- Context identity pins Product snapshot, omission audit, route plan, and the
  exact Professional release without inventing a persisted Product revision.

## Verification boundary

The exact migration parses and executes inside a hosted transaction that is
rolled back. A shadow run substitutes the existing `MANUAL_INPUT` enum value
because PostgreSQL cannot use a newly added enum value before its transaction
commits; that shadow pgTAP suite passes 74/74. No hosted schema change was
kept, local Docker parity is unavailable, and authenticated browser smoke is
therefore blocked.

## Release status

`INTERNAL_BETA_CANDIDATE` only. Production customer readiness, live
measurement integration, human and legal approval, deletion/export
verification, and consequential actions remain disabled or open.
