import type {
  ConnectorAuthenticationState,
  ConnectorContext,
  ConnectorHealthReport,
  ConnectorReconciliationReport,
  ConnectorSchemaDriftReport,
  OpaqueCredentialReference,
} from "./contracts";

const credentialReferencePrefix = "credential-ref://measurement/";
const opaqueIdentifierPattern = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,126}[A-Za-z0-9])?$/;
const scopePattern =
  /^(?:[a-z0-9](?:[a-z0-9._:-]{0,126}[a-z0-9])?|https:\/\/www\.googleapis\.com\/auth\/[a-z0-9](?:[a-z0-9._-]{0,126}[a-z0-9])?)$/;

const secretLikePatterns = [
  /\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(?:access[_-]?token|refresh[_-]?token|api[_-]?key|client[_-]?secret|password)\s*[:=]\s*[^\s,;]+/gi,
  /\b(?:sk|rk)-[A-Za-z0-9_-]{12,}\b/gi,
  /\bgh[pousr]_[A-Za-z0-9_]{12,}\b/gi,
  /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/gi,
  /\bsb_secret_[A-Za-z0-9_-]{12,}\b/gi,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
] as const;

const opaqueIdentifierForbiddenFragments = [
  "access-token",
  "access_token",
  "authorization",
  "bearer",
  "client-secret",
  "client_secret",
  "cookie",
  "credential",
  "api-key",
  "api_key",
  "password",
  "private-key",
  "private_key",
  "refresh-token",
  "refresh_token",
  "secret",
  "token",
] as const;

export const connectorAccessIssueCodeValues = [
  "AUTHENTICATION_NOT_CONFIGURED",
  "AUTHENTICATION_EXPIRED",
  "AUTHENTICATION_REVOKED",
  "PERMISSION_LOST",
  "CREDENTIAL_REFERENCE_INVALID",
  "CREDENTIAL_REFERENCE_MISMATCH",
  "SCOPE_INVALID",
  "SCOPE_MISSING",
  "SCOPE_EXCESS",
  "SCOPE_FORBIDDEN",
  "EXPIRY_REQUIRED",
  "EXPIRY_INVALID",
  "REVOCATION_INVALID",
  "HEALTH_BLOCKED",
  "HEALTH_DEGRADED",
  "SCHEMA_DRIFT",
  "SCHEMA_UNKNOWN",
  "RECONCILIATION_DISAGREEMENT",
  "RECONCILIATION_UNAVAILABLE",
  "REPORT_CONTRADICTION",
] as const;

export type ConnectorAccessIssueCode = (typeof connectorAccessIssueCodeValues)[number];

export interface ConnectorCredentialReferenceValidation {
  readonly status: "PASS" | "FAIL";
  readonly code?: "INVALID_SHAPE" | "INVALID_GRAMMAR" | "SECRET_LIKE_MATERIAL";
}

export interface ConnectorScopePolicy {
  readonly requiredScopes: readonly string[];
  readonly allowedScopes: readonly string[];
  readonly forbiddenScopes: readonly string[];
  readonly requireExpiry: boolean;
}

export interface ConnectorOperationalAssessment {
  readonly schemaVersion: "measurement.connector-operational-assessment.v1";
  readonly evaluatedAt: string;
  readonly status: "HEALTHY" | "DEGRADED" | "BLOCKED";
  readonly fetchAllowed: boolean;
  readonly checkpointAllowed: boolean;
  readonly governedImportAllowed: boolean;
  readonly issueCodes: readonly ConnectorAccessIssueCode[];
}

export interface ConnectorOperationalAssessmentInput {
  readonly context: ConnectorContext;
  readonly authentication: ConnectorAuthenticationState;
  readonly scopePolicy: ConnectorScopePolicy;
  readonly health: ConnectorHealthReport;
  readonly schemaDrift: ConnectorSchemaDriftReport;
  readonly reconciliation: ConnectorReconciliationReport;
  readonly evaluatedAt: string;
}

function readPlainDataObject(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  try {
    const prototype = Object.getPrototypeOf(value) as unknown;
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    if (Object.getOwnPropertySymbols(value).length > 0) return undefined;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some((descriptor) => !("value" in descriptor))) {
      return undefined;
    }
    return Object.fromEntries(
      Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]),
    );
  } catch {
    return undefined;
  }
}

function containsSecretLikeMaterial(value: string): boolean {
  return secretLikePatterns.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(value);
  });
}

export function validateOpaqueCredentialReference(
  value: unknown,
): ConnectorCredentialReferenceValidation {
  const properties = readPlainDataObject(value);
  if (!properties) return { status: "FAIL", code: "INVALID_SHAPE" };
  const keys = Object.keys(properties).sort();
  if (keys.length !== 2 || keys[0] !== "kind" || keys[1] !== "referenceId") {
    return { status: "FAIL", code: "INVALID_SHAPE" };
  }
  if (properties.kind !== "OPAQUE_REFERENCE" || typeof properties.referenceId !== "string") {
    return { status: "FAIL", code: "INVALID_SHAPE" };
  }
  if (!properties.referenceId.startsWith(credentialReferencePrefix)) {
    return { status: "FAIL", code: "INVALID_GRAMMAR" };
  }
  const identifier = properties.referenceId.slice(credentialReferencePrefix.length);
  const match = opaqueIdentifierPattern.exec(identifier);
  if (!match || match[0] !== identifier) {
    return { status: "FAIL", code: "INVALID_GRAMMAR" };
  }
  const normalizedIdentifier = identifier.toLowerCase();
  if (
    containsSecretLikeMaterial(identifier) ||
    opaqueIdentifierForbiddenFragments.some((fragment) => normalizedIdentifier.includes(fragment))
  ) {
    return { status: "FAIL", code: "SECRET_LIKE_MATERIAL" };
  }
  return { status: "PASS" };
}

