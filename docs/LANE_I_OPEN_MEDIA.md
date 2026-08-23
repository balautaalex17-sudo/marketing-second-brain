# Lane I — Open Media & Emerging Marketing Intelligence

## Purpose

Lane I is a lightweight discovery radar. It answers:

> What are marketers currently talking about that may be worth investigating?

It does not decide what is definitively true, what tactic should be deployed, or what strategy is proven. Open-media frequency is not evidence of truth.

Lane I is frozen only as `LANE_I_CANDIDATE`. It is not approved for production import or cross-lane synthesis.

## I0 — Discovery methodology

### Discussion labels

| Label                  | Meaning in Lane I                                                                                                     | What it does not mean                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `POPULAR`              | Receives high visible attention inside the bounded sample.                                                            | Representative adoption, importance, or effectiveness.      |
| `FREQUENTLY_DISCUSSED` | Reappears across distinct canonical sources, authors, or time windows after deduplication.                            | Independent corroboration when sources copy one origin.     |
| `EMERGING`             | Newly observed or visibly changing in the current sample and time window.                                             | Newer, better, adopted, or durable.                         |
| `EXPERT_CLAIM`         | An attributed claim from someone with relevant operating or research experience.                                      | A fact guaranteed by reputation.                            |
| `SUPPORTED_ELSEWHERE`  | A stronger lane already contains relevant evidence, cases, procedures, frameworks, observations, or research methods. | Permission to duplicate or silently promote that knowledge. |
| `CONTESTED`            | Credible sources disagree, or results differ across contexts or methods.                                              | A reason to pick the most famous speaker.                   |
| `SPECULATIVE`          | Reasoning is interesting, but evidence is sparse, indirect, or absent.                                                | A deployable recommendation.                                |

### Prohibited shortcuts

Lane I explicitly rejects:

```text
many people repeat it = true
famous marketer said it = true
viral post = important
popular tactic = effective
new tactic = better tactic
```

It also rejects discussion volume as proof of market adoption, profitability, causal effect, or strategic importance.

### Required claim context

Every meaningful candidate claim records:

- who said it through linked `source_ids`;
- relevant experience;
- publication and observation dates;
- context and applicability;
- evidence provided and evidence strength;
- commercial incentive;
- supporting and contradicting sources;
- boundary conditions;
- possible target lane;
- `requires_verification: true`;
- `review_status: NEEDS_VERIFICATION`.

Allowed memory states are:

```text
DISCOVERY
CURRENT_SIGNAL
EXPERT_CLAIM
COMMUNITY_CLAIM
HYPOTHESIS
RESEARCH_QUESTION
CONTRADICTION_SIGNAL
```

Lane I cannot assign `FACT`, `REPLICATED_LESSON`, `GLOBAL_LESSON`, or `APPROVED_PROCEDURE`.

### Collection workflow

1. Search two or three focused public-source variants for a defined topic.
2. Work in bounded batches of 10–20 source items.
3. Prefer identified operators, reputable organizations, public postmortems, and sources that expose reasoning or methods.
4. Reject generic listicles, anonymous advice, engagement bait, motivational content, and unsupported hack collections.
5. Store metadata and an original short note, not the media itself.
6. Normalize and deduplicate by canonical URL, keeping the lowest stable source ID.
7. Check Lane A through G before creating a candidate claim.
8. Keep overlap only as a `DISCUSSION_SIGNAL`, escalation, or discard.
9. Preserve disagreement instead of choosing a winner.
10. Stop when new sources mostly repeat represented discussions.

The 2026-08-23 batch stopped at 49 sources because additional results largely repeated AI-search, incrementality, creator trust, agentic organization, pricing, and brand-measurement themes.

## Source quality and incentives

Priority sources include experienced growth leaders, product marketers, brand strategists, performance and lifecycle marketers, CRO practitioners, transparent founders, specialist newsletters, public podcasts, public videos, public conference talks, and company marketing postmortems.

Social posts are eligible only when they contain meaningful reasoning or point to stronger evidence. No social post was needed in this frozen sample.

Commercial incentive is always explicit. A platform, analyst, consultant, educator, author, or publisher may provide a useful lead while still benefiting from the conclusion.

## Currentness and staleness

Every canonical record contains:

```yaml
published_at:
observed_at:
review_due_at:
```

Source pages that expose only a year or month keep that precision. Lane I does not invent a publication day.

- Fast-moving records use a 45-day review window.
- Broader practitioner ideas use about 150 days.
- Historical sources are marked in notes and use a 180-day review window.
- A record becomes stale when `review_due_at` is earlier than its observation or current review date.

The frozen candidate has 0 stale records.

## I1 — Practitioner blogs and newsletters

The candidate includes 15 practitioner blog or newsletter sources. Coverage includes growth strategy, AI search, zero-click marketing, B2B measurement, thought leadership, creators, ABM, and AI product packaging.

Advice already covered by Lane D or Lane E remains a discussion signal. Performance figures without a disclosed design remain practitioner claims.

## I2 — Podcasts and long-form interviews

