# Decisions

## 2026-10-11: Keep Market and Customers inside Overview

The user's latest instruction supersedes the separate Market/Customers preview dashboard frame. Use Overview as their common interface with canonical `tab=market` and `tab=customers` addresses, preserve investigation/filter context and forward existing links. Reuse the current research content with an optional embedded presentation; preserve existing storage, sample labels, governed controls and unrelated routes. Native history retains the mounted page frame, and Overview owns Ctrl K while embedded. [Implementation and checks](../docs/operator-ui/OVERVIEW_RESEARCH_INTEGRATION.md).

## 2026-10-11: Give activity actions an explicit button shape

The user's Inspect screenshot supersedes the activity row's borderless action-label treatment. Scope the outlined treatment to `.ct-queue .rs-attention-cta`, preserving native single-button rows, statuses and separate object-navigation links. Use 84px/34px minimum action dimensions, 8px corners and 13px medium text; retain a 32px collapse control and existing row touch targets. Verify rendered states, keyboard/touch inspection, editor collapse, reduced motion and unchanged research records in disposable desktop/phone contexts. Evidence (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity-buttons-2026-10-11/verification.json`).

## 2026-10-11: Make the attention editor one compact neutral task

The user's latest screenshot request supersedes the repeated context, colored queue statuses and 660px inline treatment of version 9. Preserve the whole activity section and application identity; replace the editor's inner frame/breadcrumbs/helper copy with one context line, one prominent question and a 720px measure. Use native audience radios whose checked state derives from the existing draft, retaining all audience names/origins and custom entry. Keep one black Save changes, quiet Cancel and a collapse chevron. Hide only the radio legend visually, preserving its accessible group name. Keep the header's DOM element stable when hints disappear so Escape returns focus; intercept radio arrows at the native section before GridList captures row navigation. Data/model/store logic and investigation relationships are unchanged. [Scoped contract](../.impeccable/surfaces/research-activity.md) and evidence (local evidence omitted from Cloud snapshot: `../reports/research-studio/attention-editor-2026-10-11/README.md`).

## 2026-10-11: Research objects share one navigation primitive

Use a research-specific `ResearchObjectLink` instead of independently styled object buttons and text actions. Compact links belong beside dense content; preview rows expose the object name, type and saved context. Existing shadcn Tooltip supplies non-interactive hover/focus context. Next.js `onNavigate` preserves in-place behavior while real URLs preserve modifier-click and copied destinations. Branch selection comes from the URL on first load, avoiding an unsolicited preference write. Keep research editing and access resolution as their existing explicit actions. [API and verification](../docs/RESEARCH_OBJECT_LINKS.md).

## 2026-10-11: Refine the accepted activity architecture with staged research controls

The Premium Research Activity & Inspector Refinement brief preserves version 8's rounded segmented workspace. Version 9 changes craftsmanship and hierarchy rather than architecture: 21px section typography, compact neutral rows, a bounded 660px inline control, saved-context suggestions, validation, explicit Save/Cancel and an unpublished session draft tied to its original revision. A shared checkpoint receipt guards immediate Undo across every affected investigation. Use the existing store/model/version machinery rather than creating another state system. Requested primitives compose existing Radix/Framer Motion dependencies; add only Sonner. [Version 9 contract](../.impeccable/surfaces/research-activity.md).

Source inspection leads with the object, actual status and concise problem, then stages the access assessment before saving. Group source/investigation/branch links spatially and place detail in one Collapsible, with one scroll body and pinned actions. Recording access cannot change content, collection or retrieval. Keep a resolved source editable while guarding its stable identity and every affected revision. Capture settled editor/inspector states, retain disposable local verification and prepare the authorized manual screenshot submission because the connected sender cannot attach images. External approval remains pending until the actual Director response says DESIGN APPROVED — STOP.

## 2026-10-11: Version 8 continuity uses real saved state and the final whole-area outline

The Final Research Continuity attachment supersedes the paired Inbox/History composition with one Needs attention / Investigations workspace. The later explicit **Whole Research activity area** clarification supersedes its no-outer-card preference. Use a 16px neutral outline around the whole section, 24px desktop and 18px/16px mobile padding, and compact 8px outlined actions including Review. Keep the inherited Market identity and Brief/Protocol integration. Adopt the requested actual React Aria queue/previews, adapted Dice Base Editable and Kibo Tree, existing Sheet, and structured comparison/audit adapters. [Version 8 authority](../.impeccable/surfaces/research-activity.md).

Retain stable source groups and explicit underlying resolution. Compare full snapshots rather than audit summaries. Restore through the existing store checkpoint path only after schema/plan validation, confirmation and an expected-current-revision check; invalidate immediate Undo after newer work. Preserve audit independently and keep its filters in full history. PRODUCT.md, DESIGN.md and design.json are unchanged; older composition/460px notes remain recorded drift. The internal verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/continuity-final-2026-10-11/FINISH-REVIEW-VERDICT.md`) clears four fixes only. The Director confirmed text receipt and DESIGN APPROVAL PENDING while awaiting images; the blocked upload invokes the authorized manual packet fallback. Production compilation is unverified. No local evidence grants external or release approval.

## 2026-10-11: Inbox and History share the document and preserve rounded geometry

The latest explicit brief supersedes the former full-width Needs attention / Recent investigations composition only. Use an integrated 40/60 Inbox/History section beneath the existing Brief and Protocol, four initial rows/events, natural document flow, one divider and stacking at 1080px. The follow-up **also keep the rounded borders** retains 24/16/12/9px page/panel/row/control corners. Reuse existing Item/Sheet/Popover and saved selectors without adding a component system. The editor, Readiness, exact requirements, grouped source commit, inspection focus, IDs, local persistence and audit remain authoritative. [Version 6 contract](../.impeccable/surfaces/research-activity.md).

Population event descriptions must reflect specified/changed/cleared before/after values while preserving original audit facts. Full History separates investigations from events and keeps local Draft/Saved plan states distinct from execution. Preserve global PRODUCT.md, DESIGN.md and design.json, recording their superseded Activity notes without refreshing identity. The internal verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW-VERDICT.md`) clears three fixes only. The current external attachment was blocked before submission; the manual packet is ready and approval is pending. No prior conversation feedback is approval for this candidate.

## 2026-10-11: Research shares the restored rounded geometry

The user explicitly requested restoring the rounded page/composer treatment across all Research components. Use a scoped shared stylesheet loaded by the root layout, with page/panel/row/control corners of 24/16/12/9px. This preserves cold-route loads and navigation between Studio, Market, Customers and Competitors. Keep Readiness within Brief, one integrated Activity list, the existing three resizable Plan panes and on-demand inspectors. The neutral palette, typography, real state, stable IDs and local persistence remain authoritative. Record only the approved geometry supplement in DESIGN.md/design.json; retain unrelated history. Source and local verification (local evidence omitted from Cloud snapshot: `../reports/research-studio/rounded/verification.json`).

## 2026-10-11: Research Continuity derives requests from saved research

The later user request supersedes the permanent 40/60 Inbox/History composition. Keep one full-width object list and on-demand inspection within the incumbent Market world. Use the same derived requirements for Readiness, grouped attention and History filters; group source dependencies by ID, kind, URL and immutable file key rather than title. Confirming access updates every affected investigation in one workspace commit, while inspecting/dismissing changes only selection. Retain exact resolution targets, revision snapshots and full audit access. [Contract and final local evidence](../docs/RESEARCH_BRIEF_ACTIVITY.md).

Preserve PRODUCT.md, DESIGN.md and design.json under the extension boundary. General agents perform the unavailable dedicated handoffs. Local verification does not establish external Director approval, source retrieval, permission grants, hosted persistence or plan execution; the manual screenshot packet awaits the actual external response.

## 2026-10-11: Overview owns the Research Studio workspace

The user requested moving Studio into Overview and populating the workspace without an added data banner. Reuse the full Studio at `/preview/overview`, keep old entry points as parameter-preserving redirects, and remove the duplicate navigation destination. Keep contextual New investigation and existing History/search actions usable. Persist the one-time initialization flag with the workspace records, preserving existing data and selection instead of replacing storage or recreating records on each load. Four editable planning investigations use the existing domain and audit functions; provider execution remains outside this change. Local verification (local evidence omitted from Cloud snapshot: `../reports/research-studio/overview/verification.json`) covers exact navigation, persistence, existing-data preservation, capacity and responsive behavior.

## 2026-10-10: One authoritative Brief with truthful local context and activity

The later complete Brief request expands the prior Inbox/History scope. Keep all optional sections in the existing Plate document, preserve Protocol functionality/sidebar/Research Plan and inherit the existing Market visual world. References use actual saved IDs; immutable attachment keys retain original browser-local bytes through replace/remove/Undo. Explicit building/rebuilding uses saved input freshness and preserves evidence-bearing branches. Attention follows underlying persisted conditions, while audit events survive the bounded Undo history and retain unknown old timestamps. This prevents duplicate Brief authority, pretend evidence and dismiss-only resolution. [Contract and verified behavior](../docs/RESEARCH_BRIEF_ACTIVITY.md).

Preserve global DESIGN.md/design.json and report their pre-existing disagreement without treating this extension as a system refresh. The general reviewer verdict (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity/finish-verdict.md`) ships only the scored audit timestamp fix. Chrome rejected the external screenshot upload; manual packet submission and explicit Director approval remain pending. General agents substitute for the unavailable dedicated review/documentation roles. No external approval, provider execution or deployment is inferred from local checks.

## 2026-10-10: Research Studio refinement stays frontend-only

