import { z } from "zod";

import {
  DECISION_EVIDENCE_BUNDLE_VERSION,
  DecisionEvidenceAuthorityError,
  decisionEvidenceInputSchema,
  type DecisionEvidenceBundle,
  type DecisionEvidenceInput,
  type EvidenceRecord,
  type LoadedMeasurementSnapshot,
  type ProductDecisionContext,
  type RequestedUse,
} from "./contract";
import { canonicalJson, deepFreeze, sha256Canonical, stableUnique } from "./canonical";
import { surfaceDecisionEvidenceConflicts } from "./conflicts";
import { verifyMeasurementSnapshotIntegrity } from "./integrity";
import { determineRequestedUseEligibility } from "./quality";

export interface AuthenticatedDecisionActor {
  readonly id: string;
  readonly authenticated: true;
}

export interface DecisionEvidencePorts {
  readonly resolveAuthenticatedActor: () =>
    AuthenticatedDecisionActor | Promise<AuthenticatedDecisionActor>;
  readonly verifyBusinessAccess: (input: {
    readonly actorId: string;
    readonly businessId: string;
  }) =>
    | Readonly<{ allowed: boolean; tenantId: string | null }>
    | Promise<Readonly<{ allowed: boolean; tenantId: string | null }>>;
  readonly loadProductDecisionContext: (input: {
    readonly actorId: string;
    readonly businessId: string;
    readonly task: string;
    readonly query: string;
    readonly requestedUses: readonly RequestedUse[];
    readonly structuredSignals: Readonly<Record<string, unknown>>;
  }) => ProductDecisionContext | Promise<ProductDecisionContext>;
  readonly loadExactMeasurementSnapshot: (input: {
    readonly actorId: string;
    readonly businessId: string;
    readonly tenantId: string;
    readonly snapshotId: string;
    readonly requestedUses: readonly RequestedUse[];
    readonly task: string;
    readonly query: string;
  }) => LoadedMeasurementSnapshot | null | Promise<LoadedMeasurementSnapshot | null>;
  readonly clock?: () => string;
}

function recordId(record: EvidenceRecord): string {
  return String(
    record.record_id ?? record.relationship_id ?? record.conflict_id ?? record.id ?? "",
  );
}

function uniqueRecords(records: readonly EvidenceRecord[]): readonly EvidenceRecord[] {
  const byIdentity = new Map<string, EvidenceRecord>();
  for (const record of records) {
    const identity = recordId(record) || sha256Canonical(record);
    const existing = byIdentity.get(identity);
    if (existing && canonicalJson(existing) !== canonicalJson(record)) {
      throw new DecisionEvidenceAuthorityError(
        "EVIDENCE_RECORD_ID_CONFLICT",
        `Evidence record ${identity} has more than one value and cannot be silently reconciled.`,
      );
    }
    if (!existing) byIdentity.set(identity, record);
  }
  return [...byIdentity.values()].sort((left, right) => {
    const leftId = recordId(left) || canonicalJson(left);
    const rightId = recordId(right) || canonicalJson(right);
    return leftId.localeCompare(rightId);
  });
}

function partition(product: ProductDecisionContext, name: string): readonly EvidenceRecord[] {
  return product.partitions[name] ?? [];
}

function professionalParts(product: ProductDecisionContext): Readonly<{
  priors: readonly EvidenceRecord[];
  qualifications: readonly EvidenceRecord[];
  contradictions: readonly EvidenceRecord[];
}> {
  const routed = partition(product, "professional");
  const priors = routed.filter((record) => {
    const kind = String(record.kind ?? record.authority ?? "").toUpperCase();
    return kind === "PROFESSIONAL_PRIOR";
  });
  const qualifications = uniqueRecords([
    ...product.professional_qualifications,
    ...routed.filter((record) =>
      ["PROFESSIONAL_QUALIFICATION", "QUALIFIES", "SUPERSEDES"].includes(
        String(record.kind ?? record.relationship ?? "").toUpperCase(),
      ),
    ),
  ]);
  const contradictions = uniqueRecords([
    ...product.professional_conflicts,
    ...routed.filter((record) =>
      ["PROFESSIONAL_CONTRADICTION", "CONTRADICTS"].includes(
        String(record.kind ?? record.relationship ?? "").toUpperCase(),
      ),
    ),
  ]);
  return { priors: uniqueRecords(priors), qualifications, contradictions };
}