export function isStrictOpaqueCredentialReference(
  value: unknown,
): value is OpaqueCredentialReference {
  return validateOpaqueCredentialReference(value).status === "PASS";
}

/** Removes credential references and secret-like material before any diagnostic is retained. */
export function redactConnectorText(
  value: string,
  sensitiveValues: readonly string[] = [],
): string {
  let redacted = value;
  for (const sensitiveValue of sensitiveValues) {
    if (sensitiveValue) redacted = redacted.replaceAll(sensitiveValue, "[REDACTED]");
  }
  redacted = redacted.replaceAll(/credential-ref:\/\/[^\s"'<>]+/gi, "[CREDENTIAL_REFERENCE]");
  for (const pattern of secretLikePatterns) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, "[REDACTED]");
  }
  return redacted;
}

export function connectorTextRequiresRedaction(
  value: string,
  sensitiveValues: readonly string[] = [],
): boolean {
  if (sensitiveValues.some((sensitiveValue) => sensitiveValue && value.includes(sensitiveValue))) {
    return true;
  }
  return /credential-ref:\/\//i.test(value) || containsSecretLikeMaterial(value);
}

function parseTimestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function uniqueSorted<T extends string>(values: readonly T[]): readonly T[] {
  return [...new Set(values)].sort();
}

function assessScopes(
  authentication: ConnectorAuthenticationState,
  policy: ConnectorScopePolicy,
): readonly ConnectorAccessIssueCode[] {
  const issues: ConnectorAccessIssueCode[] = [];
  const allPolicyScopes = [
    ...policy.requiredScopes,
    ...policy.allowedScopes,
    ...policy.forbiddenScopes,
  ];
  if (
    new Set(policy.requiredScopes).size !== policy.requiredScopes.length ||
    new Set(policy.allowedScopes).size !== policy.allowedScopes.length ||
    new Set(policy.forbiddenScopes).size !== policy.forbiddenScopes.length ||
    policy.requiredScopes.some((scope) => !policy.allowedScopes.includes(scope)) ||
    policy.allowedScopes.some((scope) => policy.forbiddenScopes.includes(scope))
  ) {
    issues.push("SCOPE_INVALID");
  }
  if (
    [...allPolicyScopes, ...authentication.grantedScopes, ...authentication.missingScopes].some(
      (scope) => !scopePattern.test(scope) || containsSecretLikeMaterial(scope),
    )
  ) {
    issues.push("SCOPE_INVALID");
  }

  const granted = new Set(authentication.grantedScopes);
  const allowed = new Set(policy.allowedScopes);
  const forbidden = new Set(policy.forbiddenScopes);
  if (policy.requiredScopes.some((scope) => !granted.has(scope))) issues.push("SCOPE_MISSING");
  if (authentication.grantedScopes.some((scope) => !allowed.has(scope)))
    issues.push("SCOPE_EXCESS");
  if (authentication.grantedScopes.some((scope) => forbidden.has(scope))) {
    issues.push("SCOPE_FORBIDDEN");
  }
  if (authentication.grantedScopes.some((scope) => authentication.missingScopes.includes(scope))) {
    issues.push("REPORT_CONTRADICTION");
  }
  return uniqueSorted(issues);
}

function reportsContradict(
  authentication: ConnectorAuthenticationState,
  health: ConnectorHealthReport,
  schemaDrift: ConnectorSchemaDriftReport,
  reconciliation: ConnectorReconciliationReport,
): boolean {
  const schemaMatches =
    schemaDrift.expected.name === schemaDrift.observed.name &&
    schemaDrift.expected.version === schemaDrift.observed.version &&
    schemaDrift.expected.fingerprint === schemaDrift.observed.fingerprint;
  const reconciliationMatches =
    reconciliation.expectedCount !== undefined &&
    reconciliation.observedCount !== undefined &&
    reconciliation.expectedCount === reconciliation.observedCount &&
    reconciliation.difference === 0;
  const checkedAtValues = [authentication.checkedAt, health.checkedAt, reconciliation.checkedAt];

  return (
    checkedAtValues.some((value) => parseTimestamp(value) === undefined) ||
    (health.status === "HEALTHY" &&
      (health.issues.length > 0 ||
        authentication.status !== "AUTHENTICATED" ||
        schemaDrift.status === "DRIFTED")) ||
    (health.status !== "HEALTHY" && health.issues.length === 0) ||
    (schemaDrift.status === "STABLE" && (!schemaMatches || schemaDrift.issues.length > 0)) ||
    (schemaDrift.status === "DRIFTED" && (schemaMatches || schemaDrift.issues.length === 0)) ||
    (reconciliation.status === "MATCH" &&
      (!reconciliationMatches || reconciliation.issues.length > 0)) ||
    (reconciliation.status === "DISAGREEMENT" &&
      (reconciliationMatches || reconciliation.issues.length === 0))
  );
}

