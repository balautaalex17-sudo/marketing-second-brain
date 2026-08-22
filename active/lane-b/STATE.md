---
active_lane: B
status: LANE_B_CANDIDATE
candidate_version: 0.2.0-candidate.1
completed_packs: [B0, B1, B2, B3, B4, B5]
open_blockers: []
next_action: Cross-lane semantic reconciliation, human expert review, and authorized merged evaluation
---

# Lane B State

Lane B was built in isolation on `lane-b-marketing-science` and is now frozen at commit `8136581` and integrated into `main`. Its data remains a separate candidate and does not modify Lane A, Marketing Core v0.1, production data, or the shared release manifest.

B0 is complete with a design-based evidence hierarchy, causal-language rubric, confidence ceilings, correction/retraction procedure, methodology checklist, and candidate evaluation scenarios.

B1 is complete with eight included sources covering incrementality, observational attribution error, sample-size limits, optional stopping, offline outcomes, paid-search heterogeneity, and downstream guardrails.

B2 is complete with five included sources covering replicated brand-demand patterns, persistent preferences, salience as a conceptual construct, targeting interactions, and a design-aware psychological-targeting synthesis. Descriptive patterns and conceptual definitions are explicitly prevented from becoming causal growth prescriptions.

B3 is complete with four included sources covering field-tested television effects, historical elasticity priors, marginal and total-schedule ROI, creative proxies, and retargeting specificity. Apparent contradictions are preserved and scoped by design, channel, comparator, outcome, and economic estimand.

B4 is complete with six included sources covering defaults, registration timing, free-trial length, referral-customer value, response-sensitive retention targeting, and partitioned-price mechanisms. Adoption, short-run conversion, local longer-run value, retention response, and customer-safety outcomes remain separate estimands.

B5 is complete with contradiction synthesis, correction and retraction reporting, 27 held-out scenarios, 10 retrieval specifications, deterministic validation, negative fixtures, and a reproducible normalized manifest. The scenarios and live retrieval remain unexecuted until an authorized merged evaluation.

The mandatory fresh read-only review returned `FIX_FIRST`. All six release-blocking findings were remediated once, the stricter validation gate passed, and the parent accepted the corrected Lane B candidate as `SHIP`. Source-control integration is complete; human review and cross-lane semantic evaluation remain required.