The candidate includes 13 public podcasts, interviews, or long-form discussions. Only public show metadata and original notes are stored.

Podcast anecdotes are useful discovery leads. They are not causal evidence, and exact-sounding figures are not treated as rigorous without design, denominator, and comparison details.

## I3 — YouTube and educational public media

The candidate includes one explicitly indexed YouTube educational item plus public video interviews and conference discussions represented under their host pages.

No video or transcript was downloaded. Public chapter information may help locate the discussion, but the stored record remains metadata plus an original note.

## I4 — Industry discussions and emerging signals

The candidate stores 8 bounded trend signals:

1. AI-search visibility and traffic decoupling;
2. contested GEO claims;
3. incrementality aspiration and adoption gaps;
4. agentic marketing organization design;
5. AI scale versus customer trust;
6. human and creator-led credibility;
7. AI pricing and packaging experimentation;
8. brand and performance measurement convergence.

Each signal records first and latest observation, source count, domains, confidence, possible explanations, and what cannot be inferred.

### Lane F boundary

Lane F exclusively owns:

- ads and creative assets;
- hooks and creative formats;
- offers observed in ads;
- creative pattern sampling;
- competitor creative libraries;
- Meta Ad Library;
- TikTok Creative Center;
- Google Ads Transparency Center.

Lane I may record practitioner discussion of a creative trend only as `DISCUSSION_SIGNAL`. The candidate contains no ad asset, hook library, format corpus, offer sample, or creative-center scrape. The single Lane F escalation asks Lane F to decide whether bounded observation is warranted.

## I5 — Contradictions and research questions

The candidate preserves 12 contradictions and 22 open research questions.

Every contradiction links two candidate claims and records:

- shared context;
- different assumptions;
- a possible explanation;
- recommended target lane;
- research still needed.

Lane I does not pick a winner. A valid Lane I answer often ends with:

```text
INSUFFICIENT_EVIDENCE — INVESTIGATE
```

## I6 — Cross-lane escalation queue

Every valuable discovery is classified as one of:

```text
ESCALATE_TO_B
ESCALATE_TO_C
ESCALATE_TO_D
ESCALATE_TO_E
ESCALATE_TO_F
ESCALATE_TO_G
KEEP_IN_I
DISCARD
```

The candidate contains 20 escalation records. Each names source claim IDs, one target lane, a bounded research question, decision impact, current evidence, missing evidence, priority, and open status.

`HIGH` is reserved for claims that may materially alter spending, measurement, positioning, channel choice, product strategy, retention, or pricing. Lane I does not perform the target lane's full research.

## Stronger-lane non-duplication

Before creating claims, Lane I checked:

- Lane A for platform mechanics and measurement capabilities;
- Lane B for scientific evidence and causal standards;
- Lane C for effectiveness cases;
- Lane D for practitioner procedures;
- Lane E for frameworks;
- Lane F for current creative observation boundaries;
- Lane G for CRO and customer research.

Examples of retained overlap are explicitly discussion-only: positioning as a cross-functional system, lifecycle stages, brand-performance measurement, creator-led formats, and customer trust concerns.

## Rights and storage

All sources use:

```yaml
rights_status: REFERENCE_ONLY
store_metadata: true
store_original_summary: true
store_full_article: false
store_full_transcript: false
store_embeddings: false
fine_tune: false
redistribute: false
```

Lane I does not ingest full newsletter archives, complete podcast transcripts, full copyrighted articles, paid communities, or course material.

## I7 — Evaluation

The candidate contains 18 held-out evaluation scenarios and 8 retrieval tests. Scenarios remain `NOT_EXECUTED`; retrieval records report only offline reference and label validation.

Expected system behavior includes:

- record respected practitioner repetition as a current claim, not a fact;
- distinguish discussion prevalence from adoption and effectiveness;
- preserve conflicts with stronger Lane B evidence;
- route founder or company cases toward Lane C without inferring causality;
- retain vendor incentives and missing denominators;
- prevent Lane F corpus duplication;
- return `INSUFFICIENT_EVIDENCE — INVESTIGATE` when evidence is weak.

## Deterministic validation

`scripts/validate-lane-i.mjs` checks:

- unique IDs and canonical URLs;
- required fields and valid source references;
- publication, observation, review, and staleness dates;
- reference-only rights;
- unapproved claim states and mandatory verification;
- valid target-lane classifications and escalation priorities;
- contradiction and retrieval references;
- no popularity-to-truth or causal inference;
- Lane F discussion-only routing;
- held-out evaluation status;
- source and artifact count boundaries;
- byte-level file hashes and reproducible manifest content hash.

Representative negative fixtures cover duplicate IDs, broken references, future or stale dates, rights expansion, fact promotion, disabled verification, popularity-causal inference, invalid contradictions, Lane F leakage, executed scenarios, and stale manifests.

## Candidate exit state

The candidate may be frozen when validation passes, final review is `SHIP`, no stale or rights-gap records exist, unsupported approved claims remain zero, escalation is usable, disagreements are preserved, and production import remains unauthorized.
