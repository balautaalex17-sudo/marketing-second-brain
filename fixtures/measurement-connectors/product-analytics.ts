import { SyntheticProviderFixture } from "./synthetic-provider";

export const productAnalyticsSimulator = new SyntheticProviderFixture({
  id: "synthetic.product-analytics",
  displayName: "Synthetic Product Analytics",
  version: "1.0.0",
  sourceSchemaName: "synthetic-product-event",
  sourceSchemaVersion: "1",
  sourceIdentity: "synthetic-product-workspace",
  recordFamily: "PRODUCT_EVENT",
  capabilities: [
    "BEHAVIORAL_EVENTS",
    "PAGINATION",
    "WEBHOOKS",
    "CORRECTIONS",
    "TOMBSTONES",
    "SOURCE_WATERMARKS",
    "RECONCILIATION",
    "LOCAL_TIME_ZONES",
  ],
});