function omissionAudit(
  product: ProductDecisionContext,
  measurement: LoadedMeasurementSnapshot | null,
): readonly Readonly<{ record_id: string; reason: string }>[] {
  const audit = new Map<string, string>();
  for (const recordId of product.omitted_record_ids) {
    audit.set(recordId, product.omission_reasons[recordId] ?? "PRODUCT_CONTEXT_OMITTED");
  }
  for (const omitted of measurement?.omitted_records ?? []) {
    if (!audit.has(omitted.record_id)) audit.set(omitted.record_id, omitted.reason);
  }
  return [...audit.entries()]
    .map(([record_id, reason]) => ({ record_id, reason }))
    .sort((left, right) => {
      const idDifference = left.record_id.localeCompare(right.record_id);
      return idDifference || left.reason.localeCompare(right.reason);
    });
}

function includedRecordIds(
  product: ProductDecisionContext,
  measurement: LoadedMeasurementSnapshot | null,
  professional: ReturnType<typeof professionalParts>,
): readonly string[] {
  const measurementIds = measurement
    ? [
        measurement.snapshot.id,
        measurement.quality_assessment.id,
        ...measurement.snapshot_records.map((record) => record.record_id),
        ...measurement.definition_versions.map((record) => record.id),
        ...measurement.source_watermarks.map((record) => record.id),
        ...measurement.financial_coverage.map((record) => record.id),
        ...measurement.metrics.flatMap((metric) => metric.observation_record_ids),
      ]
    : [];
  const professionalIds = [
    ...professional.priors,
    ...professional.qualifications,
    ...professional.contradictions,
  ].map(recordId);
  return stableUnique([...product.included_record_ids, ...measurementIds, ...professionalIds]);
}

function assertProductScope(
  product: ProductDecisionContext,
  businessId: string,
  tenantId: string,
): void {
  if (product.business_id !== businessId || product.tenant_id !== tenantId) {
    throw new DecisionEvidenceAuthorityError(
      "PRODUCT_SCOPE_MISMATCH",
      "The Product context does not match the authorized tenant and business.",
    );
  }
  if (product.consequential_actions_enabled !== false) {
    throw new DecisionEvidenceAuthorityError(
      "PRODUCT_ACTION_AUTHORITY_PRESENT",
      "Decision evidence refuses Product context with action authority.",
    );
  }
  const hashes = [
    product.product_context_hash,
    product.product_memory_snapshot_hash,
    product.professional_release_hash,
    product.professional_evidence_hash,
    ...(product.route_plan_hash ? [product.route_plan_hash] : []),
  ];
  if (hashes.some((hash) => !/^[a-f0-9]{64}$/u.test(hash))) {
    throw new DecisionEvidenceAuthorityError(
      "PRODUCT_CONTEXT_HASH_INVALID",
      "Product or Professional context contains an invalid SHA-256 identity.",
    );
  }
  for (const records of Object.values(product.partitions)) {
    if (
      records !== undefined &&
      (!Array.isArray(records) ||
        records.some((record) => !record || typeof record !== "object" || Array.isArray(record)))
    ) {
      throw new DecisionEvidenceAuthorityError(
        "PRODUCT_CONTEXT_RUNTIME_SCHEMA_INVALID",
        "Product context partitions must contain structured evidence records.",
      );
    }
  }
}

function assertMeasurementScope(
  measurement: LoadedMeasurementSnapshot,
  businessId: string,
  tenantId: string,
): void {
  if (measurement.snapshot.tenant_id !== tenantId) {
    throw new DecisionEvidenceAuthorityError(
      "MEASUREMENT_TENANT_MISMATCH",
      "The requested Measurement snapshot belongs to another tenant.",
    );
  }
  if (measurement.snapshot.business_id !== businessId) {
    throw new DecisionEvidenceAuthorityError(
      "MEASUREMENT_BUSINESS_MISMATCH",
      "The requested Measurement snapshot belongs to another business.",
    );
  }
}

