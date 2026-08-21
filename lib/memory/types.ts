import type { Enums, Json } from "@/lib/supabase/database.types";

type EvidenceQuality = Enums<"evidence_quality">;
type EvidenceRelationship = Enums<"evidence_relationship">;
type KnowledgeScope = Enums<"knowledge_scope">;
type MemoryState = Enums<"memory_state">;
type MemoryType = Enums<"memory_type">;
type ReviewStatus = Enums<"review_status">;
type RightsStatus = Enums<"rights_status">;
type SourceType = Enums<"source_type">;

export const memoryStateValues = [
  "FACT",
  "HYPOTHESIS",
  "OBSERVATION",
  "LOCAL_LESSON",
  "REPLICATED_LESSON",
  "INDUSTRY_CANDIDATE",
  "GLOBAL_LESSON",
  "REJECTED",
  "STALE",
] as const satisfies readonly MemoryState[];
export const knowledgeScopeValues = [
  "GLOBAL",
  "TENANT",
  "BUSINESS",
] as const satisfies readonly KnowledgeScope[];
export const reviewStatusValues = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
  "ARCHIVED",
] as const satisfies readonly ReviewStatus[];
export const evidenceQualityValues = [
  "UNVERIFIED",
  "SOURCE_SUPPORTED",
  "EXPERT_REVIEWED",
  "OBSERVATIONAL",
  "EXPERIMENT_SUPPORTED",
  "REPLICATED",
] as const satisfies readonly EvidenceQuality[];
export const sourceTypeValues = [
  "OFFICIAL_DOCUMENTATION",
  "BOOK",
  "COURSE",
  "RESEARCH_PAPER",
  "CASE_STUDY",
  "EXPERT",
  "CUSTOMER_DATA",
  "INTERNAL",
  "OTHER",
] as const satisfies readonly SourceType[];
export const rightsStatusValues = [
  "UNKNOWN",
  "REFERENCE_ONLY",
  "CREATIVE_COMMONS",
  "USER_OWNED",
  "PUBLIC_DOMAIN",
  "AUTHORIZED_INTERNAL",
  "LICENSED_COMMERCIAL",
  "RESTRICTED",
] as const satisfies readonly RightsStatus[];

export interface SourcePermissions {
  readonly storeMetadata: boolean;
  /** Original analysis written by this product, not copied source text. */
  readonly storeOriginalSummary: boolean;
  readonly storeShortExcerpt: boolean;
  readonly storeFullText: boolean;
  readonly createEmbeddings: boolean;
  readonly fineTune: boolean;
  readonly redistribute: boolean;
  readonly commercialInternalUse: boolean;
}

export const conservativeSourcePermissions: SourcePermissions = {
  storeMetadata: true,
  storeOriginalSummary: true,
  storeShortExcerpt: false,
  storeFullText: false,
  createEmbeddings: false,
  fineTune: false,
  redistribute: false,
  commercialInternalUse: false,
};

export type {
  EvidenceQuality,
  EvidenceRelationship,
  Json,
  KnowledgeScope,
  MemoryState,
  MemoryType,
  ReviewStatus,
  RightsStatus,
  SourceType,
};

export type EntityTable =
  | "claims"
  | "playbooks"
  | "business_facts"
  | "business_hypotheses"
  | "decision_records"
  | "lessons";

export interface SourceReference {
  readonly sourceId?: string;
  readonly sourceVersionId?: string;
  readonly relationship?: EvidenceRelationship;
  readonly quality?: EvidenceQuality;
}

export interface ResolvedCitation extends SourceReference {
  readonly sourceId: string;
  readonly title: string;
  readonly canonicalUrl: string | null;
  readonly attribution: string | null;
  readonly rightsStatus: RightsStatus;
  readonly versionLabel: string | null;
  readonly retrievedAt: string | null;
}

export interface Provenance {
  readonly sourceRefs: readonly SourceReference[];
  readonly citations: readonly ResolvedCitation[];
}

/** Structured decision choice stored in decision_records.selected_action. */
export type DecisionSelectedAction = Readonly<Record<string, Json>>;

export interface ContextKnowledgeItem {
  readonly id: string;
  readonly entityTable: EntityTable;
  readonly scope: KnowledgeScope;
  readonly state: MemoryState;
  readonly memoryType: MemoryType;
  readonly confidence: number;
  readonly evidenceQuality: EvidenceQuality;
  readonly reviewStatus: ReviewStatus;
  readonly title: string;
  readonly body: string;
  readonly sourceRefs: readonly SourceReference[];
  readonly applicability: Json;
  readonly tenantId: string | null;
  readonly businessId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly reviewDueAt: string | null;
  readonly expiresAt: string | null;
}

export interface ContextContradiction {
  readonly claimId: string;
  readonly relatedClaimId: string;
  readonly relationship: EvidenceRelationship;
}

export interface ContextExcludedCounts {
  readonly archived: number;
  readonly expired: number;
  readonly globalDraft: number;
  readonly lowConfidence: number;
  readonly otherBusiness: number;
  readonly rejected: number;
  readonly stale: number;
  readonly unsupported: number;
}

export interface ContextRetrievalMetadata {
  readonly query: string;
  readonly task: string;
  readonly limit: number;
  readonly includeGlobalKnowledge: boolean;
  readonly rankedAt: string;
  readonly rankingVersion: "phase-2-deterministic-v1";
}

export interface MarketingContext {
  readonly businessFacts: readonly ContextKnowledgeItem[];
  readonly businessHypotheses: readonly ContextKnowledgeItem[];
  readonly claims: readonly ContextKnowledgeItem[];
  readonly playbooks: readonly ContextKnowledgeItem[];
  readonly lessons: readonly ContextKnowledgeItem[];
  /** Additive decision-history group; decision rows remain authoritative in decision_records. */
  readonly decisionHistory: readonly ContextKnowledgeItem[];
  readonly contradictions: readonly ContextContradiction[];
  readonly citations: readonly ResolvedCitation[];
  readonly excludedCounts: ContextExcludedCounts;
  readonly retrievalMetadata: ContextRetrievalMetadata;
}

export class MemoryDomainError extends Error {
  constructor(
    message: string,
    readonly code:
      "VALIDATION" | "AUTHORIZATION" | "NOT_FOUND" | "CONFLICT" | "DATABASE" = "DATABASE",
  ) {
    super(message);
    this.name = "MemoryDomainError";
  }
}
