import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  assessMeasurementQuality,
  manualJsonAdapter,
  measurementBundleSchema,
  validMeasurementBundleFixture,
} from "@/lib/measurement";
import {
  connectorConformanceCaseValues,
  createGovernedImportCandidate,
  runConnectorConformance,
  validateStagingForM0,
  validateStagingSecurity,
  type ConnectorConformanceReport,
  type ConnectorStagingRecord,
} from "@/lib/measurement/connectors";
import { prepareMeasurementManualImport } from "@/lib/measurement/persistence";
import {
  adCostSimulator,
  billingSimulator,
  productAnalyticsSimulator,
  type SyntheticProviderFixture,
  type SyntheticRawRecord,
} from "@/fixtures/measurement-connectors";

const evaluatedAt = "2026-08-30T02:00:00.000Z";
const simulators = [productAnalyticsSimulator, billingSimulator, adCostSimulator] as const;
let reports: readonly ConnectorConformanceReport[] = [];

beforeAll(async () => {
  const completedReports: ConnectorConformanceReport[] = [];
  for (const simulator of simulators) {
    completedReports.push(await runConnectorConformance(simulator, { evaluatedAt }));
  }
  reports = completedReports;
});

describe("Measurement connector conformance command", () => {
  it("runs all 24 cases for all three synthetic providers without failures or provider blocks", () => {
    expect(reports).toHaveLength(3);
    for (const report of reports) {
      expect(report.status).toBe("PASS");
      expect(report.cases.map((result) => result.id)).toEqual(connectorConformanceCaseValues);
      expect(report.summary.FAIL).toBe(0);
      expect(report.summary.BLOCKED_BY_PROVIDER).toBe(0);
      expect(report.networkCalls).toBe(false);
      expect(report.liveConnector).toBe(false);
      expect(report.secretsAdded).toBe(false);
      expect(report.canonicalWrites).toBe(false);
      expect(report.actionsEnabled).toBe(false);
    }
  });

  it("uses explicit unsupported results only for capabilities a simulator does not claim", () => {
    const byConnector = Object.fromEntries(reports.map((report) => [report.connector.id, report]));
    expect(
      byConnector["synthetic.product-analytics"].cases.find((result) => result.id === "pagination"),
    ).toMatchObject({ id: "pagination", status: "PASS" });
    expect(
      byConnector["synthetic.product-analytics"].cases.find((result) => result.id === "refund"),
    ).toMatchObject({ status: "UNSUPPORTED_CAPABILITY", requiredCapability: "REFUNDS" });
    expect(
      byConnector["synthetic.product-analytics"].cases.find(
        (result) => result.id === "currency_mismatch",
      ),
    ).toMatchObject({ status: "UNSUPPORTED_CAPABILITY", requiredCapability: "MULTI_CURRENCY" });
    expect(byConnector["synthetic.billing"].summary.UNSUPPORTED_CAPABILITY).toBe(0);
    expect(
      byConnector["synthetic.ad-cost"].cases.find((result) => result.id === "webhook_duplicate"),
    ).toMatchObject({ status: "UNSUPPORTED_CAPABILITY", requiredCapability: "WEBHOOKS" });
  });

  it("emits a single machine-readable report line", () => {
    const machineReport = {
      schemaVersion: "measurement.connector-conformance-command.v1",
      status: reports.every((report) => report.status === "PASS") ? "PASS" : "FAIL",
      reports,
    };
    const serialized = JSON.stringify(machineReport);
    expect(JSON.parse(serialized)).toEqual(machineReport);
    process.stdout.write(`MEASUREMENT_CONNECTOR_CONFORMANCE_REPORT=${serialized}\n`);
  });
});

async function firstNormalizedPage(fixture: SyntheticProviderFixture) {
  await fixture.activateScenario("exact_replay");
  const connector = fixture.createConnector();
  const page = await connector.fetchPage({ context: fixture.context, cursor: null, pageSize: 2 });
  return connector.normalizeStagingRecords({ context: fixture.context, page });
}