The user requested implementation of the referenced visual component refinements, then explicitly constrained the work to “no backend.” Keep the existing React/Next.js three-pane Studio, local versioned plan and Market styling. Derive requirement state and diffs from actual local records; reuse existing Kibo, DndKit, React Flow and AI Elements components. Preserve live execution and retrieval as unavailable. Verification uses a separate local origin and disposable fixture so the original preview's drafts remain intact. See [component report](../docs/RESEARCH_STUDIO_COMPONENTS.md).

## 2026-10-04: Activity follows findings

The user requested the activity report above Investigation record and more curved lines. Move the actual component into the findings column so reading and visual order agree at every width. Use Reaviz smooth interpolation, which resolves to monotone curves, preserving saved points without overshooting them. Keep the selected finding inspector in its existing context column.

## 2026-10-04: Shared light workspace with explicit preview fixtures

The user's request to improve Market spacing, match the other screens and add test data supersedes the earlier fixed 164px/compact geometry and empty Market preview. Preserve the light reference's hierarchy while using a 208px rail, readable type, 24px gaps and responsive two-column analysis. The user subsequently pinned the resulting Market screenshot for the entire app. Reuse its actual navigation/frame through WorkspaceFrame and ResearchLayout, with contextual Strategy/Work links and a Workspace tools disclosure; preserve the content topology of each workflow. Close mobile navigation before opening Search so competing dialogs do not hide the active search. Adapt the supplied incident card to saved research counts; do not show fictitious incident metrics, convert missing data to zero or treat added preview cycles as live research. Synthetic sources and disabled execution remain explicit. [Implementation](../docs/operator-ui/MARKET_SPACING.md).

## 2026-10-04: Supplied Market image governs the layout geometry

The user's latest correction explicitly asks for the uploaded layout to be copied. This supersedes the initial combined Market / Customers composition. Keep a 164px light rail, compact heading with the required scope switch, left summary and seven-column table, and a 312px right history/inspector column. Move setup controls into disclosures instead of inserting new rows above the reference's primary content. Preserve saved data and governed controls; unassessed fields and sparse sample data must not be replaced with the reference's illustrative business claims. Original inline SVG plots only actual saved cycles and does not invent missing months. See [current layout and evidence](../docs/operator-ui/MARKET_REFERENCE_LAYOUT.md).

## 2026-10-04: One light Market workspace with two research scopes

The user's later light redesign request and uploaded Market reference supersede the earlier dark direction for Market and Customers. Consolidate navigation under Market, with accessible Market / Customers tabs sharing one findings/context layout. Preserve existing customer deep links, explicit scope assignment, saved record identities and all governed execution paths. Use the installed Efferd/shadcn frame and primitives with scoped light tokens, including portals; do not invent trend, confidence or business-impact data. See [implementation and evidence](../docs/operator-ui/MARKET_CUSTOMERS.md).

## 2026-10-04: Scoped Research identity from Efferd and shadcn

The user rejected the inherited light layout, requested a complete redesign, then selected shadcn black and softer corners. These explicit corrections supersede the attachment's light palette and 4–8px panel defaults for Research. Compose the free Efferd Dashboard 2/App Shell 2 hierarchy with actual shadcn Sidebar, Card, Table, Tabs, Dialog and Sheet primitives; public Pro previews are structural references, not licensed source. Use neutral dark tokens, a vertical five-view rail, inset scrolling canvas, 16px panels and 8px controls. Keep other workspace identities and the existing tenant, evidence-version, budget, consent and experiment approval rules. Record this as a scoped supplement to DESIGN.md and its sidecar. Local evidence and remaining integration boundaries: [Research design](../docs/operator-ui/RESEARCH_DESIGN.md).

## 2026-09-30: Three areas, primary tasks and contextual supporting views

The user requested a professional, intuitive layout and independent Luna proposals. The three proposals agreed that Intelligence, Strategy and Execution should form a learning loop, with research able to shape the idea and audience before a complete business profile exists. Use the user's three-area table as the navigation contract: Research, Assumptions and Knowledge; Overview, Direction, Opportunities, Priorities and Roadmap; Production, Experiments and Performance. Put Growth Constraints inside Direction, production subviews inside Production and result/review subviews inside Performance. Keep every original route and governed transition reachable. Prefer a question-first entry and optional research summaries over a mandatory sources-first chain or a flat list of all resources. This supersedes the primary navigation order from 2026-09-26 and the five-area layout from 2026-09-20 for the modern workspace; legacy surfaces and authority boundaries remain. Verification and captures are in [Workspace organization](../docs/operator-ui/WORKSPACE_ORGANIZATION.md).

## 2026-09-30: One Knowledge destination, distinct claims and original evidence

The user requested combining evidence and knowledge while assumptions become knowledge through validation. Replace separate navigation destinations with Knowledge containing Reviewed claims and Evidence library. Keep assumptions separate and confidence attached to them. Prefer reusable original observations and exact relationship links over copied evidence text or inference from shared sources. Preserve evidence that predates a claim through an unlinked library view, and preserve contradictions through original edge labels. Claim validation keeps its existing ID, evidence and review history. Connected actions continue through existing governed reviews; sample mutations are temporary. This supersedes the separate Evidence destination accepted on 2026-09-26, without changing underlying evidence/claim categories or approval rules. Tests and browser captures are documented in [Workspace intelligence](../docs/operator-ui/INTELLIGENCE.md).

## 2026-09-30: Confidence describes assumptions, evidence retains its context

The user explicitly corrected evidence confidence labels. In Context, reserve confidence badges and filters for assumptions; observations/results carry their recorded status, source, date and limitations. Knowledge carries verification/review status and source coverage. Keep stored confidence fields for compatibility, without using them to grade evidence or flag observations as weak. Research confidence labels describe interpretations. This supersedes the shared confidence presentation in the original intelligence design; it does not weaken existing claim validation or action approval rules. Local tests cover legacy low-confidence evidence and recorded conflicts, and browser checks cover the shared list/inspector on desktop and mobile.

## 2026-09-26: Sources through results, with validation and evidence feedback

The user specified Sources → Evidence → Assumptions → validation → Knowledge → Direction → Bottlenecks → Priorities → Roadmap → Results, with results returning as new evidence. This supersedes the Context order Sources, Knowledge, Assumptions. Keep Focus as a summary and Graph/Gaps as inspection tools. Use one shared navigation definition and project existing evidence and execution outcomes with their original classifications. Sample claims must pass explicit evidence review before promotion; connected record authority remains with the existing review services. A completed task or reported outcome alone does not establish knowledge. See [Decision flow](../docs/operator-ui/DECISION_FLOW.md).

## 2026-09-26: One planning identity, separate authority and outcome states

The requested five-tab Strategy workspace shares one tenant-scoped, versioned planning aggregate. A priority gains a commitment under the same ID when explicitly approved, initially in Next; approval does not authorize execution or consume cycle capacity. Allocation to Now checks capacity and dependencies, while actual execution status remains owned by the existing execution record. New research and execution drafts save atomically with their planning links. Direction revisions preserve the approved version until review and flag downstream approvals afterward. Context references retain original IDs and versions, including supporting source changes; an unavailable execution record cannot establish dependency completion. Reject separate per-tab stores, inferred metrics, automatic launches and silently promoted outcomes. Local tests and reference captures support the implementation; hosted release remains a separate integration step. See [Strategy workspace](../docs/operator-ui/STRATEGY_WORKSPACE.md).

## 2026-09-20: personal subscription connections for reasoning agents

The user requested ChatGPT and Claude in Channels, using each user's account. Use official Codex App Server managed authentication and the unmodified Claude Code login/runtime; do not capture session tokens or reimplement provider OAuth. A separate persistent process owns private tenant/user credential directories because serverless web requests cannot retain live login processes. Pin the selected provider to each new run, use its original actor, preserve consent/approval boundaries, and reject legacy runs rather than silently changing billing. Keep an exclusive durable dispatch marker to stop uncertain duplicate inference. Claude's current callback requires sign-in on its agent host; generic remote Claude OAuth is not claimed. Tests use disposable accounts and simulated inference. Sources, deployment requirements and remaining activation are in [AI accounts](../docs/operator-ui/AI_ACCOUNTS.md).

## 2026-09-19: three connected views of existing knowledge and work

The user rejected the flat Business register and chose a knowledge-hub reference with collections and agents. Keep Business readable, put reference-style knowledge browsing in Brain, and retain actual work in Execution. Share saved record IDs and evidence rather than copying data between views. Existing role prompt files are definitions, not proof of runtime activity; only stored strategist runs can expose per-run context. Preserve original global navigation and separate candidate review from canonical fact confirmation. No schema change or permission expansion is needed. See [direction and verification](../docs/operator-ui/KNOWLEDGE_HUB.md).

## 2026-09-19: Explorer scope is the Business tab

User clarification supersedes the shared-shell part of the earlier explorer decision. Preserve Operator Desk navigation and all other section layouts; mount the record explorer only inside the connected `/brief` route. Keep app navigation/account actions outside the local record-view sidebar, with one main landmark and separate mobile controls. Local build, type/lint and isolated desktop/phone checks verify the boundary.

## 2026-09-19: Business brief as a record explorer

The user's explorer brief supersedes the connected cabinet layout. Keep one business navigation, derive saved views from stable record identities, and expose the full active collection independently of the seven-question shortlist. Keep review and fact promotion separate and server-authorized; do not manufacture dates or file metadata. Use native history for URL state and business-scoped session scroll positions. Browser verification uses an isolated Next.js fixture app because no authenticated local database was available. Preventing React's automatic form reset preserves failed decisions and corrections. Evidence and remaining live checks: docs/operator-ui/BRIEF_EXPLORER.md.

