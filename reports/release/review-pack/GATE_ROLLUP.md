# Human Gate Roll-Up

## Current disposition

All requested human gates are open and unsigned. The current overall disposition is
`HOLD_NO_PRODUCTION_RELEASE`. Source candidates may remain available for controlled review, but no
candidate is labeled production-ready.

## Which gate blocks which use

| Gate or evidence                                      | Current state            | Candidate or system                                    | Blocked release or use                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------- | ------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Evidence-pin reconciliation                           | `OPEN`                   | Product Brain Candidate.6 and Measurement M1           | Freezing the exact production release identity until Product Brain hash naming is reconciled and the release owner decides whether M1 needs a standalone manifest.                                                                                                                        |
| `MC03-HR-002` platform mechanics                      | `OPEN_UNSIGNED`          | Marketing Core v0.3                                    | Production reliance on the six platform-mechanics sample records, affected platform procedures, scaling guidance, and full Marketing Core release.                                                                                                                                        |
| `MC03-HR-001` marketing science                       | `OPEN_UNSIGNED`          | Marketing Core v0.3 and Lane B                         | Production reliance on sampled causal language, science-derived priors, cross-lane frameworks, and full Marketing Core release.                                                                                                                                                           |
| `MC03-HR-003` CRO/customer research                   | `OPEN_OUTSIDE_THIS_PACK` | Marketing Core v0.3                                    | Production use of CRO, research, pricing, onboarding, retention, and affected diagnostics; full candidate release.                                                                                                                                                                        |
| `MC03-HR-004` experienced operator                    | `OPEN_OUTSIDE_THIS_PACK` | Marketing Core v0.3                                    | Production use of sampled procedures, economics, stop rules, and full candidate release.                                                                                                                                                                                                  |
| `MC03-HR-005` creative strategist                     | `OPEN_OUTSIDE_THIS_PACK` | Marketing Core v0.3                                    | Production use of sampled creative prevalence signals and hypotheses; full candidate release.                                                                                                                                                                                             |
| `MC03-HR-006` rights/legal                            | `OPEN_UNSIGNED`          | All eight Marketing Core lanes                         | Any use not affirmatively within the reviewed reference-only boundary, including production import or end-user retrieval where legal scope is unresolved. Full text, excerpts, media, embeddings, fine-tuning, redistribution, and inferred commercial source-material use remain denied. |
| Product Brain privacy                                 | `OPEN_UNSIGNED`          | Product Brain Candidate.6                              | Processing production customer data, production profiling, secondary use, cross-account learning, and public Product Brain release.                                                                                                                                                       |
| Measurement data-owner definitions                    | `OPEN_UNSIGNED`          | Measurement M0/M1                                      | Production metric meaning and `FUNNEL_ANALYSIS`, `ACTIVATION_ANALYSIS`, `RETENTION_ANALYSIS`, `REVENUE_ANALYSIS`, `CONTRIBUTION_MARGIN_ANALYSIS`, `UNIT_ECONOMICS`, `ATTRIBUTION_REPORTING`, `EXPERIMENT_ANALYSIS`, `GROWTH_DIAGNOSIS`, and `PERIOD_COMPARISON` for the first business.   |
| Generic/model/live retrieval evaluation               | `NOT_EXECUTED`           | Marketing Core v0.3/v0.3.1                             | Claims of answer quality, retrieval quality, citation correctness, model advantage, Professional Brain superiority, and production knowledge release.                                                                                                                                     |
| Authorized import plus Context Builder/RLS evaluation | `NOT_EXECUTED`           | Marketing Core v0.3/v0.3.1                             | Production import, tenant-safe live retrieval, shadow mode, canary, and broad knowledge release.                                                                                                                                                                                          |
| Corrected GitHub jobs and branch protection           | `PENDING`                | Product Brain Candidate.6 and Measurement M1           | Production deployment through the governed repository path.                                                                                                                                                                                                                               |
| Supabase advisor disposition                          | `PENDING`                | Product Brain Candidate.6 and Measurement M1           | Production database deployment until accountable security and performance decisions exist.                                                                                                                                                                                                |
| Live provider and customer evidence                   | `ABSENT`                 | Measurement, Bridge, Diagnostician, Ledger, connectors | Provider reliability claims, diagnosis quality, experiment-led learning, customer-outcome claims, and consequential automation.                                                                                                                                                           |
| `MC03-HR-007` release owner                           | `OPEN_UNSIGNED`          | Exact selected release scope                           | Any nonproduction import, production import, production customer processing, M1 production deployment, model/policy promotion, or consequential action not separately signed.                                                                                                             |

## Approval separation

An approval clears only its named row and exact evidence identity. Specifically:

- domain review does not grant source rights;
- rights review does not validate a scientific claim;
- privacy review does not approve a metric definition;
- data-owner approval does not deploy M1;
- technical test evidence does not approve production processing;
- release-owner approval cannot cure a missing prerequisite without explicitly rejecting or
  accepting that risk within authorized governance;
- production import does not prove live retrieval quality or business impact;
- first-party observations do not become causal or global lessons without the required evidence.

## Safe current uses

The repository evidence supports source-control retention, deterministic validation, and human
review of the frozen candidates. Any nonproduction import or live evaluation still requires an
explicit release-owner scope decision plus the rights, privacy, tenant, and rollback conditions that
apply to that environment.
