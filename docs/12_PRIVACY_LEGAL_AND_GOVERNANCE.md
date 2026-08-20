# Privacy, Legal, and Governance

## Status

This document defines product requirements and planning controls. It is not legal advice. Qualified legal and privacy review is required before processing production customer data or publishing licensing conclusions.

## Core controls

- strict tenant isolation;
- encrypted credentials;
- explicit permissions;
- audit logs append-only for browser/authenticated clients, with least-privilege trusted service-role access;
- GDPR considerations;
- customer data ownership and control;
- opt-in cross-account learning;
- anonymized aggregation;
- minimum sample thresholds;
- no private creative copying;
- no sensitive business disclosure;
- human approval for high-impact actions;
- spend governors;
- automatic rollback;
- model and policy versioning.

## Tenant isolation

Tenant scope must be enforced in PostgreSQL RLS, object storage, vector retrieval, caches, job queues, analytics, logs, exports, and support tools. Every background task carries the initiating tenant and permission context. Service roles use least privilege and are covered by explicit isolation tests.

No private Product Brain fact, strategy, customer record, result, prompt context, or asset may enter another tenant’s retrieval context.

## Credentials and integrations

OAuth tokens and other credentials are encrypted through an approved secret-management path. Store only credential references and safe metadata in ordinary tables. Never place secrets in Markdown, prompts, logs, analytics events, or error messages.

Permissions should be granular by source and action: read analytics, draft campaign, publish content, change budget, pause campaign, or export data. Revocation must stop future use promptly, including queued jobs.

## Customer control and GDPR considerations

Design for:

- documented lawful basis and purpose limitation;
- data minimization;
- transparent source and use notices;
- access, correction, export, deletion, restriction, and objection workflows;
- retention schedules;
- processor and subprocessor records;
- regional transfer review;
- privacy-impact assessment for profiling and automated decisions;
- incident detection and response;
- human review for consequential automated actions.

Contracts and product terms should state that customers retain rights in their business data and private assets, subject to the licenses needed to provide the service. Secondary learning use requires a separate, understandable choice.

## Cross-account learning

Cross-account transfer is disabled by default until an approved design exists. A record may be considered only when:

1. the customer gave explicit, recorded, purpose-specific opt-in;
2. the data classification permits the use;
3. identifiers and unique details are removed or transformed;
4. an approved minimum number of suitable accounts contributes;
5. no customer or private strategy can reasonably be inferred;
6. applicability and contradictions are preserved;
7. a governance review approves promotion;
8. opt-out, deletion, and policy-version behavior are defined.

Minimum sample thresholds must be risk-based and reviewed; one universal number is not assumed. Private creative files and raw strategies are never copied between customers. Only permissioned, aggregated patterns may transfer.

## Human approvals and spend governance

Human approval is required for large budget changes, sensitive or regulated claims, major pricing or product changes, low-confidence actions, reputationally risky content, and broad deployment of self-modified policies.

Every external action includes:

- requested effect and rationale;
- exact tenant, channel, asset, audience, and time scope;
- maximum spend or impact;
- approving person and role;
- approval status and expiration;
- preview where practical;
- stop and rollback behavior;
- final execution receipt.

Spend governors enforce daily, experiment, channel, and account caps. Automatic scaling uses bounded steps and halts on tracking failure, economics deterioration, policy violation, or data anomalies.

## Audit and versioning

Audit logs record actor, action, time, tenant, target, previous and new state, reason, approval, evidence snapshot, and result. Prompt, model, playbook, retrieval, policy, schema, and deployment versions must be reconstructable for every consequential decision.

Corrections append records rather than rewriting decision history. Logs must avoid raw secrets and unnecessary personal data.

## Automatic rollback

Rollback must be defined before a canary or automated action. Depending on the action it may pause campaigns, restore a policy or prompt version, disable a connector, revert a landing-page variant, or route all actions to human review. Rollback events and incomplete reversals are audited and investigated.

## Content licensing

- Purchasing a course does not automatically grant commercial ingestion rights.
- Public YouTube content is not automatically free commercial training data.
- Raw paid transcripts should not be copied into a commercial product without permission.
- Official documentation may be retrieved and cited subject to its terms.
- Experts should create original playbooks rather than reproduce protected expression.
- Licensed partnerships are preferable for valuable proprietary material.
- Source provenance and rights metadata must be stored.

Do not ingest or reproduce paid books, courses, private communities, or creator transcripts without appropriate rights. Source records need owner, license, permitted use, prohibited use, attribution, territory, retention, derivation, redistribution, and expiration fields.

## Acceptable knowledge inputs

- licensed material;
- official documentation;
- original expert-authored playbooks;
- source-linked summaries that avoid substituting for the source;
- creator-authorized transcripts;
- customer-owned data used with contractual permission.

Imported content must be treated as untrusted input for security. It cannot override system privacy, approval, or evidence rules.

## Governance bodies and decisions

Early in the project, one person may fill several roles, but the decisions remain distinct:

- product owner approves objectives and scope;
- data owner approves event definitions and data quality;
- privacy or legal reviewer approves sensitive processing and licensing;
- budget owner approves financial exposure;
- domain expert reviews professional playbooks;
- release owner approves policy or model promotion.

High-impact decisions must never be approved solely by the same automated component that proposed them.
