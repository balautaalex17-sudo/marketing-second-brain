# Platform Mechanics Human Review

## Gate state

- Gate: `MC03-HR-002`
- Reviewer role: `PAID_MEDIA_PLATFORM_EXPERT`
- State: `OPEN_UNSIGNED`
- Candidate: `MARKETING_CORE_V0.3_CANDIDATE` at content hash
  `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`
- Lane A input: content hash
  `c288d48cdf34b12d3b1fa4f2ddd7538530cab5cc6be460c7b6d82aa154924c59`

An accepted review clears only the exact risk-based platform queue for this candidate. It does not
approve source rights, a production import, model quality, live retrieval, customer-data
processing, a platform action, or a release.

## Exact review scope

The queue definition is [MC03-HR-002](../../data/marketing-core-v0.3-candidate/human_review_queue.jsonl).
Review these six records against their linked evidence and current official platform material:

| Record           | Canonical artifact                                                                    | Required focus                                                                |
| ---------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `MC-A1-CLM-021`  | [A1 claims](../../data/marketing-core-v0.2-candidate/lane-a/a1/claims.jsonl)          | GA4 reporting credit versus causal incrementality.                            |
| `MC-A2-CLM-036`  | [A2 claims](../../data/marketing-core-v0.2-candidate/lane-a/a2/claims.jsonl)          | Meta standard versus incremental attribution and window scope.                |
| `MC-A3-CLM-017`  | [A3 claims](../../data/marketing-core-v0.2-candidate/lane-a/a3/claims.jsonl)          | TikTok click/view credit versus counterfactual lift.                          |
| `MC-A9-CLM-024`  | [A9 claims](../../data/marketing-core-v0.2-candidate/lane-a/a9/claims.jsonl)          | Purchase identity versus cart, checkout, order, webhook, or attributed state. |
| `LD-PROC-D2-004` | [Lane D procedures](../../data/marketing-core-v0.2-candidate/lane-d/procedures.jsonl) | Scaling procedure, stage assumptions, economics, and stop conditions.         |
| `LD-PROC-D2-005` | [Lane D procedures](../../data/marketing-core-v0.2-candidate/lane-d/procedures.jsonl) | Scaling procedure, stage assumptions, economics, and stop conditions.         |

Supporting evidence remains in the original candidate files. Use the
[A1 evidence](../../data/marketing-core-v0.2-candidate/lane-a/a1/evidence.jsonl),
[A2 evidence](../../data/marketing-core-v0.2-candidate/lane-a/a2/evidence.jsonl),
[A3 evidence](../../data/marketing-core-v0.2-candidate/lane-a/a3/evidence.jsonl),
[A9 evidence](../../data/marketing-core-v0.2-candidate/lane-a/a9/evidence.jsonl),
[Lane D sources](../../data/marketing-core-v0.2-candidate/lane-d/sources.jsonl), and
[Lane D relationships](../../data/marketing-core-v0.2-candidate/lane-d/relationships.jsonl).
Do not copy protected source text into this form.

## Evidence checklist

- [ ] The reviewer confirmed the v0.3 and Lane A hashes above before reading records.
- [ ] The reviewer accepted or changed the six-record risk-based sampling plan.
- [ ] Each current-platform claim was checked against the named product, API or UI version,
      market, account eligibility, consent assumptions, and review date.
- [ ] Reporting attribution was not presented as causal incrementality.
- [ ] Purchase, checkout, order, conversion, click, visit, view, lead, and qualified-lead states
      remain distinct.
- [ ] Platform-supplied metrics were not treated as verified business outcomes without a reviewed
      mapping.
- [ ] The two Lane D records remain hypotheses unless the reviewer supplies an allowed evidence
      path and a new frozen candidate records it.
- [ ] Scaling guidance contains a measurable outcome, economic guardrails, stop rule, attribution
      boundary, and rollback.
- [ ] Expiry and recheck dates are adequate for time-sensitive platform mechanics.
- [ ] Contradictions, exceptions, and missing implementation context are recorded below.

## Known open claims and boundaries

- The A13 release record has no platform-specialist approval and no human-approved claim.
- Generic, structured, and contradiction-aware model baselines are not executed or human-scored.
- Live Context Builder retrieval and Lane A cross-tenant leakage measurement are not executed.
- The source material is reference-only. This reviewer cannot expand its permitted use.
- A material correction requires a new frozen candidate. Do not edit the reviewed manifest in
  place.

## Record dispositions

Use `ACCEPT_AS_SCOPED`, `CORRECT_IN_NEW_CANDIDATE`, `REJECT`, or `STALE_RECHECK_REQUIRED`.

| Record           | Disposition | Evidence checked | Required correction or condition |
| ---------------- | ----------- | ---------------- | -------------------------------- |
| `MC-A1-CLM-021`  |             |                  |                                  |
| `MC-A2-CLM-036`  |             |                  |                                  |
| `MC-A3-CLM-017`  |             |                  |                                  |
| `MC-A9-CLM-024`  |             |                  |                                  |
| `LD-PROC-D2-004` |             |                  |                                  |
| `LD-PROC-D2-005` |             |                  |                                  |

## Human decision form

- Reviewer name: ____________________
- Relevant qualification and current platform experience: ____________________
- Organization and conflicts of interest: ____________________
- Review date and timezone: ____________________
- Official material and versions checked: ____________________
- Sampling plan accepted: [ ] Yes [ ] No, expand to: ____________________
- Overall decision: [ ] `ACCEPT_QUEUE_FOR_CANDIDATE_REVIEW_ONLY`
  [ ] `CORRECT_IN_NEW_CANDIDATE` [ ] `REJECT_QUEUE`
- Conditions and next review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. Blank fields are not consent or approval.
