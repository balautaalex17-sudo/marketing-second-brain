import "server-only";
import { governedExperimentBlueprintSchema } from "@/lib/experiment-planner/v0/contracts";
import { createExperiment, experimentDefinitionSchema } from "@/lib/experiment-ledger/v0";
import {
  deepFreeze,
  sha256Canonical,
  sha256PostgresJsonb,
} from "@/lib/decision-context/v0/canonical";
import type { DecisionEvidenceBundle } from "@/lib/decision-context/v0/contract";
import { verifyDecisionEvidenceBundleForDiagnosis } from "@/lib/growth-diagnostician/v0/integration";
import type { ClosedLoopDraftPreconditionV1 } from "@/lib/closed-loop/v1/server";
import { JudgmentError, JUDGMENT_VERSION, type JudgmentRun } from "./contracts";
import { stableWorkId } from "./compiler";
import { contextFromBundle } from "./evidence";
import { planBinarySample } from "./numerical-tools";

/** The model chooses; code verifies operational inputs and compiles into the unchanged Ledger contract. */
export function compileJudgmentLedger(run: JudgmentRun, bundle: DecisionEvidenceBundle) {
  const p = run.proposal,
    c = p?.candidates.find((c) => c.id === p.selection.candidateId);
  if (
    run.status !== "ready_for_review" ||
    !p ||
    !c ||
    c.workType !== "experiment" ||
    !run.assessment ||
    run.assessment.uncataloguedMaterialAssertions.length ||
    run.assessment.objections.some((o) => o.material) ||
    p.claims.some(
      (claim) =>
        ["business_fact", "external_fact", "observation"].includes(claim.kind) &&
        !run.assessment!.claims.some((a) => a.claimId === claim.id && a.status === "supported"),
    )
  )
    throw new JudgmentError(
      "LEDGER_REVIEW_REQUIRED",
      "A selected experiment needs a complete reviewed judgment.",
    );
  if (
    !verifyDecisionEvidenceBundleForDiagnosis(bundle) ||
    bundle.tenant_id !== run.tenantId ||
    bundle.business_id !== run.businessId ||
    contextFromBundle(bundle, [], run.createdAt, run.policy.memoryMaxAgeDays).sourceKey !==
      run.context.sourceKey
  )
    throw new JudgmentError(
      "ACCESS_DENIED",
      "Ledger evidence identity does not match the business.",
    );
  if (
    !bundle.measurement.allowed_uses.includes("EXPERIMENT_ANALYSIS") ||
    !bundle.measurement.snapshot_id ||
    !bundle.measurement.snapshot_hash ||
    !bundle.professional.release_id ||
    !bundle.professional.route_plan_hash ||
    !bundle.provenance.authority_revision
  )
    throw new JudgmentError(
      "LEDGER_INPUTS_MISSING",
      "Ledger preparation needs eligible measurement, exact metric definitions, an approved Professional route and authoritative revisions. The experiment remains a candidate sketch.",
    );
  const source = run.context.evidence.find((e) => e.id === c.operationalDesignEvidenceId);
  if (
    !source ||
    source.kind !== "business_fact" ||
    (source.validUntil && Date.parse(source.validUntil) <= Date.now())
  )
    throw new JudgmentError(
      "DESIGN_MISSING",
      "Store the supported operational design as governed business evidence, then generate a superseding recommendation. Required numerical and scheduling values cannot be invented.",
    );
  const body = JSON.parse(source.content) as Record<string, unknown>;
  const blueprint = governedExperimentBlueprintSchema.parse(body.value);
  if (
    blueprint.candidate_id !== c.id ||
    blueprint.design.intervention.description !== c.proposedChange ||
    blueprint.hypothesis.mechanism !== c.mechanism
  )
    throw new JudgmentError(
      "DESIGN_MISMATCH",
      "The complete design must describe exactly the model-selected candidate, intervention and mechanism.",
    );
  const evidenceIds = new Set(run.context.evidence.map((e) => e.id));
  const allRefs = [
    ...blueprint.hypothesis.rationale_evidence_refs,
    ...blueprint.knowledge_support.map((s) => s.record_id),
  ];
  if (allRefs.some((id) => !evidenceIds.has(id)))
    throw new JudgmentError(
      "INVALID_REFERENCE",
      "The operational design references unavailable evidence.",
    );
  if (blueprint.budget.total_cap_minor !== 0 || blueprint.budget.daily_cap_minor !== 0)
    throw new JudgmentError(
      "SPEND_NOT_AUTHORIZED",
      "This AI candidate is restricted to zero-spend Ledger drafts. Paid work retains the separate canary authority.",
    );
  const versions = Object.fromEntries(
    bundle.measurement.definition_versions
      .filter((d) => d.record_kind === "METRIC_DEFINITION")
      .map((d) => [d.key, d.version]),
  );
  const qualityIds = bundle.measurement.quality_assessments.map((q) => q.id).sort();
  if (
    !qualityIds.length ||
    [blueprint.primary_metric, ...blueprint.guardrail_metrics].some(
      (m) => versions[m.metric_key] !== m.definition_version,
    )
  )
    throw new JudgmentError(
      "METRIC_UNPINNED",
      "The experiment's metric and guardrail versions must match the authoritative snapshot.",
    );
  if (blueprint.design.method === "RANDOMIZED_CONTROLLED") {
    const metric = bundle.measurement.metrics.find(
      (m) => m.metric_key === blueprint.primary_metric.metric_key,
    );
    const plan = run.context.evidence
      .filter((e) => e.kind === "measurement")
      .map((e) => {
        try {
          const source = run.context.evidence.find(
            (s) => s.id === e.sourceId && ["business_fact", "measurement"].includes(s.kind),
          );
          if (!source) return null;
          const body = JSON.parse(source.content) as Record<string, unknown>;
          const computed = planBinarySample(
            body.analysis_input ?? body.value ?? body.observed_value,
          );
          return JSON.stringify(computed) === e.content ? computed : null;
        } catch {
          return null;
        }
      })
      .find(
        (e) =>
          e &&
          e.toolVersion === "binary-sample-normal-approximation.1" &&
          e.status === "planning_estimate" &&
          e.totalSample === blueprint.analysis_plan.minimum_sample_size &&
          e.metricDefinitionId === metric?.metric_definition_id &&
          e.metricDefinitionVersion === blueprint.primary_metric.definition_version &&
          e.baselineRate === metric?.observed_value &&
          e.minimumDetectableAbsoluteEffect === blueprint.primary_metric.minimum_useful_effect,
      );
    const exposureDays =
      (Date.parse(blueprint.design.exposure.planned_end_at) -
        Date.parse(blueprint.design.exposure.planned_start_at)) /
      86400000;
    if (
      !plan ||
      blueprint.design.variants.length !== 2 ||
      blueprint.design.variants.some((v) => v.allocation !== 0.5) ||
      blueprint.design.assignment.method !== "RANDOM" ||
      blueprint.design.assignment.unit !== "independent_customer" ||
      blueprint.analysis_plan.analysis_method !== "binary-newcombe.1" ||
      blueprint.analysis_plan.confidence_level !== 0.95 ||
      blueprint.primary_metric.desired_direction !== "INCREASE" ||
      exposureDays < plan.minimumCalendarDays ||
      exposureDays > plan.maximumDays ||
      blueprint.design.exposure.minimum_exposure < plan.totalSample
    )
      throw new JudgmentError(
        "NUMERICAL_PLAN_REQUIRED",
        "A randomized binary experiment needs a feasible computed sample plan. Low traffic cannot be hidden behind an invented minimum sample.",
      );
  } else if (!["DESCRIPTIVE", "OBSERVATIONAL"].includes(blueprint.design.method))
    throw new JudgmentError(
      "UNSUPPORTED_DESIGN",
      "This compiler does not yet support the requested causal design.",
    );
  const diagnosisHash = sha256Canonical({
    schemaVersion: JUDGMENT_VERSION,
    proposal: p,
    sourceKey: run.context.sourceKey,
  });
  const pins = {
    product_context_hash: bundle.product.product_context_hash,
    product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
    professional_release_hash: bundle.professional.release_hash,
    route_plan_hash: bundle.professional.route_plan_hash,
    measurement_snapshot_hash: bundle.measurement.snapshot_hash,
    diagnosis_hash: diagnosisHash,
    metric_definition_versions: versions,
    quality_assessment_ids: qualityIds,
  };
  const experiment = createExperiment(
    experimentDefinitionSchema.parse({
      schema_version: "experiment-ledger.v0.1",
      experiment_id: stableWorkId(run),
      tenant_id: run.tenantId,
      business_id: run.businessId,
      created_at: run.createdAt,
      privacy_classification: "TENANT_PRIVATE",
      diagnosis_reference: {
        diagnosis_id: run.id,
        diagnosis_hash: diagnosisHash,
        contract_version: JUDGMENT_VERSION,
        reconciliation_status: "RECONCILED",
        tenant_id: run.tenantId,
        business_id: run.businessId,
      },
      context_pins: pins,
      hypothesis: blueprint.hypothesis,
      design: blueprint.design,
      budget: blueprint.budget,
      primary_metric: blueprint.primary_metric,
      guardrail_metrics: blueprint.guardrail_metrics,
      stop_conditions: blueprint.stop_conditions,
      analysis_plan: blueprint.analysis_plan,
      measurement_snapshot: {
        snapshot_id: bundle.measurement.snapshot_id,
        content_hash: bundle.measurement.snapshot_hash,
        metric_definition_versions: versions,
        quality_assessment_ids: qualityIds,
      },
    }),
  );
  const preconditionBody = {
    schema_version: "closed-loop-draft-precondition.v1" as const,
    tenant_id: run.tenantId,
    business_id: run.businessId,
    decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
    diagnosis_hash: diagnosisHash,
    planner_proposal_hash: sha256Canonical({ proposal: p, blueprint }),
    ledger_definition_hash: experiment.definition_hash,
    product_context_hash: bundle.product.product_context_hash,
    product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
    measurement_snapshot_id: bundle.measurement.snapshot_id,
    measurement_snapshot_hash: bundle.measurement.snapshot_hash,
    professional_release_id: bundle.professional.release_id,
    professional_release_hash: bundle.professional.release_hash,
    route_plan_hash: bundle.professional.route_plan_hash,
    product_source_revision: bundle.provenance.authority_revision.product_revision,
    professional_source_revision: bundle.provenance.authority_revision.professional_revision,
    metric_definition_versions: versions,
    quality_assessment_ids: qualityIds,
  };
  const precondition: ClosedLoopDraftPreconditionV1 = {
    ...preconditionBody,
    precondition_hash: sha256PostgresJsonb(preconditionBody),
  };
  return { experiment, precondition: deepFreeze(precondition) };
}
