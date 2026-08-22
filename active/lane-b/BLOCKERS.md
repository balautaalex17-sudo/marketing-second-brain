# Lane B Blockers

## Resolved baseline validation issue

The unchanged Marketing Core v0.1 validator previously failed in Windows worktrees because global Git configuration converted canonical `LF` line endings to `CRLF`. For example, `sources.jsonl` hashed to `e6b47e...` as checked out, while LF normalization produced the frozen manifest hash `8df84b...`.

The repository now enforces `LF` for text through `.gitattributes`. After normalization, the unchanged v0.1 candidate validator passed at manifest hash `de7919ec...5fba03`; Lane B's own validator remains independently line-ending deterministic.