## 2026-09-19: keep fingerprint, remove overview folders

The owner selected the existing fingerprint design but rejected the three folder-shaped overview metrics. Remove only their decorative image layer and use normal-flow white cards matching chart panels. Preserve real data and unavailable/unknown states; do not restore demo figures or alter the Business cabinet.

## 2026-09-19: combine compiled public configuration with runtime server secrets

The first hosted save after configuring the owner-approved Preview secret failed because `NEXT_PUBLIC_APP_URL` was compiled by Next but absent from `process.env` enumeration. Reuse `getPublicEnv()` direct references and merge them with runtime values before server validation. Do not hard-code a deployment URL or weaken validation. Two regression tests cover successful merging and continued rejection of a missing server credential. The corrected preview saves real setup and content drafts; AI and paid-ad flags remain false. No schema, production alias, provider authorization or spending change was required.

## 2026-09-17: channel portals reuse Execution without inventing connections

The owner requested account/tool portals and delegated organic selection to Nexas Work's product description. Use TikTok, Instagram and YouTube for demonstration hypotheses, Facebook/LinkedIn for teacher-facing hypotheses, and separate Meta/Google/TikTok ad setup. Keep setup and preparation inside the existing scoped Execution record/version model instead of introducing a second work queue or fake browser-local connection toggles. Checklist completion is operator reported; OAuth, provider access and dispatch remain unconfigured. Draft recipes authorize no publishing, messaging, paid generation or ad spend. Current platform docs supersede older Google Ads developer-token setup instructions. Existing server persistence needs its server credential before hosted save/reload can be claimed. Details and evidence: [Channels](../docs/operator-ui/CHANNELS.md).

## 2026-09-17: Preserve the selected artwork while replacing its demo data source

The owner requested the final fingerprint and Blender piece in the connected app. Reuse the existing fingerprint mask/palette and ceramic cabinet instead of generating new artwork. The fingerprint legend reports actual evidence counts, not the old sample goal percentages. Geometry remains decorative and explicitly described. Cabinet sections/cards read canonical tenant-scoped records and active owner instructions; they do not import the fictional business catalog or use browser-local business copies. Keep extraction candidates in their separate review flow so a layout change cannot promote their authority.

Local authenticated inspection verified the real 8/3/10 evidence counts and 29 total cabinet records. It exposed hidden record details after a card click, search masking selected results, and an inherited flex alignment shrinking the record panel. Fix those interactions with stable record-ID focus handling, clearing search on selection, and full available panel width. Reuse accessible section links, mobile deferred loading, reduced motion, and the poster failure path. Preview publication preserves existing production/database/spend boundaries. Details and evidence: `docs/operator-ui/CONNECTED_DESIGN.md`.

Accepted project decisions are append-only. If a decision changes, add a new entry that names the superseded decision and update `STATE.md`.

## Decision: 2026-09-05, bounded paid-canary candidate

The user's paid-canary mission authorizes a separate, disabled-by-default consequential source
path with exact human approval and fixed spend governors. This supersedes the earlier source-only
restriction on implementing action ports, but does not authorize provider access, publication,
deployment, or spend. Existing advisory/DRAFT-only callers retain their restricted capabilities.
Reproduced regression failures support account-local spend coverage, repeated live creative hash
checks, explicit nonzero funding IDs, rejection of partial spend pages, and immediate exact-run
stop requests when Measurement cannot be loaded. Production health derivation and operational
composition remain required. See the paid-canary readiness report for the evidence boundary.

## Decision — 2026-08-20

**Context:** The project needed a durable source of truth before application implementation.  
**Decision:** Establish a measurement-first, governed documentation workspace; begin future engineering with a modular monolith, multi-tenant data model, source registry, Product Brain, and Experiment Ledger.  
**Alternatives considered:** Scaffold the dashboard first; build many autonomous agents first; initialize external services immediately; begin by cloning the visible breadth of another platform.  
**Rationale:** Measurement, provenance, tenant isolation, and replayable experiments are prerequisites for trustworthy learning and execution. The documentation task explicitly excludes application scaffolding and external-service initialization.  
**Consequences:** Implementation remains not started. The first engineering work must define outcomes and data contracts before channel or interface breadth.  
**Revisit when:** The first complete closed loop exposes a demonstrated architecture limit or an explicit user decision changes the scope.

## Decision — 2026-08-20

**Context:** The permanent workspace needed a repeatable objective integrity check before application code could rely on its documents.  
**Decision:** Use `scripts/check-docs.mjs` as the Phase 0 check for the required document inventory, non-empty files, and local Markdown-link targets; initialize this documentation-only repository in Git.  
**Alternatives considered:** Rely on a one-time manual directory review; add a heavy documentation-site generator; delay version control until application code exists.  
**Rationale:** A small Node script can run locally and in future automation without introducing a documentation platform or changing the accepted architecture.  
**Consequences:** Documentation additions must keep local links valid. The initial Git history has a clear pre-application checkpoint.  
**Revisit when:** Documentation needs anchor validation, generated API references, or another verified documentation requirement beyond local file links.

## Decision — 2026-08-20

**Context:** Phase 1 needs a secure, narrow tenancy foundation without implementing later intelligence modules.
**Decision:** Use a Next.js App Router modular monolith, Supabase Auth/PostgreSQL, roles `owner/admin/editor/viewer`, RLS on all Phase 1 tables, a default-deny membership model, audit logs append-only for browser/authenticated clients, and Inngest for a typed idempotent health-check job.
**Alternatives considered:** Client-side role checks; a broad membership-management API; a service-role browser client; early microservices; an untested application-only tenant filter.
**Rationale:** Server-side checks plus PostgreSQL RLS provide defense in depth while keeping the first deployable application small. The settled interface requires `editor`; it supersedes the earlier draft word `member` for the non-administrative role.
**Consequences:** Direct membership changes require a dedicated future secure function. The trusted service role can technically mutate audit rows, but the current server-only audit helper exposes insert-only behavior. Phase 2 tables must retain `tenant_id`, RLS, and the same database-authoritative access model.
**Revisit when:** Local pgTAP results expose a policy issue, a reviewed membership-management workflow is required, or measured workload supports a service boundary.

## Decision — 2026-08-20

**Context:** Supabase may be configured either to require email confirmation or to return a session at signup, and passwords are exact credentials rather than normalized identity data.
**Decision:** Route signup to tenant onboarding only when Supabase returns a session; otherwise show the confirmation message. Trim email and navigation fields, but preserve password input exactly. Use a shared pending button for server-action forms.
**Alternatives considered:** Always show the confirmation message; trim every field through one form helper; rely on a browser-only loading flag in each form.
**Rationale:** This reflects the actual Auth result, prevents accidental credential changes, and prevents duplicate submissions with one accessible, reusable implementation.
**Consequences:** Signup behavior stays correct for both confirmation settings, while test coverage protects the session branch and raw-password boundary.
**Revisit when:** Passwordless authentication or a different account-confirmation contract is introduced.

## Decision — 2026-08-20

**Context:** The project needs an operational memory boundary before any source ingestion, research, generation, or campaign execution is allowed.
**Decision:** Keep PostgreSQL authoritative; implement an empty provenance-preserving schema with RLS on every Phase 2 table, a derived full-text projection, separate facts and hypotheses, centralized transactional state transitions, and a deterministic stored-record Context Builder. Do not add embeddings, production knowledge, source bodies, external APIs, or AI calls in this phase.
**Alternatives considered:** Seed example marketing playbooks; add vectors before authoritative records; let individual services update memory states; use a client-trusted tenant ID; fold hypotheses into confirmed facts.
**Rationale:** Tenant isolation, legal source rights, review, immutable transition history, and reproducible retrieval are prerequisites for trustworthy knowledge work. An intentionally empty foundation makes the absence of evidence visible.
**Consequences:** Local pgTAP execution remains a required gate before manual production knowledge is added. Future semantic retrieval must stay a secondary index and preserve all scope, rights, review, and expiry controls.
**Revisit when:** Docker-backed database verification passes, a reviewed source-handling workflow is approved, or evidence shows that full-text retrieval is insufficient.

## Decision — 2026-08-20

**Context:** Local Docker remained unavailable, but migration and RLS behavior needed live database evidence before further product work.
**Decision:** Use a new empty hosted Supabase development project scoped through the repository's `.mcp.json`; apply reviewed migrations there, retain zero production knowledge rows, and keep local Docker verification as a parity check rather than the only verification path.
**Alternatives considered:** Continue with static-only checks; reuse an unrelated Supabase database; wait indefinitely for local Docker; add real sample knowledge to make testing easier.
**Rationale:** A dedicated empty project provides live PostgreSQL, Auth, RLS, pgTAP, generated types, and advisors without mixing accounts or data boundaries.
**Consequences:** Phase 1 has live database evidence. Phase 2 defects found by diagnostic runs are corrected, but its complete 57-assertion suite still needs a clean rerun. Hosted and local migration histories must both be treated as controlled development state.
**Revisit when:** The corrected Phase 2 suite passes, a production project is provisioned, or local Docker becomes available.

## Decision — 2026-08-21

**Context:** Phase 3 required public research without converting public access into a license to retain or train on source content.
**Decision:** Store this first candidate as `REFERENCE_ONLY`: metadata and original paraphrased notes are allowed, while excerpts, full text, embeddings, fine-tuning, redistribution, and commercial source reuse are disabled by default and enforced in the schema.
**Alternatives considered:** Treat public documentation as public domain; retain short excerpts by default; postpone rights fields until an import is requested.
**Rationale:** Explicit permissions make an uncertain right visible and stop derived uses before a human rights review can occur.
**Consequences:** The candidate is useful for review and citation but cannot become a source-body or embedding corpus without a separate license and frozen manifest.
**Revisit when:** A qualified rights/legal reviewer approves a specific source class and its exact permissions.

