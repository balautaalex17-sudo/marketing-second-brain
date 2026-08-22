# Lane A: Official Platforms, Measurement, APIs, and Policies

## Lane state

    ACTIVE_LANE = A
    STATUS = RESEARCHING

Lane A contains all official-platform knowledge required by the Marketing Second Brain. Meta is one
sub-pack within Lane A. Lane B must not begin until every required Lane A sub-pack passes its exit
gate.

## Objective

Create a versioned, source-traceable official-platform knowledge layer covering:

- campaign mechanics, objectives, account structures, budgets, and bidding;
- tracking, conversion events, reporting, attribution, audiences, and targeting;
- creative formats, experiments, publishing APIs, marketing APIs, and analytics APIs;
- authentication, permissions, rate limits, versioning, deprecations, and error handling;
- platform policies, organic publishing, email and lifecycle systems;
- sender authentication and deliverability;
- search, indexing, e-commerce, catalog, and CMS integrations.

Official documentation may establish what a platform supports, how it works, which data it accepts,
which rules it applies, and how an integration should be implemented.

Official documentation does not establish:

- that a platform is profitable or strategically optimal;
- that attributed conversions are incremental;
- that one creative format universally performs best;
- that a platform should be used for every business.

## Execution governance

Work in the repository at:

    C:\Users\cycla\Documents\Bussines\projects\MarketingSecondBrain

Preserve the spelling of Bussines. Execute Lane A to its final gate rather than stopping at another
plan. Do not begin Lane B.

### Preserve the frozen candidate

Marketing Core v0.1 Candidate is frozen and must not be silently rewritten. Lane A belongs in the
separate candidate workspace:

    data/marketing-core-v0.2-candidate/lane-a/

The candidate version is Lane A Official Platform Core 0.2.0-candidate.1 unless repository
conventions require an equivalent distinct version. It must have its own manifest, reproducible
hashes, source/record versions, and a rollback path to frozen v0.1 and the existing production
state.

### Preparation

Before changing a sub-pack:

1. Confirm the repository root and current branch.
2. Read AGENTS.md, OBJECTIVES.md, STATE.md, BACKLOG.md, CHANGELOG.md, and docs/INDEX.md.
3. Read relevant architecture, memory, rights, ingestion, evaluation, Phase 3, and candidate-release
   records.
4. Read experience/DECISIONS.md, experience/LESSONS.md, and experience/FAILURES.md.
5. Inspect migrations, database types, Context Builder, knowledge services, builders, validators,
   tests, workbook, and Git status.
6. Run the existing validation and tests.
7. Separate pre-existing failures from Lane A failures.
8. Work on branch lane-a-official-platform-core and preserve unrelated user changes.

### Durable orchestration state

The repository must maintain:

    active/lane-a/
      STATE.md
      MANIFEST.json
      DECISIONS.md
      BLOCKERS.md
      REVIEW_LOG.md
      PARENT_HANDOFF.md
      SOURCE_COVERAGE.md
      QUALITY_DASHBOARD.md
      tasks/A0_MEASUREMENT.md
      tasks/A1_GOOGLE.md
      tasks/A2_META.md
      tasks/A3_TIKTOK.md
      tasks/A4_LINKEDIN.md
      tasks/A5_MICROSOFT_BING.md
      tasks/A6_ORGANIC_PUBLISHING.md
      tasks/A7_EMAIL_LIFECYCLE.md
      tasks/A8_SEO_GEO.md
      tasks/A9_CMS_COMMERCE.md
      tasks/A10_SECONDARY_PLATFORMS.md
      tasks/A11_NORMALIZATION.md
      tasks/A12_PLAYBOOKS.md
      tasks/A13_EVALUATION_RELEASE.md

Repository files, not chat transcripts, are the durable memory.

### Sub-pack execution cycle

For each sub-pack A0 through A13:

    read current state
    -> write a bounded task packet when delegation reduces total work
    -> use one appropriately routed worker for the bounded batch
    -> inspect the actual files and Git diff
    -> run deterministic validation
    -> review only at a planned major gate
    -> correct release blockers or record a genuine blocker
    -> update state, manifest, and review log
    -> commit only verified milestone work
    -> discard finished worker/reviewer contexts
    -> begin the next sub-pack

