---
version: 1
slug: "p-businesses-businessid-strategy-page-tsx-10c0f28c"
primary_target: "app/(protected)/app/businesses/[businessId]/strategy/page.tsx"
related_targets: ["components/operator/strategy/workspace.tsx","app/strategy.css"]
---

# Strategy & priorities

2026-09-26. Operator Desk extension. The supplied references define five different compositions inside the established shell; their numbers and dates are illustrative.

## Direction contract

THESIS: One inspectable plan links strategic choices, evidence, possible constraints, explicit decisions and approved commitments.

OWN-WORLD: Preserve the existing Operator Desk header, workspace identity, agents, locally hosted typeface and Context sidebar. Inherit white sheets, restrained slate text and controls, fine dividers and small semantic status labels.

STORY: Start with the current focus, inspect an approved strategy choice or provisional diagnosis, compare candidate responses, then allocate approved commitments without conflating approval with execution.

FIRST VIEWPORT: Focus is a calm objective, state strip and attention list with compact secondary context. Direction is a continuous five-section document. Bottlenecks combines a business journey and selected diagnosis. Priorities is dominated by a flat table. Roadmap uses a lightweight dependency path and Now / Next / Later columns. Inspectors open only for explicit selections and resize the wide-screen main area.

FORM: Precisely specified reference synthesis, code-led extension. The signature interaction is following one stable priority identity from evidence through approval into Roadmap, retaining URL selection and filters. On narrow screens, the same inspector becomes a native modal dialog with keyboard focus containment.

FINISH: Fresh review and documentation complete the extension. Preserve the incumbent DESIGN.md and design.json unless a verified system change requires an update. No image assets were produced.

## Architecture and boundaries

- Connected route: `/app/businesses/[businessId]/strategy?tab=focus&cycle=...&selected=...`. All five tabs, selected records, search, filters and sorting use URL state. The existing sidebar points here. Legacy planning URLs without an explicitly selected reasoning run redirect here; saved reasoning URLs retain their original workflow.
- `lib/strategy/contracts.ts` validates command inputs and one versioned planning aggregate per business. Choice revisions, diagnoses, candidate proposals and commitments share cycle identity. A commitment is attached to the existing priority ID, rather than copied into another list.
- `lib/strategy/model.ts` implements draft/apply, decision, dependency, capacity, investigation and outcome-review rules. Counts, attention, Focus and roadmap allocation derive from that aggregate. All mutations append actor, timestamp, rationale, context links and strategy version.
- `lib/strategy/service.ts` uses `loadOperatorBusiness`, `loadKnowledgeHub`, `connectedIntelligence`, saved judgment runs, `loadExecutionWorkspace`, and the existing execution command validation. It imports recorded candidates, ranking factors and provisional mechanisms without running a model. Missing measurements remain unset. Context references open existing records.
- The database migration adds `strategy_workspaces`, immutable `strategy_workspace_revisions`, a membership-scoped read RPC and a service-only save RPC. Writes re-check current membership, lock the business plan, compare revisions, preserve history, and atomically create linked execution/research drafts with the existing execution RPC. Client roles receive read-only grants under the existing business RLS helper. Approval is restricted to owner/admin, draft work to editors and above, and archived businesses are read-only.
- Connected writes never fall back to browser storage. If the migration or execution storage is unavailable, the interface reports the failed operation. It never starts work or grants publishing/spending authority.
- `/preview/strategy` uses a clearly labelled shared fixture and browser-only storage, separate from authenticated records. Its research and execution drafts are inspectable sample records; full execution controls belong to the authenticated Create & test workflow. The Context sample contains a linked provisional first-session measurement, distinct from its existing customer interview examples.

## User flows

- Direction edits save draft revisions first. Review compares approved/proposed fields and lists downstream commitments. Applying increments strategy version and flags existing approvals for review without rewriting execution.
- Bottlenecks separates measured observations from possible contributors. Each stage keeps metric definition, cohort/window, provenance, freshness and assessment. Causes expose evidence, counter-evidence, alternative explanations and checks.
- Priority approval is idempotent with respect to commitment identity and enters Next. Request evidence creates one linked research draft. Deferral requires rationale plus a review date or observable condition. Conditions are manually reviewed; no monitor is implied.
- Allocation to Now checks defined capacity and unresolved dependencies. Completion can resolve dependent readiness without launching it. Linked execution status is derived from the existing record. Manual implementation completion retains a distinct pending outcome review.
- Focus has a stored review point per actor. Evidence version changes flag approvals on read; the next saved revision records that review requirement. Revision history remains immutable.

## Verification

Local commands and results are recorded at task completion below. The browser configuration rejects non-local hosts. Database checks run in an empty temporary PGlite PostgreSQL instance with disposable tenants, members and the actual planning/execution SQL; they never connect to hosted storage.

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test --config tests/strategy/playwright.config.ts
# PGLITE_TEST_MODULE points to an installed @electric-sql/pglite entry point outside this repository.
node tests/strategy/verify-db.mjs
```

## Deployment and integration limits

The additive migration is included as source, not applied to a hosted environment by this task. A deployment must apply and verify it using the project's approved release workflow. The temporary database test uses minimal existing membership fixtures; it does not certify the entire hosted schema or an authenticated browser session.

No automatic diagnosis generation, causal validation, metric connector, background condition monitor, campaign launch, paid model call or hosted deployment is introduced. Existing saved reasoning is imported explicitly. New business stages are operator-defined rather than inferred from an unsupported funnel. A completed implementation is not automatically a successful business outcome or a promoted learning.
