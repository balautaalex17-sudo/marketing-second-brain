import "server-only";

import {
  createDecisionEvidenceServer,
  type DecisionEvidenceServerDependencies,
} from "../../decision-context/v0/server";
import type { DecisionEvidenceInput } from "../../decision-context/v0/contract";
import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectDiagnosticianStatus,
  reportOperationally,
} from "../../observability";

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
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;
  return Object.freeze({
    async diagnoseGrowth(input: DecisionEvidenceInput) {
      const startedAtMs = clockMs();
      const correlationReference = `decision-context:${input.businessId}:${
        input.measurementSnapshotId ?? "no-snapshot"
      }`;
      await reportOperationally(reporter, () => ({
        correlationReference,
        stage: "DIAGNOSE",
        versionRefs: ["growth-diagnosis.decision-evidence-service.v0.1"],
        signal: projectDiagnosticianStatus({ status: "STARTED" }),
      }));
      try {
        const bundle = await decisionEvidence.buildDecisionEvidenceBundle(input);
        const result = projectDecisionEvidenceBundleForGrowthDiagnosis(bundle);
        const reasonCodes =
          result.diagnosis.status.startsWith("NEEDS_") ||
          [
            "BUSINESS_EVIDENCE_CONFLICT",
            "MEASUREMENT_WINDOW_INCOMPLETE",
            "ECONOMICS_UNAVAILABLE",
          ].includes(result.diagnosis.status)
            ? [
                ...result.evidence_pins.blocking_reasons.map((reason) => reason.code),
                result.diagnosis.status,
              ]
            : [];
        await reportOperationally(reporter, () => ({
          correlationReference,
          stage: "TERMINAL",
          scope: {
            tenantId: result.evidence_pins.tenant_id,
            businessId: result.evidence_pins.business_id,
          },
          versionRefs: [result.service_version, result.adapter_version],
          artifactHashes: [
            result.evidence_pins.decision_evidence_bundle_hash,
            result.diagnostic_projection_hash,
            result.diagnosis.diagnosis_hash,
          ],
          qualityReferenceIds: result.evidence_pins.quality_assessments.map(
            (assessment) => assessment.id,
          ),
          signal: projectDiagnosticianStatus({
            status: result.diagnosis.status,
            reasonCodes,
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        return result;
      } catch (error) {
        await reportOperationally(reporter, () => ({
          correlationReference,
          stage: "TERMINAL",
          versionRefs: ["growth-diagnosis.decision-evidence-service.v0.1"],
          signal: projectDiagnosticianStatus({
            status: "FAILED",
            reasonCodes: [operationalErrorCode(error, "GROWTH_DIAGNOSIS_FAILED")],
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        throw error;
      }
    },
  });
}

export async function diagnoseGrowthFromDecisionEvidence(
  input: DecisionEvidenceInput,
  dependencies: DecisionEvidenceServerDependencies,
): Promise<DecisionEvidenceGrowthDiagnosis> {
  return createGrowthDiagnosisServer(dependencies).diagnoseGrowth(input);
}