## Decision — 2026-08-21

**Context:** The candidate meets structural counts but has no qualified reviewers, no approved claims, and no executed baseline or live retrieval evaluation.
**Decision:** Freeze it as `Marketing Core v0.1 Candidate`, not `RELEASED`.
**Alternatives considered:** Label it released because the JSONL validator passes; hide incomplete cases; mark candidate claims approved by automation.
**Rationale:** A deterministic structural check cannot replace expertise, rights review, empirical evaluation, or accountable release approval.
**Consequences:** The release manifest lists explicit blockers and rollback keeps the Phase 2 production knowledge tables empty.
**Revisit when:** All recorded blockers resolve against the exact manifest or a new frozen version.

## Decision — 2026-08-22

**Context:** Lane A and Lane B each completed their isolated deterministic candidate gates and needed to become available from the repository's default branch.
**Decision:** Merge both frozen lane histories into `main` while preserving their separate manifests and keeping all production import, human review, live evaluation, and release gates open.
**Alternatives considered:** Leave completed candidates only on feature branches; combine or rewrite their datasets during the merge; label the merged state as released.
**Rationale:** Source-control integration makes the reviewed work durable and accessible. Keeping the lane hashes separate preserves reproducibility and prevents a Git operation from being mistaken for evidence or release approval.
**Consequences:** `main` contains both candidate families, but production knowledge remains empty and a new cross-lane candidate must be explicitly reconciled, evaluated, reviewed, and approved.
**Revisit when:** A frozen cross-lane manifest passes its recorded human, model, live-retrieval, rights, and release-owner gates.

## Decision — 2026-08-23

**Context:** Eight independently frozen candidate lanes needed to support cross-lane decisions without flattening platform mechanics, science, cases, procedures, frameworks, current prevalence, diagnostic research, and open-media discovery into one evidence class.
**Decision:** Freeze `Marketing Core v0.3.0-candidate.1` as a separate, reference-only synthesis. Preserve exact originals and hashes; keep knowledge type separate from memory state; reconcile semantic duplicates through stable clusters; retrieve contradictions and qualifications; and require explicit decision contracts for candidate playbooks. Keep model/live evaluation, import, and production release unauthorized.
**Alternatives considered:** Concatenate every lane; merge semantic duplicates by deleting originals; rank all claims with one numeric truth score; allow recent creative or open-media records to outrank stronger evidence; wait for Lane H or first-party Lane J before performing any synthesis.
**Rationale:** Typed reconciliation makes the completed professional knowledge usable while preserving provenance, uncertainty, context, rights, and the difference between a prior and first-party proof.
**Consequences:** The candidate can support structured offline review and future retrieval evaluation, but it remains blocked on qualified human, rights/legal, authorized live-system, import, and release-owner gates. Lane H remains deferred and Lane J remains unstarted.
**Revisit when:** A human or live-evaluation gate resolves, evidence exposes a taxonomy or routing defect, first-party experiments begin, or an authorized import plan is approved against the exact manifest.

## Decision — 2026-08-24

**Context:** A deterministic Private Product Brain prototype was built outside the authoritative application checkout and needed a truthful integration boundary before entering `main`.
**Decision:** Store PB0 and v0.1 as offline contract and evaluation candidates. Keep PostgreSQL, RLS, Phase 2 authoritative records, and the authenticated Context Builder unchanged; require a separate reviewed integration step before any migration, UI wiring, live onboarding, or production use.
**Alternatives considered:** Treat the JSONL projection as production authority; replace the existing Context Builder; add an immediate migration; omit the prototype because it is not yet application-integrated.
**Rationale:** The candidate proves deterministic provenance, review, retrieval, website-safety, and experiment-ledger boundaries without falsely claiming database or tenant-runtime integration.
**Consequences:** The repository gains a replayable Product Brain specification and safety suite, while production data and behavior remain unchanged. Future work must map the candidate contract onto existing database entities instead of creating a competing authority.
**Revisit when:** A reviewed Product Brain persistence and UI integration plan passes RLS, hosted database, authenticated retrieval, export, deletion, and rollback checks.

## Decision — 2026-08-24

**Context:** The frozen v0.3 synthesis was internally consistent but its router, evidence policy, answer packet, and playbook safeguards were declarative rather than joined in an executable decision boundary.
**Decision:** Preserve every frozen lane and v0.3 artifact; freeze a separately versioned v0.3.1 control overlay pinned to both the v0.3 evidence hash and the executable control hash. Require authoritative route/evidence/link/recheck indexes plus typed measurement, business-outcome, and consequential-action controls.
**Alternatives considered:** Rewrite v0.3 in place; add scenario-specific prompt patches; treat passing structural validators as sufficient; begin Product Brain work before hardening.
**Rationale:** One small executable boundary fixes many reproduced failures while preserving provenance and the Step 1 scope. Hashing the code and data prevents either half of the control candidate from drifting independently.
**Consequences:** The deterministic overlay passes 103/103 audit tests. Consequential action authority is fail-closed until a trusted server/database adapter exists; import, model/RAG evaluation, human review, rights/legal review, first-party proof, and production action remain unauthorized.
**Revisit when:** An authorized live retriever/model harness exists, private Product Brain design starts, or evidence shows the typed boundary is insufficient.

## Decision — 2026-08-29

**Context:** Measurement needed a minimum trustworthy observation boundary before growth diagnosis, experiments, persistence, or live connectors.
**Decision:** Implement Measurement M0 as provider-neutral offline contracts, pure validators, row-isolated manual adapters, adversarial synthetic fixtures, affected-use fail-closed quality gates, separate behavioral and financial records, separate derived attribution claims, and immutable SHA-256-pinned snapshots. Defer database migrations, RLS enforcement, live connectors, Product Brain and Experiment Ledger integration, diagnosis, and actions.
**Alternatives considered:** One unified event stream; mutable canonical records; provider-owned metric definitions; attribution stored as outcome truth; M0 database migrations or live connectors; event-only snapshots.
**Rationale:** Trustworthy outcomes require explicit definitions, provenance, correction lineage, completeness, identity uncertainty, late-data handling, and reproducibility before infrastructure or provider semantics can become authoritative.
**Consequences:** M0 can reject unreliable offline data and produce reproducible observation envelopes, but it cannot claim database enforcement, production connector reliability, causal effects, diagnosis, or action readiness.
**Revisit when:** A data owner approves the first business definitions, a persistence/RLS milestone is authorized, or provider-sandbox evidence exposes a contract gap.

## Decision — 2026-08-30

**Context:** Decision Context must combine private Product, exact Measurement, and routed Professional evidence without letting a caller convert a plausible payload into trusted authority.

**Decision:** Build decision evidence only through authenticated server readers and database-enforced tenant/business scope. Treat canonical hashes as immutable identity and consistency checks, not as authorization, evidence eligibility, review, or action authority.

**Alternatives considered:** Accept a caller-built evidence bundle; trust a matching caller-supplied hash; reconstruct PostgreSQL financial values through JavaScript numbers; let later diagnosis code fetch or reinterpret authority independently.

**Rationale:** A payload can hash consistently while still being unauthorized, incomplete, stale, or numerically lossy. Server-derived membership, RLS, exact PostgreSQL record hashes, and the existing Product/Professional gates keep identity and authority separate.

**Consequences:** Decision Context owns concrete read-only readers; exact `numeric(38,0)` values cross the boundary as text; Growth consumes the verified bundle without replacing its authority; actions remain disabled. Live migration, RLS/hash RPC, and staging evidence are still required.

**Revisit when:** An authorized staging run exposes a boundary gap or a later trusted action system requires a separately reviewed capability contract.

## Decision — 2026-08-31

**Context:** Eight parallel tracks now provide stronger nonproduction database, extraction, retrieval, planning, connector, launch-definition, and observability evidence, but live business and release gates remain incomplete.

**Decision:** Integrate the tracks as one reviewable source candidate while keeping real-business pilot status `NO` and every action, spend, publishing, campaign-mutation, production-deployment, and global lesson-promotion capability disabled.

**Alternatives considered:** Treat 179 passing staging assertions as pilot approval; enable read-only provider accounts before launch definitions and ownership are signed; promote the perfect frozen extraction score as open-web proof; enable planner output as executable work.

**Rationale:** Database correctness, fixture performance, synthetic provider conformance, and a Ledger-compatible draft prove different bounded properties. None supplies business consent, live provider behavior, Professional quality, operational readiness, human approval, or consequential authority.

**Consequences:** The integration can proceed through pull-request CI and governance review, while live provider, customer, launch, concurrency, observability, model, human, and legal gates remain explicit blockers. The roadmap estimate is 72%, not a release-readiness percentage.

**Revisit when:** Both required GitHub checks and branch protection pass, Ledger concurrency is verified, launch definitions and owners are signed, live read-only provider evidence exists, observability is approved, and the remaining human/release gates close.

## Decision — 2026-09-02

