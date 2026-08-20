import { describe, expect, it } from "vitest";

import { parseSourceReferences, resolveCitations } from "@/lib/memory/citations";
import { filterEligibleContextRecords } from "@/lib/memory/filtering";
import { rankContextItems, scoreContextItem } from "@/lib/memory/ranking";
import { normalizeContradictions } from "@/lib/memory/repository";
import { assessTransition } from "@/lib/memory/transition-matrix";
import type { ContextKnowledgeItem } from "@/lib/memory/types";
import {
  clampContextLimit,
  claimInputSchema,
  sourceInputSchema,
  sourceMaySupportKnowledge,
  sourceReferenceSchema,
  validateScopeOwnership,
} from "@/lib/memory/validation";

const item = (overrides: Partial<ContextKnowledgeItem> = {}): ContextKnowledgeItem => ({
  id: "00000000-0000-0000-0000-000000000001",
  entityTable: "claims",
  scope: "TENANT",
  state: "FACT",
  memoryType: "SEMANTIC",
  confidence: 0.8,
  evidenceQuality: "SOURCE_SUPPORTED",
  reviewStatus: "APPROVED",
  title: "Activation evidence",
  body: "Stored internal record",
  sourceRefs: [],
  applicability: {},
  tenantId: "00000000-0000-0000-0000-000000000010",
  businessId: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-19T00:00:00.000Z",
  reviewDueAt: null,
  expiresAt: null,
  ...overrides,
});

