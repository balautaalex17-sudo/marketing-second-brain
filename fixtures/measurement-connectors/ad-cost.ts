import { SyntheticProviderFixture } from "./synthetic-provider";

export const adCostSimulator = new SyntheticProviderFixture({
  id: "synthetic.ad-cost",
  displayName: "Synthetic Ad Cost",
  version: "1.0.0",
  sourceSchemaName: "synthetic-ad-cost-entry",
  sourceSchemaVersion: "1",
  sourceIdentity: "synthetic-ad-account",
  recordFamily: "AD_COST_ENTRY",
  capabilities: [
    "FINANCIAL_ENTRIES",
    "PAGINATION",
    "CORRECTIONS",
    "TOMBSTONES",
    "SOURCE_WATERMARKS",
    "RECONCILIATION",
    "MULTI_CURRENCY",
    "LOCAL_TIME_ZONES",
  ],
});
