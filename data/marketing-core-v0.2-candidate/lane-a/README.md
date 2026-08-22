# Lane A Official Platform Core 0.2.0-candidate.1

This candidate is separate from the frozen `data/marketing-core-v0.1` bundle. A0 supplies the
cross-platform measurement vocabulary that later platform packs must map to, without turning
different metrics into aliases.

`a0/` contains canonical JSONL records, deterministic CSV convenience exports, and
`subpack_manifest.json`. The manifest hashes the canonical JSONL records but excludes itself to
avoid a self-reference cycle. It remains `CANDIDATE/IN_PROGRESS`; no file here is authorized for
database import, production use, or release approval.

Run from the repository root:

```powershell
npm run lane-a:a0:build
npm run lane-a:validate
```

See [the measurement dictionary](../../../docs/LANE_A_MEASUREMENT_DICTIONARY.md) for the
definitions and [the implementation record](../../../docs/LANE_A_IMPLEMENTATION.md) for the
release boundary.