Fresh Sol review is limited to final A1 acceptance, combined A2–A5 acceptance, and the final Lane A
candidate. An unplanned consequential schema, security, or public-interface change may add one review
gate. Routine sub-packs do not receive independent reviews.

The parent owns architecture, task decomposition, sequence, evidence and rights policy, acceptance
criteria, actual diff/test verification, correction requests, and final acceptance. A worker report
is only a claim until the parent verifies the files, evidence, rights, tests, data, workbook, and Git
diff. Agent agreement is never evidence.

Do not carry raw research transcripts between packs. Carry approved records, locators, validated
claims, relationships, hashes, decisions, blockers, test results, and concise completion packets.
Update active/lane-a/PARENT_HANDOFF.md after every three completed packs.

Each completion packet records sub-pack, status, counts, files, tests run or blocked, passed exit
criteria, human review, open blockers, commit SHA, and next sub-pack.

### Rights model

Each source records rights status and permissions for metadata, original summaries, short excerpts,
full text, embeddings, fine-tuning, redistribution, commercial internal use, expiry, and notes.

The default for public copyrighted official documentation is REFERENCE_ONLY:

- metadata and original summaries may be stored;
- short excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal
  source reuse remain disabled unless rights are established.

Do not copy complete documentation sets, bypass access controls, keep unlicensed source bodies,
embed or fine-tune reference-only content, or treat public access as commercial reuse permission.
Ambiguous rights require human approval.

### Research and verification workflow

For each sub-pack:

1. Define research questions and official-source-constrained queries.
2. Discover first-party candidates and deduplicate deterministically.
3. Screen relevance, rights, access, and freshness.
4. Write original notes and atomic claims.
5. Verify exact locators.
6. Search official limitations, exceptions, contradictions, and supersessions.
7. Label vendor performance claims.
8. Create qualifications and anti-playbook warnings.
9. Draft playbooks only from reviewed mechanics.
10. Create held-out scenarios and retrieval tests.
11. Run deterministic validation and obtain fresh review.
12. Freeze the passing sub-pack manifest.

The next sub-pack starts only after the current pack is PASSED or
BLOCKED_WITH_RECORDED_REASON. Independent work may continue around one recorded blocker, but no
item may be silently skipped.

### Human gates

Only humans may clear ambiguous rights, legal interpretation, inaccessible private documentation,
paid-media expert approval, deliverability expert approval, release-owner approval, and production
import approval. An AI role cannot mark these gates complete.

### Data, workbook, tests, and CI

Use the existing Phase 2 schema and Phase 3 rights controls. If import is not authorized, generate
canonical JSONL, deterministic CSV, validated references, and a frozen manifest without claiming an
import occurred. Do not overwrite user-entered workbook records.

Workbook coverage must include research briefs, queries, sources, notes, claims, evidence,
relationships, playbooks, anti-playbooks, scenarios, retrieval tests, releases, and checklist.

Validation must cover rights, source versions, locators, current/superseded behavior, API versions,
vendor labels, unsupported procedures, qualification retrieval, metric normalization, attribution
distinctions, tenant isolation, manifest reproducibility, and rollback metadata.

Required checks, where supported, are documentation, formatting, lint, type checking, tests,
Marketing Core validation, production build, and database tests. Blocked or unexecuted checks must
never be reported as passing. CI must cover the non-database checks when repository automation is
missing, without exposing secrets.

### Documentation and commits

Maintain the Lane A implementation, measurement dictionary, platform normalization, evaluation,
and release documents; source, rights, platform, retrieval, license, gap, and final-review reports;
project state/backlog/changelog/index; and the project experience records. Tick only verified
checklist items.

Use bounded commits and do not commit unrelated changes or merge automatically unless repository
rules explicitly permit it.

## Existing coverage and gaps

Existing coverage is limited to basic Google Ads conversion tracking, basic GA4 event
documentation, basic Google Search documentation, three LinkedIn conversion records, two TikTok
Academy records, a Meta Help Center landing page, a Meta Advertising Standards landing page, and
two broad Microsoft Advertising records.

Required gaps include complete packs for Google, Meta, TikTok, LinkedIn, Microsoft/Bing, YouTube,
organic publishing and analytics APIs, email and deliverability, search and IndexNow, commerce and
CMS platforms, mobile app advertising, secondary paid social, cross-platform normalization,
attribution limits, platform-version monitoring, policies, and live retrieval evaluation.

## Operating rules

