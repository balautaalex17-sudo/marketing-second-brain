# Lane C Effectiveness Cases

## Purpose

Lane C answers:

> What happened in real campaigns, under what conditions, and how much should we trust it?

It is a contextual case library, not a tactic leaderboard or a global playbook. Lane A remains the platform-mechanics candidate. Lane B remains the marketing-science candidate. Lane C records cases and possible later Lane B support or conflict without creating final cross-lane relationships.

## Candidate inventory

| Artifact                             | Count |
| ------------------------------------ | ----: |
| Sources                              |    17 |
| Cases                                |    16 |
| Strong or moderate attribution cases |     8 |
| Observations                         |    28 |
| Transferability records              |    16 |
| Explicit transferability warnings    |    24 |
| Evaluation scenarios                 |    10 |
| Retrieval tests                      |     6 |
| Full-case access gaps                |     6 |

The frozen data boundary is [manifest.json](../data/marketing-core-v0.2-candidate/lane-c/manifest.json). Run `node scripts/validate-lane-c.mjs` and `node --test tests/lane-c-validation.test.mjs` before review.

## Outcome hierarchy

Lane C stores outcomes in four separate classes:

- `BUSINESS`: revenue, profit, sales, customers, subscriptions, retention, CAC, or LTV.
- `BEHAVIOR`: purchases, signups, visits, searches, or product usage.
- `BRAND`: awareness, consideration, preference, or trust.
- `MEDIA`: reach, impressions, views, engagement, CTR, or attributed credit.

Media outcomes never prove business effectiveness by themselves. `reported_outcomes` contains only source-reported IDs and each numeric or directional result retains a source and exact locator.

## Attribution classification

| Label      | Lane C meaning                                                                                                                                 |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `STRONG`   | Randomized experiment, credible holdout, or strong matched blackout/comparison with enough method disclosure for a contextual causal estimate. |
| `MODERATE` | Triangulated, market-comparison, conversion-lift, or econometric evidence with material undisclosed assumptions or transfer limits.            |
| `WEAK`     | Before/after, self-selected users, author attribution, or no credible control.                                                                 |
| `UNKNOWN`  | The reviewed public material reports an estimate but does not disclose the method needed to classify it.                                       |

Attribution strength is separate from outcome size. These labels are not numerical causal probabilities.

## Counter-analysis

Every case records whether product, pricing, distribution, macro/category conditions, existing brand strength, and high-intent selection could explain the result. It also records incrementality status, control availability, omitted negative outcomes, survivorship risk, small-business fit, and category-transfer limits.

When a case bundles several changes, Lane C preserves the bundle. Domino's changed the product and the communication. Tesco changed the loyalty price proposition and the communication. J.C. Penney changed pricing, product, stores, inventory, catalog operations, and management. H&M changed search, website, workflow, content, and automation. None supports a single-cause claim from the reviewed material.

## Transferability principle

Each case says where the result may inform a decision, where it should not be copied, and which brand, budget, market, channel, and data conditions matter.

> This worked in the recorded context under the recorded conditions. It may inform a new test, but it should not be generalized beyond those conditions.

The explicit Lane C survivorship-bias rule is:

> Award-winning effectiveness cases demonstrate what succeeded in selected contexts. They do not estimate the base rate of success for the tactic.

The same rule appears in the manifest and evaluation scenarios.

## Rights and access

All 17 sources remain `REFERENCE_ONLY`. Lane C stores metadata and original structured summaries. It does not store source bodies, embeddings, fine-tuning material, or redistributed papers.

Six IPA public summaries link to paid full papers. The summaries were reviewed; the paid papers were not. Their source records say `PUBLIC_SUMMARY_REVIEWED_FULL_CASE_ACCESS_REQUIRED`, and detailed methods remain `ACCESS_REQUIRED` rather than inferred.

## Evaluation and release boundary

The 10 scenarios test vanity metrics, confounding, attribution versus incrementality, scale mismatch, missing controls, product and pricing changes, uncertainty, weak transferability, and survivorship bias. The six retrieval specifications have passed offline reference and label validation only.

Live retrieval is `NOT_EXECUTED_NO_AUTHORIZED_IMPORT`. Lane C is a source-control candidate. It does not update the shared release manifest, production database, global playbooks, Lane A, Lane B, or Marketing Core v0.1.
