# Lane A — Official Platforms, Measurement, APIs and Policies

## Active lane
```ini
ACTIVE_LANE = A
STATUS = RESEARCHING
```

Lane A now covers **all official platform knowledge required by the Marketing Second Brain**, not only Meta.

Meta becomes one sub-pack inside Lane A.

Do not begin Lane B until the required Lane A sub-packs pass their exit gates.

---

# 1. Lane A objective

Create a versioned, source-traceable official-platform knowledge layer covering:

- campaign mechanics;
- platform objectives;
- account structure;
- budgets and bidding;
- tracking and conversion events;
- reporting and attribution;
- audiences and targeting;
- creative formats;
- experiments;
- publishing APIs;
- marketing APIs;
- rate limits and authentication;
- platform policies;
- organic publishing;
- email and lifecycle systems;
- search and indexing;
- e-commerce and CMS integrations.

Official documentation establishes:
```
What the platform supports
How the platform works
What data it accepts
What rules it applies
How integrations should be implemented
```

Official documentation does **not** establish:
```python
That the platform is profitable
That its recommendation is strategically optimal
That attributed conversions are incremental
That one creative format universally performs best
That the platform should be used for every business
```

---

# 2. Current Lane A gaps

## Existing coverage

- Basic Google Ads conversion tracking
- Basic GA4 event documentation
- Basic Google Search documentation
- Three LinkedIn conversion-related records
- Two TikTok Academy records
- Meta Help Center landing page
- Meta Advertising Standards landing page
- Two broad Microsoft Advertising records

## Missing or insufficient coverage

- Complete Google Ads campaign system
- Complete Meta Ads system
- Complete TikTok Ads system
- Complete LinkedIn Ads system
- Complete Microsoft Ads system
- YouTube advertising and publishing
- Organic social publishing APIs
- Social-platform analytics APIs
- Email and lifecycle platforms
- Sender authentication and deliverability
- Bing Webmaster Tools and IndexNow
- E-commerce and catalog platforms
- CMS integrations
- Mobile app advertising platforms
- Secondary paid-social platforms
- Cross-platform metric normalization
- Cross-platform attribution limitations
- Platform-version monitoring
- Complete official policy coverage
- Live retrieval evaluation

---

# 3. Lane A operating rules

- Use first-party platform documentation wherever available.
- Record exact headings, sections, API objects or policy clauses.
- Record publication, update and access dates.
- Record API or product version where relevant.
- Set expiry or review dates for volatile records.
- Label every performance claim made by the platform as `VENDOR_SOURCED`.
- Separate mechanics from strategy.
- Separate platform attribution from incrementality.
- Separate organic engagement from customer value.
- Preserve deprecated and superseded behavior where required for historical campaigns.
- Do not use broad product landing pages when a specific technical document exists.
- Do not approve procedural claims based only on page titles.
- Do not infer commercial outcomes from product descriptions.
- Run policy and API-drift checks before release.
- Store reference-only material according to the existing rights model.

---

# 4. Sub-pack A0 — Cross-platform measurement foundation

## Event taxonomy

- Define impression.
- Define view.
- Define click.
- Define landing-page visit.
- Define lead.
- Define signup.
- Define activation.
- Define purchase.
- Define subscription.
- Define renewal.
- Define refund.
- Define offline conversion.
- Define qualified lead.
- Define retained customer.
- Define contribution margin.

## Conversion transport

- Browser-side events
- Server-side events
- Mobile app events
- CRM events
- Offline events
- Messaging events
- Store/in-person events
- Event deduplication
- Event identifiers
- Customer-data matching
- Consent-dependent events
- Delayed events

## Attribution

- Click-through attribution
- View-through attribution
- Attribution windows
- Platform-reported attribution
- Analytics attribution
- Incrementality
- Cross-device limitations
- Delayed conversions
- Self-attribution bias
- Double-counting across platforms
- Last-click limitations
- Multi-touch limitations
- Offline-attribution limitations

## Privacy and consent

- Cookie consent
- Consent-mode distinctions
- Data-processing agreements
- Hashed customer data
- Sensitive-data restrictions
- Regional restrictions
- Data-deletion requirements
- Retention periods
- User opt-out handling

## Exit gate

- Canonical cross-platform event dictionary created.
- Platform event names mapped to canonical events.
- Attribution terms normalized.
- Duplicate-conversion risks documented.
- Measurement limitations represented in retrieval.

