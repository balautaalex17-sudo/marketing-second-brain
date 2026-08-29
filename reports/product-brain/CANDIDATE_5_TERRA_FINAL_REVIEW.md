# Candidate.5 Terra Final Review

```yaml
reviewer: fresh_terra_read_only
reviewed_commit: 1f61cb918972afdb703efcea25c995bab88a9bb4
initial_verdict: FIX_FIRST
confirmed_high: PB-C5-016
parent_reproduction: CONFIRMED
fix_owner: parent
second_broad_review: NOT_RUN_BY_CONTRACT
```

Terra found that the intended server path created one correct multi-problem
plan, but the authenticated database RPC still accepted caller-supplied route
arrays. A direct client could therefore omit a secondary problem and ask the
database to echo the forged metadata as canonical.

The parent reproduced the grant and missing authority check, then replaced
caller route arrays with a short-lived route-plan ticket. A narrow
service-role RPC can register metadata only for an active member; the ticket
is bound to actor, business, task, and query; authenticated callers have only
RLS-scoped read access and cannot mint or insert tickets. The affected server,
static, runtime, and hosted rollback regressions were rerun without starting a
second broad review loop.

Remaining blockers are local Docker parity, an authorized committed migration
and enum commit cycle, authenticated browser smoke, branch protection,
deletion/export verification, and human, rights/legal, release-owner, live
measurement, and integration gates.