export function createDecisionEvidenceBuilder(ports: DecisionEvidencePorts): Readonly<{
  build(rawInput: DecisionEvidenceInput): Promise<DecisionEvidenceBundle>;
}> {
  return Object.freeze({
    async build(rawInput: DecisionEvidenceInput): Promise<DecisionEvidenceBundle> {
      const input = decisionEvidenceInputSchema.parse(rawInput);
      const requestedUses = stableUnique(input.requestedUses) as readonly RequestedUse[];

      const actor = await ports.resolveAuthenticatedActor();
      z.object({ id: z.string().uuid(), authenticated: z.literal(true) }).parse(actor);
      const access = await ports.verifyBusinessAccess({
        actorId: actor.id,
        businessId: input.businessId,
      });
      if (!access.allowed || !access.tenantId) {
        throw new DecisionEvidenceAuthorityError(
          "BUSINESS_ACCESS_DENIED",
          "The authenticated actor cannot access this business.",
        );
      }
      z.string().uuid().parse(access.tenantId);

      const product = await ports.loadProductDecisionContext({
        actorId: actor.id,
        businessId: input.businessId,
        task: input.task,
        query: input.query,
        requestedUses,
        structuredSignals: input.structuredSignals ?? {},
      });
      assertProductScope(product, input.businessId, access.tenantId);

      let measurement: LoadedMeasurementSnapshot | null = null;
      if (input.measurementSnapshotId) {
        measurement = await ports.loadExactMeasurementSnapshot({
          actorId: actor.id,
          businessId: input.businessId,
          tenantId: access.tenantId,
          snapshotId: input.measurementSnapshotId,
          requestedUses,
          task: input.task,
          query: input.query,
        });
        if (!measurement) {
          throw new DecisionEvidenceAuthorityError(
            "MEASUREMENT_SNAPSHOT_NOT_FOUND_OR_DENIED",
            "The exact Measurement snapshot was not found or is not visible to this actor.",
          );
        }
        if (measurement.snapshot.id !== input.measurementSnapshotId) {
          throw new DecisionEvidenceAuthorityError(
            "MEASUREMENT_SNAPSHOT_ID_MISMATCH",
            "The Measurement loader returned a different snapshot than the exact requested ID.",
          );
        }
        assertMeasurementScope(measurement, input.businessId, access.tenantId);
        verifyMeasurementSnapshotIntegrity(measurement);
      }

      const facts = partition(product, "facts");
      const hypotheses = partition(product, "hypotheses");
      const unknowns = partition(product, "unknowns");
      const directives = partition(product, "directives");
      const professional = professionalParts(product);
      const eligibility = determineRequestedUseEligibility(requestedUses, measurement);
      const conflicts = surfaceDecisionEvidenceConflicts({
        productFacts: facts,
        productConflicts: partition(product, "conflicts"),
        professionalPriors: professional.priors,
        measurement,
      });
      const constructedAt = (ports.clock ?? (() => new Date().toISOString()))();
      z.string().datetime({ offset: true }).parse(constructedAt);
      const omissions = omissionAudit(product, measurement);
      const includedIds = includedRecordIds(product, measurement, professional);

      const bundleWithoutHash = {
        decision_evidence_bundle_version: DECISION_EVIDENCE_BUNDLE_VERSION,
        business_id: input.businessId,
        tenant_id: access.tenantId,
        product: {
          product_context_hash: product.product_context_hash,
          product_memory_snapshot_hash: product.product_memory_snapshot_hash,
          verified_facts: facts,
          hypotheses,
          unknowns,
          directives,
          conflicts,
        },
        measurement: {
          snapshot_id: measurement?.snapshot.id ?? null,
          snapshot_hash: measurement?.snapshot.content_hash ?? null,
          window: measurement
            ? {
                from: measurement.snapshot.window_from,
                to: measurement.snapshot.window_to,
                revision: measurement.snapshot.revision,
                effective_at: measurement.snapshot.effective_at,
              }
            : null,
          metrics: measurement?.metrics ?? [],
          definition_versions: measurement?.definition_versions ?? [],
          source_watermarks: measurement?.source_watermarks ?? [],
          financial_coverage: measurement?.financial_coverage ?? [],
          attribution_claims: measurement?.attribution_claims ?? [],
          quality_assessments: measurement ? [measurement.quality_assessment] : [],
          allowed_uses: eligibility.allowed,
          blocked_uses: eligibility.blocked,
          blocking_reasons: eligibility.reasons,
        },
        professional: {
          release_id: product.professional_release_id,
          release_hash: product.professional_release_hash,
          evidence_hash: product.professional_evidence_hash,
          route_plan_hash: product.route_plan_hash,
          priors: professional.priors,
          qualifications: professional.qualifications,
          contradictions: professional.contradictions,
        },
        provenance: {
          included_record_ids: includedIds,
          omission_audit: omissions,
          constructed_at: constructedAt,
          authority_revision: null,
        },
        precedence_policy: "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR" as const,
        token_policy: "MANDATORY_BLOCKERS_FIRST_OPTIONAL_OMITTED_FIRST" as const,
        read_only: true as const,
        immutable: true as const,
        diagnosis_added: false as const,
        actions_enabled: false as const,
      };
      const bundleHash = sha256Canonical(bundleWithoutHash);
      return deepFreeze({
        ...bundleWithoutHash,
        provenance: { ...bundleWithoutHash.provenance, bundle_hash: bundleHash },
      }) as DecisionEvidenceBundle;
    },
  });
}
