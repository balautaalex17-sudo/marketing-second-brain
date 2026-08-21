# Phase 3 Research Workflow

## Scope and date

Public-source research was conducted on 2026-08-21. The recorded access date is intentionally fixed in the candidate bundle so a reviewer can distinguish what was seen then from later changes to a page.

## Separated logical passes

One Terra implementer performed separated planner, screener A, screener B, extractor A, extractor B, verifier, critic, and contrarian logical passes. This is a workflow separation, not a claim that multiple agents, external experts, or independent human reviewers participated.

1. **Planner:** define lanes, questions, inclusion rules, and stop rules.
2. **Screeners:** find primary or authorized records, deduplicate URLs, and record actual search queries.
3. **Extractors:** independently record title, canonical URL, exact heading or page locator, rights boundary, and original paraphrase.
4. **Verifier:** compare extraction fields, require a source/version-linked evidence record for every claim, classify it as `SOURCE_SUPPORT` or `CONTEXT_ONLY`, and reject blank locators. Context is not source support.
5. **Critic and contrarian:** look for overreach, vendor bias, survivorship bias, missing context, counterevidence, and falsification conditions.

## Source discipline

The workflow prefers official documentation, government material, publisher landing pages, and authorized program metadata. Academic records include a visible correction/retraction/supersession check. For the three public publisher landing pages in Lane B, no notice was visible on 2026-08-21; a qualified human must still check scholarly databases before relying on any substantive research conclusion.

No source body, transcript, paid chapter, or copyright-protected full text is retained. Notes are original paraphrases, claims are deliberately narrow, and public access is recorded as `REFERENCE_ONLY` unless a separate license is reviewed.

## Artifacts

The workflow is reproducible from canonical JSONL and JSON files under [data/marketing-core-v0.1](../data/marketing-core-v0.1/): research briefs, actual queries, screening decisions, extraction comparisons, sources, notes, claims, evidence, relationships, challenge records, first-party data requirements, evaluation results, and the frozen release manifest. The manifest hashes 18 canonical artifacts. `core_release.json` is outside its own content hash only because including it would create a self-reference cycle; CSV files are deterministic convenience exports of the canonical JSONL records.
