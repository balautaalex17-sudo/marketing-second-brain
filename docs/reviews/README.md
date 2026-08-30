# Human, Legal, and Release Review Pack

## Status

- Pack state: `PREPARED_UNSIGNED`
- Prepared against repository commit: `eb834346d176525f21293aa03ca83c2e24ac0fef`
- Prepared on: `2026-08-30`
- Human approvals recorded in this pack: **0**
- Production imports or releases authorized by this pack: **0**

This pack prepares six independent human decisions. It does not perform those reviews, approve a
claim, expand a license, authorize customer-data processing, approve a metric definition, import a
candidate, or release a system.

## Hash vocabulary

The evidence uses three different hash types. They are not interchangeable.

| Hash type                       | Meaning                                                           |
| ------------------------------- | ----------------------------------------------------------------- |
| File SHA-256                    | SHA-256 of the exact tracked file bytes in this checkout.         |
| Declared content hash           | A manifest-defined hash over its listed canonical artifacts.      |
| Contract or implementation hash | A candidate-specific deterministic hash defined by its validator. |

## Primary evidence pins

| Evidence                           | Exact path                                                                                                    | File SHA-256                                                       | Declared identity                                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unified Marketing Core manifest    | [v0.3 manifest](../../data/marketing-core-v0.3-candidate/manifest.json)                                       | `c6acd033fa5babe6f36ae9dfaacd71ebb26632d211527947aca49b670944d4e7` | `0.3.0-candidate.1`; content `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`                                                         |
| Hardened control overlay           | [v0.3.1 manifest](../../data/marketing-core-v0.3.1-candidate/manifest.json)                                   | `7f3443f60952b5685328364881e0655c368631eb6c25108e6f5b3260dfcaa62c` | `0.3.1-candidate.1`; content `049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f`                                                         |
| Lane A A13 manifest                | [A13 manifest](../../data/marketing-core-v0.2-candidate/lane-a/a13/subpack_manifest.json)                     | `1e8595d5ee87cc539c82eebb86367e23e975a5d38157c31f6edb5a92c866bd83` | content `c288d48cdf34b12d3b1fa4f2ddd7538530cab5cc6be460c7b6d82aa154924c59`                                                                              |
| Lane B manifest                    | [Lane B manifest](../../data/marketing-core-v0.2-candidate/lane-b/manifest.json)                              | `4e22572a6d71a3525eac5c64cb58ab3806f4441cbc4605e3ad2df5b8c860d51b` | content `bc1df40863ca1a980dcdbae20fa2d449bb98d2a020b84c34028474712b574227`                                                                              |
| Product Brain Candidate.6 manifest | [Candidate.6 manifest](../../active/product-brain/candidate-6/product_brain_v0.1.1_candidate_6_manifest.json) | `c843029e217338c1878795f68a038266c3710b1bd809efdba9bf4092aeede99d` | content `8779133a175a41d28c2c8a5edae2d5409efb6435eae663d09227946c29f72f5e`; contract `71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b` |
| Measurement M1 migration           | [M1 migration](../../supabase/migrations/20260829200000_measurement_m1_persistence.sql)                       | `f5566ee5621de77da73cb29f3e53bd0531607bc198ee84adb0ed7f23c79412a3` | `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1`; hosted staging migration `20260830140231`                                                                     |

The Product Brain summary files still name `d841686a...` as `manifest_hash`, while the current
tracked manifest byte SHA-256 is `c843029e...`. The candidate validator passes against the current
contract and composite test hashes, but the hash alias in the summaries must be reconciled before a
release owner treats it as a freeze identity. Measurement M1 has a pinned migration and staging
record, but no standalone frozen candidate manifest. The release owner must decide whether a
separate Measurement release manifest is required.

## Packets

1. [Platform mechanics review](platform-mechanics.md)
2. [Marketing science review](marketing-science.md)
3. [Rights and legal review](rights-legal.md)
4. [Product Brain privacy review](product-brain-privacy.md)
5. [Measurement data-owner review](measurement-data-owner.md)
6. [Release-owner review](release-owner.md)

The operational roll-up is in the [gate matrix](../../reports/release/review-pack/GATE_ROLLUP.md).
Every form is intentionally blank and unsigned.
