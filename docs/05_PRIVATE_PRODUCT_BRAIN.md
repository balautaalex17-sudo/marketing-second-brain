# Private Product Brain

## Purpose

Every tenant receives an isolated, structured world model of its business. The Product Brain is not a hidden per-customer model; it is persistent, reviewable memory that makes every strategy and experiment aware of the business’s facts, economics, history, goals, and constraints.

`Product Brain` is the product-facing name. `Business Brain` in the schema filename refers to the same private world model and emphasizes that it can represent a company with one or more products.

## Current implementation status

`v0.1.1-candidate.6` is the current hardened internal-beta source candidate.
Candidate.5 remains frozen as its predecessor. Candidate.6 is verified in an authorized
nonproduction staging project but is not production-deployed or production-approved.

Implemented controls include active tenant-bound business membership,
business-role-driven UI and RPC authority, asynchronous 1-25 page website
runs, one-page network authorization, reference-only/unverified website
provenance, no raw-body retention, separate candidate review and fact
promotion, server-authorized multi-problem route tickets, independently gated
Professional contradictions/qualifications, and deterministic context hashes.

Candidate.6 removes the public legacy routing bypass, stores only route-ticket
task/query hashes, and makes fresh successful ingestion lineage a database
requirement for fact promotion. It adds idempotent fact confirmation, a
transaction-safe last-owner invariant, URL/content/parser source-version
identity, transactional changed-page supersession, durable worker leases,
persisted per-page resume, stable form request tokens, complete independently
gated related evidence, preserved relationship direction, and one budgeted
canonical relationship representation.

Candidate.6 and the export/erasure lifecycle migration have been applied to the
authorized nonproduction staging project. The staged enum/migration
commit-and-rollback cycle passed, Candidate.6 pgTAP passed 66/66, lifecycle
pgTAP passed 22/22, Measurement M1 passed 123/123, and database types were regenerated. The
authenticated production-build browser journey passed tenant and business creation, authorized
one-page website ingestion through Inngest, three review-gated candidates, export with no raw HTML,
governed owner erasure, and complete fixture cleanup with zero browser errors. Repository checks
pass. The first corrected GitHub database job, branch protection, Supabase-advisor disposition,
human and legal gates, release approval, and live model/provider/customer evaluation remain open.
Consequential actions are disabled.

## Universal onboarding inputs

With authorization, the system should analyze:

- website;
- product;
- business model;
- pricing;
- margins;
- target locations;
- existing customers;
- competitors;
- reviews;
- support data;
- social accounts;
- analytics;
- advertising accounts;
- previous campaigns;
- brand assets;
- conversion events;
- budget;
- business objective.

Onboarding must work progressively. A business may start with manual answers and a website, then connect analytics, advertising, support, and financial sources later. Missing data remains an explicit unknown rather than being filled with plausible guesses.

## Product Brain contents

Each Product Brain contains:

- verified facts;
- user-confirmed facts;
- inferred hypotheses;
- unknowns;
- audiences;
- positioning;
- offers;
- funnel;
- economics;
- campaign history;
- bottlenecks;
- lessons;
- brand and risk preferences.

The practical contract is defined in `../schemas/BUSINESS_BRAIN_SCHEMA.md`.

## Fact-versus-hypothesis separation

Each item records its knowledge state, source, source date, confidence, owner, review date, and tenant scope.

- A verified analytics event may support a `FACT` about observed behavior.
- A user statement is a user-confirmed fact within its stated scope, not independent market proof.
- A model inference is a `HYPOTHESIS` until reviewed or tested.
- Missing information is an unknown with a proposed collection method.
- A campaign result is first an `OBSERVATION`; its causal meaning requires analysis.

Consequential inferred facts, such as target audience, margin, legal claim, or activation definition, require user review before they control spending or public content.

## Onboarding flow

```text
Identity and objective
→ authorized source connection
→ extraction with provenance
→ duplicate and contradiction review
→ fact, hypothesis, preference, or unknown classification
→ user confirmation of consequential context
→ baseline funnel and economics
→ initial bottleneck hypotheses
→ first measurement or learning task
```

The onboarding output is versioned. Later product, price, brand, or event changes create new versions rather than erasing the context of earlier experiments.

## How personalization should feel

The product should feel trained on each user through:

- persistent structured memory;
- private retrieval;
- account-specific performance models;
- contextual bandits;
- personalized decision policies.

A **contextual bandit** is a learning method that chooses among actions using the current business context while balancing proven options with useful exploration. It can help select creative or channel variants after sufficient data exists, but it does not replace experiment design or causal review.

Do not initially fine-tune a full model for each customer. Per-customer fine-tuning adds cost, evaluation burden, privacy risk, and update complexity while structured memory and retrieval provide more transparent control.

## Local decision precedence

For an account decision, use:

```text
verified local fact
→ explicit user choice
→ replicated local lesson
→ comparable local observation
→ applicable industry knowledge
→ professional prior
→ model hypothesis
```

Newer does not always mean stronger. Evidence quality, context match, and current product version determine applicability.

## Review and maintenance

The Product Brain needs:

- a human-readable fact and hypothesis review screen;
- contradiction alerts;
- source health and last-sync status;
- explicit event-definition ownership;
- expiration for temporal facts;
- change history;
- implemented export and deletion controls, with retention duration and legal basis still requiring human approval;
- permissioned access by module and integration.

When a source disconnects, retain authorized historical evidence according to policy but label freshness and collection gaps. Never imply that stale data is live.

## Privacy boundary

All Product Brain records default to tenant-private. Queries must enforce tenant identity before retrieval, and caches, vector indexes, logs, exports, and background jobs must carry the same scope. Cross-account learning may use only explicitly opted-in, anonymized, sufficiently aggregated lesson patterns; it must never expose raw business facts, private assets, customer data, or unique strategy details.

## Readiness criteria

A Product Brain is ready for a first governed experiment when the objective, primary metric, event definitions, budget, risk preferences, approval owner, current funnel, and critical economics are either verified or explicitly marked unknown with safe constraints. If those inputs are missing, the correct first task is measurement or discovery, not autonomous campaign execution.