describe("M0 to M1 governed handoff", () => {
  it.each(simulators)(
    "routes $descriptor.id staging through M0 and existing M1 preparation",
    async (fixture) => {
      const normalized = await firstNormalizedPage(fixture);
      const m0 = validateStagingForM0(normalized.records);
      expect(m0).toMatchObject({ status: "PASS", acceptedCount: 2, rejectedCount: 0 });

      const candidate = createGovernedImportCandidate(
        normalized.records,
        fixture.context,
        fixture.sensitiveValues,
      );
      expect(candidate).toMatchObject({
        nextBoundary: "M1_GOVERNED_IMPORT",
        canonicalWriteAuthorized: false,
        requiresQualityGates: true,
      });

      const prepared = prepareMeasurementManualImport({
        tenantId: fixture.context.tenantId,
        businessId: fixture.context.businessId,
        format: candidate.format,
        input: candidate.rows,
      });
      expect(prepared.acceptedRows).toHaveLength(2);
      expect(prepared.rejectedRows).toHaveLength(0);
    },
  );

  it("keeps tombstones out of M0 and M1 rows", async () => {
    await billingSimulator.activateScenario("deletion_tombstone");
    const connector = billingSimulator.createConnector();
    const page = await connector.fetchPage({
      context: billingSimulator.context,
      cursor: null,
      pageSize: 2,
    });
    const normalized = await connector.normalizeStagingRecords({
      context: billingSimulator.context,
      page,
    });
    expect(validateStagingForM0(normalized.records)).toMatchObject({
      status: "PASS",
      acceptedCount: 0,
    });
    expect(
      createGovernedImportCandidate(
        normalized.records,
        billingSimulator.context,
        billingSimulator.sensitiveValues,
      ).rows,
    ).toEqual([]);
  });

  it("preserves foreign currency for the existing M0 exchange-rate quality gate", async () => {
    await billingSimulator.activateScenario("currency_mismatch");
    const connector = billingSimulator.createConnector();
    const page = await connector.fetchPage({
      context: billingSimulator.context,
      cursor: null,
      pageSize: 2,
    });
    const normalized = await connector.normalizeStagingRecords({
      context: billingSimulator.context,
      page,
    });
    const adapted = manualJsonAdapter.adapt(normalized.records.map((record) => record.m0Row));
    expect(adapted.rejected).toEqual([]);
    expect(adapted.financialEntries).toHaveLength(1);

    const bundle = structuredClone(validMeasurementBundleFixture);
    bundle.events = [];
    bundle.financialEntries = [...adapted.financialEntries];
    bundle.attributionClaims = [];
    const assessment = assessMeasurementQuality(measurementBundleSchema.parse(bundle), {
      policyVersion: "measurement-quality-m0.1",
      evaluatedAt,
    });
    expect(assessment.issues.map((issue) => issue.code)).toContain("EXCHANGE_RATE_MISSING");
  });
});

describe("Connector security boundary", () => {
  it("rejects secret-shaped and forbidden authority fields before M0", async () => {
    const normalized = await firstNormalizedPage(productAnalyticsSimulator);
    const valid = normalized.records[0];
    const malicious = {
      ...valid,
      m0Row: {
        ...valid.m0Row,
        access_token: "synthetic-secret-sentinel-never-serialize",
        refreshToken: "also-forbidden",
        metadata_json: JSON.stringify({ clientSecret: "nested-secret" }),
        canonical_status: "APPROVED",
        causal_effect: "PROVEN",
        product_fact: { value: "invented" },
      },
    } as ConnectorStagingRecord;
    const security = validateStagingSecurity(
      [malicious],
      productAnalyticsSimulator.context,
      productAnalyticsSimulator.sensitiveValues,
    );
    expect(security.status).toBe("FAIL");
    expect(new Set(security.issues.map((issue) => issue.code))).toEqual(
      new Set(["SECRET_KEY_PRESENT", "SECRET_VALUE_PRESENT", "FORBIDDEN_AUTHORITY_FIELD"]),
    );
  });

  it("rejects provider scope and direct tombstone-to-canonical attempts", async () => {
    const normalized = await firstNormalizedPage(billingSimulator);
    const valid = normalized.records[0];
    const badScope = { ...valid, tenantId: "20000000-0000-4000-8000-000000000001" };
    const badTombstone = {
      ...valid,
      operation: "TOMBSTONE" as const,
    };
    const security = validateStagingSecurity(
      [badScope, badTombstone],
      billingSimulator.context,
      billingSimulator.sensitiveValues,
    );
    expect(security.status).toBe("FAIL");
    expect(security.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["SCOPE_MISMATCH", "TOMBSTONE_HAS_M0_ROW"]),
    );
  });
});

// Compile-time assertion that the fixture remains local and provider-neutral.
const _syntheticRecordTypeCheck: SyntheticRawRecord | undefined = undefined;
void _syntheticRecordTypeCheck;
