export type ProductClaimCategory =
  | "PUBLISHED_LIST_PRICE"
  | "ACTUAL_PAYMENT"
  | "MEASURED_BEHAVIOR"
  | "CUSTOMER_MOTIVATION"
  | "USER_OBJECTIVE"
  | "HARD_CONSTRAINT"
  | "BUDGET_CAP"
  | "PRIVATE_BUSINESS_CLAIM"
  | "PROFESSIONAL_PRIOR";

export type CanonicalSourceKind =
  | "OWN_PRICING_PAGE"
  | "BILLING_SYSTEM"
  | "ANALYTICS"
  | "CUSTOMER_RESEARCH"
  | "USER_CORRECTION"
  | "USER_DIRECTIVE"
  | "EXTERNAL_SOURCE"
  | "APPROVED_GLOBAL_PROFESSIONAL";

export interface CanonicalAuthorityInput {
  readonly claimCategory: ProductClaimCategory;
  readonly sourceKind: CanonicalSourceKind;
  readonly verificationMethod: string;
  readonly businessOwnership: "CURRENT_BUSINESS" | "OTHER_BUSINESS" | "GLOBAL";
  readonly reviewStatus: "APPROVED" | "PENDING" | "REJECTED" | "ARCHIVED";
  readonly freshness: "CURRENT" | "STALE" | "EXPIRED" | "UNKNOWN";
  readonly reviewedByAuthenticatedUser: boolean;
  readonly releaseApproved?: boolean;
  readonly runtimeRightsAllowed?: boolean;
}

export interface ClaimAuthorityResolution {
  readonly authority:
    | "VERIFIED_FIRST_PARTY"
    | "USER_CONFIRMED"
    | "DIRECTIVE_AUTHORITY"
    | "PROFESSIONAL_PRIOR"
    | "HYPOTHESIS_ONLY"
    | "REJECTED";
  readonly mayCreateFact: boolean;
  readonly mayCreateDirective: boolean;
  readonly reason: string;
}

const directiveCategories = new Set<ProductClaimCategory>([
  "USER_OBJECTIVE",
  "HARD_CONSTRAINT",
  "BUDGET_CAP",
]);

const reject = (reason: string): ClaimAuthorityResolution => ({
  authority: "REJECTED",
  mayCreateFact: false,
  mayCreateDirective: false,
  reason,
});

const hypothesis = (reason: string): ClaimAuthorityResolution => ({
  authority: "HYPOTHESIS_ONLY",
  mayCreateFact: false,
  mayCreateDirective: false,
  reason,
});

/**
 * Resolves authority from canonical server/database metadata only. The input
 * deliberately has no caller-selected authority, confirmation, or rights flag.
 */
export function resolveCanonicalClaimAuthority(
  input: CanonicalAuthorityInput,
): ClaimAuthorityResolution {
  if (input.reviewStatus !== "APPROVED") return reject("CANONICAL_REVIEW_NOT_APPROVED");
  if (["STALE", "EXPIRED"].includes(input.freshness)) return reject("CANONICAL_SOURCE_NOT_CURRENT");

  if (input.claimCategory === "PROFESSIONAL_PRIOR") {
    if (
      input.sourceKind !== "APPROVED_GLOBAL_PROFESSIONAL" ||
      input.businessOwnership !== "GLOBAL" ||
      input.releaseApproved !== true ||
      input.runtimeRightsAllowed !== true
    ) {
      return reject("GLOBAL_RELEASE_OR_RIGHTS_GATE_FAILED");
    }
    return {
      authority: "PROFESSIONAL_PRIOR",
      mayCreateFact: false,
      mayCreateDirective: false,
      reason: "APPROVED_GLOBAL_PROFESSIONAL_PRIOR",
    };
  }

  if (input.businessOwnership !== "CURRENT_BUSINESS") {
    return reject("SOURCE_DOES_NOT_BELONG_TO_CURRENT_BUSINESS");
  }

  if (directiveCategories.has(input.claimCategory)) {
    if (
      input.sourceKind !== "USER_DIRECTIVE" ||
      input.verificationMethod !== "AUTHENTICATED_USER_CONFIRMATION" ||
      !input.reviewedByAuthenticatedUser
    ) {
      return reject("DIRECTIVE_REQUIRES_AUTHENTICATED_USER_CONFIRMATION");
    }
    return {
      authority: "DIRECTIVE_AUTHORITY",
      mayCreateFact: false,
      mayCreateDirective: true,
      reason: "AUTHENTICATED_CURRENT_BUSINESS_DIRECTIVE",
    };
  }

  if (
    input.claimCategory === "PUBLISHED_LIST_PRICE" &&
    input.sourceKind === "OWN_PRICING_PAGE" &&
    input.verificationMethod === "REVIEWED_FIRST_PARTY_PAGE"
  ) {
    return {
      authority: "VERIFIED_FIRST_PARTY",
      mayCreateFact: true,
      mayCreateDirective: false,
      reason: "OWN_PRICING_PAGE_EXACT_LIST_PRICE",
    };
  }

  if (
    input.claimCategory === "ACTUAL_PAYMENT" &&
    input.sourceKind === "BILLING_SYSTEM" &&
    input.verificationMethod === "DIRECT_SYSTEM_SYNC"
  ) {
    return {
      authority: "VERIFIED_FIRST_PARTY",
      mayCreateFact: true,
      mayCreateDirective: false,
      reason: "RECONCILED_BILLING_TRANSACTION",
    };
  }

  if (
    input.claimCategory === "MEASURED_BEHAVIOR" &&
    input.sourceKind === "ANALYTICS" &&
    input.verificationMethod === "DIRECT_SYSTEM_SYNC"
  ) {
    return {
      authority: "VERIFIED_FIRST_PARTY",
      mayCreateFact: true,
      mayCreateDirective: false,
      reason: "VALIDATED_FIRST_PARTY_ANALYTICS",
    };
  }

  if (
    input.claimCategory === "CUSTOMER_MOTIVATION" &&
    input.sourceKind === "USER_CORRECTION" &&
    input.verificationMethod === "AUTHENTICATED_USER_CORRECTION" &&
    input.reviewedByAuthenticatedUser
  ) {
    return {
      authority: "USER_CONFIRMED",
      mayCreateFact: true,
      mayCreateDirective: false,
      reason: "HUMAN_REVIEWED_CUSTOMER_RESPONSE",
    };
  }

  return hypothesis("SOURCE_IS_NOT_AUTHORITATIVE_FOR_CLAIM_CATEGORY");
}