**Context:** Decision Context, Growth Diagnosis, Experiment Planner, and Experiment Ledger existed as separate governed components, but combining them risked turning an advisory proposal into implied execution authority.
**Decision:** Compose them only in a server-only, read-only evidence path that can persist the exact immutable Ledger `DRAFT`. Treat Planner v1 value and confidence fields as authored heuristics that must cite the exact supporting record set and required metric versions. Expose no approval, transition, execution, spend, publishing, campaign, result, or lesson-promotion port.
**Alternatives considered:** Accept caller-built evidence bundles; let a valid plan advance Ledger state; rank uncited value estimates; add disabled action methods for later use.
**Rationale:** A valid proposal is not authorization. Removing capabilities is a stronger boundary than relying on a runtime flag, while exact evidence pins make subjective ranking assumptions reviewable.
**Consequences:** The source can create a reviewable experiment draft from verified evidence without enabling consequential behavior. Ranking quality, live database composition, human judgment, and business outcomes remain unproved.
**Revisit when:** Human-assisted evaluation, real provider/customer evidence, Ledger concurrency, and a separately reviewed capability contract justify a new authority boundary.

## Decision — 2026-09-02

**Context:** The newest cycle improves source boundaries and controlled evaluation, but Professional retrieval remains far below target and current database/provider/human/customer evidence is absent.
**Decision:** Keep the integrated candidate read-only, advisory, and local; accept only safe reproducible improvements; keep pilot status `NO`; and record every live or human gate as `NOT_EXECUTED` or `PENDING_HUMAN_LABELS` instead of inferring readiness from synthetic scores.
**Alternatives considered:** Continue benchmark tuning until an arbitrary score moved; call the expanded controlled suites production evidence; begin a real-business pilot using historical database results.
**Rationale:** Retrieval quality is an internal engineering gap, while database, provider, ownership, privacy, and operational proof are separate external gates. Neither kind can substitute for the other.
**Consequences:** The candidate can be reviewed as stronger source code but cannot be presented as production-ready, pilot-ready, or outcome-proven. Consequential authority remains absent.
**Revisit when:** Frozen and blinded retrieval improves materially, the exact current database boundary passes, live read-only providers and production telemetry are verified, and human/customer gates are approved.

## Decision — 2026-09-05

**Context:** Current-schema Product regression fixtures need newer APIs, while historical
release materializers hash-pin the earlier fixture bytes.
**Decision:** Preserve historical files and migration-boundary tests unchanged; put explicit
current-schema copies in `tests/database-current` and include them in the current DB command.
**Alternatives considered:** Rewrite frozen fixtures or omit Product regression at the current boundary.
**Rationale:** Historical integrity and current compatibility are distinct properties requiring both checks.
**Evidence:** Current local PostgreSQL suite passes 14 files / 796 assertions.
**Consequences:** CI tests both boundaries; no frozen benchmark labels or evidence are relaxed.
**Revisit when:** A future migration changes another historical API.

## Decision - 2026-09-06: Operator reference emulation

**Context:** The user requested close visual emulation of outstanding comparable apps, with Astra xhigh advising.
**Decision:** Use inspected Signalry surface hierarchy and Nexus navigation, informed by the Pinterest task-dashboard context column. Retain teal, system typography, source evidence, missing values, and execution boundaries.
**Alternatives rejected:** Decorative/fabricated charts and a new design dependency.
**Evidence:** docs/operator-ui/REFERENCE_REDESIGN.md; reference-final screenshots; Astra screenshot critique; successful production build.
**Revisit when:** User feedback or authenticated workflow testing shows a concrete navigation/density issue.

## Decision - 2026-09-06: Outcrowd and SVG direction supersedes the first pass

**Context:** The user said the first result felt bland and insufficiently similar to its references, selected Outcrowd, supplied layered folder cards, then explicitly requested SVG assets instead of photos.
**Decision:** Use Signalry's horizontal dashboard composition, BrandBook's contrasting dark/yellow panels, and the supplied folder silhouette with live metrics. Author six SVG assets for product, research, profile, and folders. Stop the advisor and omit UI/UX skills as requested.
**Evidence:** docs/operator-ui/REFERENCE_REDESIGN.md; direct production screenshots; 35 browser checks; successful build and targeted static checks.
**Consequences:** The prior sidebar/teal/system-font visual acceptance is superseded. Higgsfield photographs generated before the SVG-only instruction are excluded. Product values and source boundaries remain intact.
**Revisit when:** The user gives visual feedback or a real authenticated workflow exposes a layout limitation.

## Decision - 2026-09-06: Copy the Signalry sample content after explicit clarification

**Context:** The accepted brief originally retained Operator Desk's data. The user then explicitly selected “Copy Signalry’s exact metrics and content.”
**Decision:** Show the requested reference dataset on the default demo page while preserving authenticated business calculations, routes, source evidence, and existing demo scenarios. Keep the synthetic-demo notice. Copy visible numbers verbatim; treat unlabeled plot shapes as visual approximations and omit cropped-out goal values.
**Alternatives rejected:** Continue using the three business metrics after the user's correction; substitute screenshot values into real business measurements; invent unseen chart data.
**Evidence:** User clarification; supplied image; `docs/operator-ui/SIGNALRY_MATCH.md`; passing build, five viewport checks, and 35 workflow checks.
**Next action:** Review the local production preview against the supplied image.

## Decision — YYYY-MM-DD

**Context:**  
**Decision:**  
**Alternatives considered:**  
**Rationale:**  
**Consequences:**  
**Revisit when:**

## Decision: 2026-09-06, continue the reference Overview

The user clarified that this work should extend the existing Overview rather than redesign it, then requested custom SVG visuals and rejected generic icons and stock action-card patterns. Preserve the five reference metrics and chart layout; add a covered-channel directory, expandable metric definitions, a saved watchlist, local campaign/target controls, and an SVG journey with explicit sample/missing-data states. Channel coverage is a knowledge-library statement, never evidence of account connection. Separate reference scopes do not establish attribution or derived rates. A generic three-action card row and pastel initial tiles were removed. Final production browser checks, the build, targeted lint, and the existing 35-check workflow suite pass. See `docs/operator-ui/OVERVIEW_CONTINUATION.md`. Review the Overview before resuming the earlier Business-page request.

## Decision: 2026-09-06, scoped teal Overview identity

The user approved only a KPI-strip rework, a slightly different teal funnel, and subtle palette changes elsewhere. This supersedes the exact-copy composition for those two elements: three primary metrics and two supporting cost metrics; horizontal tapered teal stages. Values, percentages, functional controls, and other pages remain. Teal becomes the Overview accent while blue/lavender charts and restrained coral problem states remain. Verification: production build, targeted lint, five-width reference controls, desktop/phone visual checks. See `docs/operator-ui/OVERVIEW_CONTINUATION.md`.

## Decision: 2026-09-06, adapt highlighted Overview panels

The user explicitly selected the traffic, spending, campaign, and goal panels for adaptation to the teal visual identity. Preserve samples and interactions; round illustrative traffic corners, name channels with slim relative bars, simplify campaign disclosure, and replace folder goals with labeled percentage tracks. Remove the copied unitless spending axis instead of implying exact spend. Build, targeted lint, and both browser suites pass at five widths. See `docs/operator-ui/OVERVIEW_CONTINUATION.md`.

## Decision: 2026-09-06, preserve folder goals

The user explicitly wants the layered folder shapes retained, with only the palette adapted. This supersedes the preceding goal-track replacement. Restored teal, soft-blue, and muted-coral folders with readable dark labels and unchanged percentages. Build passes; preview visually reviewed. See `docs/operator-ui/OVERVIEW_CONTINUATION.md`.

## Decision: 2026-09-06, neutral KPI strip

User requested black and white specifically for the highlighted KPI strip. Neutralize its accents, ROAS value, badges, borders, and supporting-row background while retaining the chosen chart and folder colors. Only `app/marketing-overview.css` changed. Build and desktop/phone capture checks pass.

## Decision: 2026-09-06, channel-specific spending colors

The user's new spending-panel reference authorizes distinct cyan, blue, green, purple, and orange channel bars, superseding the earlier uniform lavender/teal spending treatment only. Keep other panels and data unchanged. Production build passes and preview was visually inspected.

2026-09-06: User requested red/green on the KPI percentage badges. This supersedes monochrome badges only, preserving black/white KPI values and surfaces. CSS-only change; build passes.

2026-09-06: Remove decorative KPI dashes at user request. Labels and values provide sufficient hierarchy; retain separators and colored change badges. CSS-only change; build passes.

## Decision: 2026-09-06, contour fingerprint selected

The user rejected a basic ring, requested more creative options, and selected option 5: a contour fingerprint. This supersedes the prior folder direction and the interrupted ring sketch. Use 100 deterministic contour strokes with 42 teal, 34 blue, and 24 coral, plus explicit labels. Only stroke count represents percentage; geometry is decorative. Place goals left and campaigns right, preserving mobile reading order and target controls. Build, lint, count/order checks, five viewport widths, and target dialog pass. See `docs/operator-ui/OVERVIEW_CONTINUATION.md`.

## Decision: 2026-09-06, detailed reference fingerprint and rounded colors

The user requested the actual irregular fingerprint shape from their supplied image, followed by rounded color regions and three quieter colors that suit the background. Trace the reference into a static SVG mask and apply overlapping radial washes in slate, lavender, and dusty rose. This supersedes synthetic contour counts and the intermediate horizontal teal/blue/coral bands. Preserve the fine ridge detail, selectable 42/34/24 status labels, target editor, and goals-left composition. Color placement is decorative rather than a count of individual goal records; the percentage labels and selected share bar provide the quantitative reading. Build and targeted lint pass. See `docs/operator-ui/OVERVIEW_CONTINUATION.md` for final browser evidence.

2026-09-06 refinement: the user found the rounded washes insufficiently separated and then asked for color continuity with the panels above. Use their exact cyan, blue, and lavender, with solid radial regions and a narrow 4% edge blend. Preserve rounded boundaries and the supplied fingerprint detail. This supersedes the slate/lavender/rose palette; no new data or interaction is introduced. See `docs/operator-ui/OVERVIEW_CONTINUATION.md` for verification.