describe("Phase 2 pure memory contracts", () => {
  it("enforces the three scope ownership shapes", () => {
    expect(() => validateScopeOwnership("GLOBAL", null, null)).not.toThrow();
    expect(() =>
      validateScopeOwnership("TENANT", "00000000-0000-4000-8000-000000000010", null),
    ).not.toThrow();
    expect(() =>
      validateScopeOwnership(
        "BUSINESS",
        "00000000-0000-4000-8000-000000000010",
        "00000000-0000-4000-8000-000000000011",
      ),
    ).not.toThrow();
    expect(() =>
      validateScopeOwnership("GLOBAL", "00000000-0000-4000-8000-000000000010", null),
    ).toThrow();
  });

  it("clamps context limits and keeps restricted or unknown sources out of evidence use", () => {
    expect(clampContextLimit(undefined)).toBe(12);
    expect(clampContextLimit(0)).toBe(1);
    expect(clampContextLimit(100)).toBe(50);
    expect(sourceMaySupportKnowledge("UNKNOWN")).toBe(false);
    expect(sourceMaySupportKnowledge("RESTRICTED")).toBe(false);
    expect(sourceMaySupportKnowledge("AUTHORIZED_INTERNAL")).toBe(true);
  });

  it("keeps fact confirmation and lesson promotion governed", () => {
    expect(assessTransition("claims", "HYPOTHESIS", "FACT", { evidenceCount: 0 }).allowed).toBe(
      false,
    );
    expect(
      assessTransition("claims", "HYPOTHESIS", "FACT", {
        evidenceCount: 0,
        explicitConfirmation: true,
      }).allowed,
    ).toBe(true);
    expect(
      assessTransition("business_hypotheses", "HYPOTHESIS", "FACT", {
        evidenceCount: 1,
        explicitConfirmation: true,
      }).allowed,
    ).toBe(false);
    expect(
      assessTransition("lessons", "LOCAL_LESSON", "REPLICATED_LESSON", {
        evidenceCount: 1,
        replicationCount: 1,
        reviewedReplication: true,
      }).allowed,
    ).toBe(false);
    expect(
      assessTransition("lessons", "LOCAL_LESSON", "REPLICATED_LESSON", {
        evidenceCount: 2,
        replicationCount: 2,
        reviewedReplication: true,
      }).allowed,
    ).toBe(true);
    expect(
      assessTransition("lessons", "REPLICATED_LESSON", "INDUSTRY_CANDIDATE", { evidenceCount: 2 })
        .allowed,
    ).toBe(false);
  });

  it("keeps initial claim input distinct from FACT confirmation and validates source rights metadata", () => {
    expect(claimInputSchema.parse({ statement: "Draft statement" }).memoryState).toBeUndefined();
    expect(() =>
      claimInputSchema.parse({ statement: "Draft statement", memoryState: "FACT" }),
    ).toThrow();
    expect(
      sourceReferenceSchema.parse({
        sourceVersionId: "00000000-0000-4000-8000-000000000010",
      }),
    ).toMatchObject({ sourceVersionId: "00000000-0000-4000-8000-000000000010" });
    expect(() => sourceReferenceSchema.parse({})).toThrow();
    expect(() =>
      sourceInputSchema.parse({ sourceType: "OTHER", title: "x", metadata: [] }),
    ).toThrow();
    expect(
      sourceInputSchema.parse({
        sourceType: "INTERNAL",
        title: "Metadata only",
        rightsStatus: "AUTHORIZED_INTERNAL",
        metadata: { provenance: "fixture" },
      }).metadata,
    ).toEqual({ provenance: "fixture" });
  });

  it("ranks business-specific matches deterministically", () => {
    const input = {
      tenantId: "00000000-0000-4000-8000-000000000010",
      businessId: "00000000-0000-4000-8000-000000000011",
      task: "activation",
      query: "evidence",
      now: "2026-08-20T00:00:00.000Z",
    };
    const tenantItem = item();
    const businessItem = item({
      id: "00000000-0000-0000-0000-000000000002",
      scope: "BUSINESS",
      businessId: input.businessId,
    });
    expect(scoreContextItem(businessItem, input)).toBeGreaterThan(
      scoreContextItem(tenantItem, input),
    );
    expect(rankContextItems([tenantItem, businessItem], input).map((record) => record.id)).toEqual([
      businessItem.id,
      tenantItem.id,
    ]);
  });

  it("excludes records from another business in the same tenant before ranking", () => {
    const tenantId = "00000000-0000-4000-8000-000000000010";
    const businessId = "00000000-0000-4000-8000-000000000011";
    const result = filterEligibleContextRecords(
      [
        { ...item({ scope: "BUSINESS", tenantId, businessId }), archivedAt: null },
        {
          ...item({
            id: "00000000-0000-0000-0000-000000000003",
            scope: "BUSINESS",
            tenantId,
            businessId: "00000000-0000-4000-8000-000000000012",
          }),
          archivedAt: null,
        },
      ],
      {
        tenantId,
        businessId,
        includeExpired: false,
        includeStale: false,
        minConfidence: 0.5,
        now: "2026-08-20T00:00:00.000Z",
      },
    );
    expect(result.eligible).toHaveLength(1);
    expect(result.excludedCounts.otherBusiness).toBe(1);
  });

  it("tracks deterministic default exclusions for archived, stale, expired, unsupported, and rejected rows", () => {
    const base = {
      tenantId: "00000000-0000-4000-8000-000000000010",
      businessId: "00000000-0000-4000-8000-000000000011",
      includeExpired: false,
      includeStale: false,
      minConfidence: 0.5,
      now: "2026-08-20T00:00:00.000Z",
    };
    const result = filterEligibleContextRecords(
      [
        { ...item({ tenantId: base.tenantId }), archivedAt: "2026-08-01T00:00:00.000Z" },
        {
          ...item({
            id: "00000000-0000-0000-0000-000000000004",
            tenantId: base.tenantId,
            state: "STALE",
          }),
          archivedAt: null,
        },
        {
          ...item({
            id: "00000000-0000-0000-0000-000000000005",
            tenantId: base.tenantId,
            expiresAt: "2026-08-01T00:00:00.000Z",
          }),
          archivedAt: null,
        },
        {
          ...item({
            id: "00000000-0000-0000-0000-000000000006",
            tenantId: base.tenantId,
            state: "OBSERVATION",
            evidenceQuality: "UNVERIFIED",
            confidence: 0.4,
          }),
          archivedAt: null,
        },
        {
          ...item({
            id: "00000000-0000-0000-0000-000000000007",
            tenantId: base.tenantId,
            state: "REJECTED",
          }),
          archivedAt: null,
        },
      ],
      base,
    );
    expect(result.eligible).toHaveLength(0);
    expect(result.excludedCounts).toMatchObject({
      archived: 1,
      stale: 1,
      expired: 1,
      unsupported: 1,
      rejected: 1,
    });
  });

  it("keeps approved unverified records at or above the configured confidence threshold", () => {
    const tenantId = "00000000-0000-4000-8000-000000000010";
    const result = filterEligibleContextRecords(
      [
        {
          ...item({ tenantId, evidenceQuality: "UNVERIFIED", confidence: 0.8 }),
          archivedAt: null,
        },
      ],
      {
        tenantId,
        businessId: "00000000-0000-4000-8000-000000000011",
        includeExpired: false,
        includeStale: false,
        minConfidence: 0.5,
        now: "2026-08-20T00:00:00.000Z",
      },
    );
    expect(result.eligible).toHaveLength(1);
    expect(result.excludedCounts.unsupported).toBe(0);
  });

  it("keeps lesson-only promotions and normalizes contradictions in either stored direction", () => {
    expect(
      assessTransition("claims", "OBSERVATION", "LOCAL_LESSON", { evidenceCount: 1 }).allowed,
    ).toBe(false);
    expect(
      normalizeContradictions(
        [
          { claim_id: "claim-a", related_claim_id: "claim-b", relationship: "CONTRADICTS" },
          { claim_id: "claim-a", related_claim_id: "claim-b", relationship: "CONTRADICTS" },
        ],
        ["claim-b"],
      ),
    ).toEqual([{ claimId: "claim-b", relatedClaimId: "claim-a", relationship: "CONTRADICTS" }]);
  });

  it("resolves only referenced citations and de-duplicates them by source version", () => {
    const citations = resolveCitations(
      [
        { sourceVersionId: "version-1" },
        { sourceVersionId: "version-1", relationship: "SUPPORTS" },
      ],
      [
        {
          id: "version-1",
          source_id: "source-1",
          version_label: "v1",
          retrieved_at: null,
          source: {
            title: "Fixture source",
            canonical_url: null,
            attribution: "Fixture",
            rights_status: "AUTHORIZED_INTERNAL",
          },
        },
      ],
    );
    expect(citations).toHaveLength(1);
    expect(citations[0]).toMatchObject({ sourceId: "source-1", sourceVersionId: "version-1" });
  });

  it("parses source-only provenance and resolves it without inventing a version", () => {
    const refs = parseSourceReferences([{ sourceId: "source-only", relationship: "QUALIFIES" }]);
    expect(refs).toEqual([{ sourceId: "source-only", relationship: "QUALIFIES" }]);
    const citations = resolveCitations(
      refs,
      [],
      [
        {
          id: "source-only",
          title: "Fixture source",
          canonical_url: null,
          attribution: null,
          rights_status: "PUBLIC_DOMAIN",
        },
      ],
    );
    expect(citations).toMatchObject([{ sourceId: "source-only", versionLabel: null }]);
  });
});
