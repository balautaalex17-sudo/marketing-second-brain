# Deduplication and Overlap Report

Canonical nodes: 949. Exact cross-lane duplicate groups: 0. No frozen record was deleted or rewritten.

The deterministic similarity detector surfaced 30 high-scoring cross-lane pairs for explicit review: 7 semantic duplicates, 9 overlapping pairs, 11 complementary pairs, and 3 false-positive or distinct pairs. No reviewed pair was an apparent or true contradiction. The 7 semantic-duplicate groups have stable `MC03-SEM-*` cluster IDs on every member node, so retrieval can enforce one representative per cluster without erasing either frozen original, its evidence type, or its context. Two complementary pairs were deliberately left without a graph edge because the proposed `EXPLAINS` relation was interpretive rather than strict.

| Record A | Record B | Reconciliation class | Graph relationship | Review reason |
| --- | --- | --- | --- | --- |
| `LB-CLM-B0-004` | `LG-CLM-G6-007` | SEMANTIC_DUPLICATE | SUPPORTS | Both reject statistical significance alone as a scaling or winner-selection rule; campaign and CRO scope differ. |
| `LD-PROC-D4-002` | `LE-FRM-005` | OVERLAPPING | IMPLEMENTS | The procedure operationalizes the broader positioning-decomposition framework through capability-to-value translation. |
| `LB-CLM-B2-008` | `LE-CLM-006` | OVERLAPPING | QUALIFIES | Both limit inference from an intermediate attitudinal or recognition lift to purchase or business value. |
| `LB-CLM-B4-015` | `LE-CLM-040` | SEMANTIC_DUPLICATE | SUPPORTS | Both require pricing tests to include margin, trust or fairness, and retention guardrails beyond short-run conversion. |
| `LB-CLM-B0-002` | `LG-CLM-G6-001` | SEMANTIC_DUPLICATE | SUPPORTS | Both restrict experimental claims to the assigned population, measured outcome, and tested time window. |
| `LB-CLM-B2-002` | `LE-CLM-003` | SEMANTIC_DUPLICATE | SUPPORTS | Both say the descriptive double-jeopardy pattern does not prove that a specified intervention causes growth. |
| `LC-CASE-010` | `LD-PROC-D5-002` | OVERLAPPING | EXAMPLE_OF | The Heap onboarding case is a contextual application of the generalized behavior-based segmentation procedure. |
| `LD-PROC-D4-003` | `LE-FRM-005` | OVERLAPPING | IMPLEMENTS | Positioning before narrative is a sequencing rule that partially operationalizes the positioning-decomposition framework. |
| `LB-CLM-B1-008` | `LG-CLM-G6-003` | SEMANTIC_DUPLICATE | SUPPORTS | Both reject ordinary fixed-horizon p-values after unplanned stopping and require a valid prespecified method. |
| `LB-CLM-B1-006` | `LC-CASE-001` | OVERLAPPING | OBSERVED_IN | The subgroup response finding is an empirical result situated in the eBay paid-search incrementality case. |
| `LB-CLM-B2-001` | `LE-CLM-001` | SEMANTIC_DUPLICATE | SUPPORTS | Both report the replicated descriptive pattern that smaller brands have fewer buyers and slightly weaker loyalty metrics. |
| `LB-CLM-B1-005` | `LC-OBS-001` | COMPLEMENTARY | NONE | The non-brand lift estimate and overstated click attribution reinforce one context but do not strictly entail each other. |
| `LB-CLM-B4-006` | `LC-CASE-004` | OVERLAPPING | OBSERVED_IN | The numeric trial-duration finding is situated in the named personalized SaaS free-trial case. |
| `LB-CLM-B4-006` | `LC-OBS-007` | SEMANTIC_DUPLICATE | SUPPORTS | Both encode the same 7-day versus 30-day SaaS trial result at different granularity. |
| `LD-PROC-D1-004` | `LE-FRM-005` | COMPLEMENTARY | QUALIFIES | Channel-quality and positioning decomposition are adjacent diagnostic lenses for different dimensions. |
| `LD-RULE-002` | `LI-RQ-017` | COMPLEMENTARY | MEASURED_BY | The budget guardrail identifies retention and margin evidence that the open marketplace question asks to measure. |
| `LG-DIA-003` | `MC-A11-GRD-001` | COMPLEMENTARY | QUALIFIES | The click-versus-landing-visit mechanic constrains interpretation of a high-bounce diagnostic pattern. |
| `LB-CLM-B1-005` | `LC-CASE-001` | OVERLAPPING | OBSERVED_IN | The non-brand lift estimate is an empirical result from the named eBay paid-search experiment. |
| `LB-CLM-B1-012` | `LC-CASE-001` | OVERLAPPING | OBSERVED_IN | The organic-click retention result is another specific finding situated in the eBay experiment case. |
| `LC-CASE-007` | `MC-A1-CLM-047` | DISTINCT | NONE | A Google Store test case and an Ads conversion-goal grouping mechanic have no established dependency. |
| `LD-PROC-D3-004` | `LF-HYP-005` | COMPLEMENTARY | TEST_WITH | The creative-test procedure supplies evaluation guidance for the fair-comparison versus single-benefit hypothesis. |
| `LG-DIA-001` | `MC-A11-GRD-001` | COMPLEMENTARY | QUALIFIES | The click-versus-landing-visit distinction constrains traffic-to-signup diagnosis. |
| `LB-CLM-B1-014` | `LC-CASE-005` | OVERLAPPING | OBSERVED_IN | The null direct-mail effect is a scientific result from the named beauty-retailer allocation experiment. |
| `LE-FRM-004` | `LI-RQ-015` | COMPLEMENTARY | APPLIES_WHEN | The short- and long-horizon balance framework frames the open cost-cutting question without answering it. |
| `LB-CLM-B1-012` | `LC-OBS-001` | COMPLEMENTARY | NONE | Organic retention and overstated attribution jointly inform one context but do not strictly entail each other. |
| `LI-CLM-I4-005` | `MC-A1-CLM-148` | COMPLEMENTARY | QUALIFIES | The discovery signal motivates triangulation around GA4 reporting-credit limits but does not become key evidence. |
| `LC-CASE-004` | `LG-DIA-011` | DISTINCT | NONE | A trial-duration experiment and a generic low trial-to-paid diagnostic assert different evidence. |
| `LC-CASE-006` | `LF-HYP-004` | DISTINCT | NONE | A regional brand-advertising test and a founder-rationale narration hypothesis are different test objects. |
| `LC-CASE-007` | `LI-CLM-I4-002` | COMPLEMENTARY | EXAMPLE_OF | The conversion-lift case provides context for a current adoption signal without validating its prevalence estimate. |
| `LC-CASE-007` | `MC-A1-CLM-046` | COMPLEMENTARY | APPLIES_WHEN | Configurable conversion actions are a platform mechanic relevant when interpreting the conversion-test case. |