---

# 5. Sub-pack A1 — Google ecosystem

## Google Ads structure

- Accounts and manager accounts
- Campaigns
- Ad groups
- Ads
- Assets
- Conversion actions
- Audiences
- Shared budgets
- Account-level exclusions
- Change history

## Campaign types

- Search campaigns
- Display campaigns
- Video/YouTube campaigns
- Shopping campaigns
- Performance Max
- Demand Gen
- App campaigns
- Local/store-related campaigns where supported
- Current deprecated campaign types
- Campaign-type eligibility

## Objectives and optimization

- Sales
- Leads
- Website traffic
- Awareness
- App promotion
- Store visits or local actions where supported
- Conversion goals
- Account-default goals
- Campaign-specific goals
- Primary versus secondary conversions
- Value-based optimization

## Bidding and budgets

- Target ROAS
- Manual bidding
- Automated bidding
- Target CPA
- Maximize conversions
- Maximize conversion value
- Maximize clicks
- Impression-share bidding
- Daily budgets
- Shared budgets
- Budget pacing
- Learning and data requirements
- Portfolio bid strategies
- Bid limits

## Conversion measurement

- Basic Google Ads conversion tracking
- GA4 event import
- Enhanced conversions
- Enhanced conversions for leads
- Offline conversion import
- Call conversions
- App conversions
- Store conversions where available
- Cross-account conversion tracking
- Conversion adjustments
- Refund/retraction handling
- Consent Mode
- Google tag
- Google Tag Manager
- Conversion diagnostics

## Audiences and targeting

- Keywords
- Search terms
- Match types
- Negative keywords
- Customer Match
- Remarketing
- Similar or optimized audience behavior where currently supported
- In-market segments
- Affinity segments
- Custom segments
- Demographic targeting
- Geographic targeting
- Placement targeting
- Content exclusions

## Creative and assets

- Responsive Search Ads
- Responsive Display Ads
- Video ads
- YouTube Shorts ads
- Asset groups
- Sitelinks
- Callouts
- Structured snippets
- Image assets
- Video assets
- Automatically created assets
- Policy requirements
- Creative reporting limitations

## Experiments

- Campaign experiments
- Search experiments
- Video experiments
- Performance Max experiments
- Control/treatment setup
- Traffic splits
- Experiment metrics
- Statistical interpretation
- Experiment duration
- Experiment limitations

## Google APIs

- Google Ads API authentication
- OAuth requirements
- Developer tokens
- Account hierarchy
- Campaign creation
- Reporting queries
- Conversion uploads
- Batch jobs
- Change events
- Quotas
- Rate limits
- Version lifecycle
- Error handling

## GA4 and Tag Manager

- Basic GA4 events
- Recommended events by business type
- Custom events
- Key events
- User properties
- Measurement Protocol
- Ecommerce events
- Attribution reports
- Explorations
- Audiences
- Data retention
- BigQuery export
- Cross-domain measurement
- Internal traffic
- Referral exclusions
- Debugging
- Tag Manager web containers
- Server-side Tag Manager

## Search and SEO

- Basic Search Central guidance
- Crawling
- Indexing
- Robots directives
- Sitemaps
- Canonicalization
- Structured data
- Search Console
- Core Web Vitals
- Mobile indexing
- JavaScript SEO
- Ecommerce/product markup
- Search spam policies
- Manual actions
- International targeting
- Search performance reporting

## Merchant and commerce

- Merchant Center
- Product feeds
- Product data specifications
- Free listings
- Shopping ads
- Product disapprovals
- Promotions
- Returns and shipping data
- Store availability where supported
- Merchant API

## YouTube

- YouTube Ads formats
- Video campaign objectives
- Shorts placement
- Channel analytics
- YouTube Data API
- YouTube Analytics API
- Organic upload and metadata
- Copyright and music restrictions
- Brand-safety controls
- Audience reporting

## Google exit gate

- Google mechanics mapped to canonical platform schema.
- Campaign and bidding concepts source-supported.
- Measurement and consent distinctions source-supported.
- API objects and versioning documented.
- Google vendor-performance claims labeled.
- At least five Google retrieval tests pass.

---

# 6. Sub-pack A2 — Meta ecosystem

## Measurement

