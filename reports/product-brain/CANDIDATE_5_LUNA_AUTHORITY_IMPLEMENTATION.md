# Candidate 5 Luna authority implementation

## Scope and evidence

This lane implements the pure Product-context and server bridge portion of
PB-C5-002/003/004/005/009. Candidate.4 remains untouched. The route plan is
created once from `task + "\n" + query` plus optional structured signals. Its
`problem_types`, ordered `route_ids`, lane `roles`, `fallbacks`, control
version, `route_plan_id`, and SHA-256 `route_plan_hash` are the only routing
authority passed to the v2 RPC. The server rejects a response unless
`problem_types`, `route_ids`, and `route_plan_hash` equal the sent values in
the same order and bytes.

## Database contract for the parent lane

### Tenant and business membership

`business_memberships(tenant_id, business_id, user_id, role)` must have a
composite foreign key to `tenant_memberships(tenant_id, user_id)` with
`ON DELETE CASCADE`, plus a business foreign key scoped by the same tenant.
The authoritative membership predicate is the conjunction of an active
tenant-membership row and an active business-membership row. `is_business_member`
and `has_business_role` must evaluate that conjunction and must not cap a
business role from the tenant role. Removing either membership must therefore
deny Product RPC and direct RLS access immediately.

Member administration must be actor-bound RPCs. The actor comes from
`auth.uid()`, the target tenant/business is checked against the actor's
owner/admin business role, the target member is checked against the active
tenant membership, and role transitions are audited. Direct table grants stay
default-deny. The UI should call `get_business_role(business_id)` and use this
business role for view, draft, review, manage, and member controls.

### v2 RPC

Implement `load_product_brain_context_v2(uuid, text, text, text[], text[],
text, integer)` as `security invoker`. It must derive tenant and membership
from the authenticated actor, accept `p_problem_types`, `p_route_ids`, and
`p_route_plan_hash`, and return those three metadata fields byte-for-byte.
The response also returns `professional_qualifications`,
`professional_conflicts`, and `professional_unresolved_relationships`.
Each related claim is independently checked for active release, runtime
rights, freshness, qualification/review state, supporting evidence, and
problem/lane/route applicability. If any gate fails, return only an unresolved
relationship marker, never the gated claim body.

## Runtime identity hashes

The pure composer emits deterministic `product_memory_snapshot_hash`,
`omission_audit_hash`, `professional_release_hash`, `route_plan_hash`, and
the final `product_context_hash`/`context_identity_hash`. Snapshot hashing
includes canonical Product rows and evidence; omission hashing preserves the
full count/reason audit even when detail IDs are token-truncated. No
`product_brain_revision_id` is invented or emitted.

## Verification performed

The existing 61 Product Brain deterministic tests pass after the changes.
Repository-wide typecheck still reports two pre-existing unrelated errors in
`website-worker-service.ts` and `workers/inngest/product-brain-website.ts`.
Live v2 RPC and membership migration checks remain parent-lane work.