export function assessConnectorOperationalState(
  input: ConnectorOperationalAssessmentInput,
): ConnectorOperationalAssessment {
  const issues: ConnectorAccessIssueCode[] = [];
  const evaluatedAt = parseTimestamp(input.evaluatedAt);
  if (evaluatedAt === undefined)
    throw new Error("Connector evaluation time must be valid ISO time.");

  const authentication = input.authentication;
  if (authentication.status === "NOT_CONFIGURED") issues.push("AUTHENTICATION_NOT_CONFIGURED");
  if (authentication.status === "EXPIRED") issues.push("AUTHENTICATION_EXPIRED");
  if (authentication.status === "REVOKED") issues.push("AUTHENTICATION_REVOKED");
  if (authentication.status === "PERMISSION_LOST") issues.push("PERMISSION_LOST");

  if (!isStrictOpaqueCredentialReference(authentication.credentialReference)) {
    issues.push("CREDENTIAL_REFERENCE_INVALID");
  } else if (
    !isStrictOpaqueCredentialReference(input.context.credentialReference) ||
    authentication.credentialReference.referenceId !== input.context.credentialReference.referenceId
  ) {
    issues.push("CREDENTIAL_REFERENCE_MISMATCH");
  }

  issues.push(...assessScopes(authentication, input.scopePolicy));

  const expiresAt = parseTimestamp(authentication.expiresAt);
  if (input.scopePolicy.requireExpiry && authentication.expiresAt === undefined) {
    issues.push("EXPIRY_REQUIRED");
  } else if (authentication.expiresAt !== undefined && expiresAt === undefined) {
    issues.push("EXPIRY_INVALID");
  } else if (expiresAt !== undefined && expiresAt <= evaluatedAt) {
    issues.push("AUTHENTICATION_EXPIRED");
  }

  const revokedAt = parseTimestamp(authentication.revokedAt);
  if (authentication.revokedAt !== undefined && revokedAt === undefined) {
    issues.push("REVOCATION_INVALID");
  } else if (revokedAt !== undefined && revokedAt <= evaluatedAt) {
    issues.push("AUTHENTICATION_REVOKED");
  }

  if (input.health.status === "BLOCKED") issues.push("HEALTH_BLOCKED");
  if (input.health.status === "DEGRADED") issues.push("HEALTH_DEGRADED");
  if (input.schemaDrift.status === "DRIFTED") issues.push("SCHEMA_DRIFT");
  if (input.schemaDrift.status === "UNKNOWN") issues.push("SCHEMA_UNKNOWN");
  if (input.reconciliation.status === "DISAGREEMENT") {
    issues.push("RECONCILIATION_DISAGREEMENT");
  }
  if (input.reconciliation.status === "UNAVAILABLE") {
    issues.push("RECONCILIATION_UNAVAILABLE");
  }

  if (reportsContradict(authentication, input.health, input.schemaDrift, input.reconciliation)) {
    issues.push("REPORT_CONTRADICTION");
  }

  const issueCodes = uniqueSorted(issues);
  const accessBlocked = issueCodes.some((issue) =>
    [
      "AUTHENTICATION_NOT_CONFIGURED",
      "AUTHENTICATION_EXPIRED",
      "AUTHENTICATION_REVOKED",
      "PERMISSION_LOST",
      "CREDENTIAL_REFERENCE_INVALID",
      "CREDENTIAL_REFERENCE_MISMATCH",
      "SCOPE_INVALID",
      "SCOPE_MISSING",
      "SCOPE_EXCESS",
      "SCOPE_FORBIDDEN",
      "EXPIRY_REQUIRED",
      "EXPIRY_INVALID",
      "REVOCATION_INVALID",
      "HEALTH_BLOCKED",
      "REPORT_CONTRADICTION",
    ].includes(issue),
  );
  const checkpointBlocked =
    accessBlocked ||
    issueCodes.some((issue) =>
      ["HEALTH_DEGRADED", "SCHEMA_DRIFT", "SCHEMA_UNKNOWN"].includes(issue),
    );
  const governedImportBlocked =
    checkpointBlocked ||
    issueCodes.some((issue) =>
      ["RECONCILIATION_DISAGREEMENT", "RECONCILIATION_UNAVAILABLE"].includes(issue),
    );
  const status = accessBlocked ? "BLOCKED" : issueCodes.length > 0 ? "DEGRADED" : "HEALTHY";

  return {
    schemaVersion: "measurement.connector-operational-assessment.v1",
    evaluatedAt: input.evaluatedAt,
    status,
    fetchAllowed: !accessBlocked,
    checkpointAllowed: !checkpointBlocked,
    governedImportAllowed: !governedImportBlocked,
    issueCodes,
  };
}
