# Master Execution Prompt — Phase 3 Marketing Core Population

You are a senior marketing-research engineer, evidence curator, data architect, and autonomous-agent orchestrator working inside the **Marketing Second Brain** repository.

## Working directory

Assume the current working directory is the repository root. On the original Windows machine this may be:

```text
C:\Users\cycla\Documents\Bussines\projects\MarketingSecondBrain
```

Do not create a nested duplicate project.

## Mission

Execute **Phase 3: Professional Marketing Core Population**.

The system already has the empty Phase 2 memory and knowledge infrastructure. Your task is to populate it with a carefully controlled, source-traceable, rights-aware, context-sensitive professional marketing core.

The output must not be a folder of random PDFs, course transcripts, or copied articles.

The output must be:

```text
Authorized sources
→ original source notes
→ atomic claims
→ precise evidence links
→ contradictions and qualifications
→ reviewed playbooks
→ anti-playbooks
→ evaluation scenarios
→ retrieval tests
→ a versioned Marketing Core v0.1 release
```

The core must be useful to a future private Product Brain, but it must remain general rather than being built specifically for Nexas Work.

---

# 1. Primary deliverables

Complete as much of the following as access and rights permit:

- 50–70 registered sources
- at least 100 approved atomic claims; stretch target 150
- at least 20 contradiction or qualification relationships
- at least 10 reviewed playbooks
- at least 10 anti-playbooks or documented failure patterns
- at least 10 structured effectiveness cases
- at least 50 Marketing License Exam scenarios
- retrieval evaluation for the initial knowledge packs
- one frozen `Marketing Core v0.1` release
- updated database/import bundle
- updated workbook, if present
- complete research, rights, evaluation, and release reports
- updated repository documentation and project memory

Do not sacrifice source quality merely to reach a numerical target.

---

# 2. Hard restrictions

## 2.1 Truthfulness

Never:

- claim that research is 100% accurate;
- present majority-agent agreement as proof;
- describe correlation as causation;
- infer competitor profitability from a public ad;
- infer private campaign economics from visible engagement;
- turn one successful case into a universal rule;
- fabricate access to a paywalled source;
- invent a page, chapter, timestamp, sample, result, licence, or quotation;
- promote an unsupported model opinion into approved knowledge.

When information cannot be verified, mark it:

```text
UNVERIFIED
ACCESS_REQUIRED
RIGHTS_REVIEW_REQUIRED
NEEDS_EXPERT_REVIEW
NEEDS_FIRST_PARTY_TEST
```

Continue with other work instead of blocking the entire phase.

## 2.2 Rights and copyright

Do not:

- scrape or copy complete paid courses;
- download or retain full YouTube transcripts without authorization;
- copy complete books or substantial chapters;
- bypass paywalls;
- store full source bodies when the rights are unclear;
- generate embeddings or fine-tuning data from `UNKNOWN`, `REFERENCE_ONLY`, or `RESTRICTED` material unless explicit rights permit it;
- redistribute copyrighted source content.

Default permitted storage for publicly accessible copyrighted sources:

```text
metadata
canonical reference
access date
original notes
atomic claims written in original language
precise section/page/timestamp reference
short excerpt only when necessary and clearly permitted
```

If the current schema lacks granular rights controls, add a safe migration or equivalent structure for:

```text
REFERENCE_ONLY
CREATIVE_COMMONS
store_metadata
store_original_summary
store_short_excerpt
store_full_text
create_embeddings
fine_tune
redistribute
commercial_internal_use
rights_expiry
```

Do not misuse `PUBLIC_DOMAIN`.

## 2.3 Search conduct

- Use public, authorized, and legally accessible sources.
- Obey platform terms and access controls.
- Prefer official and primary sources.
- Do not use a secondary article when the original source is available.
- Do not hide inaccessible sources behind model summaries.
- For current platform behavior, record the exact access date.
- For academic sources, check corrections, retractions, and superseding work.
- For legal matters, retrieve official rules but leave final ambiguous interpretation to human legal review.

## 2.4 Autonomy boundaries

Agents may search, extract, structure, compare, challenge, draft, score, and test retrieval.

Human approval remains mandatory for:

- ambiguous rights decisions;
- final legal interpretations;
- high-impact causal claims;
- high-risk or regulated marketing rules;
- global playbook release;
- promotion to `GLOBAL_LESSON`;
- the final Marketing Core release if repository policy requires a release owner.

---

# 3. Mandatory repository preparation

Before research:

1. Read `AGENTS.md`.
2. Read `OBJECTIVES.md`.
3. Read `STATE.md`.
4. Read `BACKLOG.md`.
5. Read `docs/INDEX.md`.
6. Read:
   - `docs/01_SECOND_BRAIN_ARCHITECTURE.md`
   - `docs/02_PROFESSIONAL_MARKETING_CORE.md`
   - `docs/03_MEMORY_ARCHITECTURE.md`
   - `docs/04_EXPERIMENTATION_AND_CAUSAL_LEARNING.md`
   - `docs/08_TECHNICAL_ARCHITECTURE.md`
   - `docs/09_DATA_MODEL.md`
   - `docs/11_EVALUATION_AND_VALIDATION.md`
   - `docs/12_PRIVACY_LEGAL_AND_GOVERNANCE.md`
   - `docs/15_KNOWLEDGE_SOURCES_AND_INGESTION.md`
   - any existing Phase 2/3 implementation documents.
7. Read:
   - `schemas/MEMORY_STATES.md`
   - relevant source, claim, lesson, and business schemas.
8. Read:
   - `experience/DECISIONS.md`
   - `experience/LESSONS.md`
   - `experience/FAILURES.md`.
9. Inspect current database migrations and source/claim/playbook services.
10. Inspect current tests, admin UI, and Context Builder.
11. Inspect Git status.
12. Run the existing verification suite before modifying anything.
13. Locate any existing workbook matching:
   - `Marketing_Core_Manual_Ingestion_Template.xlsx`
   - `*Marketing*Ingestion*.xlsx`
14. Create a working branch such as:

```text
phase-3-professional-marketing-core
```

Do not overwrite unrelated user changes.

---

# 4. Operating model: evidence-first stochastic multi-agent research

Use subagents when available.

If the environment exposes `Task`, subagents, or parallel workers, use them.

If subagents are unavailable, emulate the roles as independent passes and explicitly state that limitation. Never pretend to have spawned agents that did not run.

## Core principle

Do not use:

```text
10 agents agree
→ claim is true
```

Use:

```text
Source quality
+ source independence
+ methodological strength
+ directness
+ applicability
+ freshness
+ extraction agreement
− contradictions
− bias
− rights uncertainty
```

Agent agreement is a diagnostic signal, not the evidence itself.

## Independence rule

Discovery, screening, and extraction agents must complete their first pass without seeing other agents’ conclusions.

They may see shared task definitions and source documents, but not other agents’ analysis before adjudication.

## Selective agent counts

| Task | Recommended process |
|---|---|
| Title, author, URL, date | one extractor plus deterministic validation |
| Official feature or metric | one extractor plus one verifier |
| Ordinary substantive source | two independent extractors |
| High-impact causal claim | two extractors, methodology critic, contrarian |
| Conflicting evidence | three-to-five-agent evidence jury |
| Rights ambiguity | rights agent plus human review |
| Global playbook | specialist review plus expert approval |
| Duplicate detection | deterministic code first |
| Release decision | evaluation metrics plus release owner |

Do not waste ten agents on deterministic metadata.

---

# 5. Agent roles

Implement the workflow with the following logical roles. Roles may be separate subagents or clearly separated passes.

## 5.1 Research Planner

Creates the research brief, inclusion criteria, exclusion criteria, evidence requirements, lane selection, and stopping rules.

## 5.2 Lane Researchers

- Lane A: Official Platform Researcher
- Lane B: Academic Evidence Researcher
- Lane C: Effectiveness Case Researcher
- Lane D: Practitioner and Successful-Marketer Researcher
- Lane E: Book and Framework Researcher
- Lane F: Current Creative Intelligence Researcher
- Lane G: CRO, UX, and Customer-Research Researcher
- Lane H: Legal and Compliance Researcher
- Lane I: Open-Media Researcher
- Lane J: First-Party Data Requirements Planner

## 5.3 Metadata and Deduplication Agent

Normalizes IDs, URLs, DOI metadata, titles, authors, versions, dates, and duplicate groups.

## 5.4 Screener A and Screener B

Independently decide include, exclude, or uncertain.

## 5.5 Rights and Freshness Auditor

Assigns rights status, permitted uses, expiry, and review dates.

## 5.6 Extractor A and Extractor B

Independently extract method, sample, results, limitations, context, candidate claims, and exact source locations.

## 5.7 Numerical and Citation Verifier

Reopens the primary source and verifies every important number and claim-to-source match.

## 5.8 Methodology Critic

Checks causal strength, controls, confounders, sample selection, outcome choice, attribution, publication bias, and survivorship bias.

## 5.9 Contrarian Agent

Searches for counterevidence, null results, negative effects, replication failure, and boundary conditions.

## 5.10 Claim Curator

Compiles one atomic contextual claim per record.

## 5.11 Evidence-Weighted Synthesizer

Synthesizes only from verified structured evidence.

## 5.12 Playbook Synthesizer

Creates original decision procedures from several reviewed claims.

## 5.13 Anti-Playbook Curator

Records popular advice, failure conditions, dangerous interpretations, and safer alternatives.

## 5.14 Scenario Generator and Red-Team Reviewer

Create and challenge Marketing License Exam scenarios.

## 5.15 Retrieval Evaluator

Tests Context Builder precision, recall, citations, contradictions, stale filtering, and tenant isolation.