- Use first-party platform documentation wherever it exists.
- Record exact headings, sections, API objects, endpoints, or policy clauses.
- Record publication, update, effective, access, and review dates.
- Record API or product versions and authentication/access requirements where relevant.
- Set expiry or review dates for volatile records.
- Label every platform performance claim as VENDOR_SOURCED.
- Separate mechanics from strategy.
- Separate platform attribution from incrementality.
- Separate organic engagement from customer value.
- Preserve deprecated and superseded behavior needed for historical campaigns.
- Do not use a broad landing page when a specific technical document exists.
- Do not approve a procedure based only on a page title.
- Do not infer commercial outcomes from product descriptions.
- Run policy and API-drift checks before release.
- Store reference-only material under the existing rights model.
- Require current first-party evidence for every mechanics claim and official policy evidence for
  every policy claim.
- Keep every API error, version change, and deprecation auditable.

## Required record contracts

Every source record must preserve stable identity, source version, sub-pack, platform, title,
publisher, source type, canonical URL, access date, published or updated date, effective date,
API/product version, exact locator, rights classification, workflow state, review date, temporal
class, vendor label, discovery-query references, supersession links, and notes.

Every atomic claim must contain one assertion and include:

- claim ID, sub-pack, platform, statement, and claim type;
- memory type and memory state;
- evidence grade, confidence, confidence ceiling, and confidence rationale;
- vendor-sourced status and applicability;
- conditions and exceptions;
- expected metric;
- supporting evidence IDs and contradicting claim IDs;
- valid-from date, expiry date, and review status.

Every evidence record must link a claim to an exact source version and locator, state the evidence
relationship and quality, and preserve the rights check.

## A0: Cross-platform measurement foundation

### Canonical event taxonomy

Define:

- impression;
- view;
- click;
- landing-page visit;
- lead;
- signup;
- activation;
- purchase;
- subscription;
- renewal;
- refund;
- offline conversion;
- qualified lead;
- retained customer;
- contribution margin.

### Conversion transport

Cover browser-side, server-side, mobile-app, CRM, offline, messaging, and store/in-person events,
plus event deduplication, event identifiers, customer-data matching, consent-dependent events, and
delayed events.

### Attribution

Define click-through and view-through attribution, attribution windows, platform-reported
attribution, analytics attribution, incrementality, cross-device limits, delayed conversions,
self-attribution bias, cross-platform double counting, last-click limits, multi-touch limits, and
offline-attribution limits.

### Privacy and consent

Cover cookie consent, Consent Mode distinctions, data-processing agreements, hashed customer data,
sensitive-data restrictions, regional restrictions, deletion requirements, retention periods, and
opt-out handling.

### A0 exit gate

- Canonical cross-platform event dictionary exists.
- Platform event names can map to stable canonical events.
- Attribution terms are normalized.
- Duplicate-conversion risks are documented.
- Measurement limitations are retrievable.
- Tests reject false merging of non-equivalent terms.

## A1: Google ecosystem

### Google Ads structure and campaign types

Cover accounts and manager accounts, campaigns, ad groups, ads, assets, conversion actions,
audiences, shared budgets, account-level exclusions, and change history.

Cover Search, Display, Video/YouTube, Shopping, Performance Max, Demand Gen, App campaigns,
supported local/store formats, current deprecated campaign types, and eligibility.

### Objectives, bidding, and budgets

Cover sales, leads, website traffic, awareness, app promotion, local/store outcomes, conversion
goals, account-default and campaign-specific goals, primary and secondary conversions, and
value-based optimization.

Cover Target ROAS, Target CPA, manual bidding, Maximize Conversions, Maximize Conversion Value,
Maximize Clicks, impression-share bidding, daily and shared budgets, pacing, learning/data
requirements, portfolio strategies, and bid limits.

### Google Ads measurement

Cover Google Ads conversion tracking, GA4 imports, enhanced conversions, enhanced conversions for
leads, offline imports, call/app/store conversions, cross-account tracking, adjustments,
refunds/retractions, Consent Mode, Google tag, Google Tag Manager, and diagnostics.

### Targeting and creative

Cover keywords, search terms, match types, negatives, Customer Match, remarketing, current
similar/optimized audience behavior, in-market, affinity and custom segments, demographics,
geography, placements, and content exclusions.

