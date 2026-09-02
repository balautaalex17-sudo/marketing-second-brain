# Operationalization v2 candidate

Date: 2026-09-02

## Verdict

Operational evidence can now survive a local/test process restart and be projected into ten
dashboard-ready views with deterministic SLO and alert candidates. Production persistence,
notification delivery, hosted dashboards, and incident operations remain absent.

## Implemented

- New experiment-draft lifecycle signal and stale-snapshot state.
- Server-only JSONL store with serialized writes, reload, capacity and age retention, strict event
  revalidation, role-gated queries, and privacy-reviewer-only scoped deletion.
- Ten fixed operational views covering ingestion, providers, Measurement, snapshots, Decision,
  Diagnosis, experiment drafts, Ledger, RLS denials, and erasure.
- Deterministic SLO breach conversion to `ALERT_READY` candidates with notification dispatch fixed to
  false.

## Verification executed

| Check                                        | Result                           |
| -------------------------------------------- | -------------------------------- |
| Durable reload, role access, scoped deletion | PASS                             |
| Capacity and time retention                  | PASS                             |
| Dashboard views and alert candidate          | PASS                             |
| Existing observability regression suite      | PASS before documentation update |
| Production telemetry backend                 | NOT IMPLEMENTED                  |
| Alert notification delivery                  | DISABLED                         |
| Deployment                                   | NOT EXECUTED                     |

## Residual blockers

- Select and security-review a production telemetry backend.
- Define encryption, retention, deletion, backup, regional, and access requirements.
- Wire database-native denial coverage and production composition-root transport injection.
- Approve SLO targets, notification routes, on-call ownership, and incident runbooks.
- Prove sustained behavior with a real pilot before any launch-readiness claim.
