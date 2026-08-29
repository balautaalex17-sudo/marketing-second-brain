# Measurement M1 Decisions

## M1-D001: PostgreSQL is authoritative

Persisted Measurement M1 state is authoritative in PostgreSQL. TypeScript prepares and validates
manual provider-neutral input, but no application result bypasses database membership, scope,
idempotency, lineage, and approval checks.

## M1-D002: Staging and canonical history remain separate

Manual rows enter `measurement_staging_records`. Only rows that pass row-level validation and an
owner/admin commit can produce canonical events or financial entries. Rejected rows keep a hash and
safe error, not a raw secret-bearing payload.

## M1-D003: Events and money remain separate

A behavioral purchase is an observation, not revenue. Financial entries use a separate append-only
table. Refunds, corrections, reversals, and supersessions append linked records and preserve the
original.

## M1-D004: Definition authority is business-specific and versioned

Editors may submit event, metric, and identity drafts. Owner/admin actors approve immutable
versions. Provider labels cannot become purchase, qualified-lead, activation, retention, or
identity-resolution truth without an approved business definition.

## M1-D005: M1 vocabularies are additive to M0

The database accepts every M0 financial and metric kind. More precise M1 financial categories and
CPA, refund-rate, and payback-period definition kinds are additive. M1 does not silently reinterpret
M0 `COST`, `FEE`, `CREDIT`, `CHARGEBACK`, or `OTHER` records.

## M1-D006: Identity values are minimized

Transient M0 adapters may receive raw identifiers. M1 staging and canonical persistence retain
business-scoped hashes unless raw values are separately authorized. This milestone adds no such raw
PII authorization. Identity links reference an approved versioned identity definition and are
append-only, provenanced, and supersedable rather than destructively merged.

## M1-D007: Quality is per downstream use

Quality assessments persist deterministic issues and per-use eligibility using database rules
aligned with M0 semantics. There is no general “data good” boolean. Missing cost coverage blocks
unit economics without erasing independently valid revenue; identity conflicts block
identity-dependent uses; late data creates partial comparability and a later snapshot revision.

## M1-D010: Only row-isolated imports are supported

M1 accepts only `ROW_ISOLATED`. An `ALL_OR_NOTHING` request fails explicitly rather than being
accepted and silently executed with weaker semantics. Duplicate row numbers are a malformed import
envelope and reject the staging call atomically; content-invalid rows remain independently rejected.

## M1-D011: Completeness requires trusted evidence

Owner/admin actors may append manual watermark and coverage evidence, but manual RPCs cannot assert
`COMPLETE`. Database-generated quality uses the latest source-specific or definition-specific
evidence, and a complete cost claim is usable only when it contains every category required by the
active metric definition.

## M1-D008: Snapshots are immutable evidence

Snapshot hashes pin the exact business window plus ordered canonical inputs, event/metric/identity
definitions, identity state, attribution, watermarks, coverage, and quality. The same references
are normalized into immutable `measurement_snapshot_records` for queryability. New late or
corrected records create a same-window replacement revision. Snapshots never contain diagnosis,
recommendations, experiments, lessons, or action authority.

## M1-D009: No connector or action authority

M1 exposes only actor-bound manual-import and governance operations. Service-role connector rights,
live providers, Product Brain integration, diagnosis, Experiment Ledger behavior, and consequential
actions remain deferred.

## M1-D012: Append-only history respects governed whole-business erasure

Append-only means ordinary application operations cannot rewrite or delete Measurement history. It
does not prevent Candidate.6's owner-only whole-business erasure. During that exact transaction,
Measurement trigger guards verify the private business/actor authorization before allowing foreign
key cascades; authenticated callers cannot invoke the authorization helper directly.
