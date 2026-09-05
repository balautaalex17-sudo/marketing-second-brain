# Paid Ads Canary v0.1 operator runbook

**Release state:** `NO_GO`

**Runtime default:** `PAID_ADS_CANARY_RUNTIME_ENABLED=false`

**Authorized platform:** Meta only, after a separate explicit authorization for the exact business,
Meta business, ad account, experiment package, budget, schedule, and creatives.

This runbook describes the narrow consequential boundary implemented by the local candidate. It is
not authorization to connect an account, create provider objects, publish ads, or spend money. No
provider account, live provider credential, provider network request, campaign, approval, or spend was used to produce the
current evidence.

## Intended first canary

| Dimension | Fixed boundary |
| --- | --- |
| Business | One tenant and one business |
| Platform | Meta Ads only |
| Account | One allowlisted Meta ad account, bound to the business and connection |
| Experiment | One approved Ledger experiment and one active canary |
| Provider tree | One campaign, one ad set, and two or three reviewed creatives |
| Budget | Fixed lifetime budget; daily cap equals lifetime cap; hard stop leaves at least 5% buffer |
| Schedule | More than zero and no more than 72 hours |
| Approval | Exact-package human approval with expiry; any material change requires a new approval |
| Scaling | Disabled and unauthorized |
| Rollback | Pause the exact canary campaign only; never delete or modify unrelated campaigns |

## Authority chain

```text
real business evidence
-> Product Brain
-> Measurement
-> Professional Brain
-> Decision Context
-> Growth Diagnosis
-> Experiment Planner
-> atomic Ledger DRAFT
-> immutable canary package
-> HUMAN APPROVAL of the exact package hash
-> atomic spend reservation
-> paused Meta provisioning
-> final preflight and Measurement recheck
-> campaign activation last
-> five-minute monitoring
-> exact-campaign pause and verified stop
```

The implementation has no generic Meta request method. Its action surface is restricted to exact
preflight, validation, paused creation, exact-tree reads, ordered activation, campaign spend reads,
and pausing the exact campaign. Budget updates, automatic scaling, deletion, unrelated-campaign
changes, and global lesson promotion are outside the authority model.

## What local evidence proves

The current source and local database tests exercise these controls:

- Exact tenant, business, connection, Meta business, ad-account, currency, time-zone, credential
  revision, capability, package, approval, Ledger experiment, diagnosis, Planner, and Measurement
  bindings.
- Two or three uniquely identified creatives with current creative, rights, and policy reviews plus
  exact HTTPS destinations and UTM bindings.
- One active canary per business and per Meta account, account allowlisting, fixed account and
  business ceilings, historical experiment-spend accounting, and an atomic spend reservation.
- Provider objects are created paused. Ads and the ad set are activated while the campaign remains
  paused; the campaign is activated last only after a second exact-tree and safety recheck.
- Every provider operation requires a database claim, canonical idempotency key, lease, current
  approval, current package, exact authority, and a hash-verified readback receipt.
- Unknown provider mutation outcomes enter reconciliation instead of retrying a possibly applied
  write.
- Monitoring requires a current canonical Measurement snapshot descended from the approved launch
  snapshot, unchanged metric definitions, safe grain, first-party event and financial lineage,
  eligible quality assessments, provider identity, payload identity, spend, schedule, approval,
  and kill-switch checks.
- The first hard-stop condition requests a durable stop. The executor pauses only the persisted
  campaign ID and requires a read-after-write confirmation before `STOPPED_VERIFIED`.
- A missing monitor heartbeat requests a stop, and repeated stop request IDs are idempotent.
- Direct table writes are denied; governed RPCs, row-level security, immutable audit events, and
  erasure blocking protect the lifecycle in the tested local database.

This is controlled local evidence. It does not prove that the current migration, generated types,
RLS, concurrency behavior, advisors, secret access, worker scheduling, alert delivery, or Meta API
behavior works in an approved production environment.

## Required gates before changing the runtime flag

Every item below must be supported by retained evidence for the exact release candidate. If any
item is missing, the decision is `NO_GO` and the runtime flag stays false.

1. A release owner approves one business, one Meta business, one ad account, one incident owner,
   one fixed maximum spend, and the exact canary window in writing.
2. The current migrations apply from a clean reset in an approved PostgreSQL/Supabase runtime.
   Current pgTAP, runtime RLS, generated-type comparison, database lint/advisors, and real
   multi-session reservation/operation concurrency checks all pass.
3. A production secret resolver is installed behind the action adapter. It must return only the
   exact tenant/business/connection/account credential revision and must keep token material out of
   events, logs, packages, browser code, and approval records.
4. A read-only Meta rehearsal proves current account identity, currency, time zone, capability,
   billing readiness, credential rotation/revocation, quota handling, and response parsing without
   creating or changing provider objects.
5. An authoritative server-side Measurement health builder derives health and numeric guardrails
   from first-party rows. Event senders and operators cannot submit boolean health assertions.
