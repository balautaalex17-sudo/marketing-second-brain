# Lane D Practitioner Knowledge

## Status

Lane D is a frozen `LANE_D_CANDIDATE` on `lane-d-practitioner-knowledge`. It adds contextual operator procedures and tacit decision rules without importing records into the production database or changing another lane.

## Purpose

Lane D answers:

> What would an experienced operator do next, and why?

It stores original procedural synthesis, not transcripts, course reconstructions, motivational advice, famous quotations, or unsourced growth hacks. Every operational recommendation remains a `HYPOTHESIS` pending context-matched evidence and human review.

## D0: practitioner evidence methodology

Authority is not evidence. The candidate uses this non-numeric hierarchy:

```text
REPLICATED_FIRST_PARTY_PROCEDURE
→ MULTIPLE_QUALIFIED_EXPERTS_AGREE
→ QUALIFIED_EXPERT_WITH_TRANSPARENT_CASES
→ QUALIFIED_EXPERT_PROCEDURE
→ PRACTITIONER_HEURISTIC
→ ANECDOTE
→ UNSOURCED_OPINION
```

Each source and practitioner records documented experience, relevance, specificity, repeatability, evidence transparency, commercial incentives, survivorship bias, recency, context fit, and independent corroboration. These are qualitative review prompts, not a fake precision score.

Practitioner authority never promotes a record to `FACT`. Scientific support or conflict is recorded only as a possible Lane B link for later reconciliation.

## Rights boundary

All sources use `REFERENCE_ONLY`:

```yaml
store_metadata: true
store_original_notes: true
store_full_text: false
store_transcript: false
store_embeddings: false
fine_tune: false
redistribute: false
commercial_internal_use: false
```

Only public first-party pages and public lesson metadata were used. No paid course body, gated lesson video, book text, podcast transcript, source full text, leaked notes, or unauthorized material is stored. Public availability is not treated as a commercial ingestion license.

## D1-D6: procedural packs

- D1 ranks measurement, funnel, cohort, offer, market, and economics constraints before recommending more acquisition.
- D2 covers channel fit, bounded testing, concentration, marginal scaling, attribution skepticism, and saturation.
- D3 separates customer research, concepts, executions, hooks, fatigue, and winning-concept expansion.
- D4 applies positioning, alternatives, offer, segment, price, and packaging workflows.
- D5 sequences activation, behavioral lifecycle work, re-engagement, churn treatment, team activation, and expansion.
- D6 structures test, continue, stop, hold, diverge, scale, and portfolio-reallocation judgment.

Every procedure includes inputs, ordered steps, decision points, stop conditions, failure modes, primary metrics, guardrails, source and practitioner links, cross-lane candidates, evidence status, memory state, and review state.

## D7: tacit synthesis

Tacit rules use:

```text
TRIGGER
→ OPERATOR JUDGMENT
→ WHY
→ REQUIRED CONTEXT
→ SIGNALS / COUNTER-SIGNALS
→ FAILURE MODES
```

The candidate uses `SUPPORTS` for two prerequisite sequences and preserves 16 explicit disagreements or qualifications through `CONTRADICTS`, `QUALIFIES`, `APPLIES_WHEN`, and `ALTERNATIVE_PROCEDURE`. It does not force universal winners for broad versus narrow targeting, creative volume versus quality, rapid iteration versus longer learning windows, or incremental optimization versus large bets.

## D8: evaluation and validation

Held-out scenarios test whether retrieval refuses vanity-metric scale, checks downstream economics, recognizes insufficient evidence, preserves context, and recommends a reversible next action. Retrieval tests remain `NOT_EXECUTED_NO_AUTHORIZED_IMPORT`; offline validation checks references and labels only.

Run:

```text
node scripts/build-lane-d-corpus.mjs
node scripts/build-lane-d-knowledge.mjs
node scripts/validate-lane-d.mjs --write-manifest
node --test tests/lane-d-validation.test.mjs
```

The validator checks IDs, references, rights, reciprocal practitioner-source linkage, bidirectional procedure/rule attribution, distinct practitioner groups for multiple-expert grading, procedure completeness, stop conditions, failure modes, evidence and memory states, cross-lane formats, anti-patterns, held-out status, zero unsupported `FACT` promotions, and manifest reproducibility. Negative fixtures prove the gate rejects representative corruptions.

## Release boundary

`LANE_D_CANDIDATE` is source-control review state only. Human domain review, rights/legal review for any broader use, cross-lane reconciliation, live retrieval evaluation, production import, and release-owner approval remain separate future gates.
