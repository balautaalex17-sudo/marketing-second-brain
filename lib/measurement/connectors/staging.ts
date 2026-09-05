import { createHash } from "node:crypto";

import { manualJsonAdapter } from "../manual-adapter";
import { canonicalJson } from "../snapshot";
import type {
  ConnectorContext,
  ConnectorStagingRecord,
  MeasurementConnector,
  OpaqueCredentialReference,
} from "./contracts";
import {
  assessConnectorOperationalState,
  connectorTextRequiresRedaction,
  isStrictOpaqueCredentialReference,
  type ConnectorOperationalAssessment,
  type ConnectorScopePolicy,
} from "./security";

const secretKeyFragments = [
  "accesstoken",
  "refreshtoken",
  "secret",
  "password",
  "authorization",
  "cookie",
  "apikey",
  "credential",
] as const;

const forbiddenAuthorityKeys = new Set([
  "canonicalrecord",
  "canonicalstatus",
  "productfact",
  "productfacts",
  "productdirective",
  "directive",
  "metricdefinitionapproval",
  "approvedmetricdefinition",
  "causaleffect",
  "causalclaim",
  "incrementaleffect",
  "qualitygatebypass",
  "bypassmeasurementquality",
  "actionapproval",
  "marketingaction",
]);

export interface StagingSecurityIssue {
  readonly code:
    | "INVALID_CREDENTIAL_REFERENCE"
    | "SECRET_KEY_PRESENT"
    | "SECRET_VALUE_PRESENT"
    | "FORBIDDEN_AUTHORITY_FIELD"
    | "SCOPE_MISMATCH"
    | "TOMBSTONE_HAS_M0_ROW"
    | "M0_ROW_MISSING";
  readonly path: string;
  readonly message: string;
}

export interface StagingSecurityResult {
  readonly status: "PASS" | "FAIL";
  readonly issues: readonly StagingSecurityIssue[];
}

export interface M0StagingValidationResult {
  readonly status: "PASS" | "FAIL";
  readonly acceptedCount: number;
  readonly rejectedCount: number;
  readonly errors: readonly { readonly rowNumber: number; readonly message: string }[];
}

export interface GovernedImportCandidate {
  readonly schemaVersion: "measurement.connector-import-candidate.v1";
  readonly tenantId: string;
  readonly businessId: string;
  readonly format: "JSON";
  readonly rows: readonly Readonly<Record<string, unknown>>[];
  readonly sourceStagingIds: readonly string[];
  readonly qualityReviewSignals: readonly {
    readonly sourceStagingId: string;
    readonly signals: ConnectorStagingRecord["qualitySignals"];
  }[];
  readonly nextBoundary: "M1_GOVERNED_IMPORT";
  readonly canonicalWriteAuthorized: false;
  readonly requiresQualityGates: true;
  readonly operationalVerification:
    | Readonly<{ mode: "SYNTHETIC_LOCAL" }>
    | Readonly<{
        mode: "PROVIDER_REPORTS";
        assessment: ConnectorOperationalAssessment;
      }>;
}

const providerScopePolicies: Readonly<Record<string, ConnectorScopePolicy>> = Object.freeze({
  "google.ga4-data-api.readonly": Object.freeze({
    requiredScopes: Object.freeze(["https://www.googleapis.com/auth/analytics.readonly"]),
    allowedScopes: Object.freeze(["https://www.googleapis.com/auth/analytics.readonly"]),
    forbiddenScopes: Object.freeze(["https://www.googleapis.com/auth/analytics"]),
    requireExpiry: true,
  }),
  "stripe.readonly-billing": Object.freeze({
    requiredScopes: Object.freeze(["read_only"]),
    allowedScopes: Object.freeze(["read_only"]),
    forbiddenScopes: Object.freeze(["read_write"]),
    requireExpiry: false,
  }),
  "meta.marketing-api-readonly": Object.freeze({
    requiredScopes: Object.freeze(["ads_read"]),
    allowedScopes: Object.freeze(["ads_read"]),
    forbiddenScopes: Object.freeze(["ads_management"]),
    requireExpiry: true,
  }),
});

function normalizeKey(key: string): string {
  return key.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
}

function isSecretShapedKey(key: string): boolean {
  const normalized = normalizeKey(key);
  return secretKeyFragments.some((fragment) => normalized.includes(fragment));
}

