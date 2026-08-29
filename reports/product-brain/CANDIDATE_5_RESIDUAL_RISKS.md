# Product Brain Candidate.5 Residual Risks

No unresolved CRITICAL or HIGH implementation flaw is recorded. The candidate
still has release blockers:

- Local database reset and pgTAP parity cannot run until Docker or Podman is
  available.
- The actual `USER_CONFIRMATION` enum addition requires a committed migration
  boundary before the rest of the migration can use it. Only exact rollback
  parsing plus a `MANUAL_INPUT` shadow logic run has executed.
- Candidate.5 is not deployed to hosted Supabase, so signup through membership
  removal cannot be smoke-tested in a real authenticated browser flow.
- Export and deletion/erasure behavior is not implemented and verified end to
  end for all Product Brain rows, route-plan tickets, audit records, and jobs.
- GitHub `main` still needs required checks `Integration checks / offline` and
  `Integration checks / database` configured through repository settings.
- Rights/legal, qualified human, release-owner, live measurement, and live
  integration gates remain open.
- Short-lived route-plan tickets are cleaned when another ticket is registered;
  a scheduled cleanup policy may be needed at larger scale.

These blockers prevent production-customer readiness and live measurement
integration. They do not prevent measurement-specification design against
synthetic or explicitly approved test fixtures.
