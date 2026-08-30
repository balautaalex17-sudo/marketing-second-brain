# Evidence Pins

## Repository boundary

- Review worktree base: `eb834346d176525f21293aa03ca83c2e24ac0fef`
- Expected branch: `review/human-legal-release-pack`
- Hash algorithm: SHA-256 over exact tracked file bytes unless stated as declared content or
  contract hash.

## Frozen and staged evidence

| Path                                                                                                                           | File SHA-256                                                       | Declared content, contract, or status                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Marketing Core v0.3 manifest](../../../data/marketing-core-v0.3-candidate/manifest.json)                                      | `c6acd033fa5babe6f36ae9dfaacd71ebb26632d211527947aca49b670944d4e7` | Content `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`; candidate only.                                                                                          |
| [v0.3 input registry](../../../data/marketing-core-v0.3-candidate/input_registry.json)                                         | `e16e5f5f7f71da6d4919c7b9ab499276201e813e5c638b7010c1838326e782ed` | Eight frozen lane inputs.                                                                                                                                                            |
| [v0.3 human queue](../../../data/marketing-core-v0.3-candidate/human_review_queue.jsonl)                                       | `4f5522d58b43e67069b8e13d557a373e798d61d382d08bd3c44ef261e736dab7` | Seven pending human queues.                                                                                                                                                          |
| [Marketing Core v0.3.1 manifest](../../../data/marketing-core-v0.3.1-candidate/manifest.json)                                  | `7f3443f60952b5685328364881e0655c368631eb6c25108e6f5b3260dfcaa62c` | Content `049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f`; candidate only.                                                                                          |
| [Lane A A13 manifest](../../../data/marketing-core-v0.2-candidate/lane-a/a13/subpack_manifest.json)                            | `1e8595d5ee87cc539c82eebb86367e23e975a5d38157c31f6edb5a92c866bd83` | Content `c288d48cdf34b12d3b1fa4f2ddd7538530cab5cc6be460c7b6d82aa154924c59`; candidate only.                                                                                          |
| [Lane B manifest](../../../data/marketing-core-v0.2-candidate/lane-b/manifest.json)                                            | `4e22572a6d71a3525eac5c64cb58ab3806f4441cbc4605e3ad2df5b8c860d51b` | Content `bc1df40863ca1a980dcdbae20fa2d449bb98d2a020b84c34028474712b574227`; candidate only.                                                                                          |
| [Product Brain Candidate.6 manifest](../../../active/product-brain/candidate-6/product_brain_v0.1.1_candidate_6_manifest.json) | `c843029e217338c1878795f68a038266c3710b1bd809efdba9bf4092aeede99d` | Content `8779133a175a41d28c2c8a5edae2d5409efb6435eae663d09227946c29f72f5e`; contract `71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b`; nonproduction staging only. |
| [Product Brain Candidate.6 migration](../../../supabase/migrations/20260829120000_product_brain_candidate_6_hardening.sql)     | `13b9792df6d207a9ff7059360789a8840365cf74f4132b39dd385c2f40a404c3` | Hosted nonproduction staging evidence only.                                                                                                                                          |
| [Product Brain lifecycle migration](../../../supabase/migrations/20260829193000_product_brain_export_and_erasure.sql)          | `3ea596fee0198fec6fb44642c7decb0fa09d123bacff82169279a6e394f938d5` | Hosted nonproduction staging evidence only.                                                                                                                                          |
| [Measurement M1 migration](../../../supabase/migrations/20260829200000_measurement_m1_persistence.sql)                         | `f5566ee5621de77da73cb29f3e53bd0531607bc198ee84adb0ed7f23c79412a3` | Hosted nonproduction staging migration `20260830140231`; no production deployment.                                                                                                   |
| [Candidate.6 staging report](../../../reports/product-brain/CANDIDATE_6_STAGING_VERIFICATION.md)                               | `fdfdedf982977a94fea3124ef0d8b36743092bc49774d2ae71753f4d5120623d` | Technical gate `PASS_WITH_EXTERNAL_RELEASE_BLOCKERS`.                                                                                                                                |
| [Measurement M1 state](../../../active/measurement/M1_STATE.md)                                                                | `8e21b981ef89913d7f76809b2590b1aaea9c2c85be05f8032e678a869754a485` | `NONPRODUCTION_STAGING_VERIFIED_NOT_PRODUCTION_DEPLOYED`.                                                                                                                            |

## Integrity notes

1. Product Brain's summary files name `d841686a...` as `manifest_hash`; this is not the current
   manifest byte hash above. The candidate validator passes its current contract and composite test
   hashes. The release owner must reconcile the naming before selecting a freeze identity.
2. Measurement M1 is pinned here by migration byte hash and staging record because no standalone
   candidate manifest exists.
3. Older M1 implementation and blocker reports describe pre-staging state. The later staging state
   and Candidate.6 staging report govern current deployment status.
4. A passing hash or validator proves identity and structure, not rights, scientific validity,
   privacy approval, live performance, import authorization, or production release.
