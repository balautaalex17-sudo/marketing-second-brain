import { createHash } from "node:crypto";

import {
  Ga4TransportError,
  createGa4ReadOnlyConnector,
  ga4ExpectedSourceSchema,
  ga4ReadOnlyScope,
  type ConnectorAuthenticationState,
  type ConnectorConformanceCaseId,
  type ConnectorConformanceFixture,
  type ConnectorContext,
  type Ga4AuthenticationInspection,
  type Ga4ReadOnlyConnectorDependencies,
  type Ga4ReportRecord,
  type Ga4RunReportRequest,
  type Ga4TransportRequest,
} from "../../lib/measurement/connectors";

export const GA4_FIXTURE_NOW = "2026-08-30T00:05:00.000Z";
export const GA4_FIXTURE_SECRET = "synthetic-ga4-secret-never-retain";

type FixtureAuthenticationStatus = ConnectorAuthenticationState["status"];

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

interface OfficialShapeRow {
  readonly date: string;
  readonly streamId: string;
  readonly eventName: string;
  readonly eventCount: string;
}

export interface Ga4OfficialResponseOptions {
  readonly rows: readonly OfficialShapeRow[];
  readonly rowCount?: number;
  readonly metricType?: string;
  readonly sampled?: boolean;
  readonly thresholded?: boolean;
  readonly dataLossFromOtherRow?: boolean;
  readonly schemaRestricted?: boolean;
  readonly quotaRemaining?: number;
  readonly extraTopLevelField?: boolean;
}

export function ga4OfficialRunReportResponse(options: Ga4OfficialResponseOptions): unknown {
  const remaining = options.quotaRemaining ?? 100;
  const response: Record<string, unknown> = {
    dimensionHeaders: [{ name: "date" }, { name: "streamId" }, { name: "eventName" }],
    metricHeaders: [{ name: "eventCount", type: options.metricType ?? "TYPE_INTEGER" }],
    rows: options.rows.map((row) => ({
      dimensionValues: [{ value: row.date }, { value: row.streamId }, { value: row.eventName }],
      metricValues: [{ value: row.eventCount }],
    })),
    rowCount: options.rowCount ?? options.rows.length,
    metadata: {
      timeZone: "UTC",
      dataLossFromOtherRow: options.dataLossFromOtherRow ?? false,
      subjectToThresholding: options.thresholded ?? false,
      ...(options.sampled
        ? { samplingMetadatas: [{ samplesReadCount: "50", samplingSpaceSize: "100" }] }
        : {}),
      ...(options.schemaRestricted
        ? {
            schemaRestrictionResponse: {
              activeMetricRestrictions: [
                { metricName: "eventCount", restrictedMetricTypes: ["COST_DATA"] },
              ],
            },
          }
        : {}),
    },
    propertyQuota: {
      tokensPerDay: { consumed: 1, remaining },
      tokensPerHour: { consumed: 1, remaining },
      concurrentRequests: { consumed: 1, remaining: 9 },
      serverErrorsPerProjectPerHour: { consumed: 0, remaining: 10 },
      potentiallyThresholdedRequestsPerHour: { consumed: 0, remaining: 120 },
      tokensPerProjectPerHour: { consumed: 1, remaining },
    },
    kind: "analyticsData#runReport",
  };
  if (options.extraTopLevelField) response.futureField = "must-fail-closed";
  return response;
}

function standardRows(): readonly OfficialShapeRow[] {
  return [
    { date: "20260827", streamId: "1001", eventName: "page_view", eventCount: "10" },
    { date: "20260828", streamId: "1001", eventName: "sign_up", eventCount: "2" },
    { date: "20260829", streamId: "1002", eventName: "purchase", eventCount: "1" },
  ];
}

export class Ga4ConformanceFixture implements ConnectorConformanceFixture<Ga4ReportRecord> {
  readonly fixtureMode = "SYNTHETIC_LOCAL" as const;
  readonly context: ConnectorContext = {
    tenantId: "10000000-0000-4000-8000-000000000001",
    businessId: "10000000-0000-4000-8000-000000000002",
    connectionId: "ga4-connection-1",
    credentialReference: {
      kind: "OPAQUE_REFERENCE",
      referenceId: "credential-ref://measurement/ga4-connection-1",
    },
  };
  readonly sensitiveValues = [GA4_FIXTURE_SECRET] as const;
  readonly requests: Ga4TransportRequest[] = [];
  private scenario: ConnectorConformanceCaseId = "exact_replay";
  private authenticationOverride?: FixtureAuthenticationStatus;

