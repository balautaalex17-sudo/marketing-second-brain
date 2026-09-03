import type {
  ConnectorAuthenticationState,
  ConnectorContext,
  ConnectorSourceSchema,
  OpaqueCredentialReference,
} from "../../contracts";

export const ga4ReadOnlyScope = "https://www.googleapis.com/auth/analytics.readonly" as const;
export const ga4WriteCapableScope = "https://www.googleapis.com/auth/analytics" as const;
export const ga4ConnectorId = "google.ga4-data-api.readonly" as const;
export const ga4ConnectorVersion = "1.0.0-candidate.1" as const;

export interface Ga4ReadOnlyConnectorConfig {
  readonly context: ConnectorContext;
  readonly property: string;
  readonly dateRange: {
    readonly startDate: string;
    readonly endDate: string;
  };
  readonly maxRows?: number;
  readonly maxPageSize?: number;
  readonly maxWindowDays?: number;
  readonly lateAfterHours?: number;
}

export interface Ga4AuthenticationInspection {
  readonly status: ConnectorAuthenticationState["status"];
  readonly checkedAt: string;
  readonly grantedScopes: readonly string[];
  readonly expiresAt?: string;
  readonly revokedAt?: string;
}

export interface Ga4AuthenticationInspector {
  inspect(input: {
    readonly context: ConnectorContext;
    readonly property: string;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<Ga4AuthenticationInspection>;
}

export interface Ga4RunReportRequest {
  readonly dateRanges: readonly [{ readonly startDate: string; readonly endDate: string }];
  readonly dimensions: readonly [
    { readonly name: "date" },
    { readonly name: "streamId" },
    { readonly name: "eventName" },
  ];
  readonly metrics: readonly [{ readonly name: "eventCount" }];
  readonly orderBys: readonly [
    {
      readonly desc: false;
      readonly dimension: { readonly dimensionName: "date"; readonly orderType: "ALPHANUMERIC" };
    },
    {
      readonly desc: false;
      readonly dimension: {
        readonly dimensionName: "streamId";
        readonly orderType: "NUMERIC";
      };
    },
    {
      readonly desc: false;
      readonly dimension: {
        readonly dimensionName: "eventName";
        readonly orderType: "ALPHANUMERIC";
      };
    },
  ];
  readonly keepEmptyRows: false;
  readonly returnPropertyQuota: true;
  readonly offset: string;
  readonly limit: string;
}

export interface Ga4TransportRequest {
  readonly context: ConnectorContext;
  readonly property: string;
  readonly credentialReference: OpaqueCredentialReference;
  readonly request: Ga4RunReportRequest;
}

/** Transport owns credential resolution. The connector only supplies an opaque locator. */
export interface Ga4ReportTransport {
  runReport(request: Ga4TransportRequest): Promise<unknown>;
}

export interface Ga4SourceSchemaInspector {
  inspect(input: {
    readonly context: ConnectorContext;
    readonly property: string;
    readonly credentialReference: OpaqueCredentialReference;
  }): Promise<ConnectorSourceSchema>;
}

export type Ga4TransportFailureKind =
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "QUOTA_EXHAUSTED"
  | "AUTH_EXPIRED"
  | "AUTH_REVOKED"
  | "PERMISSION_LOST"
  | "PROVIDER_ERROR";

/** A transport may retain provider detail internally; this public error never serializes it. */
export class Ga4TransportError extends Error {
  readonly kind: Ga4TransportFailureKind;
  readonly retryAfterSeconds?: number;

  constructor(input: {
    readonly kind: Ga4TransportFailureKind;
    readonly retryAfterSeconds?: number;
  }) {
    super("GA4 transport request failed.");
    this.name = "Ga4TransportError";
    this.kind = input.kind;
    this.retryAfterSeconds = input.retryAfterSeconds;
  }
}

export interface Ga4ReportCaveats {
  readonly sampled: boolean;
  readonly subjectToThresholding: boolean;
  readonly dataLossFromOtherRow: boolean;
  readonly schemaRestricted: boolean;
  readonly truncatedByConnectorRowLimit: boolean;
  readonly samplingMetadatas: readonly {
    readonly samplesReadCount: string;
    readonly samplingSpaceSize: string;
  }[];
}

export interface Ga4ReportRecord {
  readonly sourceDate: string;
  readonly streamId: string;
  readonly eventName: string;
  readonly eventCount: string;
  readonly metricType: string;
  readonly propertyTimeZone: string;
  readonly rowOffset: number;
  readonly caveats: Ga4ReportCaveats;
}

export interface Ga4QuotaSnapshot {
  readonly checkedAt: string;
  readonly minimumRemaining: number;
}

export interface Ga4ReadOnlyConnectorDependencies {
  readonly authentication: Ga4AuthenticationInspector;
  readonly transport: Ga4ReportTransport;
  readonly sourceSchema: Ga4SourceSchemaInspector;
  readonly clock: () => string;
}
