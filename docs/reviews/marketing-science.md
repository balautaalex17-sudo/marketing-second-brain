# Marketing Science Human Review

## Gate state

- Gate: `MC03-HR-001`
- Reviewer role: `MARKETING_SCIENCE_EXPERT`
- State: `OPEN_UNSIGNED`
- Unified candidate content hash:
  `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`
- Lane B content hash: `bc1df40863ca1a980dcdbae20fa2d449bb98d2a020b84c34028474712b574227`

An accepted review clears only the exact risk-based science queue for the frozen candidate. It
does not turn contextual evidence into a universal rule, authorize production import, approve
rights, execute a model evaluation, or prove business impact.

## Exact 24-record scope

The authoritative queue is [MC03-HR-001](../../data/marketing-core-v0.3-candidate/human_review_queue.jsonl).

| Artifact                                                                                              | Exact record IDs                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lane E frameworks](../../data/marketing-core-v0.2-candidate/lane-e/frameworks.jsonl)                 | `LE-FRM-001`, `LE-FRM-002`, `LE-FRM-004`, `LE-FRM-005`, `LE-FRM-010`, `LE-FRM-012`, `LE-FRM-015`, `LE-FRM-016`, `LE-FRM-017`                                                                               |
| [Lane B claims](../../data/marketing-core-v0.2-candidate/lane-b/claims.jsonl)                         | `LB-CLM-B2-002`, `LB-CLM-B3-002`, `LB-CLM-B3-005`, `LB-CLM-B2-001`, `LB-CLM-B1-001`, `LB-CLM-B1-011`, `LB-CLM-B4-014`, `LB-CLM-B4-015`, `LB-CLM-B0-003`, `LB-CLM-B4-003`, `LB-CLM-B4-001`, `LB-CLM-B2-005` |
| [Lane G claims](../../data/marketing-core-v0.2-candidate/lane-g/claims.jsonl)                         | `LG-CLM-G3-002`, `LG-CLM-G4-001`                                                                                                                                                                           |
| [Lane I research questions](../../data/marketing-core-v0.2-candidate/lane-i/research_questions.jsonl) | `LI-RQ-010`                                                                                                                                                                                                |

Review the records with their original evidence rather than copying source text. Relevant evidence
includes [Lane B evidence](../../data/marketing-core-v0.2-candidate/lane-b/evidence.jsonl),
[counterevidence](../../data/marketing-core-v0.2-candidate/lane-b/counterevidence.jsonl),
[relationships](../../data/marketing-core-v0.2-candidate/lane-b/relationships.jsonl),
[Lane E sources](../../data/marketing-core-v0.2-candidate/lane-e/sources.jsonl),
[Lane G evidence](../../data/marketing-core-v0.2-candidate/lane-g/evidence.jsonl), and the unified
[contradictions](../../data/marketing-core-v0.3-candidate/contradictions.jsonl).

## Evidence checklist

- [ ] The reviewer confirmed both hashes above and accepted or expanded the risk-based sample.
- [ ] Every claim has the right estimand, population, intervention, comparator, outcome, window,
      and effect unit.
- [ ] Randomization, quasi-experimental assumptions, observation, conceptual framework, and opinion
      are not collapsed into one evidence class.
- [ ] Confidence does not exceed the design ceiling after risk of bias, imprecision,
      heterogeneity, missing evidence, and transfer distance.
- [ ] Statistical significance is not treated as practical importance or a scaling instruction.
- [ ] Null, underpowered, and wide-interval results are not described as proof of no effect.
- [ ] Contradictions compare the same estimand. Different estimands remain boundary conditions.
- [ ] Long-run retention, refunds, complaints, contribution margin, and cross-channel interactions
      are not implied where the evidence measured only short-run or shallow outcomes.
- [ ] The highest-impact scholarly records were rechecked for corrections, retractions,
      expressions of concern, and newer superseding reviews.
- [ ] Any correction notice was read in full where accessible and its effect recorded.
- [ ] Each transfer to a launch category is labeled as a prior requiring local validation.

The existing [retraction report](../../reports/lane-b/retraction_check_report.md) records no notice
found as of `2026-08-22`, not proof that every scholarly database is complete. Every Lane B claim
still says `NEEDS_HUMAN_EXPERT_REVIEW`.

## Known unresolved scientific limits

- No hidden-scenario answer quality, live retrieval quality, or model comparison was measured.
- Modern evidence for pricing, subscriptions, long-run economics, creator-led work, organic-paid
  substitution, and non-US transfer remains thin.
- Lane J has no first-party business experiments. Professional knowledge remains a prior.
- Lane B and unified synthesis validation prove structure, not causal truth or business effect.
- Material corrections require a new frozen candidate and updated hashes.

## Record disposition attachment

For each of the 24 IDs, attach one row with: `ACCEPT_AS_SCOPED`,
`CORRECT_IN_NEW_CANDIDATE`, `REJECT`, or `STALE_RECHECK_REQUIRED`; the exact sources and versions
checked; the causal-language decision; transfer limits; and the next review date.

## Human decision form

- Reviewer name: ____________________
- Qualification and relevant research domain: ____________________
- Organization and conflicts of interest: ____________________
- Review date and timezone: ____________________
- Scholarly integrity services or records checked: ____________________
- Sampling plan accepted: [ ] Yes [ ] No, expand to: ____________________
- All 24 disposition rows attached: [ ] Yes [ ] No
- Overall decision: [ ] `ACCEPT_QUEUE_FOR_CANDIDATE_REVIEW_ONLY`
  [ ] `CORRECT_IN_NEW_CANDIDATE` [ ] `REJECT_QUEUE`
- Conditions, exclusions, and next review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. No scientific approval is inferred from deterministic tests.
