# Second Brain architecture atlas

The 15 September local source update records fixed creative adapters and tested browser-closed recovery. It has not been published. The hosted graph and its dated publication records below describe the earlier deployment. See [creative runtime](../creative/RUNTIME.md) for the local/hosted boundary.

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
node package-site.mjs
```

These standalone documentation scripts have their own build/gesture verification;
the application's Next.js ESLint rules do not apply to this archived atlas.
Historical designs, screenshots and verification reports retain their original
dates and apply to their recorded snapshots. See the
[current judgment verification](../../reports/ai-judgment/VERIFICATION.md).

The packager splits the embedded JSON into companion JavaScript files for the
deployment connector's 3 MB per-file limit. It verifies exact reconstruction of the
standalone graph data and records every file hash in `site-package-verification.json`.
The standalone HTML remains available for local viewing and export.
The `upload/` directory contains gzip versions of these same resources and explicit
Vercel headers/rewrites, fitting the connector's separate 4 MB total limit. The
packager verifies decompression byte-for-byte and records the upload manifest in
`compressed-package-verification.json`. Serve through that configuration, not by
opening compressed files directly. Header configuration follows
[Vercel's static configuration documentation](https://vercel.com/docs/project-configuration/vercel-json#headers).

The updated graph was published on 2026-09-14 to
[the public graph](https://second-brain-graph-delta.vercel.app/) through the Vercel
connector, using the verified `upload/` package. Both desktop/phone language checks,
all 13 decoded assets, and the legacy HTML alias passed. Deployment identity and
hashes are in `vercel-publication.json`; browser evidence is in
`hosted-browser-verification.json`. Earlier publication records retain their dates.

Importing or pushing source does not publish the graph. `publish-vercel.mjs` remains
an alternative standalone-asset deployment helper requiring its own process token;
it was not used for this connector deployment. Future connector deployments must
run the packager and upload the complete `upload/` manifest with base64 encoding
for gzip files and UTF-8 for `vercel.json`, verify a preview, then publish and check
the public alias. No token or temporary preview access URL is retained here.