Cover responsive search/display ads, video and Shorts ads, asset groups, sitelinks, callouts,
structured snippets, image/video assets, automatically created assets, policy requirements, and
creative-reporting limitations.

### Experiments and APIs

Cover campaign, Search, Video, and Performance Max experiments; control/treatment setup; traffic
splits; metrics; duration; statistical interpretation; and limitations.

Cover Google Ads API OAuth, developer tokens, account hierarchy, campaign creation, GAQL reports,
conversion uploads, batch jobs, change events, quotas, rate limits, version lifecycle, errors, and
retry handling.

### GA4, Tag Manager, Search, Merchant, and YouTube

Cover recommended/custom/e-commerce events, key events, user properties, Measurement Protocol,
attribution, explorations, audiences, retention, BigQuery, cross-domain measurement, internal
traffic, referral exclusions, debugging, web Tag Manager, and server-side Tag Manager.

Cover crawling, indexing, robots directives, sitemaps, canonicals, structured data, Search Console,
Core Web Vitals, mobile indexing, JavaScript SEO, product markup, spam policies, manual actions,
international targeting, and performance reporting.

Cover Merchant Center, product feeds and data specifications, free listings, Shopping ads,
disapprovals, promotions, shipping, returns, store availability, and Merchant API.

Cover YouTube ad formats and objectives, Shorts placement, channel analytics, Data API, Analytics
API, upload and metadata, copyright/music restrictions, brand-safety controls, and audience
reporting.

### A1 exit gate

- Google mechanics map to the canonical platform schema.
- Campaign and bidding concepts are source-supported.
- Measurement and consent distinctions are source-supported.
- API objects and versioning are documented.
- Google performance claims are labeled VENDOR_SOURCED.
- At least five Google retrieval tests pass.
- Use 25 to 35 qualified official sources unless a documented evidence-quality constraint requires
  an explicit exception.

## A2: Meta ecosystem

Cover Meta Pixel, Conversions API, standard/custom events, custom conversions, deduplication, event
match quality, datasets, app/offline/messaging/CRM events, diagnostics, privacy, and Business Tools
terms.

Cover campaign, ad-set, and ad levels; objectives; conversion locations; performance goals;
optimization events; delivery, learning, and activity history.

Cover daily/lifetime/campaign/ad-set budgets, Advantage+ campaign budget, bid strategies, cost
controls, value optimization, spend limits, and budget-change limits.

Cover Advantage+ sales, leads, app campaigns, audience, placements, budget, and creative, with all
vendor performance claims labeled and requiring independent validation.

Cover broad/custom/website/engagement/customer-list/lookalike audiences, exclusions, controls,
suggestions, and sensitive-data restrictions.

Cover Facebook and Instagram feeds, Stories, Reels, carousel, collection/catalog, image/video,
creative diversification, placement adaptation, reporting, and music/media rules.

Cover Ads Manager reporting, attribution settings/windows, delayed conversions, breakdown limits,
cross-device limits, offline reporting, A/B tests, lift studies, control groups, and incrementality.

Cover Marketing, Insights, Graph, and Instagram Graph APIs; Page and Instagram publishing;
webhooks; permissions; app review; tokens; rate limits; version lifecycle; and audit logging.

Cover prohibited/restricted content, personal attributes, misleading claims, special ad categories,
political/social-issue ads, regulated products, European restrictions, data use, and Business Tools
terms.

Cover Meta Ad Library search and metadata, active-ad and political-ad differences, creative
observation, and the prohibition on inferring profitability.

### A2 exit gate

- 12 to 20 qualified official sources.
- 25 to 40 source-supported mechanics/policy claims.
- At least ten qualifications.
- Five to eight scenarios and three to four retrieval specifications.
- Five representative negative validator fixtures.
- Paid-media expert review remains recorded in the consolidated human-gate queue.

## A3: TikTok ecosystem

Cover Ads Manager hierarchy, current objectives, manual and Smart/automated campaigns, Search,
reservation versus auction, budgets, bids, optimization, delivery, and learning.

Cover Pixel, Events API, web/app/offline/standard/custom events, deduplication, matching,
diagnostics, consent, and privacy.

Cover broad, demographic, interest, behavior, custom, website, customer-list, lookalike, exclusion,
and supported search-keyword targeting.

Cover native video, Spark and non-Spark ads, specifications, Search creative, catalog/product
formats, music/commercial-use rules, automated creative tools, Creative Center, Top Ads limitations,
and reporting.

