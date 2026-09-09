# Measurement M2 browser gate

This staging-only Playwright suite requires an authorized database where the M1 and M2 migrations
are deployed. It intentionally has no authentication bypass and does not print credentials.

Required environment variables:

- `MEASUREMENT_E2E_BASE_URL`
- `MEASUREMENT_E2E_BUSINESS_ID`
- `MEASUREMENT_E2E_EVENT_NAME` for an approved event definition
- `MEASUREMENT_E2E_OWNER_EMAIL`
- `MEASUREMENT_E2E_OWNER_PASSWORD`
- `MEASUREMENT_E2E_VIEWER_EMAIL`
- `MEASUREMENT_E2E_VIEWER_PASSWORD`

The owner and viewer must be active members of the same business with their named business roles.
The test creates one synthetic canonical event, one quality assessment, and one snapshot in the
authorized staging business. Run it with `npm run test:browser` only after that mutation is approved.

## Local Execution checks

The synthetic Execution suite uses an isolated browser context and an enforced-local configuration. It is deliberately excluded from the staging suite above. Start the local dev server on port 4310, then run:

```powershell
node node_modules/@playwright/test/cli.js test --config tests/execution/playwright.config.ts
```

It checks the closed loop, version and review behavior, evidence/search focus, earlier draft import, unavailable/corrupt storage, and four screen widths. It does not call live providers or write to an authenticated database. Evidence and remaining database gates: [Execution workspace](../../docs/operator-ui/EXECUTION_WORKSPACE.md).
