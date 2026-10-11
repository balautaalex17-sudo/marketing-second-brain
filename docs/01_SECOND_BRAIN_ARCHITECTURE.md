# Governed Hierarchical Growth Intelligence

## Definition

The preferred operational architecture is:

```text
Knowledge
+ Business Context
+ Experiments
+ Causal Learning
+ Decision Policy
+ Execution
+ Governance
```

It is hierarchical because shared professional knowledge, industry context, private business knowledge, and individual observations have different scopes and authority. It is governed because evidence, privacy, approvals, budgets, evaluations, versioning, and rollback constrain every consequential action.

## Eleven layers

### 1. Professional Semantic Core

Stores sourced marketing claims, concepts, platform knowledge, definitions, and evidence. It answers “what is known?” while exposing provenance, confidence, contradictions, and review dates.

### 2. Procedural Playbook Library

Stores reviewed procedures, calculators, decision rules, prerequisites, stop conditions, and exceptions. It answers “how should this class of problem be approached?”

### 3. Industry Intelligence Packs

Add category-specific economics, funnels, regulation, audience behavior, benchmarks, and channel constraints. Packs inherit the professional core but cannot silently override verified business facts.

### 4. Private Business World Model

The Product Brain stores tenant-isolated facts, hypotheses, preferences, assets, economics, event definitions, history, and current bottleneck. It supplies the local context that increasingly outweighs broad priors as trustworthy evidence accumulates.

### 5. Live Research and Observation Layer

Captures timestamped market, competitor, platform, customer, campaign, and product observations. Current-world findings expire or require review because markets and policies change.

### 6. Immutable Decision and Experiment Ledger

Records what was believed, decided, approved, changed, spent, and observed. Pre-test records are immutable after launch; corrections append new versions rather than rewriting history.

### 7. Causal and Statistical Learning Engine

Estimates effects, uncertainty, confounders, delayed outcomes, and applicability. It may reject a lesson when attribution or sample quality is insufficient.

### 8. Decision Policy and Planner

Selects the next useful experiment by expected value, information gain, risk, cost, strategic fit, and approval status. It balances exploitation of supported actions with exploration of plausible alternatives.

### 9. Creative and Channel Execution System

Turns approved plans into structured creative variants, campaigns, landing pages, lifecycle flows, and channel actions. It logs exact inputs, versions, costs, and delivery results.

### 10. Evaluation, Governance, Privacy, and Rollback

Enforces tenant isolation, consent, budget limits, policy compliance, human approvals, version gates, evaluations, canaries, audit logs, kill switches, and rollback.

### 11. Permissioned Cross-Business Transfer

Promotes only anonymized, sufficiently aggregated patterns from consenting accounts. It transfers contextual patterns, not private strategies, assets, raw records, or customer identities.

## Memory topology versus operational brain

The earlier formula:

```text
Global Marketing Core
+ Industry Intelligence
+ Private Product Brain
+ Global Experience Graph
```

describes the memory topology. It explains where different knowledge scopes live, but it is not the entire operational second brain. A working growth system also needs research, an immutable ledger, causal learning, decision policy, execution, evaluation, approval, privacy, and rollback.

## Main operating flow

The canonical decision flow, confirmed by the user on 2026-09-26, is:

```text
Sources → Evidence → Assumptions → validation → Knowledge
→ Direction → Bottlenecks → Priorities → Roadmap → Results
Results → new evidence → Evidence
```

See [Decision flow](operator-ui/DECISION_FLOW.md) for the stage boundaries and workspace mapping. Business objectives and constraints scope the whole cycle. Research fills evidence gaps; approved execution carries out roadmap commitments. Validation is required before an assumption becomes knowledge, and outcomes re-enter as evidence.

The execution detail within that cycle is:

```text
Business objective and constraints
→ retrieve verified local facts and relevant professional knowledge
→ identify the highest-confidence bottleneck and alternatives
→ research missing current facts
→ design and approve a measurable experiment
→ execute with typed variables and budget controls
→ ingest raw costs, events, and outcomes
→ assess attribution, uncertainty, and delayed effects
→ create or update a contextual lesson candidate
→ choose the next action or escalate to a human
```

Each arrow must be replayable from stored versions and evidence.

## Orchestration model

One primary Growth Orchestrator should coordinate typed specialist modules. Specialists return structured findings or proposed actions; they do not negotiate through unrestricted prose or independently alter production policy.

The orchestrator must:

- read the business objective and Product Brain;
- identify missing evidence;
- choose which specialist is needed;
- enforce approvals and budgets;
- record the decision and alternatives;
- request execution only through validated contracts;
- send outcomes to causal and memory review.

## Storage responsibilities

- **PostgreSQL:** authoritative facts, hypotheses, permissions, decisions, experiments, outcomes, lessons, versions, and audit records.
- **Vector retrieval:** semantic candidate lookup over authorized content; never the sole truth store.
- **Graph layer:** relationships among sources, claims, decisions, contradictions, experiments, outcomes, and lessons.
- **Raw event storage:** append-only evidence for replay, reconciliation, and verification.
- **Object storage:** versioned creative assets, authorized source files, and exports with tenant-scoped access.

Retrieval layers may rank information but may not create authority. The relational record and linked original evidence decide what is known.

## Durable design conclusions

- One primary orchestrator is preferable to unrestricted multi-agent conversation.
- PostgreSQL is the authoritative source of truth.
- Vector retrieval supports semantic lookup.
- A graph layer supports relationships, contradictions, and causality.
- Raw event storage supports replay and verification.
- The foundation-model provider should remain mostly replaceable.
- Learning and memory infrastructure is the durable product hypothesis.
- Typed schemas, deterministic financial logic, and versioned policies reduce silent drift.
- The first implementation should be a modular monolith until the closed loop reveals real scaling boundaries.

## Failure containment

Every action path needs a dry-run or preview where practical, a maximum allowed effect, an approval state, an audit record, and a rollback or stop mechanism. If evidence conflicts, attribution is weak, or a required permission is absent, the safe result is to pause or propose a verification experiment rather than act with false certainty.

