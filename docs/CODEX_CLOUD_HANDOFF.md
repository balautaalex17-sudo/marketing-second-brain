# Second Brain Codex Cloud continuation

User objective: move the entire app build to Codex Cloud, then finish the authorized design polish across Overview/Brief, Market, and Competitors using Impeccable. Keep the rest of the in-progress app intact.

This branch is a snapshot of the current app source from the local operator-experience-v1 checkout. Runtime credentials, browser-local data, node_modules, generated Next build directories, and untracked report artifacts are excluded. The local working tree and its index were not changed by this snapshot.

## Cloud setup and verification

- Use Node.js 22 or newer and npm ci.
- Do not copy local environment credentials or connect production services for UI verification. If configuration is required, use explicit inert build/test values and explain any limit.
- Run npm run build first, allowing Next.js to regenerate next-env.d.ts and its generated route types for the Cloud workspace. Then run npm run typecheck.
- Run npx vitest run --configLoader runner tests/unit/research-studio-overview.test.ts tests/unit/research-studio-brief.test.ts.
- Run scoped lint on app/preview/research/page.tsx, components/operator/research/studio/app.tsx, components/operator/research/studio/overview-research.tsx, components/operator/research/workspace.tsx, and lib/research-studio/navigation.ts.
- Check the rendered Brief (/preview/overview), Market (/preview/overview?tab=market), and Competitors (/preview/overview?tab=competitors) at desktop, tablet, and phone widths. Check search, row details, cross-view navigation, Brief save/reload, and legacy competitor redirects with query parameters preserved.
- Preserve honest browser-local research storage and blocked exact-plan execution. Do not simulate provider calls or hosted persistence.
- Do not deploy to Vercel, run live database migrations/tests, merge, or alter main. Return the Cloud build status and focused diff.

## Current design work

app/research-visual-system.css contains the new shared typography, spacing, table, inspector, and responsive rules. Studio imports it after its existing styles. OverviewSection and the Studio sidebar now include competitors. Embedded ResearchWorkspace receives the competitor reference class. The legacy competitor preview redirects to the shared Overview shell.

Before the last spacing repairs, one local production build, typecheck, scoped lint, and 14 focused tests passed. The design detector returned no findings. Screenshots of all three views at 1440, 1280, 768, 390, and 320 pixels showed no document overflow. Final spacing/panel fixes have not completed fresh verification: local attempts ran out of RAM/storage. Do not treat the earlier checks as final verification of this snapshot.

Known final checks: tablet Market table overflow containment, cycle/filter spacing, mobile side padding, Brief document/inspector padding, date-range control sizing, and heading role consistency. Another local chat changed rounded panels and the grey sidebar during this work; preserve those current choices.

Read applicable AGENTS.md, PRODUCT.md, DESIGN.md, and .impeccable guidance for the affected area. Impeccable 4.3.1 is included at .agents/skills/impeccable, with its design references and executable Linux launcher. Run its context command once in the Cloud session with the project as cwd and a source file as --target. The launcher downloads the matching Linux engine if network access permits. If that fails, follow the documented direct-context fallback and report the detector limit. Use the supplied skill for the requested polish. The optional live-browser assets and font-index database are omitted; this task preserves the existing Inter typography and does not use live variants. Update appropriate project documentation with actual final results.

## User communication

The user is a high-school student learning through real projects. Before code changes, explain the behavior in 2-3 plain English sentences. Define a genuinely new concept once in one line. Keep updates and the final result concise, use absolute workspace paths, and explain failures before repairs. Continue authorized work through verification without repeatedly asking whether to continue.