## Decision: 2026-09-06, consolidate Overview and enlarge statistics in place

Subsequent user correction: remove the document/sparkle insights icon from the Overview toolbar, panel headers, and campaign rows. Preserve the expansion arrows and inline campaign disclosure, which already provides those campaign notes.

The user approved merging channel spend/performance, combining funnel/journey views, and collapsing data health. Keep all sources and metrics accessible through existing controls and a full-directory dialog. They specifically want expansion arrows to open enlarged statistics above a blurred page, so preserve a single mounted chart body and reserve its original card height while using the native modal layer. Verify keyboard cycling, nested dialogs, focus/scroll return, and state persistence. The later screenshot request replaces teal funnel bars with the surrounding blue/lavender palette only. Full continuation regression, focused five-width modal checks, build, and lint pass; see `docs/operator-ui/OVERVIEW_CONTINUATION.md`.

# Decision: 2026-09-06, connect growth diagnosis to evidence and a reviewed next move

Interpret the user's approval of both recommendations as the experiment splice with conditional next moves plus the other mandatory Overview additions and Brain navigation. Use one shared surface with dividers to keep the Overview efficient. The visuals explain the decision rather than pretending to encode measured impact. Preserve the known/suspected distinction, source conflicts, and missing outcomes. Qualitative confidence is explained through traceability, recorded dates, missing coverage, and agreement. Reuse the existing reviewed study and local draft editor; the new Brain demo reuses the existing evidence inspector, while authenticated Brain navigation reuses memory. No execution or live inference is claimed.

# Decision: 2026-09-06, recognizable and reusable visual instruments

The user found the abstract splice/revision/seams hard to understand and approved the folded ribbon, rehearsal stage, notebook, and evidence tray. These supersede the earlier diagrams. Keep the visual mechanisms universal by passing stages, plan steps, and knowledge entries as props; fixture-specific price wording belongs in the content module. Use readable HTML over SVG artwork, real buttons, transform/opacity motion on interaction, and reduced-motion support. Previewing never starts an experiment or claims a completed result. Verification: `reports/operator-ui/growth-instruments-check.json`.

2026-09-06: User feedback supersedes the folded ribbon. Use plain stage labels with a muted coral highlight and a literal explanation of the suspected problem. Remove the visual metaphor only from the bottleneck; preserve the other interactive instruments. Validation: constraint-clear-1440.png and constraint-clear-390.png, build and lint.

2026-09-06: User requested removal of low-value text across all three growth summaries. Let the visuals carry the finding and plan; remove duplicate prose beneath them and keep detailed explanations behind explicit controls. Align the three actions at the bottom of the shorter row. Verified brief-copy-1440.png and brief-copy-390.png.

# Decision: 2026-09-06, compact and refine the three growth instruments

The user requested a tighter composition with detailed, less awkward SVGs. Replace uneven rotations and heavy lavender fills with aligned layered paper, fine strokes, subtle registration marks, and a detailed notebook binding/bookmark. Keep the plain labelled bottleneck and all copy removals. Use finite viewport-entry animation and transform-based selection feedback, with reduced-motion overrides. Do not add new explanatory paragraphs or change source facts. Verification: `reports/operator-ui/growth-polish-check.json`; screenshots `growth-polish-1440.png` and `growth-polish-390.png`.

2026-09-06: User requested more distinct animations and a less basic bottleneck. Preserve the labelled journey instead of returning to an abstract metaphor. Add a notched focus marker and quiet locator rail; give each visual its own finite movement pattern. No looping, extra copy, or changed facts. Existing growth-polish-check.json and screenshots refreshed.

2026-09-06: the user selected bottleneck option 2, Magnified checkpoint. Replace the notched marker with a small context route and an enlarged issue window connected to the actual flagged index. Dynamic stage labels and issues remain independent of fixture-specific pricing. No extra prose. Build, lint and five-width checks pass.

## Decision: 2026-09-06, detailed Business workspace matching Overview

The user requested a complete, distinctive Business redesign after clarifying that it needs substantial detail. Use a compact summary and numbered index into sixteen records across nine business areas. Details, Connections, and Evidence views provide depth without exposing a long form on arrival. Match the existing white/cool-gray Overview, blue/lavender accents, and restrained conflict color; use a literal custom desk-kit SVG with finite motion. Preserve all recorded sample evidence and explicit unknowns. Local draft fields never silently replace source-backed facts, and no server or production promotion is implied. Record creation supports area-specific field templates and browser persistence. Build, targeted lint, record/editor/evidence flows, keyboard containment, storage error recovery, and five-width checks pass. See docs/operator-ui/BUSINESS_WORKSPACE.md. This supersedes the earlier Business cover/profile demo only.

2026-09-06 Business refinement: the user requested a universal, animated 3D visual and removal of 01/02/03 numbering. Use a product-independent satin-ribbon sculpture generated from a projected curved surface, with transform-only ripple/turn animation and static gradient shading. Retain actual offer text separately. Include pause/play, offscreen and hidden-document suspension, and reduced-motion handling. Remove decorative ordinals from the whole Business surface while preserving meaningful counts, values, and navigation. This supersedes the product illustration and numbered-index treatment above. Verification: reports/operator-ui/business-sculpture-check.json, build and targeted lint. No new dependency, data change, or publication.

## Decision: 2026-09-06, meaningful Blender cabinet

The user rejected arbitrary 3D decoration, requested objects with real meaning, and approved the cabinet architecture with an initial working Offers compartment. Build a universal labelled cabinet in an isolated Blender scene and export a reusable GLB. Use its drawer nodes for navigation; generate record cards from supplied data or explicitly local drafts. Keep detailed records and evidence in HTML and retain keyboard section links. Persist the cabinet beside desktop content, with an expandable phone version, on-demand rendering, reduced motion, and failure fallback. Higgsfield was optionally authorized but unnecessary for this material-based asset. Verification is documented in docs/operator-ui/BUSINESS_CABINET.md. No execution, authenticated promotion, deployment, or push is implied.

## 2026-09-06: Unify the Business cabinet and section index

The user found the separate small cabinet and menu hard to navigate. Combine them in one wide panel above the records, enlarge the model, and give every section a readable control with a real record count and explicit Open state. Share hover/focus feedback between labels and drawers. At narrower preview sizes the model must occupy its own row so it does not become smaller than the previous cabinet. Phone section links stay visible even when the optional 3D is closed. Preserve the existing Blender asset and record/evidence/draft routing. This supersedes the previous desktop sidebar placement, not its data behavior.

## 2026-09-06: Brain as an evidence-backed interactive map

The user requested an impressive Obsidian-style graph that represents the actual data. Use an interactive 2D SVG map instead of decorative 3D, because labels, explicit relationships and source tracing are the primary task. Build the graph from existing demo records and browser drafts; expose missing details and disconnected reference scope honestly. Use readable labels, finite focus movement, directed evidence/dependency traces and an equivalent record list. Structural membership and undirected associations are excluded from evidence traversal. Merge demo Data navigation into Brain's Sources & data while retaining compatible old routes. Keep live agents, real account connections, production persistence and authenticated memory unchanged. Details: docs/operator-ui/BRAIN_GRAPH.md.

## 2026-09-06: Brain rendering follows Obsidian; context remains actionable

The user rejected the decorative/sluggish graph and supplied an Obsidian screenshot. Replace React/SVG frame updates with a Canvas 2D engine and worker-computed force layout; preserve all actual nodes and relationships. Avoid invented filler, fixed group anchors, animated trace particles and camera jumps on selection. The user's subsequent instruction explicitly supersedes the charcoal palette: use the surrounding page background and useful business context on the right. Derive reviews, latest learning and evidence limits from the same records; select into the existing inspector without changing the graph width. Retain source authority, explicit unknowns and review/execution boundaries. Full screen includes the whole workspace so records remain inspectable. Verification and scope limits: docs/operator-ui/BRAIN_GRAPH.md.

## 2026-09-07: One execution record with distinct authority boundaries

The user requested the complete Operator Desk master implementation. Preserve the newer uncommitted Brain/Overview/Business work at `0e86d99` rather than the older sibling checkout. Use one immutable execution record projected into queue, campaigns, studies, reviews, results, Activity and Brain. Reviews bind exact versions and result IDs; execution, budget and provider confirmations have separate meanings. Authenticated guided work uses server-derived business membership and an atomic database revision writer, never demo local storage. Keep authoritative experiment creation blocked until candidate composition can feed the existing Ledger adapter; do not replace that path with a client-generated experiment. Candidate learning remains a business observation even after local review. The database migration is prepared, not applied or runtime-verified. Evidence and full limits: docs/operator-ui/EXECUTION_WORKSPACE.md and reports/execution/VERIFICATION.md. No commit/push/deploy was authorized in this task.

## 2026-09-09: Publish the reviewed interface and Execution source together

The user explicitly requested pushing to main after confirming that the Execution work remained local. Publish the complete pending interface because Execution imports and preserves the newer Brain/Business/Overview implementation. Include source, necessary assets, prepared migration, tests and verification evidence. Keep local credentials, runtime state and ignored design backups outside Git. Source publication does not apply the migration or open live-provider/spend gates; the earlier local-only statements retain their historical date.

## 2026-09-10: Test the main snapshot through a protected preview

