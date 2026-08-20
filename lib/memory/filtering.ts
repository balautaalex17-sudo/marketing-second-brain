import type { ContextExcludedCounts, ContextKnowledgeItem } from "./types";

export interface ContextEligibilityOptions {
  readonly tenantId: string;
  readonly businessId: string;
  readonly includeExpired: boolean;
  readonly includeStale: boolean;
  readonly minConfidence: number;
  readonly now: string;
}

export type ProjectedContextRecord = ContextKnowledgeItem & {
  readonly archivedAt: string | null;
};

export function emptyExcludedCounts(): ContextExcludedCounts {
  return {
    archived: 0,
    expired: 0,
    globalDraft: 0,
    lowConfidence: 0,
    otherBusiness: 0,
    rejected: 0,
    stale: 0,
    unsupported: 0,
  };
}

/**
 * Applies policy-independent retrieval eligibility in a small, testable function.
 * RLS is still the first boundary; this prevents same-tenant business leakage in
 * the derived projection before deterministic ranking happens.
 */
export function filterEligibleContextRecords(
  records: readonly ProjectedContextRecord[],
  options: ContextEligibilityOptions,
): {
  readonly eligible: readonly ContextKnowledgeItem[];
  readonly excludedCounts: ContextExcludedCounts;
} {
  const excludedCounts: { -readonly [K in keyof ContextExcludedCounts]: number } =
    emptyExcludedCounts();
  const eligible: ContextKnowledgeItem[] = [];
  for (const record of records) {
    if (record.scope === "BUSINESS" && record.businessId !== options.businessId) {
      excludedCounts.otherBusiness += 1;
      continue;
    }
    if (record.scope !== "GLOBAL" && record.tenantId !== options.tenantId) {
      // Normally unreachable under RLS, retained as an explicit defensive boundary.
      excludedCounts.otherBusiness += 1;
      continue;
    }
    if (record.archivedAt) {
      excludedCounts.archived += 1;
      continue;
    }
    if (record.reviewStatus !== "APPROVED") {
      if (record.scope === "GLOBAL") excludedCounts.globalDraft += 1;
      continue;
    }
    if (record.state === "REJECTED") {
      excludedCounts.rejected += 1;
      continue;
    }
    if (record.state === "STALE" && !options.includeStale) {
      excludedCounts.stale += 1;
      continue;
    }
    if (
      record.expiresAt &&
      Date.parse(record.expiresAt) <= Date.parse(options.now) &&
      !options.includeExpired
    ) {
      excludedCounts.expired += 1;
      continue;
    }
    if (record.confidence < options.minConfidence) {
      if (record.evidenceQuality === "UNVERIFIED" && record.state !== "HYPOTHESIS") {
        excludedCounts.unsupported += 1;
      } else {
        excludedCounts.lowConfidence += 1;
      }
      continue;
    }
    eligible.push({
      id: record.id,
      entityTable: record.entityTable,
      scope: record.scope,
      state: record.state,
      memoryType: record.memoryType,
      confidence: record.confidence,
      evidenceQuality: record.evidenceQuality,
      reviewStatus: record.reviewStatus,
      title: record.title,
      body: record.body,
      sourceRefs: record.sourceRefs,
      applicability: record.applicability,
      tenantId: record.tenantId,
      businessId: record.businessId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      reviewDueAt: record.reviewDueAt,
      expiresAt: record.expiresAt,
    });
  }
  return { eligible, excludedCounts };
}
