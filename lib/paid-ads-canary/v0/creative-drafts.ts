import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";
import { deepFreeze, type DeepReadonly } from "@/lib/experiment-ledger/v0/immutable";

const hashSchema = z.string().regex(/^[a-f0-9]{64}$/u);
const referenceSchema = z.string().trim().min(1).max(200);
const copySchema = z.string().trim().min(1).max(2_000);
const utcTimestampSchema = z.iso.datetime();

export const creativeDraftFactKindValues = Object.freeze([
  "PRODUCT_CLAIM",
  "PRICE",
  "OFFER",
  "CUSTOMER_SEGMENT",
] as const);

export const creativeDraftIssueCodeValues = Object.freeze([
  "UNSUPPORTED_PRODUCT_CLAIM",
  "PROHIBITED_CLAIM",
  "PRICING_MISMATCH",
  "STALE_OFFER",
  "WRONG_CUSTOMER_SEGMENT",
] as const);

export const approvedCreativeDraftFactSchema = z.strictObject({
  fact_id: referenceSchema,
  fact_hash: hashSchema,
  kind: z.enum(creativeDraftFactKindValues),
  statement: copySchema,
  approval_id: z.uuid(),
  approved_by: z.uuid(),
  approved_at: utcTimestampSchema,
  valid_until: utcTimestampSchema.nullable(),
});

export const creativeDraftCandidateSchema = z.strictObject({
  variant_id: referenceSchema,
  primary_text: copySchema.max(1_000),
  headline: copySchema.max(255),
  creative_brief: copySchema,
  asset_reference_ids: z.array(referenceSchema).max(20),
  assertions: z
    .array(
      z.strictObject({
        text: copySchema.max(500),
        supporting_fact_ids: z.array(referenceSchema).min(1).max(10),
      }),
    )
    .min(1)
    .max(20),
  customer_segment_fact_ids: z.array(referenceSchema).min(1).max(10),
});

export const creativeDraftReviewInputSchema = z
  .strictObject({
    schema_version: z.literal("paid-ads-canary-creative-draft-input.v0.1"),
    tenant_id: z.uuid(),
    business_id: z.uuid(),
    experiment_id: z.uuid(),
    product_context_hash: hashSchema,
    product_memory_snapshot_hash: hashSchema,
    professional_release_hash: hashSchema,
    professional_evidence_ids: z.array(referenceSchema).min(1).max(50),
    diagnosis_hash: hashSchema,
    planner_proposal_hash: hashSchema,
    experiment_hypothesis: copySchema,
    schedule: z.strictObject({
      starts_at: utcTimestampSchema,
      ends_at: utcTimestampSchema,
    }),
    channel_constraints: z.strictObject({
      platform: z.literal("META"),
      prohibited_phrases: z.array(copySchema.max(200)).max(100),
      allowed_customer_segment_fact_ids: z.array(referenceSchema).min(1).max(20),
    }),
    approved_product_facts: z.array(approvedCreativeDraftFactSchema).min(1).max(200),
    candidates: z.array(creativeDraftCandidateSchema).min(2).max(3),
  })
  .superRefine((value, context) => {
    if (Date.parse(value.schedule.ends_at) <= Date.parse(value.schedule.starts_at)) {
      context.addIssue({
        code: "custom",
        path: ["schedule", "ends_at"],
        message: "The creative flight must end after it starts.",
      });
    }
    for (const [path, values] of [
      ["professional_evidence_ids", value.professional_evidence_ids],
      [
        "allowed_customer_segment_fact_ids",
        value.channel_constraints.allowed_customer_segment_fact_ids,
      ],
      ["fact_ids", value.approved_product_facts.map((fact) => fact.fact_id)],
      ["variant_ids", value.candidates.map((candidate) => candidate.variant_id)],
    ] as const) {
      if (new Set(values).size !== values.length) {
        context.addIssue({ code: "custom", path: [path], message: "Values must be unique." });
      }
    }
  });