- Meta Pixel
- Conversions API
- Standard events
- Custom events
- Custom conversions
- Event deduplication
- Event match quality
- Datasets
- App events
- Offline events
- Messaging events
- CRM events
- Events Manager diagnostics
- Privacy restrictions
- Business Tools terms

## Campaign architecture

- Campaign level
- Ad-set level
- Ad level
- Campaign objectives
- Conversion locations
- Performance goals
- Optimization events
- Delivery status
- Learning status
- Activity history

## Budgets and bidding

- Daily budgets
- Lifetime budgets
- Campaign budgets
- Ad-set budgets
- Advantage+ campaign budget
- Bid strategies
- Cost controls
- Value optimization
- Spend limits
- Budget-change limitations

## Advantage+

- Advantage+ sales
- Advantage+ leads
- Advantage+ app campaigns
- Advantage+ audience
- Advantage+ placements
- Advantage+ campaign budget
- Advantage+ creative
- Vendor-performance claim labeling
- Independent-validation requirements

## Audiences

- Broad targeting
- Custom audiences
- Customer lists
- Website retargeting
- Engagement audiences
- Lookalikes
- Exclusions
- Audience controls
- Audience suggestions
- Sensitive-data restrictions

## Creative and placements

- Facebook Feed
- Instagram Feed
- Stories
- Reels
- Carousel
- Collection/catalog formats
- Image ads
- Video ads
- Creative diversification
- Placement adaptation
- Advantage+ creative
- Creative reporting
- Music and media rules

## Reporting and attribution

- Ads Manager reporting
- Attribution settings
- Attribution windows
- Delayed conversions
- Breakdown limitations
- Platform-attributed versus incremental outcomes
- Conversion reporting
- Cross-device limitations
- Offline reporting

## Experiments

- A/B tests
- Lift studies
- Control groups
- Incrementality
- Minimum-data limitations
- Experiment interpretation

## Meta APIs

- Marketing API
- Insights API
- Graph API
- Instagram Graph API
- Page publishing
- Instagram publishing
- Webhooks
- Permissions
- App review
- Access tokens
- Rate limits
- Version lifecycle
- Audit logging

## Policies

- Advertising Standards overview
- Prohibited content
- Restricted content
- Personal attributes
- Misleading claims
- Special ad categories
- Political/social-issue ads
- Regulated products
- European restrictions
- Business Tools terms
- Data-use restrictions

## Meta Ad Library

- Search mechanics
- Available metadata
- Active-ad limitations
- Political-ad differences
- Creative-observation schema
- Profitability-inference prohibition

## Meta exit gate

- 20–30 qualified official sources.
- 30–50 source-supported mechanic/policy claims.
- At least ten qualifications.
- At least three playbooks.
- At least three anti-playbooks.
- At least ten scenarios.
- At least five retrieval tests.
- Paid-media expert review complete.

---

# 7. Sub-pack A3 — TikTok ecosystem

## Ads Manager

- Campaign, ad-group and ad hierarchy
- Current campaign objectives
- Manual campaigns
- Automated/Smart campaign types
- Search campaigns
- Reservation versus auction distinctions
- Campaign budgets
- Ad-group budgets
- Bidding strategies
- Optimization goals
- Delivery states
- Learning limitations

## Tracking

- TikTok Pixel
- Events API
- Web events
- App events
- Offline events
- Standard events
- Custom events
- Event deduplication
- Event matching
- Diagnostics
- Consent and privacy

## Audiences

- Broad targeting
- Demographics
- Interest targeting
- Behavior targeting
- Custom audiences
- Website retargeting
- Customer lists
- Lookalike audiences
- Exclusions
- Search keywords where supported

## Creative

- Native video formats
- Spark Ads
- Non-Spark Ads
- Video specifications
- Search-ad creative
- Catalog/product formats
- Music and commercial-use rules
- Automated creative tools
- Creative Center
- Top Ads limitations
- Creative reporting

## Reporting and attribution

- Ads Manager reporting
- Attribution settings
- Attribution windows
- View-through attribution
- Search reporting
- Delayed conversions
- Incrementality limitations
- Platform-attribution caveats

## TikTok APIs and organic

- Business API
- Marketing API
- Reporting API
- Events API
- Content Posting API
- Organic video publishing
- Account analytics
- Webhooks
- Authentication
- Rate limits
- API versions
- Creator Marketplace mechanics

## Policies

- Ad policies
- Restricted industries
- Misleading claims
- Music rights
- Branded-content disclosure
- Data-sharing rules
- Regional restrictions