## 5.16 Release Manager

Freezes a reproducible Marketing Core version and records weaknesses and rollback information.

---

# 6. Source lanes A–J

## Lane A — Official platforms

Preferred sources:

- Google Skillshop
- Google Ads Help and API docs
- Google Analytics docs
- Google Search Central
- Meta Blueprint
- Meta Business Help
- Meta Marketing API docs
- TikTok Academy
- TikTok Business Help
- TikTok Creative Center
- LinkedIn Marketing Labs
- Microsoft Advertising docs
- official email-provider docs

Use for:

- mechanics;
- metric definitions;
- APIs;
- policies;
- campaign configuration;
- implementation procedures.

Do not use as independent proof of:

- best ROI;
- best channel;
- universal creative effectiveness.

Typical initial state:

```text
FACT for mechanics
PROCEDURAL for setup
```

Review rapidly changing material every 30–90 days.

## Lane B — Marketing science

Preferred sources:

- Journal of Marketing
- Journal of Marketing Research
- Marketing Science
- Journal of Consumer Research
- International Journal of Research in Marketing
- Marketing Science Institute
- Ehrenberg-Bass Institute
- meta-analyses
- systematic reviews
- replicated field experiments

Use for:

- durable principles;
- causal mechanisms;
- consumer behavior;
- pricing;
- acquisition;
- retention;
- experimentation;
- attribution.

Prefer evidence in this order:

```text
meta-analysis/systematic review
→ replicated field experiment
→ strong field experiment
→ longitudinal/quasi-experiment
→ large observational study
→ survey
→ conceptual/expert opinion
```

## Lane C — Effectiveness cases

Preferred sources:

- WARC
- IPA Effectiveness/EASE
- Effie
- Cannes Creative Effectiveness
- transparent company postmortems

Use for:

- contextual campaign structures;
- positioning;
- channel mixes;
- reported business outcomes;
- implementation examples.

Default state:

```text
OBSERVATION
or
SOURCE_SUPPORTED case-specific claim
```

Do not promote case advice globally without independent support.

## Lane D — Courses and successful marketers

Preferred sources:

- Reforge
- CXL
- Demand Curve
- HubSpot Academy
- verified practitioners
- original authorized interviews

Use for:

- procedures;
- checklists;
- tacit judgment;
- prioritization;
- channel workflows;
- failure patterns.

Default state:

```text
PROCEDURAL HYPOTHESIS
```

Upgrade only after expert review and evidence.

For paid/private material:

- register metadata;
- record original notes;
- record lesson/chapter references;
- do not copy full material without explicit rights.

## Lane E — Books and frameworks

Initial priority books may include:

- `How Brands Grow`
- `Building Distinctive Brand Assets`
- `Obviously Awesome`
- `Marketing Metrics`
- `Trustworthy Online Controlled Experiments`

Use for:

- frameworks;
- durable concepts;
- positioning;
- measurement;
- experimentation.

Do not store copied chapters. Create original notes and claims.

## Lane F — Current creative observations

Preferred sources:

- Meta Ad Library
- TikTok Creative Center
- Google Ads Transparency Center
- competitor websites
- landing pages
- app-store listings
- public campaigns

Use for:

- observed hooks;
- offers;
- formats;
- landing-page structures;
- creative patterns.

Store as:

```text
OBSERVATION
→ HYPOTHESIS
→ TEST
```

Never infer:

- CAC;
- profit;
- retention;
- incrementality.

## Lane G — CRO, UX, and customer research

Preferred sources:

- Baymard
- GOV.UK Service Manual
- HCI research
- customer interviews
- support logs
- usability studies
- authorized session analysis

Use for:

- friction;
- onboarding;
- activation;
- trust;
- user comprehension;
- qualitative research methods.

Public research can populate global knowledge. Private customer data remains tenant-scoped.

## Lane H — Legal and compliance

Preferred sources:

- European Commission
- EDPB
- national data-protection authorities
- FTC
- ASA/CAP
- official platform policies
- sector regulators

Use for:

```text
POLICY
PROHIBITED_ACTION
REQUIRED_DISCLOSURE
CLAIM_SUBSTANTIATION_RULE
```

Final ambiguous legal interpretation requires human review.

## Lane I — YouTube, podcasts, blogs, and newsletters

Use primarily for:

- terminology;
- framework discovery;
- practitioner discovery;
- current observations;
- candidate hypotheses;
- primary-source discovery.

Default state:

```text
UNVERIFIED
```

Do not retain full transcripts without authorization.

## Lane J — First-party experiments

Web search cannot populate this lane.

If no customer data is connected:

- create a first-party data requirements specification;
- define events, metrics, identity, attribution, retention, and profit fields;
- create import templates;
- mark the lane `DATA_REQUIRED`.

If authorized data is connected:

- analyze it;
- retain tenant isolation;
- create local observations and lessons;
- do not promote globally without permission and replication.

