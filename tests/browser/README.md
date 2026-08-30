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