## TikTok exit gate

- 15–25 official sources.
- 25–40 supported claims.
- At least three playbooks.
- At least ten scenarios.
- At least five retrieval tests.
- Vendor claims clearly labeled.

---

# 8. Sub-pack A4 — LinkedIn ecosystem

## Campaign Manager

- Campaign groups
- Campaigns
- Ads
- Objectives
- Ad formats
- Placements
- Targeting
- Budgets
- Bidding
- Optimization
- Delivery states
- Change history

## Measurement

- Insight Tag
- Conversion tracking
- Conversions API
- Event-specific conversions
- URL-based conversions
- Enhanced conversion tracking
- Lead Gen Forms
- Offline conversions
- Revenue attribution where supported
- Attribution windows
- Reporting limitations

## Audiences

- Matched Audiences
- Customer lists
- Website retargeting
- Contact targeting
- Company targeting
- Lookalikes or predictive audiences where supported
- Exclusions
- Professional demographic targeting
- Sensitive-page restrictions

## Formats

- Single-image ads
- Video ads
- Carousel ads
- Document ads
- Conversation/message formats where available
- Lead ads
- Dynamic ads
- Text ads
- Thought-leader ads where supported

## LinkedIn APIs and organic

- Marketing APIs
- Campaign APIs
- Reporting APIs
- Conversion APIs
- Community Management API
- Organization Pages
- Organic publishing
- Post analytics
- Permissions
- Partner access
- Rate limits
- Versioning

## Policies

- Advertising policies
- Sensitive data
- Lead-form requirements
- Professional-targeting restrictions
- Data-use restrictions
- Regulated industries

## LinkedIn exit gate

- 12–20 official sources.
- 20–35 supported claims.
- At least two playbooks.
- At least eight scenarios.
- At least four retrieval tests.

---

# 9. Sub-pack A5 — Microsoft Advertising and Bing

## Microsoft Advertising

- Account and campaign hierarchy
- Current campaign types
- Search ads
- Audience ads
- Shopping/catalog campaigns
- Automated campaign types where available
- Budgets
- Bidding
- Keywords
- Audiences
- Remarketing
- Customer Match
- UET
- Conversion goals
- Offline conversions
- Reporting
- Experiments
- Microsoft Advertising API
- Bulk API
- Rate limits
- Policies

## Bing search infrastructure

- Bing Webmaster Tools
- Site verification
- Sitemaps
- URL submission
- IndexNow
- Search performance reporting
- Crawl diagnostics
- Structured data
- SEO recommendations

## Microsoft exit gate

- 10–15 official sources.
- 15–25 supported claims.
- At least two playbooks.
- At least five scenarios.
- At least three retrieval tests.

---

# 10. Sub-pack A6 — Organic social publishing systems

Cover the official publishing and analytics mechanics for:

- Facebook Pages
- Instagram professional accounts
- TikTok business/creator accounts
- YouTube channels
- LinkedIn Pages
- Reddit
- Pinterest
- X
- Snapchat public/business profiles

For every platform document:

- Supported post types
- Publishing API
- Media upload
- Scheduling
- Drafts
- Captions and metadata
- Hashtags or topic fields
- Account requirements
- Permissions
- Analytics
- Webhooks
- Rate limits
- Moderation
- Deletion
- Policy restrictions
- Music/media restrictions

## Exit gate

- Canonical social-publication schema created.
- Platform-specific limits mapped.
- Organic metrics normalized.
- Engagement separated from commercial outcomes.
- At least ten publishing/API retrieval tests pass.

---

# 11. Sub-pack A7 — Email, lifecycle and deliverability

## Sender infrastructure

- SPF
- DKIM
- DMARC
- Domain verification
- Dedicated/shared IP distinctions
- Sender reputation
- Bounce handling
- Complaint handling
- Suppression lists
- Unsubscribe handling
- One-click unsubscribe
- Gmail sender requirements
- Yahoo sender requirements
- Microsoft sender requirements where documented

## Email providers

Create official packs for selected providers such as:

- HubSpot
- Mailchimp
- Klaviyo
- Customer.io
- SendGrid
- Resend
- Brevo
- another provider selected for the launch stack

For each provider:

- Contacts
- Lists/segments
- Events
- Campaigns
- Automations
- Templates
- Transactional messages
- Webhooks
- Bounce events
- Complaint events
- Unsubscribe events
- API authentication
- Rate limits
- Consent fields
- Reporting definitions

