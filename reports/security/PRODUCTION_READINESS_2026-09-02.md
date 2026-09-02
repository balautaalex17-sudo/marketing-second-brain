# Production readiness and security review

Date: 2026-09-02  
Scope: integrated read-only engineering candidate based on remote `main`
`96cf51eb84b2e6df8268581c81895d236e5c300a`. No deployment or external mutation was performed.

## Verdict

**NEEDS_MORE_ENGINEERING and BLOCKED_BY_EXTERNAL_GATES.** Static inspection found no unresolved
HIGH or CRITICAL issue in this cycle's diff, but runtime database, provider, operational, and human
evidence is incomplete. This report is not a production security sign-off.

## Findings and disposition

| Area                      | Finding                                                                                  | Classification                                     | Evidence or reason                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RLS                       | Ledger tables relied on revoked grants and RPCs without explicit deny-write policies     | **FIX_NOW, COMPLETED**                             | Added deny-all direct-write RLS policies on all six public Ledger tables.                                                                                                                                                                                     |
| RLS inventory             | Public migration tables require RLS coverage                                             | **ACCEPTED_WITH_EVIDENCE**                         | Static inventory found 50 public tables created and 50 explicit RLS-enable statements, with no source-level gap. Runtime catalog verification remains blocked.                                                                                                |
| Private schemas           | Private helper schemas must not be API-exposed                                           | **ACCEPTED_WITH_EVIDENCE**                         | API schemas are `public` and `graphql_public`; `product_brain_private` and `experiment_ledger_private` revoke schema access from public, anon, authenticated, and service role.                                                                               |
| `SECURITY DEFINER`        | Last advisor evidence contained 51 generic rule-0029 warnings                            | **ACCEPTED_WITH_EVIDENCE**                         | Existing remediation inspected the actor-bound RPC/RLS predicates, removed `public` from final lookup paths, revoked unnecessary execution, and documented why invoker mode would break the authority boundary. The warnings were not hidden.                 |
| Function grants           | Broad default execute privileges could expose helpers                                    | **ACCEPTED_WITH_EVIDENCE**                         | Prior hardening revokes helper execution and retains authenticated/service execution only for documented RPC boundaries. A live privilege graph was not rerun.                                                                                                |
| Foreign keys              | Last advisor evidence contained 53 unindexed foreign-key notices                         | **FIX_NOW, 16 COMPLETED; 37 DEFERRED_WITH_REASON** | Sixteen inspected hot import, lineage, definition, quality, and snapshot paths received left-prefix indexes. Thirty-seven low-volume or workload-unknown links remain deferred pending production query plans; adding them blindly would increase write cost. |
| Service role              | Admin credentials bypass RLS                                                             | **ACCEPTED_WITH_EVIDENCE**                         | The admin client imports `server-only`; tracked call sites are server-only audit, metadata-ticket, and worker boundaries. Product workers use narrow RPCs. No browser import or public service-role variable was found.                                       |
| Audit logging             | Admin audit writer can bypass RLS                                                        | **ACCEPTED_WITH_EVIDENCE**                         | The exported writer is server-only, action names are closed, metadata is redacted, and failures do not print raw database messages. Broader append-only protection against a compromised service-role process is not claimed.                                 |
| Credential scopes         | Stripe used a non-provider scope label                                                   | **FIX_NOW, COMPLETED**                             | Replaced the synthetic `stripe.read` label with exact `read_only`; platform OAuth is rejected where exact read-only OAuth cannot be guaranteed.                                                                                                               |
| Credential storage        | No approved production vault or live rotation proof                                      | **DEFERRED_WITH_REASON**                           | Opaque server-only resolver, refresh metadata, revoke/disconnect contracts, and secret-free receipts exist. Real vault selection, encrypted persistence, refresh rotation, and provider revocation need sandbox credentials and operational approval.         |
| Provider writes           | Read adapters must not create mutation authority                                         | **ACCEPTED_WITH_EVIDENCE**                         | HTTP candidates expose GA4 report POST and Stripe/Meta GET reads only; all public receipts fix provider/action/spend/publish authority to false. No live provider request was made.                                                                           |
| Closed-loop identity      | Planner v2 could select one candidate while carrying another candidate's v1 Ledger draft | **FIX_NOW, COMPLETED**                             | Planner now rebuilds the v1 plan for the selected v2 candidate and verifies candidate and Ledger-draft identity. A regression test reproduces the former divergence.                                                                                          |
| Closed-loop authority     | Decision-to-draft code might be mistaken for execution                                   | **ACCEPTED_WITH_EVIDENCE**                         | The v1 orchestrator has no execution/approval port, persists only an immutable DRAFT, returns pending human review, and fixes all consequential authority values to false.                                                                                    |
| Erasure                   | Product, Measurement, Ledger, and local telemetry erasure must remain scoped             | **ACCEPTED_WITH_EVIDENCE**                         | Existing governed business erasure and pgTAP source cover Product/Measurement/Ledger; the new local telemetry backend permits pseudonymous-scope deletion only for `PRIVACY_REVIEWER`. Runtime database erasure was not rerun.                                |
| Logging/privacy           | Provider payloads, secrets, raw IDs, or HTML could enter telemetry                       | **ACCEPTED_WITH_EVIDENCE**                         | Strict event schemas, forbidden-field scanning, pseudonymous aliases, secret-redaction tests, bounded fields, and no generic metadata bag protect the new telemetry path. Production sink review remains external.                                            |
| Rate limits               | Provider Retry-After and timeouts exist, but no shared distributed quota scheduler       | **DEFERRED_WITH_REASON**                           | Source adapters preserve typed rate limits and do not retry internally. Real quotas, jittered backoff, and cross-worker budgets require live sandbox behavior and a production job design.                                                                    |
| Abuse controls            | Source ingestion is bounded but production edge controls are unproven                    | **DEFERRED_WITH_REASON**                           | Website authorization, robots/path bounds, max pages, leases, retries, and idempotency exist. Production WAF/rate policy, tenant quotas, and abuse monitoring need deployment context.                                                                        |
| Jobs                      | Retry and idempotency contracts exist but production recovery is unobserved              | **DEFERRED_WITH_REASON**                           | Inngest retries, database leases, terminal cleanup, and stable idempotency are source-tested. Crash recovery and alerting under production load are unexecuted.                                                                                               |
| Stale rights              | Membership, ticket, credential, and snapshot freshness must fail closed                  | **ACCEPTED_WITH_EVIDENCE**                         | Server readers recheck membership; route tickets expire; credentials check status/scope/expiry/revision; closed-loop checks exact snapshot/hash/version identities. Runtime expiry races remain part of the blocked database gate.                            |
| Incident handling         | No approved on-call, breach, rollback, or provider-outage process                        | **DEFERRED_WITH_REASON**                           | Review checklists still mark these items open. They require named owners and organizational approval, not speculative code.                                                                                                                                   |
| Branch/release protection | Local green checks do not establish protected remote CI                                  | **DEFERRED_WITH_REASON**                           | No branch protection or integrated candidate CI evidence was changed in this task.                                                                                                                                                                            |

