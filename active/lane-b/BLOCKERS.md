# Lane B Blockers

## Open baseline validation issue

The unchanged Marketing Core v0.1 validator fails in this Windows worktree because global Git configuration converts canonical `LF` line endings to `CRLF`. For example, `sources.jsonl` hashes to `e6b47e...` as checked out, while LF normalization produces the frozen manifest hash `8df84b...`. Lane B will not modify the protected v0.1 bundle; its own manifest validator must be line-ending deterministic.

This does not block Lane B research. It blocks claiming that the unchanged v0.1 byte-manifest validator passed in this environment.