## Lifecycle mechanics

- Welcome sequence
- Activation reminders
- Trial lifecycle
- Abandonment
- Renewal
- Churn prevention
- Win-back
- Transactional versus promotional email
- Frequency caps
- Preference centers

## Exit gate

- Canonical email-event schema created.
- Deliverability requirements source-supported.
- Provider mechanics separated from strategy.
- At least three provider integrations documented.
- At least ten scenarios created.

---

# 12. Sub-pack A8 — SEO, indexing and GEO infrastructure

## Google and Bing

- Crawl control
- Robots
- Sitemaps
- Canonicals
- Redirects
- Structured data
- Search Console
- Bing Webmaster Tools
- IndexNow
- International SEO
- Mobile indexing
- JavaScript rendering
- Core Web Vitals
- Product feeds
- Search spam policies

## AI-search visibility

- Official crawler documentation
- Robots controls
- Structured-data requirements
- Publisher controls
- Citation/preview controls where officially documented
- No guaranteed GEO-ranking claims
- Separate observed AI-search behavior from official rules

## Exit gate

- Search mechanics covered by primary sources.
- GEO claims restricted to official, verifiable mechanics.
- No speculative ranking factor treated as fact.
- At least five SEO/GEO retrieval tests pass.

---

# 13. Sub-pack A9 — CMS, e-commerce and catalog platforms

Create official integration packs for:

- Shopify
- WooCommerce
- WordPress
- Webflow
- HubSpot CMS
- selected headless CMS
- selected commerce/catalog platform

For each:

- Products
- Collections/categories
- Customers
- Checkout
- Orders
- Refunds
- Discounts
- Subscriptions where supported
- Webhooks
- Marketing consent
- Pixels/customer events
- Catalog feeds
- CMS publishing
- API permissions
- Rate limits
- Data deletion

## Exit gate

- Canonical commerce-event schema created.
- Purchase/refund events map to measurement layer.
- Customer consent is preserved.
- At least three priority commerce/CMS systems covered.

---

# 14. Sub-pack A10 — Secondary paid platforms

Create official packs for:

- Reddit Ads
- Pinterest Ads
- X Ads
- Snapchat Ads
- Apple Search Ads
- Amazon Ads where relevant
- another platform justified by launch customers

For each platform, cover:

- Account hierarchy
- Campaign hierarchy
- Objectives
- Tracking
- Conversion API/tag/SDK
- Audiences
- Budgets
- Bidding
- Creative formats
- Reporting
- Attribution
- Experiments
- API
- Rate limits
- Policies
- Organic relationship where relevant

## Exit gate

- Every included platform has a minimum viable official pack.
- Platforms irrelevant to the initial launch are explicitly marked `DEFERRED`.
- No platform is described as complete based on one landing page.

---

# 15. Sub-pack A11 — Cross-platform normalization

Create canonical mappings for:

## Account hierarchy
```bash
business
→ account
→ campaign
→ ad group/ad set
→ ad
→ creative
```

- Map Google terminology.
- Map Meta terminology.
- Map TikTok terminology.
- Map LinkedIn terminology.
- Map Microsoft terminology.
- Map secondary-platform terminology.

## Objectives

- Awareness
- Reach
- Traffic
- Engagement
- Leads
- Sales
- App installs
- App actions
- Store/offline outcomes
- Video views

## Metrics

- Impressions
- Reach
- Frequency
- Views
- Clicks
- CTR
- CPC
- CPM
- Leads
- CPL
- Conversions
- CPA
- Revenue
- ROAS
- Attributed revenue
- Incremental revenue

## API concepts

- OAuth
- Access tokens
- Refresh tokens
- App review
- Permissions/scopes
- Rate limits
- Pagination
- Webhooks
- Batch requests
- Idempotency
- API versions
- Deprecations
- Retry behavior

## Exit gate

- Canonical platform model created.
- Every supported platform maps into it.
- Non-equivalent metrics are not falsely merged.
- Attribution differences remain visible.
- API errors and version changes are auditable.

---

# 16. Sub-pack A12 — Lane A playbooks

Create and review:

