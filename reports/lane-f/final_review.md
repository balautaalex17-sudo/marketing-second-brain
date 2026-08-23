# Lane F Final Review

**Review date:** 2026-08-23  
**Fresh reviewer sample:** 15 creatives, 5 patterns, 5 hypotheses  
**Initial independent verdict:** `FIX_FIRST`  
**Post-remediation candidate verdict:** `SHIP`

## Independent finding

The fresh read-only reviewer found a release-blocking provenance defect: worker-local source IDs had linked at least 23 observations to unrelated source collections. Examples included an App Store listing linked to a TikTok case source and YouTube assets linked to unrelated TikTok sources. The review also confirmed 150 unique creative units, 123 distinct URLs, zero stale records, zero rights gaps, no stored media, observational pattern language, test-framed hypotheses, and unexecuted held-out records.

## One-pass remediation

- Reassigned every affected creative to the correct platform and collection scope.
- Reframed only legitimate collection-level sources, including the Apple App Store listing sample, TikTok case-study sample, and official brand YouTube sample.
- Added `covered_brands` and `covered_domains` to every source collection.
- Required source platform, brand scope, and domain scope to match every linked creative.
- Required every source collection to support at least one creative observation.
- Added negative fixtures for cross-platform source assignment and same-platform brand-scope assignment.
- Rebuilt pattern source-independence counts and refreshed the manifest.
- Removed the verified temporary dependency junction after QA.

## Verification evidence

- Lane F deterministic validator: PASS.
- Lane F tests: 17/17 PASS, including 16 negative fixtures.
- Repository tests: 362/362 PASS across 28 test files.
- Documentation check, formatting, linting, and type checking: PASS.
- Production build: PASS with the supported Webpack builder. The default Turbopack builder rejected the temporary dependency junction, not repository code; that junction was removed after verification.
- Source consistency: 35/35 source collections used; 0 platform mismatches; 0 brand-scope mismatches; 0 domain-scope mismatches.
- Rights and recency: 0 rights gaps; 0 stale records at freeze; 0 media assets stored.
- Release boundaries: shared release files and production import remain untouched and unauthorized.

## Residual gates

The Lane F candidate is ready to freeze in source control, but it is not approved for production import or global guidance. A qualified creative reviewer, rights/legal reviewer, cross-lane reconciliation, live retrieval tests, held-out model execution, and first-party experiments remain required.
