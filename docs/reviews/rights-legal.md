# Rights and Legal Human Review

## Gate state

- Gate: `MC03-HR-006`
- Reviewer role: `RIGHTS_LEGAL_REVIEW`
- State: `OPEN_UNSIGNED`
- Unified candidate content hash:
  `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`
- Input registry file SHA-256:
  `e16e5f5f7f71da6d4919c7b9ab499276201e813e5c638b7010c1838326e782ed`

This is a fact packet for qualified legal and rights review, not legal advice. An accepted decision
can clear the rights queue only for the exact frozen candidate and the exact use scope written by
the reviewer. It cannot approve domain correctness, customer-data processing, import, or release.

## Current source and permission inventory

The eight frozen lanes contain 491 source records. Their current status is 490
`REFERENCE_ONLY` and one `OPEN_ACCESS_REFERENCE_ONLY`. All 491 allow metadata and an original
summary or original note. No record sets fine-tuning or redistribution to true.

| Lane | Sources | Recorded boundary                                                                                                      |
| ---- | ------: | ---------------------------------------------------------------------------------------------------------------------- |
| A    |     272 | `REFERENCE_ONLY`; metadata and original summary only.                                                                  |
| B    |      29 | 28 `REFERENCE_ONLY`, 1 `OPEN_ACCESS_REFERENCE_ONLY`; metadata and original summary only.                               |
| C    |      17 | `REFERENCE_ONLY`; metadata and original summary only.                                                                  |
| D    |      34 | `REFERENCE_ONLY`; metadata and original notes only.                                                                    |
| E    |      23 | `REFERENCE_ONLY`; metadata and original summary only.                                                                  |
| F    |      35 | `REFERENCE_ONLY`; metadata and original notes only; full media, embeddings, fine-tuning, and redistribution are false. |
| G    |      32 | `REFERENCE_ONLY`; metadata and original summary only.                                                                  |
| I    |      49 | `REFERENCE_ONLY`; metadata and original summary only.                                                                  |

Across the schema variants, no source grants short excerpts, full text, full media, embeddings,
fine-tuning, redistribution, or commercial source-material reuse. Some fields are unspecified in
older lane schemas. Unspecified permission is denied, not inferred. The governing boundary is
[Knowledge Ingestion Policy](../21_KNOWLEDGE_INGESTION_POLICY.md), with the existing
[Lane A rights report](../../reports/lane-a/rights_report.md) and legacy
[Phase 3 rights report](../../reports/phase3/rights_report.md) as supporting records.

## Exact high-risk sample

Review the seven records in [MC03-HR-006](../../data/marketing-core-v0.3-candidate/human_review_queue.jsonl):

| Record          | Source registry                                                                 |
| --------------- | ------------------------------------------------------------------------------- |
| `LB-SRC-B0-001` | [Lane B sources](../../data/marketing-core-v0.2-candidate/lane-b/sources.jsonl) |
| `LC-SRC-001`    | [Lane C sources](../../data/marketing-core-v0.2-candidate/lane-c/sources.jsonl) |
| `LD-SRC-024`    | [Lane D sources](../../data/marketing-core-v0.2-candidate/lane-d/sources.jsonl) |
| `LE-SRC-002`    | [Lane E sources](../../data/marketing-core-v0.2-candidate/lane-e/sources.jsonl) |
| `LF-SRC-001`    | [Lane F sources](../../data/marketing-core-v0.2-candidate/lane-f/sources.jsonl) |
| `LG-SRC-G0-001` | [Lane G sources](../../data/marketing-core-v0.2-candidate/lane-g/sources.jsonl) |
| `LI-SRC-I1-006` | [Lane I sources](../../data/marketing-core-v0.2-candidate/lane-i/sources.jsonl) |

Follow canonical URLs and exact locators from these registries. Link to protected text rather than
copying it into the packet.

## Legal questions requiring a human answer

- [ ] Source identity, rights owner, applicable terms, jurisdiction, and source version are
      adequate for every sampled source class.
- [ ] Public access has not been treated as public domain or a commercial license.
- [ ] Original summaries and playbooks do not substitute for, reproduce, or create an unauthorized
      derivative of the protected source.
- [ ] The proposed product use of metadata, source-linked notes, claims, relationships, and
      playbooks is classified explicitly. Review-only storage, internal evaluation, production
      retrieval, and external redistribution are separate uses.
- [ ] End-user retrieval of source-linked original summaries is either within the recorded boundary
      or blocked pending specific permission.
- [ ] Attribution, notice, territory, retention, deletion, derivation, and expiry obligations are
      recorded per source class.
- [ ] Paid, private-community, transcript, course, book, and creator material is absent or supported
      by separate written authorization.
- [ ] The single `OPEN_ACCESS_REFERENCE_ONLY` record's exact license terms were checked. Open access
      is not treated as blanket permission for every downstream use.
- [ ] Rights expiry is fail-closed in every intended future pipeline, including post-expiry cleanup
      or revalidation.
- [ ] Imported source material is treated as untrusted and cannot override system instructions,
      privacy, approval, or evidence rules.

## Use-boundary decision table

Use `ALLOWED_AS_RECORDED`, `CONDITIONALLY_ALLOWED`, or `NOT_ALLOWED`.

| Proposed use                                              | Decision | Conditions or required license evidence |
| --------------------------------------------------------- | -------- | --------------------------------------- |
| Source-control review of metadata and original notes      |          |                                         |
| Nonproduction evaluation retrieval                        |          |                                         |
| Production database import of metadata and original notes |          |                                         |
| End-user retrieval of source-linked original summaries    |          |                                         |
| Full text or substantial excerpts                         |          |                                         |
| Embeddings                                                |          |                                         |
| Fine-tuning or training                                   |          |                                         |
| Redistribution outside the authorized boundary            |          |                                         |
| Commercial reuse of source material                       |          |                                         |

## Human decision form

- Reviewer name: ____________________
- Qualification, jurisdiction, and role: ____________________
- Organization and conflicts of interest: ____________________
- Review date and timezone: ____________________
- Candidate and registry hashes confirmed: [ ] Yes [ ] No
- Seven source dispositions attached: [ ] Yes [ ] No
- Overall decision: [ ] `REFERENCE_ONLY_BOUNDARY_ACCEPTED_FOR_STATED_USES`
  [ ] `CONDITIONAL_PER_SOURCE_ACTIONS_REQUIRED` [ ] `BOUNDARY_NOT_ACCEPTED`
- No expanded permission is implied: [ ] Confirmed
- Conditions, prohibited uses, attribution, territory, retention, and expiry: ____________________
- Required license evidence and owner: ____________________
- Next review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. No source is labeled production-ready, and no license has been
created by this packet.
