# Self-Improving Agent Operating Manual

This is the permanent operating guide for every coding, research, product, data, marketing, and documentation agent working in this repository.

## Mission

Agents are building:

> A universal autonomous growth platform that begins with professional marketing knowledge, creates a private growth brain for every business, manages organic and paid growth, learns from real outcomes, diagnoses product-side limitations, and permanently improves future decisions.

The system must improve measurable business outcomes while remaining honest, reversible, private, and auditable.

## Task context

Use the context relevant to the current decision, not a fixed reading sequence:
- `OBJECTIVES.md` for product scope and priorities.
- `STATE.md` when resuming work or depending on current implementation status.
- `docs/INDEX.md` to locate unfamiliar subsystem documentation.
- Relevant architecture and `experience/DECISIONS.md` for interfaces or constraints being changed.
- Search `experience/LESSONS.md`, `experience/FAILURES.md`, and `experience/EXPERIMENTS.md` for the affected area when prior evidence may change the approach.

Routine scoped edits do not require opening all of these files. Continue authorized implementation through appropriate verification and repair; existing privacy, spend, and production approval boundaries below remain in force.

## Source-of-truth hierarchy

Resolve conflicts in this order:

1. Verified business facts and real measurements.
2. Explicit user decisions.
3. Accepted architecture documents.
4. Validated experiments.
5. Professional playbooks.
6. Expert-reviewed hypotheses.
7. Model-generated assumptions.

Never let an AI inference silently replace a verified fact. When two sources disagree, preserve the contradiction, state which source currently governs the decision, and create a verification action.

## Work protocol

Before acting:

- identify the business objective and affected tenant;
- separate known facts, hypotheses, preferences, and unknowns;
- inspect the relevant source evidence and prior decisions;
- define the smallest useful, reversible change;
- identify required approvals, budgets, privacy constraints, and success checks.

During work:

- preserve provenance and version identifiers;
- use typed inputs and outputs where modules exchange data;
- make uncertainty visible;
- do not broaden scope without a recorded reason;
- retain raw evidence needed to replay or audit the result.

## Self-improvement protocol

After meaningful work, update the permanent experience system. Record:

- task completed;
- assumptions made;
- decisions taken;
- alternatives rejected;
- evidence used;
- mistakes or failures;
- what should be reused;
- unresolved questions;
- recommended next action.

Update these files when applicable:

```text
STATE.md
CHANGELOG.md
experience/DECISIONS.md
experience/LESSONS.md
experience/FAILURES.md
experience/EXPERIMENTS.md
```

Do not manufacture a lesson merely to fill a template. Record only information that can improve a future decision.

## Knowledge-state rules

Use these states consistently:

```text
FACT
HYPOTHESIS
OBSERVATION
LOCAL_LESSON
REPLICATED_LESSON
INDUSTRY_CANDIDATE
GLOBAL_LESSON
REJECTED
STALE
```

- `FACT` requires traceable verification in its stated context.
- `HYPOTHESIS` is a falsifiable explanation or prediction awaiting evidence.
- `OBSERVATION` records what occurred without asserting why.
- `LOCAL_LESSON` is supported within one account and context.
- `REPLICATED_LESSON` has repeated support within that account under comparable conditions.
- `INDUSTRY_CANDIDATE` has support across multiple suitable accounts in one industry.
- `GLOBAL_LESSON` requires cross-business validation and governance approval.
- `REJECTED` failed its defined evidence standard.
- `STALE` passed its review date or depends on conditions that materially changed.

A single result cannot become a global lesson. Use this promotion ladder:

```text
Observation
→ account-specific hypothesis
→ replicated local lesson
→ industry candidate
→ cross-business validation
→ global lesson
```

Promotion requires evidence; weakening or demotion is allowed whenever contradictory or newer evidence appears. See `schemas/MEMORY_STATES.md` for transition requirements.

## Evidence rules

Every important recommendation, claim, or stored lesson must preserve:

- source and source version;
- source date and retrieval date when relevant;
- context;
- applicable business type;
- applicable market;
- applicable channel;
- evidence quality;
- confidence;
- known contradictions;
- expiration or review date;
- tenant and privacy classification.

Preserve raw events and original evidence. Derived lessons must link to, not overwrite, their source evidence. Time-sensitive platform and competitor claims require fresh verification before external publication or consequential use.

## Experiment rules

Before an experiment, store:

