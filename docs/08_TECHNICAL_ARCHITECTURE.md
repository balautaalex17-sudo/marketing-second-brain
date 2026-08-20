# Technical Architecture

## Initial stack

| Layer | Technology |
| --- | --- |
| Front end | Next.js and TypeScript |
| Database and auth | Supabase and PostgreSQL |
| Tenant isolation | `tenant_id` plus row-level security |
| Semantic retrieval | `pgvector` |
| Background workflows | Inngest initially, Temporal later if needed |
| Statistical services | Python and FastAPI |
| Video generation | Remotion plus optional external video APIs |
| File storage | Supabase Storage or S3-compatible object storage |
| Validation | Zod and versioned JSON schemas |
| Event ingestion | First-party JavaScript SDK plus server-side API |
| Analytics warehouse | PostgreSQL initially; ClickHouse or BigQuery later |
| AI layer | Provider abstraction over existing foundation models |
| Integrations | OAuth for advertising, analytics, social, email, and CMS |

This stack is an accepted initial direction, not an installed implementation.

## Architecture style

Begin with a modular monolith: one deployable application whose internal domains have explicit boundaries. A **modular monolith** keeps deployment simple while preventing business logic from becoming one tangled module. Split services only after reliability, workload, language, or scaling evidence identifies a real boundary.

## Growth Orchestrator and specialist modules

One main Growth Orchestrator coordinates:

- Product Analyst;
- Researcher;
- Strategist;
- Creative Director;
- Content and Video Generators;
- Paid Media Controller;
- Organic Distribution Controller;
- Measurement Analyst;
- Causal Critic;
- Memory Curator;
- Compliance and Budget Governor.

Specialists propose or analyze through typed contracts. Only approved execution services may mutate external campaigns or publish content.

## Typed contracts

A **type** defines the allowed shape and meaning of data. All module boundaries require versioned JSON contracts validated by Zod or an equivalent schema so missing evidence, invalid states, or ambiguous fields fail visibly.

Every request should include:

- schema version;
- tenant and business identifiers;
- objective and context version;
- authorized source references;
- privacy classification;
- budget and approval constraints;
- correlation or trace identifier.

Every response should include:

- status and output type;
- facts, hypotheses, and unknowns kept separate;
- evidence references;
- confidence and limitations;
- proposed actions and expected effects;
- required approvals;
- model, prompt, policy, and schema versions.

Free-form prose may accompany a contract for humans but may not replace operational fields.

## Tenant isolation

Every tenant-owned row carries `tenant_id`. **Row-level security (RLS)** is a database rule that restricts which rows a signed-in user or service can read or change. RLS must be enabled and tested for direct queries, background jobs, vectors, files, caches, logs, exports, and service-role paths.

Cross-account aggregation runs through a separate approved pipeline that checks opt-in, privacy classification, anonymization, minimum sample thresholds, and allowed purpose. Application code alone is not a sufficient tenant boundary.

## Operational data flow

```text
first-party or authorized integration event
→ authenticated ingestion
→ schema validation and idempotency check
→ immutable raw event
→ canonical event mapping
→ experiment and campaign attribution
→ derived funnel and economic metrics
→ causal analysis
→ lesson candidate
```

An **idempotency key** lets a repeated request be recognized so the same event is not counted twice. Raw records stay available for reconciliation and replay.

## Background workflows

Inngest may initially coordinate imports, renders, delayed conversion checks, experiment monitoring, and memory reviews. Each workflow needs an idempotency key, retry policy, timeout, tenant scope, status, audit trail, and compensating or rollback action where side effects occur.

Temporal should be considered only if workflow duration, branching, reliability, or replay requirements outgrow the simpler system. This is a decision gate, not a scheduled migration.

## AI-provider abstraction

Model requests go through one internal gateway that records provider, model, prompt version, policy version, token or media cost, latency, structured output validity, and evaluation context. Business logic must depend on capabilities and contracts rather than provider-specific response text.

No model output becomes a verified fact or global lesson without the corresponding evidence process.

## Observability and audit

Trace each consequential result from user objective through retrieval, decision, approval, execution, raw events, analysis, and memory update. Monitor:

- contract failures;
- cross-tenant access attempts;
- source freshness;
- event reconciliation gaps;
- workflow retries and duplicates;
- integration drift;
- spend and guardrail breaches;
- model cost, latency, and evaluation regressions;
- rollback success.

## Initial deployment boundaries

The first implementation may contain web UI, API or server actions, domain modules, job handlers, and database access in one repository and deployment family. Python statistical services are introduced only for analyses that are clearer or better supported there. Video rendering may run separately because its compute profile differs, while still using canonical job and result contracts.

## Security baseline

- OAuth tokens and credentials are encrypted and never stored in Markdown or logs.
- Least-privilege service roles are separated by task.
- External mutations require approval checks at execution time, not only planning time.
- Webhooks are signed, replay-protected, and reconciled.
- Uploads and generated assets are tenant-scoped and rights-tagged.
- Destructive actions need explicit authorization and recoverable behavior where practical.