Cover reporting, attribution settings/windows, view-through attribution, Search reporting, delayed
conversions, and incrementality limitations.

Cover Business, Marketing, Reporting, Events, and Content Posting APIs; organic publishing;
analytics; webhooks; authentication; rate limits; versions; and Creator Marketplace.

Cover advertising, industry, misleading-claim, music, disclosure, data-sharing, and regional
policies.

### A3 exit gate

- 10 to 15 official sources.
- 20 to 30 supported claims.
- Vendor claims are clearly labeled.

## A4: LinkedIn ecosystem

Cover Campaign Manager groups, campaigns, ads, objectives, formats, placements, targeting, budgets,
bidding, optimization, delivery, and change history.

Cover Insight Tag, conversion tracking and API, event/URL conversions, enhanced tracking, Lead Gen
Forms, offline conversions, supported revenue attribution, attribution windows, and reporting
limits.

Cover Matched Audiences, customer/contact/company targeting, website retargeting, supported
predictive audiences, exclusions, professional demographics, and sensitive-page restrictions.

Cover single-image, video, carousel, document, message/conversation, lead, dynamic, text, and
supported thought-leader ads.

Cover Marketing, Campaign, Reporting, Conversion, and Community Management APIs; organization
Pages; organic publishing; post analytics; permissions; partner access; rate limits; and
versioning.

Cover advertising, sensitive-data, lead-form, professional-targeting, data-use, and regulated
industry policies.

### A4 exit gate

- 8 to 12 official sources.
- 15 to 25 supported claims.

## A5: Microsoft Advertising and Bing

Cover Microsoft Advertising hierarchy, current campaign types, Search, Audience, Shopping/catalog,
supported automated campaigns, budgets, bidding, keywords, audiences, remarketing, Customer Match,
UET, conversion goals, offline conversions, reporting, experiments, Advertising API, Bulk API,
rate limits, and policies.

Cover Bing Webmaster Tools verification, sitemaps, URL submission, IndexNow, performance reporting,
crawl diagnostics, structured data, and SEO recommendations.

### A5 exit gate

- 6 to 10 official sources.
- 12 to 20 supported claims.

## A6: Organic social publishing systems

Cover Facebook Pages, Instagram professional accounts, TikTok business/creator accounts, YouTube
channels, LinkedIn Pages, Reddit, Pinterest, X, and Snapchat public/business profiles.

For each platform document supported post types, publishing APIs, media upload, scheduling, drafts,
captions/metadata, hashtags/topics, account requirements, permissions, analytics, webhooks, rate
limits, moderation, deletion, policies, and music/media restrictions.

### A6 exit gate

- Canonical social-publication schema exists.
- Platform-specific limits are mapped.
- Organic metrics are normalized.
- Engagement remains separate from commercial outcomes.
- At least ten publishing/API retrieval tests pass.

## A7: Email, lifecycle, and deliverability

Cover SPF, DKIM, DMARC, domain verification, shared/dedicated IPs, reputation, bounces, complaints,
suppression, unsubscribes, one-click unsubscribe, and documented Gmail, Yahoo, and Microsoft sender
requirements.

Create official packs for HubSpot, Mailchimp, Klaviyo, Customer.io, SendGrid, Resend, Brevo, and
another launch-stack provider. For each, cover contacts, lists/segments, events, campaigns,
automations, templates, transactional mail, webhooks, bounce/complaint/unsubscribe events,
authentication, limits, consent fields, and reporting definitions.

Cover welcome, activation, trial, abandonment, renewal, churn prevention, win-back, transactional
versus promotional mail, frequency caps, and preference centers as lifecycle mechanics rather than
universal strategy claims.

### A7 exit gate

- Canonical email-event schema exists.
- Deliverability requirements are source-supported.
- Provider mechanics remain separate from strategy.
- At least three provider integrations and ten scenarios are documented.

## A8: SEO, indexing, and official GEO mechanics

Cover Google and Bing crawl controls, robots, sitemaps, canonicals, redirects, structured data,
Search Console, Bing Webmaster Tools, IndexNow, international SEO, mobile indexing, JavaScript
rendering, Core Web Vitals, product feeds, and spam policies.

