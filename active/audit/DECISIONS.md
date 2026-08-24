# Audit Decisions

## 2026-08-24: Harden through a versioned overlay

- Decision: Keep frozen v0.2 lanes and v0.3 unchanged; create `0.3.1-candidate.1` as a control overlay pinned to the exact v0.3 hash.
- Reason: The root problem was absent runtime enforcement, not corrupted source knowledge. Rewriting frozen evidence would reopen provenance review without fixing the control boundary.

## 2026-08-24: Calibrate current severity to actual execution state

- Decision: Record five reproducible architecture defects as HIGH and one as MEDIUM; record zero current CRITICAL defects.
- Reason: v0.3 is unimported and non-executing. Several defects are future release blockers, but no privacy breach, autonomous action, or customer harm currently exists.

## 2026-08-24: Trust indexes, not caller assertions

- Decision: Route plans, evidence metadata, qualifications, contradictions, rechecks, and implementation hashes must resolve against authoritative indexes or fail closed.
- Reason: Blind post-fix attacks proved that presence checks and caller-supplied booleans could fabricate safety state.

## 2026-08-24: Require typed business and action controls

- Decision: Consequential actions require comparable version-stable measurement, declared adequacy and uncertainty, mature downstream guardrails, business-scope fact evidence, a finite cap, typed comparator and rollback, and current scope-bound approval.
- Reason: Non-empty prose fields could encode `N=1`, `UNKNOWN`, `UNLIMITED`, `never`, or expired approval while appearing complete.

## 2026-08-24: Do not invent unavailable benchmark evidence

- Decision: Report generic-model, raw-RAG, live retrieval, token-use, and semantic recall metrics as not executed where no authorized harness exists.
- Reason: Deterministic control behavior is useful evidence but is not model quality, live retrieval quality, or business outcome proof.

## 2026-08-24: Stop at the Step 1 boundary

- Decision: Freeze the hardened candidate after final review and full verification. Do not build Product Brain, a first-party lane, or new corpus content.
- Reason: Remaining work requires authorization, private data, human review, or a separate project step.

## 2026-08-24: Resolve final-review authority provenance fail-closed

- Decision: Do not treat fixture maps or caller approval objects as action authority. Require canonical purpose rights, derive scope from the decision packet, and hard-disable consequential authorization until a trusted server/database adapter exists.
- Reason: Final Terra review and parent reproduction proved that ordinary maps could otherwise fabricate a BUSINESS FACT and return `BOUNDED_ACTION_ALLOWED`.