6. A durable scheduler runs monitoring every five minutes, evaluates the ten-minute heartbeat,
   serializes each run through database claims, and has bounded retries that never replay an unknown
   mutation.
7. A durable alert transport proves delivery, retry, dead-letter handling, paging ownership, and a
   response drill for every stop, unknown outcome, reconciliation, stale heartbeat, and transport
   failure.
8. Product evidence is independently reviewed for this business. Professional retrieval meets its
   release target using frozen, blinded judgments. Human labels and the exact Measurement
   definitions and guardrails are approved.
9. A zero-money or provider-supported test rehearsal covers paused provisioning, exact readback,
   activation ordering, monitor failure, manual kill, hard-stop, and rollback. No production budget
   is enabled during this rehearsal.
10. Immediately before launch, the operator confirms the exact package hash and types the generated
    approval phrase. Approval remains unexpired through the operation, the kill switch begins
    engaged, and it is disarmed only for the approved activation window.

## Launch procedure after every gate passes

1. Confirm the deployed commit, migration set, environment, alert owner, and approved Meta account.
2. Confirm `PAID_ADS_CANARY_RUNTIME_ENABLED` is still false while the package, reviews, governor,
   Measurement snapshot, Ledger DRAFT, and exact human approval are created.
3. Record the fixed budget in minor currency units. It must remain within all configured ceilings;
   its daily cap must equal its lifetime cap, and its hard stop must be no more than 95% of that cap.
4. Keep the kill switch engaged and provision the campaign tree paused. Verify the exact one
   campaign, one ad set, and two or three ads by immutable receipts and provider readback.
5. Recheck approval, spend reservation, account identity, credentials, Measurement lineage,
   definitions, quality, schedule, creative reviews, and exact paused tree.
6. Enable the runtime only for the approved deployment, disarm the exact canary kill switch, and
   activate ads, then the ad set, then the campaign last.
7. Confirm the initial active-tree and spend receipt. If confirmation fails, initiate the hard stop.
8. Monitor every five minutes. Never scale, extend, duplicate, or edit the budget or targeting.
9. At the first stop reason, expiry, completion, operator concern, or evidence uncertainty, follow
   the stop procedure below.

## Hard stop and rollback

1. Engage the exact canary kill switch.
2. Submit an idempotent stop request with the observed reason codes.
3. Use emergency-stop authority only to pause the persisted exact campaign ID.
4. Read the exact campaign back from Meta. Record `STOPPED_VERIFIED` only when both configured and
   effective status are `PAUSED` and the receipt lineage matches the run.
5. If the outcome is unknown or the readback cannot prove the pause, retain
   `STOP_UNVERIFIED`/`RECONCILIATION_REQUIRED`, page the incident owner, and reconcile manually.
6. Do not delete the tree, alter unrelated campaigns, reuse the approval, or promote a global
   lesson. Treat provider attribution as attribution, never as incrementality.

If the database is unavailable, the automated path cannot safely claim or audit a provider write.
The incident owner must use the authorized Meta console to pause the named canary campaign, capture
provider evidence, keep the runtime disabled, and reconcile the database only after service is
restored. The application must not bypass the database claim to make a direct provider request.

## Immediate `NO_GO` conditions

- The runtime flag is absent, malformed, or true outside the approved deployment.
- The account, business, connection, currency, time zone, credential revision, package hash,
  campaign tree, or Measurement lineage differs from the approved record.
- Human approval, creative review, policy review, rights review, Measurement freshness, or schedule
  is expired or cannot be proved.
- The durable scheduler, heartbeat evaluator, alert delivery, incident owner, or authoritative
  Measurement health source is unavailable.
- Any spend is already unaccounted for, any ceiling cannot be proved, or provider spend is stale.
- A mutation has an unknown outcome or the exact campaign cannot be read back as paused.
- Current database/RLS/concurrency/advisor checks or full release tests do not pass.
- Professional retrieval, independent Product evidence, human labels, or real-business guardrails
  remain below the approved release gate.

## Local verification commands

These commands do not authorize a live run:

```powershell
npm.cmd run format:check
npm.cmd run lint
npx.cmd tsc --noEmit
npx.cmd vitest run
npx.cmd supabase db reset --local
npx.cmd supabase test db supabase/tests/011_paid_ads_canary_persistence.test.sql supabase/tests/012_paid_ads_canary_lifecycle.test.sql
npx.cmd supabase db lint --local
npm.cmd run docs:check
npm.cmd run build
```

The repository's boundary-aware CI sequence must also reconstruct and test the older frozen
migration boundaries. Running every historical pgTAP file against only the newest schema is not a
valid substitute because those frozen suites intentionally target earlier schema states.

See the [cycle readiness report](../../reports/release/PAID_ADS_CANARY_READINESS_2026-09-03.md)
for the exact executed evidence and remaining blockers.
