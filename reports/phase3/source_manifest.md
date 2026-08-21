# Phase 3 Source Manifest

The authoritative machine-readable manifest is `data/marketing-core-v0.1/core_release.json`. It records SHA-256 hashes for 18 canonical artifacts: 16 JSONL records plus `first_party_data_requirements.json` and `evaluation_results.json`. The frozen candidate content hash is `de7919ec61eff4cff6e1e0b9e27299d491bf79ad4fa00ec2f91ab904f15fba03`.

`core_release.json` is excluded from its own content hash only to avoid a self-reference cycle. CSV files are deterministic convenience exports of the canonical JSONL records and are not separate canonical research artifacts.

All 63 sources have stable source and source-version IDs, canonical URLs, access date `2026-08-21`, lane, workflow state, review due date, score, dedup key/group, discovery-query links, exact locator, and rights permissions.

The manifest distinguishes 63 source-supported source-description claims from 63 `UNVERIFIED` model-derived procedural hypotheses. All evidence rows have locators, but context-only title/heading metadata is not source support.