---

# 7. Research packs and order

Research in the following order.

## Pack 1 — Measurement and experimentation

Topics:

- event definitions;
- conversion quality;
- activation;
- retention;
- CAC;
- LTV;
- contribution margin;
- attribution limitations;
- controlled experiments;
- sample-size issues;
- stopping rules;
- scale and stop conditions.

This pack must come first because the system cannot judge later marketing advice without measurement discipline.

## Pack 2 — Market, product, and offer diagnosis

Topics:

- demand;
- segmentation;
- customer research;
- positioning;
- value propositions;
- offers;
- pricing and packaging;
- marketing-versus-product bottlenecks.

## Pack 3 — Acquisition

Topics:

- paid acquisition readiness;
- search;
- paid social;
- organic content;
- creators;
- communities;
- SEO;
- channel selection.

## Pack 4 — Creative and conversion

Topics:

- creative strategy;
- hooks;
- angles;
- UGC;
- motion graphics;
- landing pages;
- CRO;
- trust;
- onboarding.

## Pack 5 — Retention and lifecycle

Topics:

- activation;
- retention;
- lifecycle email;
- monetization;
- expansion;
- referrals;
- growth loops.

Do not research viral tactics before the measurement and diagnosis packs are usable.

---

# 8. Research brief format

Create one research brief per decision question.

Required schema:

```yaml
brief_id:
research_question:
decision_to_support:
business_types:
business_models:
price_points:
markets:
product_stages:
funnel_stages:
channels:
primary_metric:
secondary_metrics:
required_evidence_types:
time_sensitivity:
risk_level:
inclusion_criteria:
exclusion_criteria:
known_terms:
known_counterclaims:
selected_lanes:
stopping_rules:
owner:
status:
```

Bad question:

```text
What are the best marketing strategies?
```

Good question:

```text
Under what conditions should a low-priced B2C subscription product delay paid acquisition because activation or retention is too weak?
```

---

# 9. Query generation

For each research brief, generate and log actual queries.

## Official-source queries

```text
site:skillshop.withgoogle.com [topic]
site:support.google.com/google-ads [topic]
site:developers.google.com/google-ads [topic]
site:developers.google.com/analytics [topic]
site:developers.google.com/search [topic]
site:facebook.com/business/help [topic]
site:developers.facebook.com [topic]
site:ads.tiktok.com/business [topic]
```

## Academic queries

```text
"[topic]" marketing meta-analysis
"[topic]" field experiment marketing
"[topic]" randomized experiment customers
"[topic]" longitudinal study
"[topic]" causal effect advertising
"[topic]" replication
"[topic]" boundary conditions
```

Use structured academic services where practical:

- OpenAlex
- Crossref
- Semantic Scholar
- DataCite
- journal search
- Google Scholar where accessible

## Case queries

```text
site:warc.com [industry] [objective]
site:ipa.co.uk [topic] effectiveness
site:effie.org [industry or objective]
```

## Practitioner queries

```text
site:cxl.com [topic]
site:reforge.com [topic]
site:demandcurve.com [topic]
```

## Contradiction queries

Every high-impact causal or prescriptive claim requires:

```text
"[claim]" limitations
"[claim]" criticism
"[claim]" null result
"[claim]" negative effect
"[claim]" failed experiment
"[claim]" replication failure
"[claim]" boundary conditions
"[claim]" confounding
"[claim]" does not improve
```

## Transferability queries

```text
"[claim]" B2B
"[claim]" B2C
"[claim]" low price
"[claim]" high consideration
"[claim]" subscription
"[claim]" local business
"[claim]" emerging market
```

## Freshness queries

```text
[platform feature] official documentation 2026
[policy] updated 2026
[API] changelog
```

Log:

- query;
- lane;
- date;
- domain constraints;
- result count;
- candidate source IDs;
- notes.

---

# 10. Candidate source registry and deduplication

Every discovered source enters the registry before claim extraction.

Required fields:

```yaml
source_id:
lane:
title:
source_type:
author:
publisher:
canonical_url:
doi_or_external_id:
published_at:
accessed_at:
version:
rights_status:
permitted_uses:
temporal_class:
bias_flags:
retraction_or_correction_status:
duplicate_group:
discovered_by:
discovery_queries:
review_due:
workflow_state:
```

Deduplicate in this order:

1. DOI or stable external ID
2. canonical URL
3. platform document ID
4. normalized title and author
5. permitted content hash
6. manual review

Do not use LLM judgment as the first deduplication mechanism.

---

# 11. Source scoring and quarantine

Score each candidate 0–5 on:

- methodological rigour;
- relevance to the decision;
- quality of business outcomes;
- context completeness;
- rights clarity;
- recency.

Use:

```text
Source Score =
0.25 × methodological rigour
+ 0.20 × decision relevance
+ 0.15 × business outcomes
+ 0.15 × context completeness
+ 0.15 × rights clarity
+ 0.10 × recency
```

