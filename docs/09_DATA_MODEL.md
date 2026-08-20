# Data Model

## Principles

PostgreSQL is the authoritative operational store. Every tenant-owned entity carries `tenant_id`, timestamps, version or revision information, and appropriate audit metadata. Raw evidence and immutable event history remain available for replay; derived views and lessons never replace their inputs.

## Knowledge

```text
sources
source_versions
source_licenses
claims
claim_evidence
claim_contradictions
playbooks
playbook_steps
industry_packs
platform_rules
knowledge_reviews
```

| Entity | Responsibility |
| --- | --- |
| `sources`, `source_versions` | Identity, author, publication, retrieval, content hash, and version history. |
| `source_licenses` | Rights, permitted purposes, attribution, territory, restrictions, and expiration. |
| `claims` | Atomic fact, opinion, method, or hypothesis with state, context, and review date. |
| `claim_evidence` | Many-to-many support or challenge links with quality and quoted-location metadata. |
| `claim_contradictions` | Explicit conflict type, scope, operational resolution, and review owner. |
| `playbooks`, `playbook_steps` | Versioned procedural knowledge with inputs, actions, metrics, and limits. |
| `industry_packs` | Reviewed category-specific context and applicability. |
| `platform_rules` | Time-sensitive policies and operational constraints. |
| `knowledge_reviews` | Expert or governance review result, rubric, version, and next review. |

## Business

```text
tenants
users
businesses
products
business_facts
business_hypotheses
goals
audiences
competitors
offers
brand_profiles
funnels
event_definitions
integrations
assets
```

| Entity | Responsibility |
| --- | --- |
| `tenants`, `users` | Ownership, membership, roles, consent, and authorization boundary. |
| `businesses`, `products` | Versioned identity, model, market, pricing, and product relationships. |
| `business_facts` | Verified or user-confirmed statements with provenance and review dates. |
| `business_hypotheses` | Falsifiable inferences, confidence, verification plans, and status. |
| `goals` | Outcome, metric, time horizon, constraints, and priority. |
| `audiences`, `competitors`, `offers` | Structured market choices with evidence and temporal scope. |
| `brand_profiles` | Voice, visual system, claim constraints, prohibited topics, and approvals. |
| `funnels`, `event_definitions` | Funnel versions and canonical activation, retention, revenue, and guardrail events. |
| `integrations` | Provider, scopes, health, sync state, and encrypted credential reference. |
| `assets` | Tenant-scoped files, versions, origin, rights, and derived-asset relationships. |

## Experiments

```text
hypotheses
experiments
experiment_variants
creative_variants
campaigns
campaign_costs
observations
outcomes
attribution_records
lessons
lesson_evidence
lesson_applicability
```

| Entity | Responsibility |
| --- | --- |
| `hypotheses` | Predicted mechanism, effect, rationale, confidence, and disconfirmation. |
| `experiments` | Pre-registration, population, metric, budget, schedule, approvals, and state. |
| `experiment_variants` | Control and treatments with exact changed variables and allocation. |
| `creative_variants` | Structured creative features, assets, prompts, models, renders, and costs. |
| `campaigns`, `campaign_costs` | Channel identifiers, delivery state, spend, fees, credits, and reconciliation. |
| `observations` | Append-only descriptions of measured events or operational occurrences. |
| `outcomes` | Versioned metric results by cohort, window, and event-definition version. |
| `attribution_records` | Method, touchpoints, confidence, caveats, and reconciliation status. |
| `lessons` | Contextual candidate or promoted patterns with state and expiration. |
| `lesson_evidence` | Supporting and contradicting experiments, outcomes, and sources. |
| `lesson_applicability` | Product, industry, market, channel, audience, and condition boundaries. |

## System improvement

```text
policies
policy_versions
prompt_versions
model_versions
evaluations
evaluation_results
system_change_proposals
deployments
audit_logs
approvals
```

| Entity | Responsibility |
| --- | --- |
| `policies`, `policy_versions` | Decision, budget, retrieval, privacy, and promotion rules with rollback lineage. |
| `prompt_versions`, `model_versions` | Exact generation configuration and lifecycle status. |
| `evaluations`, `evaluation_results` | Versioned cases, rubrics, runs, scores, failures, and comparisons. |
| `system_change_proposals` | Expected benefit, risk, evidence, owner, tests, canary, and rollback criteria. |
| `deployments` | Environment, component versions, canary scope, status, and rollback target. |
| `audit_logs` | Append-only actor, action, target, reason, previous state, and result. |
| `approvals` | Requested action, approver, scope, limits, status, expiration, and evidence snapshot. |

## Cross-cutting fields

Where applicable, entities include:

```text
id
tenant_id
schema_version
status or knowledge_state
source_id and source_version_id
privacy_classification
confidence
applicability
valid_from and valid_to
review_due_at
created_at and created_by
updated_at and updated_by
supersedes_id
```

Confidence must include a rubric or basis. A numeric value without supporting meaning is not sufficient.

## Immutability and correction

Raw events, pre-registrations after launch, approvals, campaign delivery receipts, and audit records are append-only. Corrections create a compensating record or new version referencing the original. Mutable convenience views may show the latest accepted state, but historical decisions must remain replayable with the information available at that time.

## Identity and deduplication

External events store provider identifiers, idempotency keys, ingestion time, occurrence time, payload version, source integration, and content hash where suitable. Reconciliation distinguishes true duplicates, provider corrections, and late-arriving outcomes.

## Relationships that must remain queryable

- source → claim → playbook → decision;
- business version → goal → bottleneck hypothesis;
- decision → approval → experiment → variant → campaign;
- creative variables → delivery → cost → customer outcomes;
- outcome → attribution → causal review → lesson;
- lesson → policy version → later decision → evaluation;
- global pattern → consent and aggregation proof → permitted consumers.

These paths form the experience graph while PostgreSQL records remain authoritative.

