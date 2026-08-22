# Lane A blockers

## Active technical blocker

| Blocker | Scope | Evidence | Effect |
| --- | --- | --- | --- |
| `LOCAL_DATABASE_UNAVAILABLE` | Local database parity and live Context Builder tests | `npm run db:test` failed on 2026-08-22 with `ECONNREFUSED 127.0.0.1:54322` | Static/offline work may continue. Database execution must remain `BLOCKED`, not passed. |

## Required human gates

- Rights/legal approval for ambiguous or broader source permissions.
- Paid-media expert review for platform procedures and claims.
- Deliverability expert review for email procedures.
- Release-owner approval of the exact frozen manifest.
- Production-import authorization.

No automated agent may close these gates.
