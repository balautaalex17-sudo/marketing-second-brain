export const productReviewActions = ["CONFIRM", "CORRECT", "REJECT", "LEAVE_UNKNOWN"] as const;

export type ProductReviewAction = (typeof productReviewActions)[number];

export interface ProductConfirmationRecord {
  readonly id: string;
  readonly kind: "FACT" | "HYPOTHESIS" | "UNKNOWN" | "EXTRACTION_CANDIDATE";
  readonly title: string;
  readonly value: unknown;
  readonly reviewStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "ARCHIVED";
  readonly consequence?: number;
  readonly sourceWeakness?: number;
  readonly uncertainty?: number;
  readonly conflict?: boolean;
  readonly decisionRelevance?: number;
  readonly blocking?: boolean;
  readonly archivedAt?: string | null;
  readonly candidateStatus?: string;
  readonly confirmationEvidenceId?: string | null;
  readonly correctionEvidenceId?: string | null;
  readonly promotionEvidenceId?: string | null;
  readonly reviewerId?: string | null;
  readonly reviewedAt?: string | null;
  readonly authorityCeiling?: string;
  readonly promotionAllowed?: boolean;
  readonly promotionReason?: string;
  readonly freshness?: string;
  readonly source?: Readonly<Record<string, unknown>>;
}

export interface ProductConfirmationExperience {
  /** Complete accessible active collection, before the seven-question review shortlist. */
  readonly records?: readonly ProductConfirmationRecord[];
  readonly whatIKnow: readonly ProductConfirmationRecord[];
  readonly whatIInferred: readonly ProductConfirmationRecord[];
  readonly whatIStillNeed: readonly ProductConfirmationRecord[];
  readonly reviewQueue: readonly (ProductConfirmationRecord & {
    readonly priorityScore: number;
    readonly actions: readonly ProductReviewAction[];
  })[];
  readonly factConfirmationQueue: readonly ProductConfirmationRecord[];
}

const bounded = (value: number | undefined) => Math.min(1, Math.max(0, value ?? 0));

function priorityScore(record: ProductConfirmationRecord) {
  return (
    bounded(record.consequence) * 30 +
    bounded(record.sourceWeakness) * 20 +
    bounded(record.uncertainty) * 15 +
    bounded(record.decisionRelevance) * 25 +
    (record.conflict ? 35 : 0) +
    (record.blocking ? 40 : 0)
  );
}

function eligible(record: ProductConfirmationRecord) {
  return !record.archivedAt && !["REJECTED", "ARCHIVED"].includes(record.reviewStatus);
}

/**
 * Builds a compact review experience from canonical records. This is only a
 * prioritizer; authenticated server actions remain the authority boundary.
 */
export function buildProductConfirmationExperience(
  records: readonly ProductConfirmationRecord[],
  maxQuestions = 7,
): ProductConfirmationExperience {
  const limit = Math.min(7, Math.max(1, Math.floor(maxQuestions)));
  const active = records.filter(eligible);
  const stable = (rows: readonly ProductConfirmationRecord[]) =>
    [...rows].sort((left, right) => left.id.localeCompare(right.id));

  const whatIKnow = stable(
    active.filter((record) => record.kind === "FACT" && record.reviewStatus === "APPROVED"),
  );
  const whatIInferred = stable(
    active.filter(
      (record) =>
        record.kind === "HYPOTHESIS" ||
        (record.kind === "EXTRACTION_CANDIDATE" && record.reviewStatus === "PENDING_REVIEW"),
    ),
  );
  const whatIStillNeed = stable(
    active.filter((record) => record.kind === "UNKNOWN" && record.reviewStatus !== "APPROVED"),
  );
  const reviewQueue = active
    .filter(
      (record) =>
        record.reviewStatus === "PENDING_REVIEW" &&
        (record.kind === "HYPOTHESIS" ||
          record.kind === "UNKNOWN" ||
          record.kind === "EXTRACTION_CANDIDATE"),
    )
    .map((record) => ({
      ...record,
      priorityScore: priorityScore(record),
      actions: productReviewActions,
    }))
    .sort(
      (left, right) => right.priorityScore - left.priorityScore || left.id.localeCompare(right.id),
    )
    .slice(0, limit);

  const factConfirmationQueue = stable(
    active.filter(
      (record) =>
        record.kind === "EXTRACTION_CANDIDATE" &&
        record.reviewStatus === "APPROVED" &&
        Boolean(record.promotionEvidenceId),
    ),
  );

  return {
    records: stable(active),
    whatIKnow,
    whatIInferred,
    whatIStillNeed,
    reviewQueue,
    factConfirmationQueue,
  };
}