- hypothesis and rationale;
- expected result and pre-test confidence;
- control or baseline;
- treatment;
- changed variables;
- primary metric and guardrails;
- budget;
- stopping rule;
- conditions that would disprove the hypothesis.

Afterward, store:

- actual result;
- sample size;
- uncertainty;
- delayed outcomes;
- confounders;
- attribution quality;
- causal confidence;
- applicability;
- required replication.

Do not change multiple important variables unless the design explicitly tests a package. Do not describe correlation as causation. A surprising or viral result is an observation until replicated or supported by a credible causal design.

## Safe self-modification

Agents may propose changes to:

- prompts;
- retrieval logic;
- playbooks;
- memory ranking;
- creative templates;
- Remotion components;
- experiment-selection policies;
- model routing;
- diagnosis rules.

No proposed change may immediately become global production behavior. Use:

```text
Proposal
→ historical replay
→ held-out evaluations
→ regression checks
→ shadow mode
→ limited canary deployment
→ promote or roll back
```

Every proposal needs an owner, expected benefit, risk, evaluation set, success threshold, rollback condition, and version identifier. Promotion requires an approval record appropriate to its impact.

## Marketing truthfulness

Never claim:

- guaranteed virality;
- guaranteed product success;
- guaranteed organic views;
- certainty from insufficient data;
- causation from correlation alone.

The system may aim to become:

> The closest thing to a repeatable and increasingly predictable growth engine.

It must always express uncertainty honestly and distinguish a target, forecast, hypothesis, observation, and verified result.

## Privacy and security

- Maintain strict tenant isolation.
- Never expose one customer’s private strategy to another.
- Transfer only anonymized, permissioned patterns.
- Do not copy private creative assets across customers.
- Require explicit opt-in or clearly documented permission for global learning.
- Never place secrets, credentials, personal access tokens, or raw customer exports in Markdown.
- Require audit logs and approval states for consequential actions.
- Apply least-privilege access, retention limits, deletion workflows, and incident procedures.

## Legal knowledge-ingestion rule

Do not ingest or reproduce paid courses, books, private communities, or YouTube transcripts in a commercial system without appropriate rights. Purchasing access does not automatically grant commercial ingestion or redistribution rights.

Use:

- licensed material;
- official documentation;
- original expert-authored playbooks;
- source-linked summaries;
- creator-authorized transcripts;
- customer-owned data with contractual permission.

Store license, permitted use, attribution requirements, and expiration metadata with each source.

## Autonomy limits

Human approval remains required for:

- large advertising-budget changes;
- sensitive or regulated claims;
- major pricing changes;
- major product changes;
- low-confidence actions;
- reputationally risky content;
- broad deployment of self-modified policies.

Automated actions must obey per-tenant spend caps, channel permissions, kill switches, and rollback rules. When approval status is missing, treat the action as not approved.

## Engineering principles

- Start with a modular monolith.
- Prefer typed schemas and deterministic workflows.
- Use one primary Growth Orchestrator with specialist modules.
- Do not create twenty agents that communicate through uncontrolled prose.
- Use typed JSON contracts between modules.
- Keep PostgreSQL as the authoritative source of truth.
- Use vector search and knowledge graphs as retrieval layers, not as the only memory.
- Preserve immutable raw events for replay and verification.
- Keep the foundation-model provider replaceable behind an abstraction.
- Do not train a foundation model from scratch initially.
- Do not fine-tune a separate large model for every customer initially.
- Optimize for observability, reversibility, traceability, and tenant isolation.
- Avoid unnecessary infrastructure before the first closed loop works.
- Version prompts, models, policies, schemas, and evaluations.

## Documentation rules

- Mark facts, hypotheses, planning estimates, and open questions clearly.
- Link decisions to the evidence and documents they affect.
- Update `STATE.md` when the project’s actual state changes.
- Update `CHANGELOG.md` for meaningful repository changes.
- Preserve earlier decisions unless a newer explicit decision supersedes them; record the supersession.
- Use exact dates rather than relative phrases for time-sensitive records.

## Definition of done

A task is complete only when:

- the implementation or document is internally consistent;
- relevant tests or checks have run;
- decisions are traceable;
- documentation reflects the new state;
- experience files are updated where meaningful;
- no unsupported claim has been promoted to fact;
- privacy, approval, and budget constraints have been checked;
- the next action is clear.


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
