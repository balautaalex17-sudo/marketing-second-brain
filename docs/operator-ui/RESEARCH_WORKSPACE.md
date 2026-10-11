# Research & opportunities

Implemented locally on 2026-09-27 inside the existing Operator Desk workspace. The supplied references define the structure; their counts, prices and dates are not production data.

## Delivered views

- **Research:** questions, origins, evidence progress, findings and explicit conclusions.
- **Market:** external signals, assessed demand direction, category changes and linked findings.
- **Customers:** segments, needs, pains, behaviour and findings. Repeated-need counts measure saved segments, not interview respondents.
- **Competitors:** comparison, activity, strengths, weaknesses, positioning and linked opportunities. Missing prices stay unknown.
- **Opportunities:** evidence, unknowns, potential impact and a reviewed handoff into Priorities.

All five views reuse the global shell, collapsible workspace navigation, existing controls and responsive inspector. Selection, cycle, search, filters and sorting use URL state. Empty connected workspaces show no invented activity. Summary counts use the relevant saved records independently of presentation filters.

The finish documenter compared all seven captures and the implementation with the existing design system. The [surface brief](../../.impeccable/surfaces/research-opportunities.md) records that evidence. `PRODUCT.md`, `DESIGN.md` and `.impeccable/design.json` were preserved unchanged. Their older component coverage omits Strategy/Research; this documentation drift was recorded without changing the global design contract.

## How research feeds strategy

1. An assumption, gap, priority or suspected bottleneck opens a linked question.
2. A finding records a source, observation date and evidence stance. Origins and actual supporting evidence remain distinct.
3. An owner/admin can conclude research and validate an evidence-backed finding. A conclusion annotates the original assumption or gap without silently replacing its claim. Validated findings appear in shared Knowledge.
4. A finding, signal or segment can lead to an opportunity. Ready requires validated evidence. Sending rechecks that evidence and creates one priority candidate, retaining the opportunity identity and rationale.
5. Existing Strategy review approves the candidate into Roadmap. Capacity, dependencies, execution preparation and outcome review keep their existing controls.
6. An explicit outcome review adds an attributed learning to the same research collection. The reviewer can request review of priorities that share evidence or depend on that work.

Editing a validated finding removes its old validation, reopens related research, moves Ready opportunities back to review and flags directly affected approved priorities. Evidence version fingerprints also detect source changes on subsequent loads. Sending an opportunity twice returns the same candidate.

## Shared records and persistence

- `lib/research/contracts.ts` defines validated inputs and six record kinds: question, signal, segment, competitor, opportunity and finding.
- `Cycle.research` in `lib/strategy/contracts.ts` adds research to the existing versioned planning record. Older cycles remain readable. Research can initialize an empty current cycle before strategy exists without inventing a goal or capacity.
- `lib/research/model.ts` handles evidence relationships, conclusions, validation, Knowledge projections and candidate creation. `research:<id>` references let Direction and Priorities cite the same records.
- `lib/strategy/service.ts` loads authorized Context, research and execution records. The existing Strategy Server Action validates commands and uses the existing atomic save RPC, tenant permissions and immutable revision history. Audit entries retain actor, time, rationale and evidence.
- The connected route is `/app/businesses/[businessId]/research`. Context remains at `/memory`, planning at `/strategy`, and execution at `/execution`. Links preserve object and cycle identity.
- No additional database table or migration was introduced. Connected saving depends on the existing `20260925205540_strategy_workspace.sql` migration. A save failure is surfaced; connected data never falls back to sample storage.
- `/preview/research`, `/preview/strategy` and the Context preview share explicitly labeled synthetic records and the existing browser storage key. Preview edits are local to that browser. No sample records are inserted into a business.

## Verification

- Production build and TypeScript passed.
- 46 focused unit/service/regression tests passed across Research, Strategy, Knowledge, Intelligence and workspace navigation.
- 24 disposable PGlite checks passed against the actual Strategy and execution SQL, including tenancy, roles, revision conflicts, atomic changes and retry behaviour. No hosted database was contacted.
- All ten existing Strategy browser scenarios are covered: eight passed on the initial run; the two affected investigation/outcome scenarios passed after correction. Routine outcome review preserves unrelated commitments; review escalation is explicit.
- Additional local browser flows passed: opportunity → candidate → approval → Roadmap → reload; research conclusion → Context; finding stance edit → validation → Knowledge; assumption → question; stable counts, working filters, cross-tab selection and phone findings navigation. No browser errors were observed.
- All five tabs were captured at desktop size, with additional 1440px desktop and 390px phone captures from the production build. The phone page has no document-level horizontal overflow. Final captures are under `.impeccable/review/`.
- The fresh reviewer's final disposition was **Ship the implemented scope**. The verdict scored the seven previously reported findings resolved; it was a targeted fix review, not an independent rerun of the test suite. General agents performed the Impeccable reviewer and documenter roles because dedicated roles were unavailable.

The initial development capture briefly showed a Next.js issue badge. The retained development log showed a hydration warning for `caret-color: transparent` added to search inputs, consistent with Playwright's screenshot caret hiding running before hydration finished. It did not reproduce on the settled page; final production captures and functional browser flows were clean.

## Remaining boundaries

This change is local and has not been deployed. The existing project state reports the Strategy migration unapplied to hosted storage and the current deployment without Supabase configuration. Authenticated hosted saving still requires that setup and verification; local fixture and disposable database checks do not establish it.

Signals, competitor information, source dates and assessments are entered or linked by an operator. No crawler, automatic competitor monitoring, demand time series, causal validation, paid model call or execution launch is added. Missing measurements remain unset. Reviewed Knowledge here is a workspace projection with provenance, not an automatic promotion to global Product Brain facts.

Next acceptance check: in a configured test business, create a question from an assumption, record and validate a finding, send its opportunity for review, approve the candidate, and reload Research, Knowledge and Roadmap as the appropriate roles.


## Historical main verification, 2026-09-28

- Production build and TypeScript passed.
- The isolated main-branch release checkout passed the full local suite (1,107 tests; one opt-in test skipped), repository lint, formatting and documentation checks on 2026-09-28.
- 46 focused unit/service/regression tests passed across Research, Strategy, Knowledge, Intelligence and workspace navigation.
- 24 disposable PGlite checks passed against the actual Strategy and execution SQL, including tenancy, roles, revision conflicts, atomic changes and retry behaviour. No hosted database was contacted.
- All ten existing Strategy browser scenarios are covered: eight passed on the initial run; the two affected investigation/outcome scenarios passed after correction. Routine outcome review preserves unrelated commitments; review escalation is explicit.
- Additional local browser flows passed: opportunity → candidate → approval → Roadmap → reload; research conclusion → Context; finding stance edit → validation → Knowledge; assumption → question; stable counts, working filters, cross-tab selection and phone findings navigation. No browser errors were observed.
- All five tabs were captured at desktop size, with additional 1440px desktop and 390px phone captures from the production build. The phone page has no document-level horizontal overflow. Captures remain in the local review folder and are excluded from this source commit.
- The fresh reviewer's final disposition was **Ship the implemented scope**. The verdict scored the seven previously reported findings resolved; it was a targeted fix review, not an independent rerun of the test suite. General agents performed the Impeccable reviewer and documenter roles because dedicated roles were unavailable.
