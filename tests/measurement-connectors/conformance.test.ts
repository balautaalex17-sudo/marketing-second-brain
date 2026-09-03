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
  assessConnectorOperationalState,
  connectorTextRequiresRedaction,
  createGovernedImportCandidate,
  redactConnectorText,
  runConnectorConformance,
  validateOpaqueCredentialReference,
  validateStagingForM0,
  validateStagingSecurity,
  type ConnectorAuthenticationState,
  type ConnectorConformanceFixture,
  type ConnectorConformanceReport,
  type ConnectorHealthReport,
  type ConnectorReconciliationReport,
  type ConnectorSchemaDriftReport,
  type ConnectorScopePolicy,
  type ConnectorStagingRecord,
} from "@/lib/measurement/connectors";
import { prepareMeasurementManualImport } from "@/lib/measurement/persistence";
import type { OperationalReportInput, OperationalReporter } from "@/lib/observability";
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

  it("reports the synthetic fetch, staging, and reconciliation lifecycle", async () => {
    const reported: OperationalReportInput[] = [];
    const operationalReporter: OperationalReporter = {
      async report(input) {
        reported.push(input);
        return null;
      },
    };

    await runConnectorConformance(productAnalyticsSimulator, {
      evaluatedAt,
      operationalReporter,
    });

    expect(reported.map((input) => input.stage)).toEqual(["FETCH", "STAGE", "RECONCILE"]);
    expect(reported.map((input) => input.signal.status)).toEqual(["STARTED", "STARTED", "HEALTHY"]);
    expect(
      reported.every((input) => input.correlationReference === reported[0]?.correlationReference),
    ).toBe(true);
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
      expect(candidate.qualityReviewSignals).toHaveLength(candidate.rows.length);
      expect(candidate.qualityReviewSignals).toEqual(
        normalized.records
          .filter((record) => record.m0Row !== undefined)
          .map((record) => ({
            sourceStagingId: record.stagingId,
            signals: record.qualitySignals,
          })),
      );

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

  it.each([
    "credential-ref://other/connection-1",
    "credential-ref://measurement/connection-1/child",
    "credential-ref://measurement/connection-1?token=inline",
    "credential-ref://measurement/connection-1#fragment",
    "credential-ref://measurement/connection secret",
    "credential-ref://measurement/secret-value-1",
    "credential-ref://measurement/sk-abcdefghijklmnop",
  ])("rejects non-opaque credential reference %s", (referenceId) => {
    expect(
      validateOpaqueCredentialReference({ kind: "OPAQUE_REFERENCE", referenceId }),
    ).toMatchObject({ status: "FAIL" });
  });

  it("requires an exact inert credential-reference object shape", () => {
    const referenceId = "credential-ref://measurement/connection-123";
    expect(validateOpaqueCredentialReference({ kind: "OPAQUE_REFERENCE", referenceId })).toEqual({
      status: "PASS",
    });
    expect(
      validateOpaqueCredentialReference({
        kind: "OPAQUE_REFERENCE",
        referenceId,
        accessToken: "synthetic-inline-material",
      }),
    ).toMatchObject({ status: "FAIL", code: "INVALID_SHAPE" });
    const hiddenMaterial = { kind: "OPAQUE_REFERENCE", referenceId };
    Object.defineProperty(hiddenMaterial, "hiddenToken", {
      value: "synthetic-inline-material",
      enumerable: false,
    });
    expect(validateOpaqueCredentialReference(hiddenMaterial)).toMatchObject({
      status: "FAIL",
      code: "INVALID_SHAPE",
    });
  });

  it("rejects secret-like values even when their field names look harmless", async () => {
    const normalized = await firstNormalizedPage(productAnalyticsSimulator);
    const valid = normalized.records[0];
    const malicious = {
      ...valid,
      m0Row: {
        ...valid.m0Row,
        harmless_note: "Bearer abcdefghijklmnopqrstuvwxyz",
        locator: "credential-ref://measurement/connection-123",
      },
    } as ConnectorStagingRecord;
    const security = validateStagingSecurity([malicious], productAnalyticsSimulator.context);
    expect(security.status).toBe("FAIL");
    expect(security.issues.map((issue) => issue.code)).toContain("SECRET_VALUE_PRESENT");
  });

  it("redacts references, configured sentinels, bearer values, and JWT-shaped material", () => {
    const sentinel = "synthetic-secret-sentinel-never-retain";
    const unsafe = [
      "credential-ref://measurement/connection-123",
      sentinel,
      "Bearer abcdefghijklmnopqrstuvwxyz",
      "eyJabcdefghijk.abcdefghijk.abcdefghijk",
    ].join(" ");
    expect(connectorTextRequiresRedaction(unsafe, [sentinel])).toBe(true);
    const redacted = redactConnectorText(unsafe, [sentinel]);
    expect(redacted).not.toContain("credential-ref://");
    expect(redacted).not.toContain(sentinel);
    expect(redacted).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(redacted).not.toContain("eyJabcdefghijk");
  });

  it("records a secret log attempt as a failure without retaining the material", async () => {
    const sentinel = productAnalyticsSimulator.sensitiveValues[0];
    const fixture: ConnectorConformanceFixture<SyntheticRawRecord> = {
      fixtureMode: "SYNTHETIC_LOCAL",
      context: productAnalyticsSimulator.context,
      sensitiveValues: productAnalyticsSimulator.sensitiveValues,
      activateScenario: (caseId) => productAnalyticsSimulator.activateScenario(caseId),
      createConnector() {
        const connector = productAnalyticsSimulator.createConnector();
        return new Proxy(connector, {
          get(target, property, receiver) {
            const value = Reflect.get(target, property, receiver) as unknown;
            if (property === "fetchPage") {
              return async (...args: Parameters<typeof connector.fetchPage>) => {
                console.error(`unsafe=${sentinel}`);
                return connector.fetchPage(...args);
              };
            }
            return typeof value === "function" ? value.bind(target) : value;
          },
        });
      },
    };
    const report = await runConnectorConformance(fixture, { evaluatedAt });
    const serialized = JSON.stringify(report);
    expect(report.summary.FAIL).toBeGreaterThan(0);
    expect(report.cases.some((result) => result.evidence.includes("logged"))).toBe(true);
    expect(serialized).not.toContain(sentinel);
  });
});

