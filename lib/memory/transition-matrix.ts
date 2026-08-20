import type { EntityTable, MemoryState } from "./types";

export interface TransitionEvidence {
  readonly evidenceCount: number;
  readonly explicitConfirmation?: boolean;
  readonly replicationCount?: number;
  readonly reviewedReplication?: boolean;
  readonly trustedService?: boolean;
  readonly scope?: "GLOBAL" | "TENANT" | "BUSINESS";
}

export interface TransitionAssessment {
  readonly allowed: boolean;
  readonly reason: string;
}

export function assessTransition(
  entityTable: EntityTable,
  from: MemoryState,
  to: MemoryState,
  evidence: TransitionEvidence,
): TransitionAssessment {
  if (from === to) return { allowed: false, reason: "The state is unchanged." };
  if (["REJECTED", "STALE"].includes(to) && !["REJECTED", "STALE"].includes(from)) {
    return { allowed: true, reason: "Active knowledge may be rejected or marked stale." };
  }
  if (from === "HYPOTHESIS" && to === "FACT") {
    return entityTable === "claims" && evidence.explicitConfirmation
      ? { allowed: true, reason: "An explicitly confirmed claim may become a fact." }
      : { allowed: false, reason: "Only an explicitly confirmed claim may become a fact." };
  }
  if (["OBSERVATION", "HYPOTHESIS"].includes(from) && to === "LOCAL_LESSON") {
    return entityTable === "lessons" && evidence.evidenceCount > 0
      ? { allowed: true, reason: "Local lessons require recorded evidence." }
      : { allowed: false, reason: "Only lessons with recorded evidence may become local lessons." };
  }
  if (from === "LOCAL_LESSON" && to === "REPLICATED_LESSON") {
    return entityTable === "lessons" &&
      evidence.evidenceCount > 0 &&
      (evidence.replicationCount ?? 0) >= 2 &&
      evidence.reviewedReplication
      ? { allowed: true, reason: "Reviewed replicated evidence supports promotion." }
      : { allowed: false, reason: "Replication needs review, evidence, and at least two records." };
  }
  if (from === "REPLICATED_LESSON" && to === "INDUSTRY_CANDIDATE") {
    return entityTable === "lessons" && evidence.trustedService
      ? { allowed: true, reason: "Trusted governance may propose industry promotion." }
      : { allowed: false, reason: "Tenant users cannot promote industry candidates." };
  }
  if (from === "INDUSTRY_CANDIDATE" && to === "GLOBAL_LESSON") {
    return entityTable === "lessons" && evidence.trustedService && evidence.scope === "GLOBAL"
      ? { allowed: true, reason: "Trusted governance may promote approved global scope knowledge." }
      : {
          allowed: false,
          reason: "Global promotion requires trusted governance and global scope.",
        };
  }
  return { allowed: false, reason: "The transition is not part of the legal matrix." };
}