const issueSchema = z.strictObject({
  code: z.enum(creativeDraftIssueCodeValues),
  variant_id: referenceSchema,
  detail: z.string().trim().min(1).max(1_000),
});

const creativeDraftReviewPacketBodySchema = z.strictObject({
  schema_version: z.literal("paid-ads-canary-creative-draft-review.v0.1"),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  experiment_id: z.uuid(),
  product_context_hash: hashSchema,
  product_memory_snapshot_hash: hashSchema,
  professional_release_hash: hashSchema,
  professional_evidence_ids: z.array(referenceSchema).min(1).max(50),
  diagnosis_hash: hashSchema,
  planner_proposal_hash: hashSchema,
  experiment_hypothesis: copySchema,
  channel: z.literal("META"),
  candidates: z.array(creativeDraftCandidateSchema).min(2).max(3),
  issues: z.array(issueSchema),
  review_status: z.enum(["DRAFT_BLOCKED", "DRAFT_READY_FOR_HUMAN_REVIEW"]),
  human_review_required: z.literal(true),
  publication_authorized: z.literal(false),
  provider_write_authorized: z.literal(false),
  automatic_fact_promotion: z.literal(false),
});

export const creativeDraftReviewPacketSchema = creativeDraftReviewPacketBodySchema.extend({
  packet_hash: hashSchema,
});

export type CreativeDraftReviewInput = z.infer<typeof creativeDraftReviewInputSchema>;
export type CreativeDraftReviewPacket = DeepReadonly<
  z.infer<typeof creativeDraftReviewPacketSchema>
>;

const claimLikePattern =
  /(?:[$€£]\s?\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s?(?:usd|eur|ron|%|percent|days?|hours?|users?|customers?)\b|\b(?:guaranteed?|best|number one|#1|risk[- ]free|instantly?|proven|free)\b)/giu;
const pricePattern = /(?:[$€£]\s?\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s?(?:usd|eur|ron)\b)/giu;

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/\s+/gu, " ");
}

function matches(value: string, pattern: RegExp): string[] {
  return [...value.matchAll(pattern)].map((match) => normalize(match[0]));
}

function includesInsensitive(haystack: string, needle: string): boolean {
  return normalize(haystack).includes(normalize(needle));
}

