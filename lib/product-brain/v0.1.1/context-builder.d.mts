export interface ProductContextRequest {
  readonly businessId: string;
  readonly task?: string;
  readonly decisionTask?: string;
  readonly query: string;
  readonly problemType?: string;
  readonly problem_type?: string;
  readonly tokenBudget?: number;
  readonly structuredSignals?: Readonly<Record<string, unknown>>;
}

export interface ProductRoutePlan {
  readonly route_plan_id: string;
  readonly route_plan_version: string;
  readonly route_plan_hash: string;
  readonly problem_types: readonly string[];
  readonly route_ids: readonly string[];
  readonly roles: Readonly<Record<string, readonly string[]>>;
  readonly fallbacks: readonly Record<string, unknown>[];
  readonly classification_errors: readonly string[];
}

export interface CanonicalProductContextStore {
  readonly getBusiness?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessAccess?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessFacts?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessHypotheses?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getEvidenceItems?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessDirectives?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessUnknowns?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessDecisions?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getBusinessConflicts?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getOptionalProductRecords?: (
    input: Record<string, unknown>,
  ) => unknown | Promise<unknown>;
  readonly getProfessionalRelease?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getProfessionalRights?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getProfessionalRecords?: (input: Record<string, unknown>) => unknown | Promise<unknown>;
  readonly getProfessionalQualifications?: (
    input: Record<string, unknown>,
  ) => unknown | Promise<unknown>;
  readonly getProfessionalConflicts?: (
    input: Record<string, unknown>,
  ) => unknown | Promise<unknown>;
  readonly getProfessionalUnresolvedRelationships?: (
    input: Record<string, unknown>,
  ) => unknown | Promise<unknown>;
}

export interface ProductContextEnvelope {
  readonly context_envelope_id: string;
  readonly product_context_contract_version: "0.1.1-candidate.5";
  readonly tenant_id: string;
  readonly business_id: string;
  readonly task: string;
  readonly query: string;
  readonly problem_type: string | null;
  readonly created_at: string;
  readonly partitions: Readonly<Record<string, readonly Record<string, unknown>[]>>;
  readonly included_record_ids: readonly string[];
  readonly omitted_record_ids: readonly string[];
  readonly omission_reasons: Readonly<Record<string, string>>;
  readonly omitted_record_count: number;
  readonly omission_reason_counts: Readonly<Record<string, number>>;
  readonly omitted_details_truncated: boolean;
  readonly retrieval_audit_hash: string;
  readonly omission_audit_hash: string;
  readonly product_memory_snapshot_hash: string;
  readonly professional_release_hash: string;
  readonly professional_release_id: string | null;
  readonly professional_contract_version: string | null;
  readonly professional_contract_hash: string | null;
  readonly product_context_hash: string;
  readonly context_identity_hash: string;
  readonly route_plan_id: string | null;
  readonly route_plan_version: string | null;
  readonly route_plan_hash: string | null;
  readonly professional_qualifications: readonly Record<string, unknown>[];
  readonly professional_conflicts: readonly Record<string, unknown>[];
  readonly professional_unresolved_relationships: readonly Record<string, unknown>[];
  readonly estimated_tokens: number;
  readonly max_context_tokens: number;
  readonly professional_release_gate: string;
  readonly professional_records_are_global: true;
  readonly business_evidence_precedence: "VERIFIED_FIRST_PARTY_BUSINESS_EVIDENCE";
  readonly consequential_actions_enabled: false;
  readonly content_hash: string;
  readonly immutable: true;
}

export class ProductContextAuthorityError extends Error {
  readonly code: string;
}

export function composeProductContextFromCanonicalRecords(
  input: Readonly<Record<string, unknown>>,
): ProductContextEnvelope;

export function createTrustedProductContextBuilder(input: {
  readonly canonicalStore: CanonicalProductContextStore;
  readonly resolveAuthenticatedActor: () => unknown | Promise<unknown>;
  readonly clock?: () => string;
  readonly routePlan?: ProductRoutePlan | null;
}): Readonly<{
  buildProductContext(input: ProductContextRequest): Promise<ProductContextEnvelope>;
  buildDecisionContext(input: ProductContextRequest): Promise<ProductContextEnvelope>;
}>;