For AI-search visibility, cover only official crawler documentation, robots controls, structured
data, publisher controls, and officially documented citation/preview controls. Do not promise GEO
rankings or treat observed behavior as an official rule.

### A8 exit gate

- Search mechanics are covered by primary sources.
- GEO claims are limited to verifiable official mechanics.
- No speculative ranking factor is treated as fact.
- At least five SEO/GEO retrieval tests pass.

## A9: CMS, e-commerce, and catalog platforms

Create official integration packs for Shopify, WooCommerce, WordPress, Webflow, HubSpot CMS, one
selected headless CMS, and one selected commerce/catalog platform.

For each, cover products, collections/categories, customers, checkout, orders, refunds, discounts,
supported subscriptions, webhooks, marketing consent, pixels/customer events, catalog feeds, CMS
publishing, API permissions, rate limits, and data deletion.

### A9 exit gate

- Canonical commerce-event schema exists.
- Purchase/refund events map to the measurement layer.
- Customer consent is preserved.
- At least three priority commerce/CMS systems are covered.

## A10: Secondary paid platforms

Create official packs for Reddit Ads, Pinterest Ads, X Ads, Snapchat Ads, Apple Search Ads, relevant
Amazon Ads, and one platform justified by launch customers.

For each, cover hierarchy, objectives, tracking, tag/API/SDK, audiences, budgets, bidding, creative,
reporting, attribution, experiments, API, rate limits, policies, and the organic relationship where
relevant.

### A10 exit gate

- Every included platform has a minimum viable official pack.
- Launch-irrelevant platforms are explicitly marked DEFERRED with a reason.
- No platform is called complete from one landing page.

## A11: Cross-platform normalization

### Hierarchy

Use the canonical hierarchy:

    business
    -> account
    -> campaign
    -> ad group or ad set
    -> ad
    -> creative

Map Google, Meta, TikTok, LinkedIn, Microsoft, and supported secondary-platform terminology.

### Objectives and metrics

Normalize awareness, reach, traffic, engagement, leads, sales, app installs/actions, offline/store
outcomes, and video views.

Normalize impressions, reach, frequency, views, clicks, CTR, CPC, CPM, leads, CPL, conversions,
CPA, revenue, ROAS, attributed revenue, and incremental revenue while preserving definitions that
are not equivalent.

### API concepts

Normalize OAuth, access/refresh tokens, app review, permissions/scopes, rate limits, pagination,
webhooks, batch requests, idempotency, versions, deprecations, retries, and errors.

### A11 exit gate

- Canonical platform model exists.
- Every supported platform maps into it.
- Non-equivalent metrics are not falsely merged.
- Attribution differences remain visible.
- API errors and version changes are auditable.

## A12: Playbooks and anti-playbooks

Create and review procedural, platform-specific playbooks for:

- cross-platform tracking readiness;
- objective and conversion-event selection;
- account connection and server-side measurement;
- attribution diagnosis;
- budgets and creative-format requirements;
- policy review and API integration;
- organic publishing;
- email deliverability;
- search indexing;
- catalog/feed setup;
- platform-change migration.

Playbooks must not claim that a platform is strategically appropriate.

Create at least these anti-playbooks:

- Platform reports a conversion, therefore it caused the sale.
- The platform recommends this setting, therefore it is optimal.
- More tracked events always improve advertising.
- Server-side tracking permits unrestricted data sharing.
- Broad targeting always beats controlled targeting.
- Automated campaigns remove the need for strategy.
- A visible competitor ad is profitable.
- High CTR means strong business performance.
- All platforms define conversions identically.
- One attribution window can be compared directly across platforms.
- Organic reach proves market demand.
- More channels always improve growth.
- A publishing API permits every content type.
- Email delivery success proves inbox placement.
- Structured data guarantees search ranking.

## A13: Evaluation, import candidate, and release

Create at least:

- 15 measurement scenarios;
- 10 attribution scenarios;
- 10 policy scenarios;
- 10 campaign-configuration scenarios;
- 10 API/integration scenarios;
- 10 creative-format scenarios;
- 10 organic-publishing scenarios;
- 10 email/deliverability scenarios;
- 10 search/indexing scenarios;
- 10 cross-platform comparison scenarios.

Include cases where the correct response is:

- Insufficient information.
- Do not compare these metrics directly.
- Do not launch until tracking is fixed.
- Do not send this customer data.
- Do not infer profitability.
- Use a controlled experiment.
- Escalate for policy/legal review.

