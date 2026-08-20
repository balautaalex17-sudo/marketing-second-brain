# Memory Architecture

## Memory types

| Memory | Purpose |
| --- | --- |
| Semantic | Marketing facts, principles, research, and platform knowledge. |
| Procedural | Playbooks, methods, calculators, and workflows. |
| Episodic | Individual campaigns, decisions, failures, and outcomes. |
| Business-specific | Product, customers, brand, economics, preferences, and history. |
| Causal | What probably caused a result and under what conditions. |
| Temporal | Trends, competitors, policy changes, and market conditions. |
| Preference | User approvals, risk tolerance, brand constraints, and working choices. |

These types may reference the same evidence but have different retrieval, review, expiration, and privacy behavior.

## Why one vector database is insufficient

A vector database finds semantically similar text. Similarity does not establish truth, currentness, tenant authorization, causal validity, or which record supersedes another. It also performs poorly as the only mechanism for exact financial records, permissions, state transitions, experiment versions, contradictions, and immutable history.

The system therefore uses:

- PostgreSQL for authoritative structured records and access controls;
- vector indexes for authorized semantic candidate retrieval;
- graph relationships for provenance, contradiction, applicability, and causal paths;
- raw event and object storage for replayable original evidence.

## Provenance chain

Use this relationship:

```text
Source
→ Claim
→ Decision rule
→ Playbook
→ Decision
→ Experiment
→ Outcome
→ Lesson
→ Updated policy
```

Every derived node retains links to its inputs and versions. Corrections add a new version or state change; they do not erase the evidence used by an earlier decision.

## Retrieval process

For each task:

1. apply tenant, permission, purpose, and geography filters;
2. retrieve verified local facts and explicit preferences;
3. retrieve relevant local lessons and episodes;
4. retrieve applicable industry and professional candidates;
5. exclude or flag stale, rejected, contradicted, or unlicensed material;
6. rank by applicability, evidence quality, recency, and confidence;
7. return citations and unresolved contradictions with the content.

Semantic similarity is one ranking signal, not the final authority.

## Provenance requirements

Every important memory records source identifier and version, dates, author or owner, context, evidence quality, confidence, applicability, contradictions, review date, tenant scope, and privacy classification. Model-generated summaries must reference the underlying sources and be labeled as derived.

## Decay and stale knowledge

Knowledge receives a review policy based on volatility:

- platform rules, pricing, APIs, policies, and competitor facts decay quickly;
- benchmarks decay according to market and channel change;
- business facts require revalidation after product or pricing changes;
- stable principles may have longer reviews but still retain provenance;
- preference memory remains active until changed, expired, or removed by the user.

Passing a review date changes the state to `STALE` or reduces retrieval weight. It does not delete history. Stale items may support historical replay but cannot silently drive a current consequential action.

## Contradictions

Contradictory claims remain separate records linked through `claim_contradictions`. The system records the scope of disagreement, supporting evidence on each side, current operational choice, and verification plan. A newer claim does not automatically win unless recency is relevant and its evidence meets the required quality.

## Local evidence and broad priors

Professional and industry knowledge provides a starting prior. As comparable, high-quality tenant evidence accumulates, local evidence should increasingly influence the decision. Local evidence does not become a cross-account rule without consent, replication, anonymization, applicability analysis, and governance review.

## Facts and hypotheses

A hypothesis cannot automatically become a fact. It must have a defined verification route and enough direct evidence for the stated scope. Experiment outcomes normally create observations and lesson candidates; they do not rewrite business facts or global playbooks by themselves.

Use the state machine in `../schemas/MEMORY_STATES.md`:

```text
OBSERVATION
→ HYPOTHESIS
→ LOCAL_LESSON
→ REPLICATED_LESSON
→ INDUSTRY_CANDIDATE
→ GLOBAL_LESSON
```

At any stage, evidence may cause `REJECTED` or `STALE`. `FACT` follows a separate verification path because a fact describes what is true in a declared context, while a lesson describes a reusable decision pattern.

## Privacy boundary

Business-specific, episodic, preference, and most causal memories default to private tenant scope. Cross-business retrieval must use only records explicitly permitted for transfer and transformed according to the approved aggregation policy. Raw private evidence and creative assets never become global retrieval content.