const strictScopePolicy: ConnectorScopePolicy = {
  requiredScopes: ["measurement.read"],
  allowedScopes: ["measurement.read"],
  forbiddenScopes: ["measurement.write", "account.admin"],
  requireExpiry: true,
};

const healthyAuthentication: ConnectorAuthenticationState = {
  status: "AUTHENTICATED",
  checkedAt: evaluatedAt,
  grantedScopes: ["measurement.read"],
  missingScopes: [],
  expiresAt: "2026-08-31T02:00:00.000Z",
  credentialReference: productAnalyticsSimulator.context.credentialReference,
};

const healthyReport: ConnectorHealthReport = {
  status: "HEALTHY",
  checkedAt: evaluatedAt,
  issues: [],
};

const stableSchemaReport: ConnectorSchemaDriftReport = {
  status: "STABLE",
  expected: { name: "synthetic", version: "1", fingerprint: "expected" },
  observed: { name: "synthetic", version: "1", fingerprint: "expected" },
  issues: [],
};

const matchingReconciliation: ConnectorReconciliationReport = {
  status: "MATCH",
  expectedCount: 10,
  observedCount: 10,
  difference: 0,
  checkedAt: evaluatedAt,
  issues: [],
};

function assessConnection(
  overrides: {
    authentication?: ConnectorAuthenticationState;
    health?: ConnectorHealthReport;
    schemaDrift?: ConnectorSchemaDriftReport;
    reconciliation?: ConnectorReconciliationReport;
  } = {},
) {
  return assessConnectorOperationalState({
    context: productAnalyticsSimulator.context,
    authentication: overrides.authentication ?? healthyAuthentication,
    scopePolicy: strictScopePolicy,
    health: overrides.health ?? healthyReport,
    schemaDrift: overrides.schemaDrift ?? stableSchemaReport,
    reconciliation: overrides.reconciliation ?? matchingReconciliation,
    evaluatedAt,
  });
}

