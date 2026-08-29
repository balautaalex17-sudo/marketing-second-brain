# PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_6

```yaml
contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_6
contract_version: 0.1.1-candidate.6
status: INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED
baseline_commit: fca95475a35730b0e64fa260819a845b950aa2f5
implementation_commit: 2a758d6c495c08564d80c8efd788a40d6ab34376
contract_hash: 71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b
test_hash: fdf742983821b1b4f435be12e9950fbafd01ab0c1e5f70681d74ec47862133b3
implementation_hash: a20dd12dbe8a279db3959468591e0c7a24dbeaa43da016915abfa6835715b486
manifest_hash: d841686a4fb4930e551f11df8a13a0adfdd17d1ca415eb453d838e4327ad2dff
predecessor:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_5
  manifest_hash: 065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97
  byte_freeze_verified: true
professional_release:
  candidate_id: MARKETING_CORE_V0.3.1_HARDENED_CONTROL_CANDIDATE
  content_hash: 049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f
consequential_actions_enabled: false
deployed: false
production_customer_ready: false
terra_verdict: SHIP_INTERNAL_BETA
```

Candidate.6 is frozen as source-control implementation and deterministic
artifacts only. It closes the twelve registered routing, freshness,
supersession, relationship, identity, idempotency, lease, resume, membership,
ticket-retention, and context-budget defects. The flaw registry records twelve
confirmed-and-fixed defects plus one rejected parser-only supersession proposal.

Verification completed locally:

- Professional synthesis 14/14 and hardened controls 103/103.
- Product base 61/61, Candidate.5 byte freeze, Candidate.6 controls 18/18, and Candidate.6 freeze tests 3/3.
- Product runtime 58/58 and focused Candidate.6 31/31.
- Documentation, formatting, lint, TypeScript, integration check, and production build pass.
- The repository-wide test stage reproduces the unrelated Lane A harness blocker: 191 pass, 242 fail, 433 total.
- Database reset is blocked by unavailable Docker; pgTAP is blocked by unavailable local PostgreSQL.

The final fresh read-only Terra review found no evidence-backed HIGH or
CRITICAL blocker and returned `SHIP_INTERNAL_BETA`. This verdict freezes an
internal-beta candidate only; it does not clear the deployment gates below.

This candidate must not be deployed until the staged migration commit/rollback
cycle, generated database types, authenticated browser smoke, export/deletion,
required branch checks, and human/legal/release gates are complete. It does not
start Measurement M1, the Growth Diagnostician, Lane J, or any consequential
marketing action.