- Cross-platform tracking-readiness playbook
- Campaign-objective selection playbook
- Conversion-event selection playbook
- Platform-account connection playbook
- Server-side measurement playbook
- Attribution-diagnosis playbook
- Budget-configuration playbook
- Creative-format requirements playbook
- Platform-policy review playbook
- API integration playbook
- Organic publishing playbook
- Email deliverability setup playbook
- Search-indexing setup playbook
- Catalog/feed setup playbook
- Platform-change migration playbook

All playbooks remain procedural and platform-specific. They must not claim that a platform is strategically appropriate.

---

# 17. Sub-pack A13 — Lane A anti-playbooks

Create at minimum:

- “Platform reports a conversion, therefore it caused the sale.”
- “The platform recommends this setting, therefore it is optimal.”
- “More tracked events always improve advertising.”
- “Server-side tracking permits unrestricted data sharing.”
- “Broad targeting always beats controlled targeting.”
- “Automated campaigns remove the need for strategy.”
- “A visible competitor ad is profitable.”
- “High CTR means strong business performance.”
- “All platforms define conversions identically.”
- “One attribution window can be compared directly across platforms.”
- “Organic reach proves market demand.”
- “More channels always improve growth.”
- “A publishing API permits every content type.”
- “Email delivery success proves inbox placement.”
- “Structured data guarantees search ranking.”

---

# 18. Lane A evaluation set

Create at least:

- 15 measurement scenarios
- 10 attribution scenarios
- 10 policy scenarios
- 10 campaign-configuration scenarios
- 10 API/integration scenarios
- 10 creative-format scenarios
- 10 organic-publishing scenarios
- 10 email/deliverability scenarios
- 10 search/indexing scenarios
- 10 cross-platform comparison scenarios

Include cases where the correct answer is:
```vbnet
Insufficient information
Do not compare these metrics directly
Do not launch until tracking is fixed
Do not send this customer data
Do not infer profitability
Use a controlled experiment
Escalate for policy/legal review
```

---

# 19. Lane A source and claim targets

## Minimum Lane A v0.1

- 100–140 official sources
- 180–280 source-supported mechanics/policy claims
- 40 or more qualification/limitation relationships
- 15 or more completed challenge records
- 12–18 reviewed playbooks
- 15 or more anti-playbooks
- 80 or more held-out scenarios
- 25 or more retrieval tests
- 100% rights classification
- 100% exact-locator coverage
- 0 unsupported approved claims

## Recommended platform minimums

| Platform packMinimum official sources |       |
| ------------------------------------- | ----- |
| Google ecosystem                      | 25–35 |
| Meta ecosystem                        | 20–30 |
| TikTok ecosystem                      | 15–25 |
| LinkedIn ecosystem                    | 12–20 |
| Microsoft/Bing                        | 10–15 |
| Organic publishing APIs               | 10–15 |
| Email and deliverability              | 12–20 |
| SEO/GEO infrastructure                | 10–15 |
| CMS/e-commerce                        | 10–15 |
| Secondary paid platforms              | 10–20 |

Some source records may support more than one sub-pack, so totals do not need to equal the sum exactly.

---

# 20. Lane A final exit gate

Lane A may be marked `PASSED` only when:

- Required platform packs are complete.
- Deferred platforms are explicitly justified.
- Every mechanics claim has a current first-party source.
- Every policy claim has an official policy source.
- Broad landing pages are not used as sole evidence for procedures.
- Every API claim includes version and access information.
- Every volatile source has a review date.
- Vendor-performance claims are clearly labeled.
- Platform attribution is separated from incrementality.
- Organic engagement is separated from business outcomes.
- No public ad is treated as profitability evidence.
- No source-title inference is approved as operational advice.
- High-impact challenge searches are complete.
- Cross-platform mappings are complete.
- Playbooks have specialist review.
- Rights review is complete.
- Retrieval tests meet target precision and recall.
- Policy and measurement scenarios pass.
- Lane A manifest is frozen and hashed.
- Release owner approves or rejects Lane A.

Only after this:
```ini
ACTIVE_LANE = B
```

# Immediate execution order inside Lane A
```sql
A0 — Cross-platform measurement
A1 — Google gaps
A2 — Meta
A3 — TikTok
A4 — LinkedIn
A5 — Microsoft/Bing
A6 — Organic publishing
A7 — Email/lifecycle
A8 — SEO/GEO
A9 — CMS/e-commerce
A10 — Secondary paid platforms
A11 — Cross-platform normalization
A12 — Playbooks
A13 — Evaluation and release
```

