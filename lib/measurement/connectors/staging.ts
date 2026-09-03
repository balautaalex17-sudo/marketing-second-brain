import { createHash } from "node:crypto";

import { manualJsonAdapter } from "../manual-adapter";
import { canonicalJson } from "../snapshot";
import type {
  ConnectorContext,
  ConnectorStagingRecord,
  OpaqueCredentialReference,
} from "./contracts";
import { connectorTextRequiresRedaction, isStrictOpaqueCredentialReference } from "./security";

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
}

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

export function createGovernedImportCandidate(
  records: readonly ConnectorStagingRecord[],
  context: ConnectorContext,
  sensitiveValues: readonly string[] = [],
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
    rows: importable.map((record) => record.m0Row),
    sourceStagingIds: importable.map((record) => record.stagingId),
    qualityReviewSignals: importable.map((record) => ({
      sourceStagingId: record.stagingId,
      signals: record.qualitySignals,
    })),
    nextBoundary: "M1_GOVERNED_IMPORT",
    canonicalWriteAuthorized: false,
    requiresQualityGates: true,
  };
}