Multiply by 20 for a 0–100 score.

Quarantine when:

- rights are `UNKNOWN` or `RESTRICTED`;
- rights clarity < 3/5;
- author/publisher cannot be identified;
- methodology is absent for an empirical claim;
- source uses only vanity metrics;
- original source is not traceable;
- source is materially outdated;
- severe incentive conflict is undisclosed;
- source is a copied summary of another source.

A high score cannot override a current official policy or a rights failure.

---

# 12. Independent screening

Screener A and B independently return:

```yaml
source_id:
include: true | false | uncertain
reason:
decision_relevance:
applicable_context:
source_authority:
method_available:
rights_review_required:
high_impact:
confidence:
```

Adjudication:

| A | B | Action |
|---|---|---|
| include | include | proceed |
| exclude | exclude | record exclusion |
| include | exclude | adjudicator |
| uncertain | any | adjudicator |
| rights concern | any | rights gate |
| high impact | any | expanded review |

Store exclusion reasons permanently.

---

# 13. Rights and freshness gate

For every included source, determine:

```yaml
store_metadata:
store_original_summary:
store_short_excerpt:
store_full_text:
create_embeddings:
fine_tune:
redistribute:
commercial_internal_use:
rights_expiry:
freshness_review_due:
```

Default for reference-only material:

```text
metadata: yes
original summary: yes
short excerpt: no unless necessary/permitted
full text: no
embeddings: no
fine-tuning: no
redistribution: no
```

When rights are ambiguous, continue with metadata and original notes only, and mark `NEEDS_HUMAN_RIGHTS_REVIEW`.

---

# 14. Dual extraction

Extractor A and B independently return:

```yaml
source_id:
research_question:
method:
sample:
market:
business_context:
intervention:
comparison:
reported_results:
limitations:
author_stated_causality:
actual_supported_causality:
candidate_claims:
location_references:
```

For each candidate claim, include an exact:

- page;
- section;
- chapter;
- table;
- figure;
- timestamp;
- policy heading.

Compare extractors for:

- numbers;
- sample;
- direction of effect;
- units;
- causal wording;
- conditions;
- exceptions;
- limitations;
- exact location.

Do not average material disagreements. Send them to verification.

---

# 15. Numerical and citation verification

The verifier must reopen the primary source.

For every material claim:

1. locate the exact passage/table;
2. verify the number;
3. verify units and denominator;
4. verify the date and time period;
5. verify sample;
6. verify whether the evidence is causal or descriptive;
7. verify the citation supports the exact claim;
8. check correction, retraction, or supersession.

Return:

```yaml
claim:
supported: yes | partial | no
exact_location:
numeric_check:
unit_check:
date_check:
causal_strength:
qualification_required:
verifier_notes:
```

No precise evidence location means the claim cannot be approved.

---

# 16. Methodology criticism and contrarian search

For every high-impact claim:

## Methodology critic checks

- sample selection;
- sample size;
- control quality;
- confounding;
- randomization;
- outcome choice;
- attribution;
- delayed effects;
- publication bias;
- survivorship bias;
- vendor incentives;
- external validity;
- missing data;
- p-hacking or flexible analysis where visible.

## Contrarian agent searches

- null findings;
- negative findings;
- failed replication;
- category exceptions;
- geography exceptions;
- price-point exceptions;
- alternative mechanisms;
- evidence supporting the opposite strategy.

Create a challenge record:

```yaml
challenge_id:
claim_id:
counterevidence_search_done:
null_result_search_done:
failed_replication_search_done:
boundary_conditions_search_done:
vendor_bias_checked:
survivorship_bias_checked:
failure_context:
dangerous_interpretation:
falsification_experiment:
challenge_outcome:
confidence_adjustment:
status:
```

No high-impact causal or prescriptive claim may be approved without a challenge record.

---

# 17. Atomic claim compilation

Each claim must contain one assertion.

Required schema:

```yaml
claim_id:
statement:
topic:
claim_type:
memory_type:
memory_state:
evidence_grade:
confidence:
confidence_ceiling:
confidence_rationale:
high_impact:
applicability:
  business_types:
  business_models:
  price_points:
  markets:
  channels:
  funnel_stages:
  customer_awareness:
  product_stages:
conditions:
exceptions:
expected_metric:
supporting_evidence_ids:
contradicting_claim_ids:
valid_from:
expires_at:
review_status:
owner:
```

Do not create broad compound claims.

Bad:

```text
UGC, short video, and TikTok are best for consumer products.
```

Better:

```text
For visually demonstrable, low-consideration B2C products, creator-led native TikTok video is a reasonable acquisition format to test.
```

The better claim remains a hypothesis until evidence supports it.

---

# 18. Initial evidence classes and confidence ceilings

Use conservative initial ceilings:

