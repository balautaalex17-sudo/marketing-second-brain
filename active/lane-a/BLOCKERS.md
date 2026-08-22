# Lane A blockers

## Active technical blocker

| Blocker | Scope | Evidence | Effect |
| --- | --- | --- | --- |
| `LOCAL_DATABASE_UNAVAILABLE` | Local database parity and live Context Builder tests | `npm run db:test` failed on 2026-08-22 with `ECONNREFUSED 127.0.0.1:54322` | Static/offline work may continue. Database execution must remain `BLOCKED`, not passed. |
| `SOL_ADVISOR_RUNTIME_METADATA_UNOBSERVABLE` | Required A0 fresh-worker cycle | Terra/Sol role templates passed exactness preflight, but `inspect-agent-runtime.sh 01a028ef-6e2b-7ad0-8885-84639896f1db` failed twice with `rollout is missing, ambiguous, invalid, or inconsistent required routing metadata` | The Terra worker was interrupted before writing files. The selected full route cannot silently substitute or downgrade, so A0 cannot proceed under the required orchestration contract. |

## Required human gates

- Rights/legal approval for ambiguous or broader source permissions.
- Paid-media expert review for platform procedures and claims.
- Deliverability expert review for email procedures.
- Release-owner approval of the exact frozen manifest.
- Production-import authorization.

No automated agent may close these gates.