The user requested a staging/preview URL for all current work. Deploy the exact main commit `375125b` to the existing dedicated beta project using the preview target. Preserve Vercel protection and share temporary access instead of changing public production aliases. Reuse the existing synthetic browser tests in an ignored harness restricted to this one deployment, leaving the local test safety boundary intact. The cloud build and ten hosted checks passed; health confirms no database configuration. No migration or live-provider configuration was required. Deployment identity, scope and next tester action are recorded in docs/operator-ui/BETA_DEPLOYMENT.md.

## 2026-09-10: Organic / Paid media agent-style threads

The user requested Codex/T3/Claude-style expandable threads and animated writing, then explicitly expanded the scope to statistics checks and all execution stages. Make Threads the default while preserving the existing structured views and source identities. Label algorithms, agents, reviewers and connectors separately; show saved evidence and unconnected capabilities honestly. Reuse immutable plans and existing save paths, with an optional lane field for compatibility. A composer creates a plan and the demo replay only animates explanations. Do not infer actual generation, publication, measurement or approval from either interaction. Plan-level actions cannot manufacture individual app receipts. Verify the full prior loop alongside app selection, lane isolation, accessibility and replay immutability before publishing the revised preview.

2026-09-10 follow-up: the user corrected “sort by app” to “filter.” Add one shared app filter within the selected lane, preserving it through URL navigation rather than reordering or mutating records. Match current plan and asset destinations, normalize platform variants and retain an Other/manual category. Filter labels describe intended destinations, not live integrations.

2026-09-10 creation simplification: the user asked to fix the exposed ten-option Work type menu after agreeing it was unnecessary for the thread interface. Reuse the existing composer and five optional templates through a New thread entry point. Keep Results and Reviews focused on their existing records and move legacy import to Queue. Preserve domain categories internally because they govern approvals; do not replace them with guessed AI classification. Verify keyboard focus, no write on composer navigation, lane/app context, saved-plan reloads and storage failures.

## 2026-09-14: Model-led selection with existing execution authority

Use one configured lead model and selective research/challenge, followed by a separate semantic assessment and code-owned authority checks. Preserve the unchanged deterministic diagnosis as a fallible comparison, including an explicit unavailable result when it cannot represent a source bundle. Candidate sketches may be incomplete; exact operational details are required at the existing guided-work or atomic Ledger boundary, not before thinking about alternatives. Reuse immutable reviews, manual result reporting and reviewed local observation candidates rather than adding a second approval or memory system.

Reserve inference independently of advertising money. Persist operation identity, source/consent versions, per-call route/pricing and unknown charges. Stop on an uncertain provider outcome instead of retrying it. The live comparison gives the single-model lead the same research access and common evidence verifier; workflow comparisons add selective challenge. Preserve prior evaluation journals before any newly approved allowance. Scope and evidence: docs/ai-judgment/RUNTIME.md and reports/ai-judgment/VERIFICATION.md. Actual model quality, independent expert review and business impact are pending.

## 2026-09-14: Publish the complete pending source

The user explicitly requested pushing everything to main, superseding the previous local-only source restriction. Include the preserved Execution thread/filter work, connected AI judgment source/evidence, and the scoped project-instruction change from the sibling checkout. Copy the complete standalone architecture atlas into docs/algorithm-map so its underlying definitions, exports and historical evidence travel with the repository. Change only the builder's repository-relative source location, keep documentation-atlas checks separate from Next.js lint rules, and exclude credentials, Vercel machine links and server logs/PIDs. The imported builder and gesture verification pass. This source operation does not apply production migrations or enable model/advertising spend; live capability and release limits remain recorded.

## 2026-09-14: Update the existing graph deployment through a verified package

The user authorized updating the public graph URL after the main source push. Reuse the exact existing Vercel project/domain and verify a preview before publishing production. The connector exposed undocumented inline-file fields and smaller 3 MB/file, 4 MB/total upload limits than the host API. Preserve the graph's bytes through a reproducible data split and gzip package with explicit response headers and URL rewrites. Local reconstruction, preview checks and public decoded asset hashes prove the packaging preserves content. Both viewport/language checks and all 13 public assets pass; the previous HTML URL still resolves. No runtime errors were returned for the selected one-hour window. No model or application/database release authority follows from publishing this static diagram. Evidence: docs/algorithm-map/LIVE-PUBLICATION.md.

## 2026-09-15: Update Operator Desk through its existing protected preview

The user requested updating Operator Desk after the local creative/pilot implementation. Reuse the established protected preview workflow on the existing beta project, preserve its stable production aliases and configuration, and upload the tested working tree with explicit dirty-tree metadata and a source manifest. Exclude the new local render directory as well as existing credentials and reports. Cloud build and 20 hosted synthetic checks passed, including the new three-engine controls and import panel at desktop/phone widths. This establishes the hosted interface, not authenticated business production, worker registration or paid-provider authority. Evidence: docs/operator-ui/BETA_DEPLOYMENT.md and reports/creative-pilot/hosted/verification.json. Source remains uncommitted/unpushed.

## 2026-09-15: Empty public workspace supersedes seeded business examples

The user requested removing all fake information. This supersedes the earlier request to reproduce reference-dashboard metrics in the public preview. Reuse the existing shell and empty states, remove all fixture-backed public page entry points, redirect legacy URLs, and represent missing metrics as unavailable. Do not insert Nexas facts into an unassigned public workspace or erase potentially operator-entered browser notes. Existing fixture storage is not read by the clean pages; software test fixtures remain isolated verification inputs. Preserve authenticated business routes and authority rules. Local production build/seven browser checks and cloud build/eight hosted checks are verified. Evidence: docs/operator-ui/EMPTY_WORKSPACE.md and reports/operator-ui/empty-workspace/verification.json.

## 2026-09-15: Import real business evidence before the first session

The owner wants the whole app populated for Nexas Work and its first marketing session to use the published system. Reuse existing canonical Product Brain records and the model-led judgment/Execution path. Save a source-linked private profile and first-session decision brief atomically, retaining hypotheses and unknown economics. Compare writing, classroom, and Learn instead of hardcoding the initial offer winner. Do not call a saved brief an executed AI session.

Canonical tables intentionally deny direct client writes. Add a narrow owner-reviewed manual intake function that constructs source, ingestion, candidate, and confirmation lineage, then uses the unchanged fact-promotion check. Internal source URNs distinguish owner statements from fetched websites; network-fetch metadata remains false. Statement locators must include the claim key to avoid collapsing several same-category facts from one source. Preserve source expiry, atomic rollback, tenant scope, and exact-content replay. Six new disposable database checks and the existing authority checks pass.

The owner approved a separate Supabase project at the returned $0 monthly quote. Creation and the requested retry were both rejected by the account project limit. Do not pause another business, upgrade billing, reuse Nexas production storage, or fabricate a connected workspace. Provider configuration and inference budget remain pending. Evidence and remaining activation work: `docs/operator-ui/NEXAS_FIRST_SESSION.md`.

## 2026-09-15: Reuse the restored, repository-linked Second Brain project

The connected Supabase account changed after the original project-limit failures. The newly visible `Marketing Second Brain` project (`izrpnbtvucviexrnezco`) matches this repository's MCP configuration and prior hosted-verification record. Resumed that existing Free-plan database instead of creating a duplicate or using Nexas Work production. Applied the six missing tested migrations after confirming the existing 22 and zero user/business records. Hosted owner import, retry, draft-session, and outsider-denial checks passed inside one rolled-back transaction; no synthetic account or profile remained.

Published the connected protected preview and configured only its exact authentication callback. Account signup and real owner import remain pending. AI/provider/worker/budget boundaries remain disabled. The named `sava-pass-staging` project is already paused and consumes no active slot; its irreversible deletion is pending an exact-project answer. Recheck connected account identity when resource discovery changes; do not carry an earlier account's project inventory forward as current fact. Evidence: `docs/operator-ui/NEXAS_FIRST_SESSION.md` and `reports/operator-ui/nexas-session/hosted-setup.json`.

## 2026-09-16: Populate the actual owner workspace and verify its readers

The owner supplied credentials and requested sign-in plus real Nexas Work information. Verified email confirmation and created the real workspace through onboarding. Browser upload was blocked by the extension permission, so the reviewed profile was saved through the same import RPC with a normal password-authenticated owner SDK session. No service-role key, SQL identity impersonation, duplicate account, or artificial evidence was used. The saved counts are eight facts, three hypotheses, ten unknowns, eight directives, and one DRAFT first-session brief; there are no judgment runs, inference policies, or creative jobs.

Actual hosted use caught a timestamp validation defect that the earlier fixture checks missed: PostgreSQL emits explicit UTC offsets, while the confirmation reader accepted only the Z form. Accept timezone offsets and cover UTC/nonzero-offset review and archive dates. Also redirect the obsolete dashboard landing page to Operator Desk. Nine focused tests, lint, and builds pass; published the protected preview and verified owner sign-in and persisted evidence. Keep real API-format examples in boundary tests. Financial unknowns remain unknown, and model/worker setup plus an explicit inference budget remain the next dependency.

## 2026-09-20: One workspace for knowledge, agents and work

The user's explicit 'combine them in one copy the design there' supersedes the earlier Business-only visual boundary and the later separate Business/Brain/Execution views. Use the chosen Agent AI Knowledge Base composition across these three areas, while preserving real records, role truthfulness and existing work controls. A shared navigation is enough; do not merge database record types or invent agent runtimes. Old brief links retain their record context through the workspace redirect. See docs/operator-ui/UNIFIED_WORKSPACE.md.

## 2026-09-20: Keep app identity outside the workspace redesign

The user rejected losing the main navbar and seeing the Operator Desk logo change colour when entering Workspace. The reference governs the inner resource browser; it does not replace the global app header or brand. Reuse the same WorkspaceShell header and black brand symbol on all pages, remove the duplicate rail, and fit panels beneath that header. Preserve the combined Business/Brain/Work model and actual actions.

