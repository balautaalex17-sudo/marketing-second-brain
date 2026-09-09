# Second Brain beta deployment

Published and verified on 2026-09-06.

- Public beta: https://marketing-second-brain-beta.vercel.app
- Exact deployment: https://marketing-second-brain-beta-4kpj24bfl-nexuswork.vercel.app
- Deployment ID: `dpl_8WNCY1smf3cuu57XTVZQw6Qhgan3`, status `READY`.
- Dedicated Vercel project: `marketing-second-brain-beta`, team `nexuswork`.
- Source: the current `feat/operator-experience-v1` working tree, including uncommitted interface changes, based on `0e86d996f05b7aa7cc6dbd1efe897a8655c5469e`. Uploaded directly through Vercel CLI; no Git push or merge was required.

## Scope

The beta includes the current Overview, Business cabinet/editor, Brain canvas, and all ten demo routes. The root URL redirects to `/demo/fieldwork`. It uses the existing synthetic Fieldwork business; drafts and review notes stay in each browser. Database credentials and live services were not configured. The hosted health response confirms `supabaseConfigured: false`.

Vercel assigned this new project's first deployment to its `production` target despite an explicit `--target preview`. That target belongs only to this dedicated beta project; no existing application's deployment or protection settings were changed.

## Deployment files

- `vercel.json`: Next.js build settings and the root redirect to the demo.
- `.vercelignore`: excludes credentials, local tooling, build output, design originals, and development reports. The upload inspection confirmed `.env.local`, `.mcp.json`, and `.operator-ui` contents were excluded. Public fonts and the cabinet GLB were included.
- `.vercel/project.json`: ignored local link to the beta project. Vercel link refreshed local environment files; the existing `.env.local` and `.gitignore` were restored immediately.

## Verification

Local and cloud builds passed, including TypeScript. All four Brain graph unit checks passed. Hosted browser verification passed all ten demo routes, the root redirect, health response, cabinet asset, Offers navigation, browser-local record creation and persistence after reload, Brain canvas initialization, zoom/Fit, and Graph/List search. Overview, Business, and Brain had no horizontal overflow at 1440px and 390px. No page errors, console errors, or failed same-origin responses occurred.

Evidence: `reports/operator-ui/beta-deployment-check.json` and `beta-{overview,business,brain}-{1440,390}.png`. An initial browser script used the wrong case-sensitive section label; the corrected script passed without an application change.

Next tester check: open the beta on a real phone, browse Business records, save a draft, and find it in Brain. Live account and database integration remain separate work.