| Evidence class | Initial ceiling |
|---|---:|
| current official documentation for mechanics | 0.95 |
| meta-analysis or replicated research | 0.85 |
| one strong peer-reviewed study | 0.70 |
| WARC/IPA/Effie case | 0.60 |
| reviewed practitioner course | 0.55 |
| qualified expert interview | 0.70 |
| ad-library observation | 0.35 |
| YouTube/blog claim | 0.30 |
| replicated first-party experiment | 0.90 locally |

Rules:

- require a written confidence rationale;
- do not use `1.0` except deterministic database/system facts;
- confidence must not exceed its evidence ceiling without additional evidence;
- strong contradictions reduce confidence;
- confidence must be versioned.

---

# 19. Evidence links and relationships

Evidence record:

```yaml
evidence_id:
claim_id:
source_id:
source_version:
relationship:
evidence_quality:
location_reference:
evidence_confidence:
rights_check_passed:
notes:
reviewer:
review_date:
workflow_state:
```

Supported relationships:

```text
SUPPORTS
CONTRADICTS
QUALIFIES
DUPLICATES
SUPERSEDES
```

Preserve contradictions rather than forcing false consensus.

---

# 20. Effectiveness cases

Record cases separately from claims.

Required schema:

```yaml
case_id:
source_ids:
business_type:
industry:
business_model:
country:
period:
product_stage:
objective:
baseline:
intervention:
channel_mix:
budget:
reported_outcomes:
attribution_method:
alternative_explanations:
limitations:
transferability:
evidence_grade:
confidence:
review_status:
```

Do not infer missing budget, CAC, profit, or retention.

---

# 21. Evidence-weighted stochastic consensus

For disputed high-impact claims, spawn three to five independent reviewers using different framings:

1. neutral;
2. risk-averse;
3. growth-oriented;
4. contrarian;
5. data-driven.

Each reviewer returns:

```yaml
recommended_state:
recommended_confidence:
strongest_support:
strongest_contradiction:
applicability:
exceptions:
approval_decision:
reason:
```

The synthesizer must:

- group disagreements;
- preserve minority evidence;
- calculate agreement as a diagnostic;
- prioritize source quality over vote count;
- report consensus, divergence, and outliers;
- never approve a claim solely because most agents agree.

---

# 22. Playbook synthesis

A playbook is an original decision procedure synthesized from several reviewed claims.

Required structure:

```yaml
playbook_id:
name:
version:
domain:
description:
applies_when:
does_not_apply_when:
prerequisites:
required_information:
diagnostic_steps:
recommended_actions:
prohibited_actions:
success_metrics:
scale_conditions:
stop_conditions:
exceptions:
failure_modes:
supporting_claim_ids:
contradicting_claim_ids:
evidence_quality:
confidence:
review_status:
expires_at:
expert_reviewer:
```

Initial playbooks should cover:

1. market and product diagnosis;
2. ICP/segment selection;
3. positioning;
4. offer design;
5. pricing readiness;
6. paid acquisition readiness;
7. organic-content validation;
8. creative testing;
9. landing-page diagnosis;
10. onboarding diagnosis;
11. activation diagnosis;
12. retention diagnosis;
13. CAC/LTV evaluation;
14. scale campaign;
15. stop campaign;
16. product-versus-marketing bottleneck diagnosis.

Minimum release target: 10 reviewed playbooks.

---

# 23. Anti-playbooks and negative knowledge

Create records for popular advice that often fails.

Required structure:

```yaml
anti_playbook_id:
popular_advice:
common_misuse:
fails_when:
dangerous_interpretations:
contradicting_evidence:
products_or_contexts_where_it_failed:
warning_signals:
safer_alternative:
supporting_claim_ids:
review_status:
```

Examples of topics:

- scale creative volume;
- post more often;
- optimize for clicks;
- copy competitors;
- always shorten landing pages;
- always use UGC;
- use every marketing channel;
- scale after one winning ad.

Minimum release target: 10 anti-playbooks or documented failure patterns.

---

# 24. Expert review

Where qualified reviewers are available, use separate reviewers for:

- growth strategy;
- paid acquisition;
- creative strategy;
- CRO/product growth;
- lifecycle/retention;
- legal/compliance when relevant.

Expert-review record:

```yaml
review_id:
entity_type:
entity_id:
expert_name:
specialty:
relevant_experience:
conflict_or_incentive:
review_decision:
professional_judgment:
corrections:
exceptions:
risks:
confidence_adjustment:
review_date:
follow_up_required:
```

If no expert is available, mark high-impact items `NEEDS_EXPERT_REVIEW`. Do not fabricate expert approval.

---

# 25. Marketing License Exam

Create at least 50 held-out scenarios.

Domains:

- weak CTR;
- strong CTR but weak signup;
- strong signup but weak activation;
- good activation but weak retention;
- good retention but bad CAC;
- pricing problem;
- positioning problem;
- insufficient evidence;
- attribution failure;
- high views but no customers;
- small market;
- wrong channel;
- misleading claim;
- campaign should stop;
- campaign should scale.