function walk(
  value: unknown,
  path: string,
  sensitiveValues: readonly string[],
  issues: StagingSecurityIssue[],
): void {
  if (typeof value === "string") {
    if (connectorTextRequiresRedaction(value, sensitiveValues)) {
      issues.push({
        code: "SECRET_VALUE_PRESENT",
        path,
        message: "Staging output contains credential-reference or secret-like material.",
      });
    }
    const trimmed = value.trim();
    if (
      trimmed.length <= 100_000 &&
      ((trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        (trimmed.startsWith("[") && trimmed.endsWith("]")))
    ) {
      try {
        walk(JSON.parse(trimmed) as unknown, `${path}#json`, sensitiveValues, issues);
      } catch {
        // M0 performs the authoritative JSON-shape validation. This scanner
        // only inspects valid embedded JSON for secret and authority fields.
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => walk(entry, `${path}[${index}]`, sensitiveValues, issues));
    return;
  }

  if (!value || typeof value !== "object") return;

  for (const [key, entry] of Object.entries(value)) {
    const entryPath = path ? `${path}.${key}` : key;
    if (isSecretShapedKey(key)) {
      issues.push({
        code: "SECRET_KEY_PRESENT",
        path: entryPath,
        message: "Credential-shaped fields are forbidden in connector staging output.",
      });
    }
    if (forbiddenAuthorityKeys.has(normalizeKey(key))) {
      issues.push({
        code: "FORBIDDEN_AUTHORITY_FIELD",
        path: entryPath,
        message:
          "Connectors cannot assert canonical, Product Brain, metric, causal, or action authority.",
      });
    }
    walk(entry, entryPath, sensitiveValues, issues);
  }
}

export function isOpaqueCredentialReference(
  value: OpaqueCredentialReference | undefined,
): value is OpaqueCredentialReference {
  return isStrictOpaqueCredentialReference(value);
}

export function sha256StagingPayload(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

export function validateStagingSecurity(
  records: readonly ConnectorStagingRecord[],
  context: ConnectorContext,
  sensitiveValues: readonly string[] = [],
): StagingSecurityResult {
  const issues: StagingSecurityIssue[] = [];

  if (
    context.credentialReference !== undefined &&
    !isOpaqueCredentialReference(context.credentialReference)
  ) {
    issues.push({
      code: "INVALID_CREDENTIAL_REFERENCE",
      path: "context.credentialReference",
      message: "Credentials must be represented by an opaque credential-ref locator.",
    });
  }

  records.forEach((record, index) => {
    const path = `records[${index}]`;
    if (record.tenantId !== context.tenantId || record.businessId !== context.businessId) {
      issues.push({
        code: "SCOPE_MISMATCH",
        path,
        message: "Connector staging scope must come from the trusted connector context.",
      });
    }
    if (record.operation === "TOMBSTONE" && record.m0Row !== undefined) {
      issues.push({
        code: "TOMBSTONE_HAS_M0_ROW",
        path: `${path}.m0Row`,
        message:
          "A tombstone must remain staging evidence and cannot become an M0 canonical candidate.",
      });
    }
    if (record.operation !== "TOMBSTONE" && record.m0Row === undefined) {
      issues.push({
        code: "M0_ROW_MISSING",
        path: `${path}.m0Row`,
        message: "A non-tombstone staging record must supply an untrusted M0 input row.",
      });
    }
    walk(record, path, sensitiveValues, issues);
  });

  return { status: issues.length === 0 ? "PASS" : "FAIL", issues };
}

export function validateStagingForM0(
  records: readonly ConnectorStagingRecord[],
): M0StagingValidationResult {
  const rows = records.flatMap((record) => (record.m0Row ? [record.m0Row] : []));
  const result = manualJsonAdapter.adapt(rows);
  const errors = result.rejected.map((rejection) => ({
    rowNumber: rejection.rowNumber,
    message: rejection.issues.join("; "),
  }));
  const acceptedCount = result.events.length + result.financialEntries.length;
  return {
    status: errors.length === 0 && acceptedCount === rows.length ? "PASS" : "FAIL",
    acceptedCount,
    rejectedCount: errors.length,
    errors,
  };
}

function withConnectorQualityEvidence(
  record: ConnectorStagingRecord & { m0Row: Readonly<Record<string, unknown>> },
  operationalVerification: GovernedImportCandidate["operationalVerification"],
): Readonly<Record<string, unknown>> {
  const rawMetadata = record.m0Row.metadata_json;
  const metadata =
    typeof rawMetadata === "string"
      ? (JSON.parse(rawMetadata) as Readonly<Record<string, unknown>>)
      : rawMetadata && typeof rawMetadata === "object" && !Array.isArray(rawMetadata)
        ? (rawMetadata as Readonly<Record<string, unknown>>)
        : {};
  return {
    ...record.m0Row,
    metadata_json: canonicalJson({
      ...metadata,
      connectorQualityEvidence: {
        stagingId: record.stagingId,
        signals: record.qualitySignals,
        operationalVerification,
      },
    }),
  };
}

function buildGovernedImportCandidate(
  records: readonly ConnectorStagingRecord[],
  context: ConnectorContext,
  sensitiveValues: readonly string[],
  operationalVerification: GovernedImportCandidate["operationalVerification"],
): GovernedImportCandidate {
  const security = validateStagingSecurity(records, context, sensitiveValues);
  if (security.status === "FAIL") {
    throw new Error(`Connector staging security failed with ${security.issues.length} issue(s).`);
  }

  const validation = validateStagingForM0(records);
  if (validation.status === "FAIL") {
    throw new Error(`M0 staging validation failed with ${validation.rejectedCount} rejection(s).`);
  }

  const importable = records.filter(
    (record): record is ConnectorStagingRecord & { m0Row: Readonly<Record<string, unknown>> } =>
      record.m0Row !== undefined,
  );
  return {
    schemaVersion: "measurement.connector-import-candidate.v1",
    tenantId: context.tenantId,
    businessId: context.businessId,
    format: "JSON",
    rows: importable.map((record) => withConnectorQualityEvidence(record, operationalVerification)),
    sourceStagingIds: importable.map((record) => record.stagingId),
    qualityReviewSignals: importable.map((record) => ({
      sourceStagingId: record.stagingId,
      signals: record.qualitySignals,
    })),
    nextBoundary: "M1_GOVERNED_IMPORT",
    canonicalWriteAuthorized: false,
    requiresQualityGates: true,
    operationalVerification,
  };
}

/**
 * This synchronous boundary is intentionally limited to deterministic local
 * conformance fixtures. Real providers must be checked through the async
 * operational boundary below so callers cannot skip health and reconciliation.
 */
export function createGovernedImportCandidate(
  records: readonly ConnectorStagingRecord[],
  context: ConnectorContext,
  sensitiveValues: readonly string[] = [],
): GovernedImportCandidate {
  if (
    records.length === 0 ||
    records.some((record) => !record.connector.id.startsWith("synthetic."))
  ) {
    throw new Error(
      "Real-provider staging requires createOperationallyVerifiedGovernedImportCandidate.",
    );
  }
  return buildGovernedImportCandidate(records, context, sensitiveValues, {
    mode: "SYNTHETIC_LOCAL",
  });
}

export async function createOperationallyVerifiedGovernedImportCandidate<TRawRecord>(input: {
  readonly connector: MeasurementConnector<TRawRecord>;
  readonly records: readonly ConnectorStagingRecord[];
  readonly context: ConnectorContext;
  readonly evaluatedAt: string;
  readonly sensitiveValues?: readonly string[];
}): Promise<GovernedImportCandidate> {
  const policy = providerScopePolicies[input.connector.identity.id];
  if (!policy) {
    throw new Error(
      `Connector ${input.connector.identity.id} is not allowlisted for governed import.`,
    );
  }
  if (
    input.records.length === 0 ||
    input.records.some(
      (record) =>
        record.connector.id !== input.connector.identity.id ||
        record.connector.version !== input.connector.identity.version,
    )
  ) {
    throw new Error("Staging records do not match the operationally verified connector.");
  }

  const [authentication, health, schemaDrift, reconciliation] = await Promise.all([
    input.connector.getAuthenticationState(input.context),
    input.connector.reportHealth(input.context),
    input.connector.reportSchemaDrift(input.context),
    input.connector.reconcile(input.context),
  ]);
  const assessment = assessConnectorOperationalState({
    context: input.context,
    authentication,
    scopePolicy: policy,
    health,
    schemaDrift,
    reconciliation,
    evaluatedAt: input.evaluatedAt,
  });
  if (!assessment.governedImportAllowed) {
    throw new Error(
      `Governed import blocked by connector state: ${assessment.issueCodes.join(",") || "UNKNOWN"}.`,
    );
  }
  return buildGovernedImportCandidate(input.records, input.context, input.sensitiveValues ?? [], {
    mode: "PROVIDER_REPORTS",
    assessment,
  });
}
