import "server-only";

import {
  createDecisionEvidenceServer,
  type DecisionEvidenceServerDependencies,
} from "../../decision-context/v0/server";
import type { DecisionEvidenceInput } from "../../decision-context/v0/contract";

import {
  projectDecisionEvidenceBundleForGrowthDiagnosis,
  type DecisionEvidenceGrowthDiagnosis,
} from "./integration";

export interface GrowthDiagnosisServer {
  diagnoseGrowth(input: DecisionEvidenceInput): Promise<DecisionEvidenceGrowthDiagnosis>;
}

/**
 * The production authority boundary. Authentication, RLS business access, and
 * exact Measurement hash verification happen in Decision Context before the
 * pure deterministic projection runs.
 */
export function createGrowthDiagnosisServer(
  dependencies: DecisionEvidenceServerDependencies,
): Readonly<GrowthDiagnosisServer> {
  const decisionEvidence = createDecisionEvidenceServer(dependencies);
  return Object.freeze({
    async diagnoseGrowth(input: DecisionEvidenceInput) {
      const bundle = await decisionEvidence.buildDecisionEvidenceBundle(input);
      return projectDecisionEvidenceBundleForGrowthDiagnosis(bundle);
    },
  });
}

export async function diagnoseGrowthFromDecisionEvidence(
  input: DecisionEvidenceInput,
  dependencies: DecisionEvidenceServerDependencies,
): Promise<DecisionEvidenceGrowthDiagnosis> {
  return createGrowthDiagnosisServer(dependencies).diagnoseGrowth(input);
}
