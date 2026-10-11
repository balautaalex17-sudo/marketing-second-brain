# Operational Workspace flow

Navigation update (2026-09-20): [five user-facing areas](WORKSPACE_ORGANIZATION.md) now replace the separate numbered workflow as the primary Workspace organization. This document retains the underlying control and persistence contract.

2026-09-20. The user clarified that the system represented by the [Second Brain graph](https://second-brain-graph-delta.vercel.app/) should operate inside Workspace. This extends the accepted neutral knowledge-hub design; it does not replace the shared navigation or black Operator Desk logo.

## Operator flow

The main Workspace navigation opens `/execution`, now the operational flow. Six steps expose the underlying processes: Goal (0), Evidence (1–2), Decision (3–6), Prepare & approve (7–10), Run (11–12), and Results & learning (13–18). Knowledge/history (19–23) and governance (24–29) support every step through existing collections and authorization boundaries. The external map remains an explanatory reference.

The operator can start a goal, inspect the exact evidence supplied to reasoning, review the selected recommendation and alternatives, prepare its linked work, edit the plan, request and decide reviews, track guided work, record outcomes, review learning, and set a new direction. These controls call the existing judgment API and authenticated execution commands.

Changing direction stops an active reasoning run before opening a revised goal. Submitting the revised goal creates a saved run with `supersedesRunId`; it does not rewrite the old question, evidence, or outputs. Cancellation can leave a reserved provider cost until the original operation is reconciled. The interface does not treat cancellation as confirmation that a provider operation was stopped.

`/execution?view=threads` retains the full saved-work browser. `/memory` retains the resource browser and knowledge management. Existing record deep links retain their current behavior. `/execution?view=flow&run=<id>&stage=<step>` identifies an operational cycle and selected step. An exact older run is loaded through the existing authorized reader when absent from recent history. Invalid selections are reported without substituting an unrelated run or record.

## Data and boundaries

- `JudgmentRun.question` stores the cycle goal. Existing model outputs, research receipts, source snapshots, revisions and `nextStep` remain authoritative.
- `ExecutionRecord` retains immutable versions, exact-version approvals, attempts, results and learning candidates. A flow resolves prepared work only by `preparedRecordId` and matching tenant/business.
- `lib/operator/workspace-flow.ts` projects stage state from these records. It stores no duplicate execution state and introduces no migration.
- `WorkflowExecutionPanel` reuses the actual plan, assets, review, run and results forms. Failed writes remain visible; repeated clicks are locked while saving.
- A ready recommendation is not human approval. Evidence counts do not establish truth. Operator-reported activity is not provider-confirmed delivery or a provider pause receipt.
- Marketing strategist is the connected reasoning role when server configuration, user account connection and business policy permit it. Other named roles remain definitions. Public research, live publishing, paid dispatch and continuous monitoring retain their separate integration gates.
- Preview verification does not authorize real inference, advertising, creative-provider spending, publication or production promotion.

## Independent smaller-model synthesis

Three independent `gpt-5.6-luna` assessments covered operator flow, durable interventions, and graph topology. All agreed to reuse persisted judgment and execution records, preserve the accepted shell, expose stage-specific interventions, and avoid inventing runtime activity. One proposed ten visible stages; the synthesized implementation uses six main steps with existing detailed work sections underneath to reduce navigation load. This was independent sampling and evidence-based synthesis, not a claim that agent agreement proves correctness.

## Verification

Focused tests cover exact prepared-record links, cross-business rejection, stage progression, current-version approvals, unknown outcomes, operator stop language, no-work recommendations and Ledger paths. Existing judgment API, runtime, learning and execution tests cover the reused control boundaries. Browser verification uses a disposable loopback fixture with synthetic records and a local fake judgment transport; it verifies UI wiring and reload behavior, not model quality or hosted worker activation. Hosted preview checks are authenticated, read-only checks.

Final local checks: 92 tests across nine focused files, TypeScript, scoped ESLint, formatting, documentation validation and the production build pass. Desktop and 390/320px captures verify the goal-to-review interactions, cancellation/revision lineage, versioned editing, read-only behavior, unavailable selections and unchanged mobile navigation/black logo. A fresh independent finish review returned `ship` with no material fixes. Evidence is stored in `.impeccable/review/workflow/`; the execution fixture is in-memory and is not evidence of hosted database writes. See [deployment record](BETA_DEPLOYMENT.md) for hosted verification.
