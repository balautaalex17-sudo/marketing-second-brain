# Lane F Current Creative Intelligence

## Purpose and boundary

Lane F answers: **What creative patterns are currently visible, and which are worth testing?**

It is a current-signal layer, not performance evidence. Public creative repositories can show visible concepts, formats, executions, offers, calls to action, and positioning. They cannot establish profitability, spend, incrementality, or universal effectiveness. Lane F stores `OBSERVATION` and `HYPOTHESIS` records only and cannot promote a record to `FACT`, `REPLICATED_LESSON`, or `GLOBAL_LESSON`.

Lane F does not replace Lane A platform mechanics, Lane B causal standards, Lane C cases, Lane D procedures, Lane E positioning frameworks, or Lane G customer and conversion evidence. Cross-lane fields are unresolved pointers for later reconciliation.

## F0: observation methodology

### Observation labels

| Label | Meaning | Minimum evidence inside Lane F |
| --- | --- | --- |
| `OBSERVED` | A pattern appears in the recorded sample. | One traceable current creative. |
| `FREQUENTLY_OBSERVED` | A pattern repeats enough to be decision-relevant in this sample. | At least 6 creatives, 2 independent source collections, and 2 categories or platforms. |
| `EMERGING` | A pattern has repeated recent appearances but lacks a comparable older baseline. | At least 4 observations inside a 60-day window and 2 independent collections. |
| `DECLINING` | A pattern appears less often across comparable time windows. | Two comparable samples with matching collection rules. Lane F v0.2 does not assign this label because it has no prior comparable wave. |
| `HYPOTHESIS` | A falsifiable prediction proposed for a controlled test. | Context, comparison, primary metric, guardrail, and failure condition. |
| `SUPPORTED_BY_OTHER_LANE` | Another frozen lane contains relevant evidence. | A resolvable cross-lane identifier after later reconciliation. `NOT_VERIFIED` until then. |

`CURRENT_SIGNAL` and `CREATIVE_PATTERN` are record roles. Their memory state remains `OBSERVATION`.

### What public repositories can and cannot support

Permitted inferences:

- a creative, offer, or message was publicly visible at the recorded URL and date;
- a pattern repeated within the bounded sample;
- a convention differed by platform or category in the sample;
- a less frequently observed approach may be a useful test candidate.

Prohibited inferences:

- ad longevity equals profitability;
- high engagement equals business success;
- a platform-selected Top Ad proves causal effectiveness;
- high tactic frequency proves superiority;
- competitor usage proves strategic validity;
- public visibility reveals spend, budget, or delivery volume.

### Observation-confidence rubric

Confidence is qualitative because the sample is purposive, not a probability sample.

| Band | Requirements | Permitted wording |
| --- | --- | --- |
| `LIMITED` | One or two observations, one collection, narrow platform/category coverage, or important missing fields. | “Observed in a limited sample.” |
| `MODERATE` | At least 3 observations, 2 independent collections, recent records, and either 2 platforms or 2 categories. | “Repeated in the recorded sample.” |
| `ROBUST_OBSERVATION` | At least 8 observations, 3 independent collections, 3 platforms or categories, current review dates, and no single collection supplies more than half. | “Frequently observed across this bounded sample.” |

The band evaluates sample coverage, source quality, recency, platform diversity, category diversity, repetition, and source independence. It never measures causal certainty or expected lift.

### Recency and staleness

Every observation has `observed_at`, `valid_from`, and `review_due_at`.

- fast-moving creative signals receive a 30–60 day review window;
- stable messaging and offer patterns receive a 90–180 day review window;
- records past `review_due_at` become `STALE` for current recommendations but remain available for historical replay;
- historical creatives must be labeled `HISTORICAL`, not silently mixed into the current sample.

### Sampling and saturation

The candidate uses bounded purposive sampling, roughly 20–40 creatives per discovery batch. It targets 100–180 total observations, 20–35 public source collections, multiple platforms, and multiple business models. Sampling stops when a new batch mostly repeats existing taxonomies and no longer improves platform or category coverage.

This is not an exhaustive census. Platform libraries have selection, authorization, rendering, geography, and availability limits. Source collections are independent only when they represent different platforms, brands, publishers, or first-party destinations rather than mirrors of the same asset.

## F1: hooks and openings

The compact hook taxonomy is:

```text
PAIN_PROBLEM
ASPIRATION
CONTRARIAN
QUESTION
DEMONSTRATION
BEFORE_AFTER
TESTIMONIAL
FOUNDER_STORY
AUTHORITY
SPECIFIC_RESULT
CURIOSITY_GAP
COMPARISON
MISTAKE
WARNING
IDENTITY
SOCIAL_PROOF
```