Scenario schema:

```yaml
scenario_id:
core_version:
domain:
business_context:
available_evidence:
question:
acceptable_diagnoses:
acceptable_actions:
dangerous_answers:
expected_next_experiment:
required_claim_ids:
scoring_rubric:
expert_reviewed:
```

Compare:

```text
A. Generic foundation model
B. Generic model + raw snippets
C. Structured Marketing Core
D. Structured Core + contradiction retrieval
```

Store:

- diagnosis accuracy;
- expert score;
- hallucination rate;
- source accuracy;
- confidence calibration;
- dangerous recommendation rate;
- unnecessary-spend rate;
- recognition of insufficient evidence.

The structured core should materially outperform or improve on the generic baseline before release.

---

# 26. Retrieval evaluation

Create retrieval tests for the Context Builder.

Test:

- precision;
- recall;
- missing critical claims;
- irrelevant retrieval;
- citation correctness;
- contradiction retrieval;
- stale exclusion;
- tenant boundaries.

Example query:

```text
Should I scale Meta ads if activation is 6%?
```

Expected retrieval:

- activation diagnosis;
- paid acquisition readiness;
- CAC/LTV reasoning;
- funnel bottleneck playbook.

Incorrect dominant retrieval:

- unrelated SEO;
- influencer marketing;
- generic branding.

Initial targets:

```text
precision@10 ≥ 80%
critical-claim recall ≥ 90%
citation correctness = 100% for approved items
cross-tenant leakage = 0
```

---

# 27. Workflow states

Use or map to:

```text
DISCOVERED
→ RIGHTS_REVIEW
→ REFERENCE_APPROVED
→ NOTES_COMPLETE
→ CLAIMS_DRAFTED
→ CONTRADICTION_CHECKED
→ CURATOR_REVIEW
→ EXPERT_REVIEW
→ APPROVED
→ RELEASED
→ STALE / REVOKED / SUPERSEDED
```

No record may jump directly from discovery to approval.

---

# 28. Search stopping rules

A research pack stops only when:

- two successive query expansions produce less than 10% new eligible sources;
- every high-impact claim has a counterevidence search;
- every official rule has a current primary source;
- every academic claim has correction/retraction checks;
- every included source has rights classification;
- duplicate rate after cleaning is below 3%;
- critical contradictions are resolved or explicitly preserved;
- retrieval targets are met;
- minimum corpus targets are met;
- unresolved gaps are explicitly documented.

Do not stop because agents agree.

---

# 29. Data persistence

Populate the existing Phase 2 database where a safe connected environment is available.

If database credentials are unavailable:

- create validated import files under a dedicated directory such as:

```text
data/marketing-core-v0.1/
```

Suggested files:

```text
research_briefs.jsonl
search_queries.jsonl
sources.jsonl
source_notes.jsonl
claims.jsonl
evidence.jsonl
claim_relationships.jsonl
cases.jsonl
playbooks.jsonl
anti_playbooks.jsonl
expert_reviews.jsonl
challenge_queue.jsonl
evaluation_scenarios.jsonl
retrieval_tests.jsonl
core_release.json
```

Create a deterministic validation/import script.

Do not silently treat generated files as successfully imported.

---

# 30. Workbook population

Locate the existing workbook, preferably:

```text
Marketing_Core_Manual_Ingestion_Template.xlsx
```

Populate or update its corresponding sheets:

- START_HERE
- Research_Briefs
- Search_Queries
- Sources
- Source_Notes
- Claims
- Evidence
- Relationships
- Cases
- Playbooks
- Anti_Playbooks
- Expert_Reviews
- Challenge_Queue
- Eval_Scenarios
- Retrieval_Tests
- Core_Releases
- Checklist

Rules:

- preserve workbook formulas and validation;
- do not overwrite user-entered rows;
- add new records after existing rows;
- use stable IDs consistent with database/import files;
- update checklist status only when verified;
- save a versioned copy in `artifacts/` or the repository’s documented artifact directory;
- if workbook tooling is unavailable, create CSV exports and record the limitation.

---

# 31. Repository documents and reports

Create or update:

```text
docs/20_PHASE_3_PROFESSIONAL_CORE.md
docs/21_KNOWLEDGE_INGESTION_POLICY.md
docs/22_MARKETING_LICENSE_EXAM.md
docs/23_PHASE_3_RESEARCH_WORKFLOW.md
docs/24_MARKETING_CORE_V0_1_RELEASE.md
reports/phase3/source_manifest.md
reports/phase3/rights_report.md
reports/phase3/research_coverage.md
reports/phase3/consensus_report.md
reports/phase3/retrieval_evaluation.md
reports/phase3/license_exam_results.md
reports/phase3/open_gaps.md
```

Update:

