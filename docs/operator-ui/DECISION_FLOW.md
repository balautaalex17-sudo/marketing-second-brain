# Decision flow

Accepted user decision: 2026-09-26, extended with Research & opportunities on 2026-09-27.

2026-09-30 navigation supersession: Evidence and Knowledge share one Knowledge destination. The Evidence library stores original observations; Reviewed claims contains knowledge accepted through validation. Assumptions remain a separate destination with confidence ratings. The conceptual evidence flow below stays valid, but evidence is now inspected inside Knowledge and linked claim details.

```text
Sources
  ↓
Evidence
  ↓
Assumptions
  ↓ validation
Knowledge
  ↓
Research ↔ findings → validation → Knowledge
  ↓
Opportunities
  ↓
Direction
  ↓
Bottlenecks
  ↓
Priorities
  ↓
Roadmap
  ↓
Results
  └────────→ new evidence
```

This is the canonical learning flow, with cross-links rather than a mandatory linear wizard. The horizontal decision-flow navigation strip was removed on 2026-09-30 at the user's request; the workspace sidebar remains the navigation entry point. Assumptions, gaps and strategy investigations can open Research directly. Findings return to Knowledge after review, and validated opportunities become priority candidates. Focus summarizes the current plan; Graph and Gaps help inspect it. Create & test carries out roadmap commitments under the existing review and execution controls.

## Meaning of each step

| Step | Output and boundary |
| --- | --- |
| Sources | Traceable origins: documents, interviews, websites, measurements and saved work. |
| Evidence | Recorded observations and reported outcomes, retaining provenance, dates and limitations. A source or a result does not by itself prove a claim. |
| Assumptions | Explicit, testable interpretations with supporting evidence and a validation question. |
| Validation | Review whether the evidence supports the claim in its stated context. Unsupported, contradicted or inconclusive assumptions stay separate from knowledge. |
| Knowledge | Validated facts and supported contextual lessons. New evidence can trigger review or rejection. |
| Research | Questions, external signals, customer segments, competitor intelligence and source-backed findings. Conclusions retain supporting and contradictory evidence. |
| Opportunities | Possible responses supported by findings. Sending creates a candidate; approval remains in Priorities. |
| Direction | Strategic choices informed by knowledge and the business objective. Any remaining assumptions stay visible. |
| Bottlenecks | Constraints preventing progress toward that direction, with evidence and alternative explanations. |
| Priorities | Ranked responses to those constraints, including research when evidence is insufficient. |
| Roadmap | Approved, ordered commitments with dependencies, capacity and review points. Execution still uses existing permissions. |
| Results | Observed outcomes of the work. Return them to Evidence before revising assumptions, knowledge or direction. |

## Implementation

- `lib/operator/decision-flow.ts` retains the stage and destination mapping. Context, Strategy and connected Results no longer render the horizontal strip or its return link.
- Context navigation is Sources, Assumptions, Knowledge, followed by the supporting Graph and Gaps views. Knowledge contains Reviewed claims and Evidence library, including unlinked observations; legacy Evidence links remain valid. Strategy retains Focus and the ordered Direction, Bottlenecks, Priorities and Roadmap views.
- Evidence projects existing saved business evidence without changing its review classification. Saved execution outcomes appear as result records with their original work version, source classification, sample, period, evidence and attribution limitations. No outcome becomes a knowledge record automatically.
- The sample supports inspectable observations/results in the Evidence library. New sample claims start as assumptions. Adding evidence can reuse an original observation or record a new linked one; promotion requires source evidence, a review rationale and explicit validation confirmation. Original evidence is retained. Sample changes remain temporary.
- Connected writes continue through existing governed review and execution services. This change adds no database migration, automated validation or new execution authority. Missing execution reads are reported, and no sample outcome is inserted into a real business.

## Verification

The 2026-09-30 strip removal passed scoped ESLint and 34 existing intelligence, workspace-area, strategy and flow checks. Local browser checks covered six Context views and five Strategy tabs at 1440px and 390px (22 views), with the strip and return link absent and no page errors. Updated Sources screenshots are saved under `outputs/sources-without-workflow-1440.png` and `outputs/sources-without-workflow-390.png` in the parent workspace. No deployment was performed.

The 2026-09-27 extension and its verification are recorded in [Research workspace](RESEARCH_WORKSPACE.md). It preserves the original flow controls and adds the Research/Opportunities handoff.

Local verification passed: 33 focused model/regression tests; 10 existing Strategy browser scenarios; all nine stages and the return to Evidence at 1440px and 390px; and sample creation, evidence attachment and explicit validation before promotion. The browser checks use disposable sample contexts and make no business writes. Production build, scoped lint, formatting and documentation links pass.

Hosted database configuration and Strategy persistence retain their existing deployment limits in [Strategy workspace](STRATEGY_WORKSPACE.md). This change is local and has not been deployed.
