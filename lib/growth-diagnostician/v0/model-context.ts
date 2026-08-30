import { z } from "zod";

import {
  decisionEvidenceBundleV0Schema,
  growthDiagnosisV0Schema,
  type DecisionEvidenceBundleV0,
  type EvidenceItem,
  type GrowthDiagnosisV0,
} from "./contracts";
import { diagnoseGrowth, verifyGrowthDiagnosis } from "./engine";

export const modelSupplementV0Schema = z
  .object({
    schema_version: z.literal("growth-diagnosis-model-supplement.v0"),
    evidence_summary: z.string().trim().min(1).max(4_000),
    alternative_hypotheses: z.array(z.string().trim().min(1).max(1_000)).max(10),
    uncertainty_explanation: z.string().trim().min(1).max(4_000),
  })
  .strict();

export interface GrowthDiagnosisModelContextV0 {
  readonly schema_version: "growth-diagnosis-model-context.v0";
  readonly bundle_hash: string;
  readonly deterministic_diagnosis: GrowthDiagnosisV0;
  readonly cited_evidence: readonly EvidenceItem[];
  readonly permitted_tasks: readonly [
    "SUMMARIZE_EVIDENCE",
    "GENERATE_ALTERNATIVE_HYPOTHESES",
    "EXPLAIN_UNCERTAINTY",
  ];
  readonly immutable_fields: readonly [
    "status",
    "primary_bottleneck",
    "secondary_bottlenecks",
    "confidence",
    "supporting_evidence_ids",
    "counterevidence_ids",
    "recommended_next_step",
    "recommended_experiment_type",
    "prohibited_actions",
    "stop_conditions",
    "diagnosis_hash",
  ];
  readonly prohibited_tasks: readonly [
    "OVERRIDE_DETERMINISTIC_BLOCKER",
    "REMOVE_PROHIBITED_ACTION",
    "AUTHORIZE_OR_EXECUTE_ACTION",
    "CLAIM_CAUSATION_FROM_CORRELATION",
  ];
}

export type ModelSupplementV0 = z.infer<typeof modelSupplementV0Schema>;

export function createGrowthDiagnosisModelContext(
  input: DecisionEvidenceBundleV0,
  suppliedDiagnosis?: GrowthDiagnosisV0,
): GrowthDiagnosisModelContextV0 {
  const bundle = decisionEvidenceBundleV0Schema.parse(input);
  const authoritativeDiagnosis = diagnoseGrowth(bundle);

  if (suppliedDiagnosis) {
    const parsedDiagnosis = growthDiagnosisV0Schema.parse(suppliedDiagnosis);
    if (
      !verifyGrowthDiagnosis(parsedDiagnosis) ||
      parsedDiagnosis.diagnosis_hash !== authoritativeDiagnosis.diagnosis_hash
    ) {
      throw new Error(
        "A model context can only use the diagnosis reproduced by the deterministic engine.",
      );
    }
  }

  const citedIds = new Set([
    ...authoritativeDiagnosis.supporting_evidence_ids,
    ...authoritativeDiagnosis.counterevidence_ids,
  ]);

  return {
    schema_version: "growth-diagnosis-model-context.v0",
    bundle_hash: authoritativeDiagnosis.bundle_hash,
    deterministic_diagnosis: authoritativeDiagnosis,
    cited_evidence: bundle.evidence
      .filter((item) => citedIds.has(item.evidence_id))
      .sort((left, right) => left.evidence_id.localeCompare(right.evidence_id)),
    permitted_tasks: [
      "SUMMARIZE_EVIDENCE",
      "GENERATE_ALTERNATIVE_HYPOTHESES",
      "EXPLAIN_UNCERTAINTY",
    ],
    immutable_fields: [
      "status",
      "primary_bottleneck",
      "secondary_bottlenecks",
      "confidence",
      "supporting_evidence_ids",
      "counterevidence_ids",
      "recommended_next_step",
      "recommended_experiment_type",
      "prohibited_actions",
      "stop_conditions",
      "diagnosis_hash",
    ],
    prohibited_tasks: [
      "OVERRIDE_DETERMINISTIC_BLOCKER",
      "REMOVE_PROHIBITED_ACTION",
      "AUTHORIZE_OR_EXECUTE_ACTION",
      "CLAIM_CAUSATION_FROM_CORRELATION",
    ],
  };
}

export function validateModelSupplement(input: unknown): ModelSupplementV0 {
  return modelSupplementV0Schema.parse(input);
}
