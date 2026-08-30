# Product Brain Privacy Human Review

## Gate state

- Reviewer role: Product Brain privacy reviewer
- Existing approval record ID: none
- State: `OPEN_UNSIGNED`
- Candidate contract: `PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_6`
- Candidate version: `0.1.1-candidate.6`
- Contract hash: `71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b`
- Current manifest file SHA-256:
  `c843029e217338c1878795f68a038266c3710b1bd809efdba9bf4092aeede99d`
- Candidate.6 migration file SHA-256:
  `13b9792df6d207a9ff7059360789a8840365cf74f4132b39dd385c2f40a404c3`
- Export and erasure migration file SHA-256:
  `3ea596fee0198fec6fb44642c7decb0fa09d123bacff82169279a6e394f938d5`

The candidate is verified only in authorized nonproduction staging. An accepted privacy review can
clear the privacy design for the exact written processing scope. It cannot approve source rights,
professional claims, metric definitions, production deployment, or release.

## Processing scope to review

Use the [Candidate.6 manifest](../../active/product-brain/candidate-6/product_brain_v0.1.1_candidate_6_manifest.json),
[Product Brain design](../05_PRIVATE_PRODUCT_BRAIN.md), [privacy and governance requirements](../12_PRIVACY_LEGAL_AND_GOVERNANCE.md),
[export and erasure behavior](../26_PRODUCT_BRAIN_EXPORT_AND_ERASURE.md), and
[staging evidence](../../reports/product-brain/CANDIDATE_6_STAGING_VERIFICATION.md).

The current implementation can process tenant and business memberships, user-confirmed business
facts, hypotheses, unknowns, website metadata and original extraction candidates, source and
evidence lineage, hashed route inputs, Professional context, audit records, and export or erasure
requests. It does not retain raw website bodies. Consequential actions and cross-account learning
are disabled.

## Technical evidence, not legal conclusions

- Hosted Candidate.6 pgTAP passed 66/66 and lifecycle pgTAP passed 22/22.
- Authenticated staging smoke passed business creation, one-page authorized website ingestion,
  three review-gated candidates, raw-HTML-free export, owner erasure, and cleanup.
- Route tickets retain hashes instead of raw task and query text and have a five-minute maximum
  lifetime.
- Facts require current successful rights-eligible lineage and owner/admin confirmation.
- One erasure receipt retains the requesting owner ID, timestamp, non-sensitive counts, and a
  retention reason. Its lawful basis and retention duration are unresolved.
- Supabase still reports 51 generic authenticated `SECURITY DEFINER` warnings plus informational
  index notices. Passing denial tests does not replace a production disposition.

## Required privacy and tenant decisions

### Roles, purpose, and transparency

- [ ] Identify controller, processor, joint-controller, and subprocessor roles for each source type.
- [ ] Record purpose and lawful basis for membership data, business facts, website collection,
      identifiers, audit records, model processing, exports, and erasure receipts.
- [ ] Confirm that the customer authorized each website, integration, asset, and uploaded data set.
- [ ] Approve notices for extraction, profiling, automated recommendations, human review, and model
      providers.
- [ ] Decide whether a data-protection impact assessment is required before production profiling or
      consequential automation.
- [ ] Record regional transfer, residency, DPA, subprocessor, and model-provider requirements.

### Minimization, retention, and rights

- [ ] Approve retention periods for ingestion runs, page metadata, candidates, facts, source
      versions, route-ticket hashes, audit logs, minimized audit rows, erasure receipts, exports,
      backups, and failed jobs.
- [ ] Decide the lawful basis and maximum retention for the erasure receipt's owner ID.
- [ ] Define correction, access, portability, restriction, objection, deletion, and appeal flows,
      including append-only history and backups.
- [ ] Define what happens to retained historical evidence when an integration or permission is
      revoked.
- [ ] Confirm raw customer identifiers, secrets, and website bodies are not retained in ordinary
      tables, logs, prompts, analytics, or errors.
- [ ] Set incident response, breach notification, support-access, and audit-access procedures.

### Isolation and secondary use

- [ ] Confirm tenant identity is enforced in PostgreSQL, retrieval, caches, jobs, logs, exports,
      analytics, support tools, and any future vector index.
- [ ] Confirm queued work stops or safely finishes when membership, source permission, or credential
      authority is revoked.
- [ ] Keep cross-account learning disabled unless a later design has purpose-specific opt-in,
      anonymization, risk-based minimum cohorts, non-inference review, deletion behavior, and
      governance approval.
- [ ] Confirm no private creative, raw strategy, customer record, or unique business detail can
      transfer between tenants.
- [ ] Define special-category, regulated-claim, children/minor, and sensitive-business exclusions.

## Known unresolved release boundaries

- Production processing purpose, lawful bases, retention schedule, notices, contracts, transfers,
  and DPIA disposition are not recorded.
- Branch protection and the first corrected GitHub database job remain pending.
- Supabase advisor findings lack production disposition.
- Live model, provider, and customer evidence does not exist.
- The Product Brain summary hash alias must be reconciled with the current tracked manifest byte
  hash before the release owner freezes a production identity.

## Human decision form

- Reviewer name: ____________________
- Privacy role, qualification, and jurisdiction: ____________________
- Organization and conflicts of interest: ____________________
- Review date and timezone: ____________________
- Exact processing scope and data categories reviewed: ____________________
- Controller/processor allocation attached: [ ] Yes [ ] No
- Lawful-basis and purpose table attached: [ ] Yes [ ] No
- Retention schedule attached: [ ] Yes [ ] No
- Transfer and subprocessor review attached: [ ] Yes [ ] No
- DPIA decision: [ ] Required [ ] Not required, rationale: ____________________
- Cross-account learning remains disabled: [ ] Confirmed
- Overall decision: [ ] `ACCEPT_PRIVACY_DESIGN_FOR_STATED_SCOPE`
  [ ] `CONDITIONAL_CHANGES_REQUIRED` [ ] `DO_NOT_PROCESS_PRODUCTION_DATA`
- Conditions, prohibited processing, and review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. Technical isolation evidence is not a privacy or legal
approval.
