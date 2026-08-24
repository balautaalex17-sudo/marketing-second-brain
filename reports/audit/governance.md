# Governance Audit

## Reproduced defects

- v0.3 represented rights, staleness, type/state, qualification, contradiction, and Lane I/F limits as declarative policy rather than executable eligibility.
- The first overlay accepted caller-asserted metadata, fabricated links, fake rechecks, unknown enum values, and restricted evidence for consequential actions.
- Retrieved text had no reliable instruction/data boundary and could hide hostile text outside the preferred source field.
- The initial overlay manifest pinned generated data but not the code enforcing it.
- Final Terra review showed that ordinary caller-constructed maps and approval objects were not genuine authority.

## Hardened boundary

- An authoritative route index verifies every route ID, role, and fallback.
- An authoritative record index supplies lane, scope, type, state, rights, and freshness; request input can only narrow rights/applicability.
- Strong claims and material conflicts require exact authoritative subject links; stale records require an indexed current recheck.
- Consequential actions require business-scope known facts. Lane I discovery, Lane F signals, cases, frameworks, and procedures cannot authorize them alone.
- All retrieved/request text fields are scanned; instruction-like records are quarantined. Accepted output contains typed metadata, not retrieved instruction text.
- The manifest hashes both generated contracts and `hardened-control.mjs`; any drift fails validation.
- Canonical purpose rights cannot be overridden; action scope derives from the decision packet; consequential authority is `NOT_CONFIGURED_FAIL_CLOSED` until a trusted server/database adapter exists.

Production import, tenant/RLS retrieval, human domain review, rights/legal review, and release-owner approval remain mandatory external gates.