describe("Least-privilege connector operations", () => {
  it("allows a healthy, unexpired, read-only connection", () => {
    expect(assessConnection()).toMatchObject({
      status: "HEALTHY",
      fetchAllowed: true,
      checkpointAllowed: true,
      governedImportAllowed: true,
      issueCodes: [],
    });
  });

  it("blocks excess or forbidden provider scopes", () => {
    const authentication = {
      ...healthyAuthentication,
      grantedScopes: ["measurement.read", "measurement.write"],
    };
    expect(assessConnection({ authentication })).toMatchObject({
      status: "BLOCKED",
      fetchAllowed: false,
      issueCodes: expect.arrayContaining(["SCOPE_EXCESS", "SCOPE_FORBIDDEN"]),
    });
  });

  it.each([
    {
      label: "expired",
      authentication: {
        ...healthyAuthentication,
        expiresAt: "2026-08-30T01:59:59.000Z",
      } satisfies ConnectorAuthenticationState,
      issue: "AUTHENTICATION_EXPIRED",
    },
    {
      label: "revoked",
      authentication: {
        ...healthyAuthentication,
        status: "REVOKED",
        revokedAt: "2026-08-30T01:00:00.000Z",
      } satisfies ConnectorAuthenticationState,
      issue: "AUTHENTICATION_REVOKED",
    },
  ])("blocks an $label connection", ({ authentication, issue }) => {
    expect(assessConnection({ authentication })).toMatchObject({
      status: "BLOCKED",
      fetchAllowed: false,
      issueCodes: expect.arrayContaining([issue]),
    });
  });

  it("permits observation but blocks checkpoints and imports under schema drift", () => {
    const health: ConnectorHealthReport = {
      status: "DEGRADED",
      checkedAt: evaluatedAt,
      issues: ["schema drift"],
    };
    const schemaDrift: ConnectorSchemaDriftReport = {
      ...stableSchemaReport,
      status: "DRIFTED",
      observed: { name: "synthetic", version: "2", fingerprint: "observed" },
      issues: ["field changed"],
    };
    expect(assessConnection({ health, schemaDrift })).toMatchObject({
      status: "DEGRADED",
      fetchAllowed: true,
      checkpointAllowed: false,
      governedImportAllowed: false,
      issueCodes: expect.arrayContaining(["HEALTH_DEGRADED", "SCHEMA_DRIFT"]),
    });
  });

  it("blocks governed import while a reconciliation disagreement is unresolved", () => {
    const reconciliation: ConnectorReconciliationReport = {
      status: "DISAGREEMENT",
      expectedCount: 10,
      observedCount: 9,
      difference: -1,
      checkedAt: evaluatedAt,
      issues: ["one row unresolved"],
    };
    expect(assessConnection({ reconciliation })).toMatchObject({
      status: "DEGRADED",
      fetchAllowed: true,
      checkpointAllowed: true,
      governedImportAllowed: false,
      issueCodes: ["RECONCILIATION_DISAGREEMENT"],
    });
  });

  it("fails closed when healthy and reconciliation reports contradict their evidence", () => {
    const authentication: ConnectorAuthenticationState = {
      ...healthyAuthentication,
      status: "REVOKED",
      revokedAt: "2026-08-30T01:00:00.000Z",
    };
    const reconciliation: ConnectorReconciliationReport = {
      ...matchingReconciliation,
      observedCount: 9,
      difference: -1,
    };
    expect(assessConnection({ authentication, reconciliation })).toMatchObject({
      status: "BLOCKED",
      fetchAllowed: false,
      issueCodes: expect.arrayContaining(["REPORT_CONTRADICTION"]),
    });
  });
});

// Compile-time assertion that the fixture remains local and provider-neutral.
const _syntheticRecordTypeCheck: SyntheticRawRecord | undefined = undefined;
void _syntheticRecordTypeCheck;