## Advisor accounting

The last recorded advisor set is fully classified:

- 51 `SECURITY DEFINER` warnings: **ACCEPTED_WITH_EVIDENCE** as intentional actor-bound/RLS
  boundaries after lookup-path and grant hardening.
- 53 unindexed foreign-key notices: 16 **FIX_NOW, COMPLETED** and 37
  **DEFERRED_WITH_REASON** pending workload evidence.
- This cycle adds no foreign key. It adds six deny-write policies and one planner integrity fix.
- A new live advisor run was **NOT EXECUTED**, so this report does not claim updated live counts.

## Verification evidence

| Check                                                               | Result                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| Public-table/RLS migration inventory                                | PASS: 50 created, 50 enabled, 0 source gaps                    |
| Service-role import scan                                            | PASS: admin client and three call-site modules are server-only |
| Tracked secret-file scan                                            | PASS: no tracked local `.env`; only `.env.example`             |
| New provider, observability, Planner, and closed-loop focused tests | PASS                                                           |
| TypeScript and zero-warning lint                                    | PASS before this report                                        |
| Docker Linux engine                                                 | BLOCKED: engine pipe unavailable                               |
| Database reset and migrations                                       | NOT EXECUTED                                                   |
| pgTAP and runtime RLS                                               | NOT EXECUTED                                                   |
| Two-session Ledger concurrency                                      | NOT EXECUTED                                                   |
| Generated database types                                            | NOT REGENERATED                                                |
| Live Supabase advisors                                              | NOT EXECUTED                                                   |
| Live provider sandbox                                               | NOT EXECUTED                                                   |
| Production deployment                                               | NOT EXECUTED                                                   |

## Release blockers

1. Start an approved PostgreSQL/Supabase test environment and pass reset, migrations, all pgTAP,
   runtime RLS/erasure, generated-type comparison, advisors, and the real two-session harness.
2. Complete one analytics and one billing sandbox with approved credentials and retained secret-free
   receipts.
3. Complete one real Product extraction pilot with independent human review.
4. Obtain Professional knowledge rights/expert review and acceptable retrieval quality.
5. Approve launch definitions, telemetry backend, access/retention policy, incident ownership, and
   remote release protection.

Until these gates close, the candidate is not ready for a real-business read-only pilot, controlled
execution, or autonomous execution.
