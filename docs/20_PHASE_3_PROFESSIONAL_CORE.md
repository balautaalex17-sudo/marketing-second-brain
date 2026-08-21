# Phase 3 Professional Marketing Core

## Status

`Marketing Core v0.1 Candidate` is a frozen, offline, structurally validated source-control review bundle. It is **not** substantive professional marketing knowledge, an authorized database import, or released knowledge.

The bundle is deliberately general. It records source metadata, original paraphrased notes, atomic candidate claims, evidence links, qualifications, and review work. It does not contain customer data, source transcripts, paid content, marketing guarantees, or invented outcomes.

## Candidate inventory

| Item | Count | Meaning |
| --- | ---: | --- |
| Registered sources | 63 | Publicly accessible primary, official, publisher, or authorized metadata pages. |
| Source-supported claims | 63 | Narrow source-description claims with `SUPPORTS` evidence and exact source/version locators. |
| Model-derived hypotheses | 63 | Procedures inferred from title/heading context only. They are `UNVERIFIED`, have context rather than support evidence, and are not operational advice. |
| Evidence links | 126 | All have exact source/version locators. This does not turn the 63 context-only links into procedure support. |
| Relationships | 22 | Candidate `QUALIFIES` rows with `UNSOURCED_MODEL_DERIVED` provenance; sourced qualifications: 0. |
| Playbooks / anti-playbooks | 10 / 10 | `UNVERIFIED` model-derived candidate procedures with explicit stop conditions. |
| Cases | 10 | Incomplete public case records, not transferable effectiveness proof. |
| Held-out scenarios | 50 | License-exam scenarios for future evaluation. |
| Retrieval tests | 10 | Offline bundle checks only; live Context Builder execution is not run. |

The frozen manifest is [core_release.json](../data/marketing-core-v0.1/core_release.json). Run `npm run marketing-core:validate` before review or an authorized import.

The workbook checklist distinguishes recorded row counts from semantic provenance. Its formulas cannot prove that a manual edit remains source-supported; the deterministic validator and qualified human review are authoritative.

## What is required before release

1. A qualified expert reviews high-impact and domain-sensitive claims.
2. A rights/legal reviewer confirms any permissions needed beyond reference-only storage.
3. An authorized release owner approves the exact frozen manifest.
4. Generic and structured-core baselines are evaluated on held-out scenarios.
5. An authorized import runs against the database, then live Context Builder retrieval and RLS tests execute.

These gates prevent a well-organized research folder from being mistaken for validated operational advice.

Hosted rights migrations `20260821182816` and `20260821204125` are applied. Parent-run compact transaction-rolled-back safeguards passed 8/8, then the complete 10-assertion Phase 3 pgTAP assertion body ran through a temporary result-capture wrapper in one rollback-only transaction: 10 `ok`, 0 `not ok`, and no failures. Post-apply checks confirmed all eight permission columns are granted to `authenticated`, the trigger function is not client-callable, and the corpus has 0 rows. Post-DDL advisors found 0 Phase-3-specific security/performance findings; 10 pre-existing security warnings remain. Local Docker parity remains pending. This validates rights controls, not the corpus: import and Context Builder retrieval remain unexecuted. High-impact claims all have a queued challenge record, but no traceable counterevidence, null-result, replication, boundary, vendor-bias, or survivorship search has completed.

## Lane coverage

The bundle covers platform implementation and measurement most deeply. Lanes B through F were expanded with small, conservative public records: three publisher research landing pages in B, one HubSpot case-metadata page in C, one HubSpot Academy curriculum page in D, one authorized How Brands Grow framework page in E, and one TikTok Creative Center page in F. Their thin coverage remains an open gap, not a claim of broad support.

Lane J records first-party data requirements only. It is `DATA_REQUIRED`; no customer, campaign, economic, or performance data was invented.
