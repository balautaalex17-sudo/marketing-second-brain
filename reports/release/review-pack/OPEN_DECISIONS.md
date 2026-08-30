# Open Human Decisions

## Requested reviewers

| Decision owner                 | Exact decision                                                                                                                                                    | Evidence attachment                                       | State           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------- |
| Paid-media platform expert     | Disposition the six records in `MC03-HR-002`, accept or expand the sample, and set freshness/recheck conditions.                                                  | [Packet](../../../docs/reviews/platform-mechanics.md)     | `OPEN_UNSIGNED` |
| Marketing-science expert       | Disposition all 24 records in `MC03-HR-001`, validate causal language and transfer, and recheck high-impact scholarly integrity.                                  | [Packet](../../../docs/reviews/marketing-science.md)      | `OPEN_UNSIGNED` |
| Rights/legal reviewer          | Decide the exact allowed use boundary for the seven high-risk sources and all source classes without inferring permission from public access.                     | [Packet](../../../docs/reviews/rights-legal.md)           | `OPEN_UNSIGNED` |
| Product Brain privacy reviewer | Approve or reject the stated production-processing scope, roles, lawful bases, notices, retention, transfers, data-subject rights, and cross-account prohibition. | [Packet](../../../docs/reviews/product-brain-privacy.md)  | `OPEN_UNSIGNED` |
| Measurement data owner         | Name the first business and approve activation, retention, purchase, revenue, cost, margin, identity, attribution, watermark, and per-use quality definitions.    | [Packet](../../../docs/reviews/measurement-data-owner.md) | `OPEN_UNSIGNED` |
| Release owner                  | Select one exact release scope, confirm prerequisites, evidence pins, environment, rollback, monitoring, and expiry, then hold, reject, or authorize it.          | [Packet](../../../docs/reviews/release-owner.md)          | `OPEN_UNSIGNED` |

## Other production gates still open

The frozen v0.3 queue also requires CRO/customer-research, experienced-operator, and
creative-strategist human review. Those three reviewer packets were not part of this requested
deliverable, so their gates remain explicitly open rather than silently treated as covered.

Technical and empirical decisions still needed:

1. reconcile Product Brain's current manifest byte hash with the older `manifest_hash` named in its
   summary files;
2. decide whether Measurement M1 needs a standalone frozen release manifest;
3. execute and human-score the approved generic, raw-RAG, structured, and contradiction-aware
   comparisons;
4. authorize only the minimum reversible nonproduction import needed for live Context Builder,
   citation, contradiction, expiry, and tenant-isolation evaluation;
5. complete the first corrected GitHub offline/database run and configure branch protection;
6. disposition Supabase security and performance advisories for production;
7. define live-provider authority, credentials, retry, completeness, drift, reconciliation, and
   incident controls before a connector release;
8. collect real customer and first-party evidence before performance, superiority, causal, or
   automated-action claims.

No item in this file is resolved by its inclusion here.
