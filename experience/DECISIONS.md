# Decisions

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

The user approved merging channel spend/performance, combining funnel/journey views, and collapsing data health. Keep all sources and metrics accessible through existing controls and a full-directory dialog. They specifically want expansion arrows to open enlarged statistics above a blurred page, so preserve a single mounted chart body and reserve its original card height while using the native modal layer. Verify keyboard cycling, nested dialogs, focus/scroll return, and state persistence. The later screenshot request replaces teal funnel bars with the surrounding blue/lavender palette only. Full continuation regression, focused five-width modal checks, build, and lint pass; see `docs/operator-ui/OVERVIEW_CONTINUATION.md`.
