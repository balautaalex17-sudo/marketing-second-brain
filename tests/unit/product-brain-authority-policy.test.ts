import { describe, expect, it } from "vitest";

import {
  resolveCanonicalClaimAuthority,
  type CanonicalAuthorityInput,
} from "@/lib/product-brain/authority-policy";

const canonical = (overrides: Partial<CanonicalAuthorityInput>): CanonicalAuthorityInput => ({
  claimCategory: "PRIVATE_BUSINESS_CLAIM",
  sourceKind: "EXTERNAL_SOURCE",
  verificationMethod: "REVIEWED_FIRST_PARTY_PAGE",
  businessOwnership: "CURRENT_BUSINESS",
  reviewStatus: "APPROVED",
  freshness: "CURRENT",
  reviewedByAuthenticatedUser: false,
  ...overrides,
});

describe("claim-specific Product Brain authority", () => {
  it("accepts an own pricing page only for its exact published list price", () => {
    expect(
      resolveCanonicalClaimAuthority(
        canonical({ claimCategory: "PUBLISHED_LIST_PRICE", sourceKind: "OWN_PRICING_PAGE" }),
      ),
    ).toMatchObject({ authority: "VERIFIED_FIRST_PARTY", mayCreateFact: true });
    expect(
      resolveCanonicalClaimAuthority(
        canonical({ claimCategory: "ACTUAL_PAYMENT", sourceKind: "OWN_PRICING_PAGE" }),
      ),
    ).toMatchObject({ authority: "HYPOTHESIS_ONLY", mayCreateFact: false });
  });

  it("accepts billing for payment and analytics for measured behavior, not motivation", () => {
    expect(
      resolveCanonicalClaimAuthority(
        canonical({
          claimCategory: "ACTUAL_PAYMENT",
          sourceKind: "BILLING_SYSTEM",
          verificationMethod: "DIRECT_SYSTEM_SYNC",
        }),
      ).mayCreateFact,
    ).toBe(true);
    expect(
      resolveCanonicalClaimAuthority(
        canonical({
          claimCategory: "CUSTOMER_MOTIVATION",
          sourceKind: "ANALYTICS",
          verificationMethod: "DIRECT_SYSTEM_SYNC",
        }),
      ).mayCreateFact,
    ).toBe(false);
  });

  it("allows directives only from an authenticated current-business user confirmation", () => {
    const directive = canonical({
      claimCategory: "BUDGET_CAP",
      sourceKind: "USER_DIRECTIVE",
      verificationMethod: "AUTHENTICATED_USER_CONFIRMATION",
      reviewedByAuthenticatedUser: true,
    });
    expect(resolveCanonicalClaimAuthority(directive)).toMatchObject({
      authority: "DIRECTIVE_AUTHORITY",
      mayCreateDirective: true,
      mayCreateFact: false,
    });
    expect(
      resolveCanonicalClaimAuthority({ ...directive, sourceKind: "EXTERNAL_SOURCE" }),
    ).toMatchObject({ authority: "REJECTED", mayCreateDirective: false });
  });

  it("rejects stale, wrong-business, unreviewed, or incompletely released records", () => {
    expect(resolveCanonicalClaimAuthority(canonical({ freshness: "STALE" })).authority).toBe(
      "REJECTED",
    );
    expect(
      resolveCanonicalClaimAuthority(canonical({ businessOwnership: "OTHER_BUSINESS" })).authority,
    ).toBe("REJECTED");
    expect(resolveCanonicalClaimAuthority(canonical({ reviewStatus: "PENDING" })).authority).toBe(
      "REJECTED",
    );
    expect(
      resolveCanonicalClaimAuthority(
        canonical({
          claimCategory: "PROFESSIONAL_PRIOR",
          sourceKind: "APPROVED_GLOBAL_PROFESSIONAL",
          businessOwnership: "GLOBAL",
          releaseApproved: true,
          runtimeRightsAllowed: false,
        }),
      ).authority,
    ).toBe("REJECTED");
  });
});
