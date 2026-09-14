# Public graph update, 2026-09-14

The user authorized updating the existing public diagram after publishing all
pending source to main. The production graph is **READY** at
[second-brain-graph-delta.vercel.app](https://second-brain-graph-delta.vercel.app/).

- Project: `prj_HndFodSclAz7xFKgshpaY6gliJXy`, `second-brain-graph`.
- Production: `dpl_Ct9PCne3ubZGQNRm9FWXkb3QDk2B`.
- Verified preview: `dpl_8vgkNamF1sQbHpq1vmaWpoEZXDUf`.
- Prior production: `dpl_EDXpogFqo2GKEzeKdrLpaq6xbosg`, retained in publication history.
- Underlying source: main `8a91768`; packaging and receipts are saved in the subsequent publication commit.
- Graph data SHA-256: `c938b9ea1fc80583466414f6ff13be2c91b9e14d089f800a42e6a2923ca88dbe`.
- Browser checks: four per environment, covering 1440/390 px and English/Romanian.
- Public assets: 13 decoded byte hashes match the package; the prior HTML URL also resolves correctly.
- Browser errors and failed requests: zero.
- Vercel runtime error scan over the selected one-hour window: none reported.
- Vercel build log: completed in 30 ms; deployment reached READY in about 2.5 seconds.

The connector's runtime required `name` and inline `files`, which its published
generic argument description omitted. Initial requests were rejected before
deployment. It also enforced 3 MB/file and 4 MB/total limits. The standalone HTML
exceeded the former; splitting data alone exceeded the latter. The final upload
uses exact gzip representations with decoding headers and URL rewrites, totaling
about 1.05 MB including base64 encoding. Preview verification established actual
browser behavior before the identical package was published to production.

`package-site.mjs` preserves the standalone export and verifies data reconstruction
and gzip decompression. No approval or status claim inside the graph is elevated by
this publication. Live model marketing quality remains pending.

Evidence: `vercel-publication.json`, `site-package-verification.json`,
`compressed-package-verification.json`, `preview-browser-verification.json`,
`hosted-browser-verification.json`, and the hosted phone/desktop screenshots.
Temporary preview access remained outside repository records. No ongoing monitor
or new log drain was configured; this report covers point-in-time verification.