export function createCreativeDraftReviewPacket(value: unknown): CreativeDraftReviewPacket {
  const input = creativeDraftReviewInputSchema.parse(value);
  const facts = new Map(input.approved_product_facts.map((fact) => [fact.fact_id, fact]));
  const allowedSegments = new Set(input.channel_constraints.allowed_customer_segment_fact_ids);
  const flightEnd = Date.parse(input.schedule.ends_at);
  const issues: z.infer<typeof issueSchema>[] = [];

  for (const candidate of input.candidates) {
    const copy = `${candidate.primary_text}\n${candidate.headline}`;
    const assertedText = candidate.assertions.map((assertion) => assertion.text).join("\n");
    const referencedFacts = candidate.assertions.flatMap((assertion) =>
      assertion.supporting_fact_ids.map((factId) => facts.get(factId)),
    );

    for (const assertion of candidate.assertions) {
      const missingFacts = assertion.supporting_fact_ids.filter((factId) => !facts.has(factId));
      if (!includesInsensitive(copy, assertion.text) || missingFacts.length > 0) {
        issues.push({
          code: "UNSUPPORTED_PRODUCT_CLAIM",
          variant_id: candidate.variant_id,
          detail:
            missingFacts.length > 0
              ? `Assertion references unapproved facts: ${missingFacts.join(", ")}.`
              : "A declared assertion is not present in the proposed copy.",
        });
      }
    }

    const unannotatedClaimTokens = matches(copy, claimLikePattern).filter(
      (token) => !includesInsensitive(assertedText, token),
    );
    if (unannotatedClaimTokens.length > 0) {
      issues.push({
        code: "UNSUPPORTED_PRODUCT_CLAIM",
        variant_id: candidate.variant_id,
        detail: `Claim-like copy is not tied to an approved fact: ${[...new Set(unannotatedClaimTokens)].join(", ")}.`,
      });
    }

    const prohibited = input.channel_constraints.prohibited_phrases.filter((phrase) =>
      includesInsensitive(copy, phrase),
    );
    if (prohibited.length > 0) {
      issues.push({
        code: "PROHIBITED_CLAIM",
        variant_id: candidate.variant_id,
        detail: `Copy contains prohibited phrases: ${prohibited.join(", ")}.`,
      });
    }

    const approvedPriceTokens = new Set(
      referencedFacts
        .filter((fact) => fact?.kind === "PRICE")
        .flatMap((fact) => matches(fact!.statement, pricePattern)),
    );
    const unmatchedPrices = matches(copy, pricePattern).filter(
      (price) => !approvedPriceTokens.has(price),
    );
    if (unmatchedPrices.length > 0) {
      issues.push({
        code: "PRICING_MISMATCH",
        variant_id: candidate.variant_id,
        detail: `Copy contains prices that are not present in a referenced approved price fact: ${[...new Set(unmatchedPrices)].join(", ")}.`,
      });
    }

    const staleOfferIds = referencedFacts
      .filter(
        (fact) =>
          fact &&
          (fact.kind === "OFFER" || fact.kind === "PRICE") &&
          fact.valid_until !== null &&
          Date.parse(fact.valid_until) < flightEnd,
      )
      .map((fact) => fact!.fact_id);
    if (staleOfferIds.length > 0) {
      issues.push({
        code: "STALE_OFFER",
        variant_id: candidate.variant_id,
        detail: `Referenced price or offer expires before the campaign ends: ${[...new Set(staleOfferIds)].join(", ")}.`,
      });
    }

    const invalidSegmentIds = candidate.customer_segment_fact_ids.filter((factId) => {
      const fact = facts.get(factId);
      return !allowedSegments.has(factId) || fact?.kind !== "CUSTOMER_SEGMENT";
    });
    if (invalidSegmentIds.length > 0) {
      issues.push({
        code: "WRONG_CUSTOMER_SEGMENT",
        variant_id: candidate.variant_id,
        detail: `Candidate targets an unapproved customer segment: ${invalidSegmentIds.join(", ")}.`,
      });
    }
  }

  const body = creativeDraftReviewPacketBodySchema.parse({
    schema_version: "paid-ads-canary-creative-draft-review.v0.1",
    tenant_id: input.tenant_id,
    business_id: input.business_id,
    experiment_id: input.experiment_id,
    product_context_hash: input.product_context_hash,
    product_memory_snapshot_hash: input.product_memory_snapshot_hash,
    professional_release_hash: input.professional_release_hash,
    professional_evidence_ids: input.professional_evidence_ids,
    diagnosis_hash: input.diagnosis_hash,
    planner_proposal_hash: input.planner_proposal_hash,
    experiment_hypothesis: input.experiment_hypothesis,
    channel: input.channel_constraints.platform,
    candidates: input.candidates,
    issues,
    review_status: issues.length === 0 ? "DRAFT_READY_FOR_HUMAN_REVIEW" : "DRAFT_BLOCKED",
    human_review_required: true,
    publication_authorized: false,
    provider_write_authorized: false,
    automatic_fact_promotion: false,
  });
  return deepFreeze(
    creativeDraftReviewPacketSchema.parse({
      ...body,
      packet_hash: sha256PostgresJsonb(body),
    }),
  );
}

export function verifyCreativeDraftReviewPacket(
  value: unknown,
): value is CreativeDraftReviewPacket {
  const parsed = creativeDraftReviewPacketSchema.safeParse(value);
  if (!parsed.success) return false;
  const { packet_hash: packetHash, ...body } = parsed.data;
  return packetHash === sha256PostgresJsonb(body);
}