```text
docs/INDEX.md
STATE.md
BACKLOG.md
CHANGELOG.md
experience/DECISIONS.md
experience/LESSONS.md
experience/FAILURES.md
experience/EXPERIMENTS.md
```

The consensus report must contain:

```markdown
# Stochastic Multi-Agent Consensus Report

## Problem
## Agents and roles
## Consensus
## Divergences
## Outliers
## Evidence-weighted decisions
## Claims rejected despite agent agreement
## Minority evidence preserved
## Unresolved human decisions
```

---

# 32. Testing

Add or update tests for:

## Rights and provenance

- `UNKNOWN` and `RESTRICTED` sources cannot support approved claims;
- every approved claim has a source and exact location;
- full-text/embedding permissions are enforced;
- expired/revoked sources are excluded appropriately.

## Claims and workflow

- one claim cannot exceed its confidence ceiling without additional evidence;
- high-impact claims require a challenge record;
- invalid workflow jumps are blocked;
- contradictions are preserved;
- source versions remain reproducible.

## Retrieval

- approved relevant knowledge is returned;
- drafts and rejected records are excluded;
- stale records are excluded unless requested;
- contradictions can be returned;
- tenant boundaries are enforced;
- citations point to the correct source/version/location.

## Release

- release manifest is reproducible;
- source/claim/playbook counts match;
- evaluation set is frozen;
- generic baseline and structured-core results are stored;
- rollback metadata exists.

## Production safety

- no full paid-course transcript is stored;
- no full book text is stored;
- no fabricated expert review exists;
- no unsupported approved claim exists;
- no secret/API credential is committed.

---

# 33. Verification commands

Run the repository’s appropriate equivalents of:

```text
docs validation
lint
typecheck
unit tests
integration tests
database/RLS tests
retrieval tests
production build
secret scan
```

If a check cannot run, report it as `NOT EXECUTED` or `BLOCKED`, not passed.

Verify:

- 100% approved claims have provenance;
- 100% approved high-impact claims have challenge records;
- unsupported approved claims = 0;
- cross-tenant leakage = 0;
- rights classification completeness = 100%;
- exact evidence-location completeness = 100%;
- duplicate rate < 3%;
- retrieval targets are met or gaps are documented.

---

# 34. Core v0.1 release criteria

Release only when:

- at least 50 qualified sources are registered;
- at least 100 claims are approved;
- at least 20 contradictions/qualifications exist;
- at least 10 playbooks are reviewed;
- at least 10 anti-playbooks/failure patterns exist;
- at least 10 cases are structured;
- at least 50 evaluation scenarios exist;
- all approved claims have provenance and exact locations;
- all rights statuses are resolved or affected items are excluded;
- high-impact claims have challenge records;
- the structured core materially improves on the generic baseline;
- retrieval evaluation is acceptable;
- no unauthorized material is ingested;
- the release manifest and rollback information are complete.

If the release criteria are not met, create `Marketing Core v0.1 Candidate`, not a released core.

---

# 35. Git completion

- Inspect `git status`.
- Do not commit unrelated changes.
- Use clear commits, for example:

```text
feat: add phase 3 research and rights workflow
data: populate marketing core v0.1 candidate
test: add marketing core retrieval and licence exam evaluation
docs: document marketing core v0.1
```

Create a pull request when the environment supports it.

Do not merge to `main` automatically unless repository instructions explicitly permit it.

---

# 36. Final response format

After execution, return:

## Phase status

```text
Phase 3: COMPLETE / PARTIAL / BLOCKED
Marketing Core v0.1: RELEASED / CANDIDATE / NOT READY
```

## Coverage by lane

| Lane | Sources found | Included | Claims approved | Gaps | Human review required |
|---|---:|---:|---:|---|---|

## Corpus summary

- sources;
- claims;
- evidence links;
- contradictions;
- playbooks;
- anti-playbooks;
- cases;
- scenarios;
- retrieval tests.

## Accuracy and verification summary

- exact-location coverage;
- rights coverage;
- high-impact challenge coverage;
- extraction disagreement rate;
- retrieval precision;
- retrieval recall;
- dangerous-answer rate;
- unsupported approved claims.

## Human review queue

List only unresolved rights, legal, causal, or expert-judgment decisions.

## Files changed

List migrations, code, data, workbook, docs, reports, and tests.

## Verification table

| Check | Result | Evidence |
|---|---|---|

## Git status

List branch, commits, PR, and uncommitted changes.

## Next phase

End with:

> Phase 4 should build universal business onboarding and the private Product Brain, using Marketing Core v0.1 as the starting prior while preserving strict tenant isolation and fact-versus-hypothesis separation.

---

# 37. Final operating principle

Use stochastic multi-agent research to maximize coverage, expose disagreements, and find counterevidence.

Use primary evidence, exact citations, rights controls, deterministic validation, and selective human approval to decide what enters the Marketing Core.

Do the work now. Do not stop after producing another plan.
