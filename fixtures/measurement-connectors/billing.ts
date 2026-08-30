import { SyntheticProviderFixture } from "./synthetic-provider";

export const billingSimulator = new SyntheticProviderFixture({
  id: "synthetic.billing",
  displayName: "Synthetic Billing",
  version: "1.0.0",
  sourceSchemaName: "synthetic-billing-entry",
  sourceSchemaVersion: "1",
  sourceIdentity: "synthetic-billing-account",
  recordFamily: "BILLING_ENTRY",
  capabilities: [
    "FINANCIAL_ENTRIES",
    "PAGINATION",
    "WEBHOOKS",
    "CORRECTIONS",
    "REVERSALS",
    "REFUNDS",
    "TOMBSTONES",
    "SOURCE_WATERMARKS",
    "RECONCILIATION",
    "MULTI_CURRENCY",
    "LOCAL_TIME_ZONES",
  ],
});