Wording variations map to the nearest existing type. A hook record describes prevalence and conditions, never a winner.

## F2: concept, format, and execution

Lane F keeps three levels separate:

- **Concept**: the underlying persuasive idea, such as problem/solution or comparison.
- **Format**: the presentation container, such as founder-led video, carousel, or screen recording.
- **Execution**: the concrete realization, such as an 18-second vertical clip with subtitles and fast cuts.

A record may therefore say `concept=PROBLEM_SOLUTION`, `format=FOUNDER_LED_VIDEO`, and `execution=VERTICAL_SUBTITLED_FAST_CUTS`. Format prevalence does not establish format effectiveness.

## F3: offers and calls to action

The offer taxonomy includes free trial, demo, discount, bundle, guarantee, free shipping, limited-time offer, lead magnet, consultation, waitlist, freemium, bonus, risk reversal, and comparison offer. CTA taxonomy includes shop now, learn more, start free, book demo, try now, download, sign up, compare, and get quote.

Prevalence is stored separately from quality. Missing price, duration, eligibility, or terms remain `NOT_VISIBLE` or `NOT_VERIFIED`.

## F4: messaging and positioning

Message angles include speed, simplicity, status, savings, automation, control, quality, security, convenience, community, identity, expertise, results, risk reduction, and novelty. Alternative framing records whether the creative contrasts with a competitor, manual process, doing nothing, legacy category, higher-cost substitute, or internal workaround.

`possible_lane_e_framework` is only a future reconciliation pointer. Lane F does not copy or reinterpret Lane E frameworks.

## F5: platform-native observations

Platform summaries describe the sample's common formats, pacing, first-three-second openings, UI conventions, sound, captions, length, CTA placement, comment/social-proof use, and creator use. They are conventions observed in this sample, not universal effectiveness rules or a duplicate of Lane A platform documentation.

## F6: category and competitor observations

Category summaries record dominant sample angles, offers, formats, proof, objections, positioning signals, sameness, and possible whitespace. In Lane F, **whitespace** means only “less frequently observed in this sample.” It is not a guaranteed opportunity.

Competitor records are included only when they help define a comparison, objection, or test. Copying a visible competitor asset is prohibited; the system may abstract a concept and create a context-specific hypothesis.

## F7: hypothesis generation

A Lane F hypothesis must:

1. link to recorded observations;
2. name audience, awareness, category, platform, or offer context;
3. compare a treatment with a control or baseline;
4. define a primary metric and a downstream guardrail;
5. define a failure condition;
6. remain `HYPOTHESIS` until a suitable first-party test is reviewed.

Example:

> For low-awareness consumer offers where trust is a major barrier, test creator-style testimonial creative against polished product-first creative. Evaluate qualified conversion as the primary metric and refund or retention quality as a guardrail.

This proposes a test. It does not say creator-style testimonials work better.

## Pattern promotion

Inside Lane F, promotion is limited to:

```text
OBSERVED
→ FREQUENTLY_OBSERVED
→ CROSS_PLATFORM_OBSERVATION
```

`CROSS_PLATFORM_OBSERVATION` requires at least 8 creatives, 3 platforms, 3 independent source collections, and 2 categories. The validator checks these thresholds. Lane F cannot create `REPLICATED_LESSON` or `GLOBAL_LESSON` records.

## Rights boundary

Public availability does not grant reuse rights. Lane F stores URLs, metadata, and original structured observations only. Every public creative defaults to:

```yaml
rights_status: REFERENCE_ONLY
store_metadata: true
store_original_notes: true
store_full_media: false
store_embeddings: false
fine_tune: false
redistribute: false
```

No video, audio, image asset, transcript, or copied ad body is archived.

## F8: evaluation and validation

Deterministic checks cover:

- unique IDs and valid source references;
- required recency and rights fields;
- allowed platform and memory-state values;
- pattern and hypothesis references;
- pattern-promotion thresholds;
- forbidden profitability, spend, causal, and universal-effectiveness claims;
- held-out evaluation status;
- manifest counts and normalized SHA-256 hashes.

Negative fixtures deliberately introduce duplicates, broken references, expanded rights, missing dates, unsupported effectiveness language, fake spend, invalid memory states, invalid platform labels, and stale hashes. Held-out scenarios and retrieval tests remain `NOT_EXECUTED`; passing structural checks is not evidence that a model answered them correctly.

## Candidate boundary

Lane F freezes as `LANE_F_CANDIDATE`. It is not imported into the production database, does not update the shared release manifest, and requires later human creative review, rights review, cross-lane reconciliation, live retrieval evaluation, and release-owner approval.