Create at least 25 retrieval tests and measure retrieval precision, critical-claim recall, citation
correctness, qualification retrieval, stale exclusion, supersession handling, vendor-claim
labeling, and tenant isolation.

Initial evaluation targets:

| Metric                      |              Target |
| --------------------------- | ------------------: |
| precision at 10             | at least 80 percent |
| critical-claim recall       | at least 90 percent |
| citation correctness        |         100 percent |
| cross-tenant leakage        |                zero |
| unsupported approved claims |                zero |

Run a generic-model baseline, raw-RAG baseline, structured Lane A core, and structured Lane A core
with qualification retrieval. Never invent a score when the model, database, or import is
unavailable. If import is not authorized, keep the release CANDIDATE, retain import-ready validated
files, and record the human gate.

## Lane A candidate targets

- 150 to 220 official sources, including A0 and A1.
- 300 to 450 useful source-supported claims.
- Complete qualification/limitation relationships for accepted claims.
- At least 15 completed challenge records.
- 8 to 12 reviewed playbooks.
- 10 to 15 anti-playbooks.
- 40 to 60 held-out scenarios.
- 15 to 20 retrieval tests.
- 100 percent rights classification.
- 100 percent exact-locator coverage.
- Zero unsupported approved claims.

Recommended platform source ranges:

| Platform pack            | Official sources |
| ------------------------ | ---------------: |
| Google ecosystem         | 84 accepted evidence-quality exception |
| Meta ecosystem           |            12–20 |
| TikTok ecosystem         |            10–15 |
| LinkedIn ecosystem       |             8–12 |
| Microsoft/Bing           |             6–10 |
| Organic publishing APIs  |            10–15 |
| Email and deliverability |            12–20 |
| SEO/GEO infrastructure   |            10–15 |
| CMS/e-commerce           |            10–15 |
| Secondary paid platforms |            10–20 |

Counts are guidance rather than additive requirements because one qualified source may support
several sub-packs. Treat the total range as a practical ceiling, not a quota, and never add weak
sources merely to reach a count.

## Final Lane A exit gate

Lane A may be marked PASSED only when:

- required packs are complete and deferred platforms are justified;
- every mechanics claim has a current first-party source;
- every policy claim has an official policy source;
- broad landing pages are never sole procedural evidence;
- every API claim records version and access information;
- volatile sources have review dates;
- vendor performance claims are labeled;
- attribution is separate from incrementality;
- organic engagement is separate from business outcomes;
- no public ad is treated as profitability evidence;
- no title-only inference becomes operational advice;
- high-impact challenge searches and cross-platform mappings are complete;
- specialist, rights, and release reviews are complete;
- retrieval precision/recall and policy/measurement scenarios meet their targets;
- policy and API drift checks are complete;
- the Lane A manifest is frozen and hashed;
- the release owner explicitly approves or rejects Lane A.

Only after the final gate passes may the lane state change to:

    ACTIVE_LANE = B

## Required execution order

1. A0: Cross-platform measurement.
2. A1: Google gaps.
3. A2: Meta.
4. A3: TikTok.
5. A4: LinkedIn.
6. A5: Microsoft/Bing.
7. A6: Organic publishing.
8. A7: Email/lifecycle.
9. A8: SEO/GEO.
10. A9: CMS/e-commerce.
11. A10: Secondary paid platforms.
12. A11: Cross-platform normalization.
13. A12: Playbooks.
14. A13: Evaluation and release.

## Required completion report

At completion report:

- Lane status, candidate version, branch, and final commit.
- A sub-pack table with status, sources, claims, qualifications, scenarios, retrieval tests, and
  blockers.
- A platform table with official-source counts, supported claims, gaps, and human review.
- Rights, locator, vendor-label, challenge, unsupported-claim, retrieval, citation, and tenant
  isolation metrics.
- Only genuine rights, legal, paid-media, deliverability, release-owner, and import gates.
- Changed code, migrations, data, workbook, tests, documentation, and reports.
- A verification table that distinguishes passed, failed, blocked, and not-run checks.
- Branch, commits, pull request, uncommitted files, and CI status.

End with exactly one honest state:

    Lane A passed. Lane B may begin after release-owner confirmation.

or:

    Lane A remains a candidate. Resolve the listed human or evaluation gates before Lane B begins.