  async activateScenario(caseId: ConnectorConformanceCaseId): Promise<void> {
    this.scenario = caseId;
    this.authenticationOverride = undefined;
    this.requests.length = 0;
  }

  overrideAuthentication(status: FixtureAuthenticationStatus | undefined): void {
    this.authenticationOverride = status;
  }

  get activeScenario(): ConnectorConformanceCaseId {
    return this.scenario;
  }

  authenticationInspection(): Ga4AuthenticationInspection {
    const status =
      this.authenticationOverride ??
      (this.scenario === "expired_authentication"
        ? "EXPIRED"
        : this.scenario === "permission_loss"
          ? "PERMISSION_LOST"
          : "AUTHENTICATED");
    return {
      status,
      checkedAt: GA4_FIXTURE_NOW,
      grantedScopes: status === "PERMISSION_LOST" ? [] : [ga4ReadOnlyScope],
      expiresAt: status === "EXPIRED" ? "2026-08-29T00:00:00.000Z" : "2026-09-30T00:00:00.000Z",
      ...(status === "REVOKED" ? { revokedAt: "2026-08-29T12:00:00.000Z" } : {}),
    };
  }

  rows(): readonly OfficialShapeRow[] {
    switch (this.scenario) {
      case "out_of_order_delivery":
        return [
          { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "10" },
          { date: "20260828", streamId: "1001", eventName: "sign_up", eventCount: "2" },
        ];
      case "late_event":
        return [{ date: "20260825", streamId: "1001", eventName: "page_view", eventCount: "10" }];
      case "provider_id_collision":
        return [
          { date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "10" },
          { date: "20260829", streamId: "1002", eventName: "page_view", eventCount: "10" },
        ];
      case "secret_redaction":
        return [
          {
            date: "20260829",
            streamId: "1001",
            eventName: GA4_FIXTURE_SECRET,
            eventCount: "1",
          },
        ];
      case "unknown_enum":
        return [{ date: "20260829", streamId: "1001", eventName: "page_view", eventCount: "1" }];
      default:
        return standardRows();
    }
  }

  response(request: Ga4RunReportRequest): unknown {
    const offset = Number(request.offset);
    const limit = Number(request.limit);
    const allRows = this.rows();
    const pageRows = allRows.slice(offset, offset + limit);
    const rows = this.scenario === "partial_page" ? pageRows.slice(0, 1) : pageRows;
    return ga4OfficialRunReportResponse({
      rows,
      rowCount: allRows.length,
      metricType: this.scenario === "unknown_enum" ? "TYPE_FUTURE" : "TYPE_INTEGER",
    });
  }

  dependencies(): Ga4ReadOnlyConnectorDependencies {
    return {
      authentication: {
        inspect: async () => this.authenticationInspection(),
      },
      transport: {
        runReport: async (request) => {
          this.requests.push(structuredClone(request));
          if (this.scenario === "api_timeout") {
            throw new Ga4TransportError({ kind: "TIMEOUT" });
          }
          if (this.scenario === "rate_limiting" || this.scenario === "retry_after") {
            throw new Ga4TransportError({
              kind: "RATE_LIMITED",
              ...(this.scenario === "retry_after" ? { retryAfterSeconds: 60 } : {}),
            });
          }
          return this.response(request.request);
        },
      },
      sourceSchema: {
        inspect: async () => {
          if (this.scenario !== "schema_drift") return ga4ExpectedSourceSchema();
          return {
            name: "ga4-data-api-run-report",
            version: "v1beta:drifted",
            fingerprint: sha256("ga4-data-api-run-report|v1beta:drifted"),
          };
        },
      },
      clock: () => GA4_FIXTURE_NOW,
    };
  }

  createConnector() {
    return createGa4ReadOnlyConnector(
      {
        context: this.context,
        property: "properties/123456789",
        dateRange: { startDate: "2026-08-01", endDate: "2026-08-29" },
        maxRows: 10,
        maxPageSize: 2,
        lateAfterHours: 72,
      },
      this.dependencies(),
    );
  }
}

export const ga4ConformanceFixture = new Ga4ConformanceFixture();
