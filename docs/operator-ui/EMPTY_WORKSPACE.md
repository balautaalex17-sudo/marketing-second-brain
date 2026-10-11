# Operator Desk without sample business data

15 September 2026. The user requested removing all fake information from the hosted Operator Desk.

The public interface now starts at `/workspace`. Overview, Business, Brain, Execution, Activity, Settings, Reviews, Diagnosis and Data use the existing shell and empty-state components without importing the Fieldwork, Signalry or other business fixtures. The sample charts, prices, campaigns, assets, diagnoses, source records, goals, activity and identity no longer appear. Metrics say **Not available**, not zero. No Nexas facts are inserted into an unassigned public workspace.

The old `/demo/fieldwork/*` routes redirect to matching clean pages. Legacy campaign/experiment links lead to empty Execution views. Scenario, record and view query parameters cannot restore sample data. The root and `/execution` links also lead to the clean workspace.

The public pages do not read or write the previous demo local-storage keys. This prevents old seeded records from reappearing while preserving any operator-entered notes in that storage. Actual authenticated business routes, records and permissions remain intact. Deterministic test fixtures are retained for software verification and are not loaded by the cleaned public pages.

Account connection is offered only when the server has the required public configuration; an unconfigured preview states that the connection is unavailable. This check is not proof of hosted business authentication or account readiness. No provider or database configuration was changed.

## Changed locations

- `components/operator/unconnected-workspace.tsx` and `app/workspace/`: real empty states using existing navigation, tabs, typography and layout styles.
- `components/operator/workspace-shell.tsx`: a neutral unconnected state with no invented business or account identity.
- `app/demo/`, `app/page.tsx`, `app/execution/page.tsx`, `next.config.ts`, `vercel.json`: replace fixture entry points and preserve legacy links through redirects.
- `tests/browser/workspace-empty.spec.ts` and `tests/execution/playwright.config.ts`: current public-UI checks replace the former seeded-demo browser scenario as the default Operator test. The earlier synthetic browser report remains historical evidence; domain/worker/database tests retain their fixtures.

## Verification

Local production build, TypeScript, affected-file lint, formatting and seven browser checks passed. The browser checks cover all nine pages at 1440px and 390px, initial HTML and rendered text, old URLs/query parameters, old saved records, unavailable metrics, navigation, keyboard search and account menus. Screenshots were inspected; an initial missing tab-style class was corrected and the build/browser checks rerun. There were no page or console errors.

Protected preview `dpl_3MaEaNJwx3QX8nfywUMtSXfyPH2T` is READY. Its cloud build passed in 50 seconds. Seven hosted checks passed immediately; the connection-notice check originally matched the duplicate text in the closed account menu. Scoping it to the visible main-page notice fixed the check, and that eighth check passed on recheck without an app change. The hosted preview confirms `supabaseConfigured: false` and does not offer a pretend working sign-in connection.

The current deployment is recorded in [beta deployment](BETA_DEPLOYMENT.md). Local/hosted screenshots, check logs and the verification summary are in `reports/operator-ui/empty-workspace/`; private upload manifests and the exact-host browser harness are in `.operator-ui/`.

Next tester check: browse the clean pages and open an old bookmarked Execution URL. Until a real business is connected, no business records or performance figures should appear.