## 2026-09-20: Operate the graph through existing records

The user's clarification requires the graph's system inside Workspace, not an embedded architecture picture. Three independent smaller-model assessments agreed to connect existing durable judgment and execution records. Chose six main steps with detailed forms underneath rather than the ten-step alternative or all 180 recipes. Direction changes create linked replacement runs after active reasoning is stopped; no in-flight question rewrite or duplicate workflow state. Exact prepared IDs and tenant/business scope join the records. Provider delivery, account activation and causal evidence retain their existing limits. Source and verification: [Workspace flow](../docs/operator-ui/WORKSPACE_FLOW.md).

## 2026-09-20: Organize Workspace by recurring user jobs

The user clarified that the entire page, except Agents, should express the growth process in approachable user language. They explicitly requested Chat with Pro for the organization decision. The completed `6 Pro` Chat consultation recommended five recurring areas: Next actions, Business & offer, Growth plan, Create & test, Results & learning. Accept this organization while preserving the existing visual world and durable controls. This supersedes the preceding six-step primary navigation; internal stages remain useful for exact control selection and historical links. Missing input, review, unavailable setup, actual failure and uncertain provider outcomes must remain distinct. Pro received a detailed written brief because the extension denied screenshot upload. [Decision and acceptance](../docs/operator-ui/WORKSPACE_ORGANIZATION.md).

## 2026-09-25: Context and reasoning as five evidence views

The user supplied five precise OperatorDesk references and asked for a coherent implementation, including reusable mock data. This supersedes the Business & offer destination label for the connected intelligence entry and adds Sources, Knowledge, Assumptions, Graph and Gaps, while preserving the existing Work/review routes. Use a separate explicitly labeled sample preview rather than injecting fixture claims into a real business. Connected confidence remains Not assessed when absent; only exact saved citations become graph relationships. Reuse installed d3-force and static SVG geometry for the new compact intelligence map, keeping the older canvas graph unchanged. Preview mutations are in-memory and reset on reload; connected mutations continue through existing governed screens. Evidence, component architecture, page structures and verification are in docs/operator-ui/INTELLIGENCE.md.

## 2026-09-27: Research shares evidence and the planning record

Extend the existing Operator Desk shell with Research, Market, Customers, Competitors and Opportunities before Strategy, following the supplied structures. Reuse the versioned Strategy cycle and its atomic save, membership checks and immutable history; separate per-tab stores would break evidence and decision identity. A reviewed finding projects into Knowledge, while sending a Ready opportunity creates one candidate and keeps approval separate from a Roadmap commitment. Editing validated evidence clears its validation and requests downstream review.

Keep reference metrics illustrative in the shared preview fixture and leave missing connected measurements unknown. Research conclusions annotate original assumptions instead of overwriting their claims. Outcome review can explicitly request review of related priorities; automatically invalidating every commitment was too broad and broke dependency allocation. Reuse targeted source-version checks and evidence links for review scope.

Build, focused tests, disposable SQL and desktop/phone flows pass; the fresh reviewer scored the seven reported fixes resolved. No hosted migration, business write, model call or deployment occurred. Hosted persistence remains the next integration boundary. See [Research workspace](../docs/operator-ui/RESEARCH_WORKSPACE.md).

## 2026-09-29: Reuse execution and planning records for delivery and review

Work, Campaigns, Experiments, Creative and Live share the existing versioned execution record. Measurement snapshots, review dimensions, insights and consequences extend the existing planning aggregate. This keeps asset approvals and placements bound to exact versions and permits an atomic local planning change without a second campaign database. Review progress is independent of data validity and interpretation. Applying a decision checks the target and transitive source evidence, preserves the audit trail and does not grant publishing or spend authority. Evidence: lib/delivery, tests/delivery and docs/operator-ui/DELIVERY_WORKSPACES.md. Hosted persistence and provider adapters remain separate integration boundaries.

## 2026-10-03: Research becomes a durable decision process

The user's explicit Research intelligence specification supersedes the manual-record-first entry for Research. Keep the existing light Operator Desk shell and shared evidence graph, put decision findings and testable opportunities first, and retain the older records as supporting notes. Research remains before Strategy. A run starts from private business evidence plus governed shared methods, scales investigations to the decision and never converts generated proposals into validated knowledge automatically.

Use the existing account provider, authorized website transport, execution drafts and reviewed-learning retrieval. Add only the durable research policy/run/history boundary needed for independent parallel work. Freeze inputs before judges, balance provider families and candidate order, retain dissent and old versions, and reserve an entire dispatch batch before any model call. Unknown provider outcomes keep their hold and require reconciliation rather than a blind retry. Exact-page retrieval and draft handoff are the current boundary; live inference, unrestricted research discovery, model-quality comparison and a real Ledger experiment remain unverified. See [Research engine](../docs/operator-ui/RESEARCH_ENGINE.md).

## 2026-10-04: A connected Research control surface with honest analytical marks

The user's dark institutional Research specification and rounded MacBook-style steering supersede the earlier light Research appearance. Retain the existing Efferd/shadcn/Radix frame, services and tenant boundaries. Use one selected opportunity across the decision, ranked table, categorical map, unknowns, evaluator panel and contextual evidence inspector. Keep the table primary and charts subordinate to decisions.

Numeric source confidence, profit inputs and information gain are absent from current records. Use rank versus verification category, retrieval-age buckets and recorded ballot dispersion rather than fabricated quantitative coordinates. Evaluator agreement is a family-balanced preference share, not a market-success probability. Small original CSS/HTML/SVG marks avoid a new chart or graph runtime; cmdk is the only new dependency. References, 36 evaluated patterns, 18 integrated enhancements and verification are in [the interface implementation](../docs/operator-ui/RESEARCH_INTELLIGENCE_IMPLEMENTATION.md).

## 2026-10-04: Market disclosure and metadata hierarchy

Decision: keep the neutral Market identity and native disclosure behavior; add icon/title/description/count headers and meaningful neutral assessment cues. Use container width rather than only viewport width to reflow a seven-column findings table when navigation/inspection narrows it. Evidence: the first 768px capture showed squeezed words; the refined tablet records and two-column summary are readable without overflow. Do not infer Direction, Impact or confidence from an icon, fixture statement or chart. Implementation and verification: docs/operator-ui/MARKET_POLISH.md.

## 2026-10-04: Pin Market to the latest 1536px reference

The user's latest screenshot supersedes earlier Market geometry and typography only: local Inter, a 196px rail, compact findings and a fixed viewport with findings-only scrolling. Keep Customers and the shared Manrope/208px architecture in their existing scope. Reference signals and trajectory are labelled UI fixtures; connected missing references and assessments remain visible. Refresh preserves the research timestamp; investigation actions reuse governed preflight without execution or spend authority. Build/TypeScript, lint, 36 focused tests and the final four-viewport browser rerun passed. Evidence and limits: [Market reference replication](../docs/operator-ui/MARKET_REFERENCE_1536.md).

## 2026-10-04: Research-only navigation for the current scope

The user explicitly requested only Research with Market and Competitors for now. This supersedes broader visible sidebar menus without deleting supporting page implementations. Reuse one menu across Market, Competitors and alternate shared frames so page-specific reference styling cannot introduce extra destinations. Local unit/type/lint and desktop/phone browser checks passed; no deployment requested.

## 2026-10-04: Share a flat Research browser between Market and Competitors

The user's follow-up supersedes the two reference frames: use one flat viewport shell with Market/Competitors route tabs and shared Inter, heading, summary and detail tracks. Keep Market chart visible at every width and desktop detail above 1100px regardless of height; narrow inspection uses a closeable contained overlay. Internal detail scroll resets on selection; phone inspection hides covered controls and focuses Close/Back after render. Preserve saved-record projections, fixture boundaries and governed workflows. Browser/keyboard, 19 tests, final build/TypeScript and lint passed; the fresh review/addendum ships the two repairs. Two build workers were a temporary memory workaround only. [Contract and evidence](../docs/operator-ui/RESEARCH_UNIFIED_BROWSER.md).

## 2026-10-04: Gaps as uncertainty and decision context

The redesigned Gaps view inherits the current light Research browser and reuses IntelRecord, explicit evidence edges and canonical decision links. Optional gap assessments remain unknown when absent. Research drafts carry missing evidence and affected decisions; creating a draft or completing a checklist does not resolve uncertainty. Sample resolution requires a reviewed conclusion and dated, source-backed evidence; connected changes retain the existing review workflow. See [implementation and evidence](../docs/operator-ui/GAPS_WORKSPACE.md). No deployment or provider execution.

## 2026-10-11: Keep inner bubbles and remove the surrounding Research frame

The user's latest correction keeps the existing rounded panels, composers and controls, allows the sidebar to retain its light grey colour, and removes only the big frame around the whole page. Use a full-height white workspace with no surrounding border, radius or gutters; preserve inner bubbles and the existing navigation and editing behaviour.


## 2026-09-28: Let Research feed the existing planning record

Keep questions, signals, segments, competitors, findings and opportunities in the versioned Strategy cycle. This preserves one evidence trail and the existing tenant, role and review controls. A validated finding may enter Knowledge; sending a Ready opportunity creates a priority candidate, while approval remains a separate decision before Roadmap. Source publication does not apply the pending hosted Strategy migration or grant execution authority. See [Research workspace](../docs/operator-ui/RESEARCH_WORKSPACE.md).


Accepted project decisions are append-only. If a decision changes, add a new entry that names the superseded decision and update `STATE.md`.
