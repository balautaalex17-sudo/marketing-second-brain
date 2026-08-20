# Memory States

## Purpose

Memory states prevent observations, guesses, and local results from quietly becoming universal rules. State changes are explicit, evidence-backed, versioned, and reversible.

## State definitions

| State | Meaning | Minimum use |
| --- | --- | --- |
| `FACT` | Verified statement true within a declared context and time. | May inform decisions within its verified scope. |
| `HYPOTHESIS` | Falsifiable explanation or prediction awaiting evidence. | May motivate research or an experiment, not masquerade as truth. |
| `OBSERVATION` | Recorded event or pattern without a causal conclusion. | May support hypotheses. |
| `LOCAL_LESSON` | Contextual pattern supported in one tenant. | May guide cautious local action. |
| `REPLICATED_LESSON` | Local lesson supported by repeated comparable tests. | May receive stronger local weight. |
| `INDUSTRY_CANDIDATE` | Pattern supported across multiple permitted accounts in an industry. | May enter industry evaluation, not global production policy. |
| `GLOBAL_LESSON` | Cross-business pattern validated, privacy-cleared, and governance-approved. | May inform global policy within stated applicability. |
| `REJECTED` | Claim or lesson failed its evidence standard or was invalidated. | Historical replay only unless reopened with new evidence. |
| `STALE` | Review expired or governing context materially changed. | Historical use; current action requires review. |

## Promotion ladder

```text
Observation
→ account-specific hypothesis
→ replicated local lesson
→ industry candidate
→ cross-business validation
→ global lesson
```

In stored state terms:

```text
OBSERVATION
→ HYPOTHESIS
→ LOCAL_LESSON
→ REPLICATED_LESSON
→ INDUSTRY_CANDIDATE
→ GLOBAL_LESSON
```

A single result cannot become a global lesson.

## Promotion requirements

| Transition | Required evidence and review |
| --- | --- |
| `OBSERVATION` → `HYPOTHESIS` | A falsifiable explanation, rationale, expected result, scope, and disconfirmation condition. |
| `HYPOTHESIS` → `LOCAL_LESSON` | Suitable local evidence, declared attribution quality, uncertainty, confounders, and applicability. |
| `LOCAL_LESSON` → `REPLICATED_LESSON` | Repeated comparable local tests or independent episodes with consistent downstream outcomes. |
| `REPLICATED_LESSON` → `INDUSTRY_CANDIDATE` | Explicit opt-in, privacy-safe aggregation, multiple suitable accounts, industry match, and curator review. |
| `INDUSTRY_CANDIDATE` → `GLOBAL_LESSON` | Cross-industry or sufficiently broad validation, contradictions reviewed, held-out tests, regression checks, governance approval, and a rollbackable policy version. |

No fixed replication count is assumed for every context. Risk, effect size, variance, account similarity, independence, and possible harm determine the required evidence. The count and rationale must be recorded before promotion.

## Fact verification path

`FACT` is not the final rung of the lesson ladder. A fact describes what is directly verified within a context, while a lesson proposes a reusable decision relationship.

```text
unclassified claim
→ source verification
→ context and version check
→ contradiction review
→ FACT
```

User-confirmed statements may be operational facts about the user’s business when clearly labeled. They are not automatically independent market facts.

## Weakening, rejection, and staleness

Any active state may move to:

- `REJECTED` when credible evidence falsifies the claim, an integrity problem invalidates the evidence, or a governance review rejects its use;
- `STALE` when the review date passes, the product or event definition changes, the platform or market changes, or supporting sources expire.

A promoted lesson may also be demoted to the strongest state its remaining evidence supports. Preserve the prior state, reason, actor, date, and affected policy versions.

## Reactivation

- `STALE` may return to its prior state after source, context, contradiction, and evaluation review.
- `REJECTED` may be reopened only as a new version or hypothesis linked to genuinely new evidence; the original rejection remains visible.

## Privacy gate

Evidence promotion and privacy permission are separate. Strong evidence does not authorize transfer. Promotion beyond one tenant additionally requires consent, privacy classification, anonymization, minimum aggregation thresholds, non-identifiability review, and approved purpose.

## Example JSON

This example records a state transition, not a real project lesson.

```json
{
  "transition_id": "66666666-6666-4666-8666-666666666666",
  "memory_id": "55555555-5555-4555-8555-555555555555",
  "tenant_id": "11111111-1111-4111-8111-111111111111",
  "from_state": "HYPOTHESIS",
  "to_state": "LOCAL_LESSON",
  "occurred_at": "2026-09-10T12:00:00Z",
  "evidence_refs": ["experiment:44444444-4444-4444-8444-444444444444"],
  "requirements_check": {
    "attribution_quality_recorded": true,
    "uncertainty_recorded": true,
    "confounders_reviewed": true,
    "applicability_recorded": true,
    "privacy_scope_confirmed": true
  },
  "decision": {
    "actor": "MEMORY_CURATOR",
    "reviewer": "user:owner",
    "policy_version": "memory-promotion:1.0.0",
    "reason": "One randomized local result supports cautious use within the tested context."
  },
  "next_requirements": [
    "Repeat after product version change.",
    "Wait for mature retention outcomes."
  ]
}
```

## Transition audit rule

Every transition records the previous and new state, evidence snapshot, policy version, actor, reviewer when required, privacy decision, contradictions, reason, and next review. Automated curators may recommend promotion, but industry and global promotion require the approved human or governance role.

