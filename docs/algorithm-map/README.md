# Second Brain architecture atlas

Repository source and exports imported on 2026-09-14 from the workspace's
`outputs/algorithm-map`. This copy makes the complete graph work available with
the application's source. Credentials, local Vercel linking files and running-server
logs/PIDs are excluded.

Open `second-brain-deep-map.html` for the current graph. `judgment-update.mjs`
updates the underlying AI responsibilities and per-module status. The builder
preserves numbered navigation and checks references against this repository.

From this directory, run:

```sh
node build-deep-map.mjs
node mobile-zoom-check.mjs
```

These standalone documentation scripts have their own build/gesture verification;
the application's Next.js ESLint rules do not apply to this archived atlas.
Historical designs, screenshots and verification reports retain their original
dates and apply to their recorded snapshots. See the
[current judgment verification](../../reports/ai-judgment/VERIFICATION.md).

The `site/` directory is prepared static content. Importing or pushing this source
does not publish the graph. `publish-vercel.mjs` is a separate explicit deployment
operation and was not run. The recorded public graph remains the earlier snapshot
identified by `judgment-publication-verification.json`.
