# Approval, immutable versions, and rollback

## Evidence states

- `DRAFT_OPEN_DECISIONS`: unresolved values are null, empty, or `OPEN`; every
  decision-oriented use is blocked.
- `READY_FOR_SIGNATURE`: the real launch scope, all owners, sources, event mappings, definition
  parameters, effective windows, samples, attribution, quality, eligibility, and change-control
  records are complete and approved, but human signatures are still pending.
- `APPROVED`: all required humans signed the same exact approval-subject SHA-256 and the release
  gate names that exact version.

A merge, test pass, synthetic example, or complete-looking form cannot advance the evidence state.

## Approval sequence

1. Select the real business/category and tenant/business scope.
2. Assign all nine responsibility roles.
3. Approve behavioral and financial source authority, including grain, key, clock, latency,
   duplicate handling, reconciliation, owner, and effective window.
4. Complete and approve all five event mappings.
5. Resolve every `openParameters` item in all fourteen definition records.
6. Approve reporting-window, attribution, minimum-sample, per-use eligibility, quality, and
   change-control records.
7. Assign non-overlapping effective windows and record every superseded version.
8. Set `READY_FOR_SIGNATURE` and compute the approval-subject hash.
9. Have all three required humans sign that exact hash.
10. Set `APPROVED` and `APPROVED_FOR_EXACT_VERSION`, run the pack and documentation checks, and
    create an immutable Measurement snapshot.

The approval subject is canonical JSON containing the schema/definition-set versions,
launch selection, authority assignments, source authorities, event definitions, metric
definitions, attribution policy, use-eligibility policy, reporting window, minimum-sample policy,
quality policy, and change-control policy. It excludes mutable provenance/check timestamps,
signature records, release status, and the hash field itself. The resulting lowercase SHA-256 is
stored once at the pack level and repeated by every signature.

## Immutable effective windows

Every approved source, event mapping, definition, and attribution policy has an inclusive
`validFromInclusive` and optional exclusive `validToExclusive`. Approved windows for the same
business key cannot overlap.

A semantic change creates a new version with a `supersedes` link and a new effective window.
Historical canonical records and snapshots retain their original version. They are never relabeled,
edited, or deleted to make a new definition appear consistent.

Comparisons use one version. When meaning changed, either recompute both periods under one approved
version or approve a bridge that names the old/new versions, replay method, limitations, affected
uses, owner, and approval reference.

## Required change record

Every semantic change records:

- change ID, owner, reason, and old/new versions;
- affected uses and exact effective-window boundary;
- historical replay and old/new output comparison;
- identity, mapping, clock, formula, allocation, window, or exclusion differences;
- approval reference;
- monitoring plan and rollback trigger.

The required promotion path is:

```text
proposal
→ historical replay
→ old/new comparison
→ affected-use review
→ exact-version and effective-window approval
→ new quality assessment and snapshot
→ monitor
```

Formatting-only documentation changes do not create a metric version. Any change to business
meaning, provider mapping, identity, clock, formula, window, included-cost set, allocation,
attribution method, denominator, exclusion, or eligibility dependency does.

## Rollback

Rollback is a new version that restores the last safe approved semantics. It never rewrites the
defective definition or an existing snapshot.

1. Block affected uses and freeze consequential actions.
2. Preserve the evidence and record the trigger.
3. Create a new superseding version that restores the last safe semantics.
4. Obtain approval for its new effective window.
5. Reassess quality and issue a replacement snapshot.
6. Identify earlier decisions that need restatement or human review.

Valid triggers include a mapping/tracking defect, reconciliation or coverage failure, unintended
eligibility change, or material metric restatement. Measurement rollback changes evidence
eligibility only; it does not itself control external campaigns or systems.

## Verification

```text
npm run measurement:launch-pack:test
npm run docs:check
```

These checks verify internal consistency and fail-closed draft behavior. They do not assign people,
approve business choices, validate a live provider, or sign the pack.
