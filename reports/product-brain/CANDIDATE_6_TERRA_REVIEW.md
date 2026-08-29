# Candidate.6 Terra review

## Scope

Fresh read-only review of baseline
`fca95475a35730b0e64fa260819a845b950aa2f5`, the final Candidate.6 diff, the
forward migration, flaw registry, current test evidence, and unresolved release
blockers. Terra did not implement changes.

## Safety questions

1. Canonical routing bypass: no supported authenticated bypass remains. The
   legacy RPC is private and ungranted; the public v2 path requires a scoped,
   ticket-bound request.
2. Failed, cancelled, or stale evidence creating a fact: no. Fact promotion
   verifies the complete successful, current, rights-eligible lineage.
3. Changed pages leaving obsolete facts current: no. Successful-finish
   reconciliation expires facts and stales or archives obsolete lineage while
   preserving immutable evidence.
4. Contradictions losing opposing evidence: no. Related evidence and rights are
   retained independently.
5. Directional relationships being reversed: no. Stored source and target
   direction and relationship type are preserved.
6. Duplicate workers corrupting one run: no evidence-backed path remains. The
   database lease, immutable page plan, checkpoints, heartbeat, retry-after-
   expiry recovery, and business-before-run lock order serialize mutation.
7. An active business losing its final owner: no. Transaction-safe business
   locking covers demotion, removal, tenant cascade, and concurrent attempts.
8. Duplicate fact confirmation creating duplicate facts: no. The unique active
   scope returns the existing fact and records a separate replay audit.
9. Route-ticket scope and minimization: adequate. Tickets are actor/business
   scoped, retain hashes instead of raw task/query text, and receive bounded
   expiry cleanup.
10. Consequential actions: still disabled.

## Remaining gates

- MEDIUM: the forward migration and pgTAP suite were not executed because the
  local Docker/PostgreSQL services were unavailable. Staged deployment remains
  blocked until commit/rollback verification succeeds.
- LOW: the repository-wide suite still reproduces the pre-existing Lane A
  mutation-harness child-process-output failure. Candidate.6 checks and the
  production build pass.
- Generated database types, authenticated browser smoke, export/deletion,
  required branch checks, and human/legal/release approval remain open.

Candidate.5 and Measurement M0 remain untouched. The candidate status
`INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED` is truthful.

## Verdict

`SHIP_INTERNAL_BETA`

No evidence-backed HIGH or CRITICAL blocker remains. This verdict does not
authorize deployment or live Measurement integration.
