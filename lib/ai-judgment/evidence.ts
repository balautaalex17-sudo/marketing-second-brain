import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import type { DecisionEvidenceBundle, EvidenceRecord } from "@/lib/decision-context/v0/contract";
import {
  projectDecisionEvidenceBundleForGrowthDiagnosis,
  verifyDecisionEvidenceBundleForDiagnosis,
  GrowthDiagnosisIntegrationError,
} from "@/lib/growth-diagnostician/v0/integration";
import { currentVersion, type ExecutionRecord } from "@/lib/execution/contracts";
import {
  JudgmentError,
  proposalSchema,
  assessmentSchema,
  type DecisionContext,
  type Evidence,
  type Proposal,
  type Assessment,
} from "./contracts";

const field = (r: EvidenceRecord, ...keys: string[]) =>
  keys.map((k) => r[k]).find((v) => typeof v === "string" && v.length) as string | undefined;
// Explicit projection: never send arbitrary database columns or credential-shaped keys.
const contentKeys = new Set([
  "key",
  "field_path",
  "value",
  "analysis_input",
  "statement",
  "claim",
  "title",
  "description",
  "content",
  "summary",
  "mechanism",
  "conditions",
  "limitations",
  "evidence_quality",
  "authority",
  "state",
  "status",
  "reviewed_at",
  "expires_at",
  "source_id",
  "source_version_id",
  "source_url",
  "source_date",
  "evidence_ids",
  "supporting_evidence_ids",
  "record_id",
]);
function safeValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[nested material omitted]";
  if (Array.isArray(value)) return value.slice(0, 40).map((v) => safeValue(v, depth + 1));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(
          ([k]) => !/secret|token|password|credential|authorization|email|phone|raw_html/i.test(k),
        )
        .map(([k, v]) => [k, safeValue(v, depth + 1)]),
    );
  return value;
}
export function executionSourceKey(records: readonly ExecutionRecord[]) {
  return sha256Canonical(
    records.map((r) => [r.id, r.revision]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
}

export function contextFromBundle(
  bundle: DecisionEvidenceBundle,
  records: readonly ExecutionRecord[],
  now: string,
  memoryMaxAgeDays: number,
): DecisionContext {
  if (!verifyDecisionEvidenceBundleForDiagnosis(bundle))
    throw new JudgmentError(
      "INVALID_EVIDENCE",
      "The authoritative evidence bundle failed verification.",
    );
  if (
    records.some(
      (r) =>
        r.tenantId !== bundle.tenant_id ||
        r.businessId !== bundle.business_id ||
        r.mode !== "authenticated",
    )
  )
    throw new JudgmentError("ACCESS_DENIED", "Memory records cross the authorized business scope.");
  let baseline: DecisionContext["baseline"];
  try {
    const d = projectDecisionEvidenceBundleForGrowthDiagnosis(bundle).diagnosis;
    baseline = {
      status: d.status,
      primaryBottleneck: d.primary_bottleneck,
      nextStep: d.recommended_next_step,
      heuristicWeight: d.confidence,
      hash: d.diagnosis_hash,
    };
  } catch (error) {
    if (!(error instanceof GrowthDiagnosisIntegrationError)) throw error;
    baseline = {
      status: "UNAVAILABLE",
      primaryBottleneck: "Not assessed",
      nextStep: error.message,
      heuristicWeight: null,
      hash: sha256Canonical({ bundle: bundle.provenance.bundle_hash, baselineError: error.code }),
    };
  }
  const evidence: Evidence[] = [];
  const omitted = bundle.provenance.omission_audit.map((r) => ({
    id: r.record_id,
    reason: r.reason,
  }));
  const add = (record: EvidenceRecord, kind: Evidence["kind"]) => {
    const recordId = field(record, "record_id", "id", "memory_record_id");
    if (!recordId) {
      omitted.push({ id: "unidentified-record", reason: "No inspectable record identity" });
      return;
    }
    if (
      (record.tenant_id && record.tenant_id !== bundle.tenant_id) ||
      (record.business_id && record.business_id !== bundle.business_id)
    )
      throw new JudgmentError("ACCESS_DENIED", "Evidence has a different scope.");
    const content = JSON.stringify(
      safeValue(Object.fromEntries(Object.entries(record).filter(([k]) => contentKeys.has(k)))),
    );
    if (content.length > 12000) {
      omitted.push({
        id: recordId,
        reason: "Record exceeds bounded context; retrieve its narrower source",
      });
      return;
    }
    const sourceId = field(record, "source_id", "source_version_id") ?? recordId;
    evidence.push({
      id: recordId,
      kind,
      content,
      sourceId,
      sourceVersion: field(record, "source_version_id", "content_hash") ?? sha256Canonical(record),
      // Missing lineage is explicitly unknown, not independent corroboration.
      dependenceKey: sourceId === recordId ? `unknown-lineage:${kind}` : sourceId,
      sourceDate: field(record, "source_date", "reviewed_at", "created_at") ?? null,
      retrievedAt: now,
      validUntil: field(record, "expires_at", "review_due_at", "effective_until") ?? null,
      locator: `/app/businesses/${bundle.business_id}/brief?record=${encodeURIComponent(recordId)}`,
      limitations: [
        kind === "professional_prior"
          ? "General prior, not a private business fact"
          : "Source verification is scoped; it does not establish causal effectiveness",
        ...(sourceId === recordId ? ["Underlying source independence is unknown"] : []),
      ],
      tenantId: bundle.tenant_id,
      businessId: bundle.business_id,
    });
  };
  bundle.product.verified_facts.forEach((r) => add(r, "business_fact"));
  bundle.product.hypotheses.forEach((r) => add(r, "hypothesis"));
  bundle.product.directives.forEach((r) => add(r, "directive"));
  bundle.professional.priors.forEach((r) => add(r, "professional_prior"));
  for (const metric of bundle.measurement.metrics) {
    evidence.push({
      id: metric.metric_definition_id,
      sourceId: bundle.measurement.snapshot_id ?? metric.metric_definition_id,
      sourceVersion: metric.definition_hash,
      dependenceKey: `snapshot:${bundle.measurement.snapshot_id}`,
      kind: "measurement",
      content: JSON.stringify(safeValue({ ...metric, observations: undefined })),
      sourceDate: bundle.measurement.window?.to ?? null,
      retrievedAt: now,
      validUntil: null,
      locator: `/app/businesses/${bundle.business_id}/measurement`,
      limitations: [
        metric.value_status,
        "Metrics from one snapshot can share observations; do not count them as independent support",
        ...bundle.measurement.blocking_reasons.map((r) => `${r.use}: ${r.code}`),
      ],
      tenantId: bundle.tenant_id,
      businessId: bundle.business_id,
    });
  }
  for (const record of records) {
    const latestResult = record.results.at(-1);
    if (latestResult) {
      const plan = currentVersion(record).plan;
      evidence.push({
        id: `result:${latestResult.id}`,
        sourceId: latestResult.id,
        sourceVersion: sha256Canonical(latestResult),
        dependenceKey: `result:${latestResult.id}`,
        kind: "result_observation",
        content: JSON.stringify({
          result: latestResult,
          originalHypothesis: plan.hypothesis,
          audience: plan.audience,
          offer: plan.offer,
          channel: plan.channel,
          methodology: plan.methodology,
          resultReviewed: record.reviews.some(
            (r) =>
              r.type === "result" && r.targetId === latestResult.id && r.decision === "approved",
          ),
        }),
        sourceDate: latestResult.actualAt,
        retrievedAt: now,
        validUntil: null,
        locator: `/app/businesses/${bundle.business_id}/execution?record=${record.id}&section=results`,
        limitations: [
          "Operator-reported result. Delivery and observed performance are separate from causal effectiveness",
          latestResult.attributionLimitations,
          latestResult.delayedOutcomes,
        ],
        tenantId: bundle.tenant_id,
        businessId: bundle.business_id,
      });
    }
    for (const lesson of record.learnings) {
      const result = record.results.at(-1);
      const plan = currentVersion(record).plan;
      const eligible =
        lesson.promotionState === "reviewed_local_candidate" &&
        lesson.resultId === result?.id &&
        result.source === "operator_reported" &&
        result.dataQuality !== "invalid" &&
        lesson.version === currentVersion(record).number &&
        plan.evidenceState === "current" &&
        record.reviews.some(
          (r) => r.type === "result" && r.targetId === result.id && r.decision === "approved",
        ) &&
        record.reviews.some(
          (r) => r.type === "learning" && r.targetId === lesson.id && r.decision === "approved",
        ) &&
        Date.parse(lesson.date) <= Date.parse(now) &&
        Date.parse(now) - Date.parse(lesson.date) < memoryMaxAgeDays * 86400000;
      if (!eligible) {
        omitted.push({
          id: lesson.id,
          reason: "Memory unreviewed, superseded, stale, invalid, or source conditions changed",
        });
        continue;
      }
      evidence.push({
        id: lesson.id,
        sourceId: result.id,
        sourceVersion: sha256Canonical({ lesson, result }),
        dependenceKey: `result:${result.id}`,
        kind: "reviewed_observation",
        content: JSON.stringify({
          lesson,
          result,
          mechanism: plan.hypothesis,
          audience: plan.audience,
          channel: plan.channel,
          offer: plan.offer,
          objective: plan.objective,
        }),
        sourceDate: lesson.date,
        retrievedAt: now,
        validUntil: new Date(Date.parse(lesson.date) + memoryMaxAgeDays * 86400000).toISOString(),
        locator: `/app/businesses/${bundle.business_id}/execution?record=${record.id}&section=results`,
        limitations: [
          "Reviewed local observation candidate, not a causal or transferable finding",
          result.attributionLimitations,
          lesson.applicabilityLimits,
        ],
        tenantId: bundle.tenant_id,
        businessId: bundle.business_id,
      });
    }
  }
  const revision = bundle.provenance.authority_revision;
  return {
    tenantId: bundle.tenant_id,
    businessId: bundle.business_id,
    sourceKey: sha256Canonical({
      product: bundle.product.product_memory_snapshot_hash,
      revisions: revision && [revision.product_revision, revision.professional_revision],
      snapshot: bundle.measurement.snapshot_hash,
      professional: bundle.professional.release_hash,
    }),
    executionKey: executionSourceKey(records),
    executionRevision: "0",
    evidence: boundedEvidence(mergeEvidence([], evidence), omitted),
    omitted,
    conflicts: [...bundle.product.conflicts, ...bundle.professional.contradictions],
    measurementLimits: [...bundle.measurement.blocking_reasons, ...bundle.product.unknowns],
    baseline,
    sourceRevisions: revision
      ? { product: revision.product_revision, professional: revision.professional_revision }
      : null,
    measurementSnapshotId: bundle.measurement.snapshot_id,
  };
}

/** Cap optional context with visible omissions. A truncated source is never passed off as complete. */
function boundedEvidence(evidence: Evidence[], omitted: { id: string; reason: string }[]) {
  let bytes = 0,
    memories = 0;
  return [...evidence]
    .sort((a, b) => {
      const priority = (e: Evidence) =>
        e.kind === "directive"
          ? 0
          : e.kind === "business_fact"
            ? 1
            : e.kind === "measurement"
              ? 2
              : e.kind === "reviewed_observation"
                ? 3
                : 4;
      return (
        priority(a) - priority(b) ||
        (b.sourceDate ?? "").localeCompare(a.sourceDate ?? "") ||
        a.id.localeCompare(b.id)
      );
    })
    .filter((e) => {
      const size = Buffer.byteLength(JSON.stringify(e), "utf8");
      if (bytes + size > 100000 || (e.kind === "reviewed_observation" && memories >= 20)) {
        omitted.push({
          id: e.id,
          reason:
            "Omitted from bounded model context; request targeted retrieval before relying on this record",
        });
        return false;
      }
      bytes += size;
      if (e.kind === "reviewed_observation") memories++;
      return true;
    });
}

export function mergeEvidence(existing: Evidence[], incoming: Evidence[]): Evidence[] {
  const map = new Map(existing.map((e) => [e.id, e]));
  for (const e of incoming) {
    const previous = map.get(e.id);
    if (previous && (previous.sourceVersion !== e.sourceVersion || previous.content !== e.content))
      throw new JudgmentError("STALE_CONTEXT", "An evidence record changed during research.");
    map.set(e.id, e);
  }
  return [...map.values()];
}
function assertRefs(refs: string[], ids: Set<string>) {
  if (new Set(refs).size !== refs.length || refs.some((r) => !ids.has(r)))
    throw new JudgmentError(
      "INVALID_REFERENCE",
      "A proposal contains duplicate or unavailable evidence references.",
    );
}
export function validateProposal(raw: unknown, context: DecisionContext): Proposal {
  const p = proposalSchema.parse(raw);
  const evidenceIds = new Set(context.evidence.map((e) => e.id));
  const claimIds = new Set(p.claims.map((c) => c.id));
  const mechanismIds = new Set(p.mechanisms.map((m) => m.id));
  const candidateIds = new Set(p.candidates.map((c) => c.id));
  if (
    claimIds.size !== p.claims.length ||
    mechanismIds.size !== p.mechanisms.length ||
    candidateIds.size !== p.candidates.length ||
    new Set(p.businessBrief.map((f) => f.field)).size !== 14
  )
    throw new JudgmentError(
      "INVALID_IDENTITY",
      "The proposal contains duplicate identities or brief fields.",
    );
  for (const c of p.claims) {
    assertRefs(c.evidenceIds, evidenceIds);
    assertRefs(c.contradictingEvidenceIds, evidenceIds);
    if (["business_fact", "external_fact", "observation"].includes(c.kind) && !c.evidenceIds.length)
      throw new JudgmentError(
        "UNSOURCED_FACT",
        "A factual claim needs evidence or must be reframed as an assumption.",
      );
  }
  for (const b of p.businessBrief) {
    assertRefs(b.evidenceIds, evidenceIds);
    if (
      (b.status === "unknown") !== (b.value === null) ||
      (b.status === "supported" && !b.evidenceIds.length)
    )
      throw new JudgmentError(
        "UNSUPPORTED_BRIEF",
        "Unknown brief values and support must be explicit.",
      );
  }
  for (const m of p.mechanisms) {
    assertRefs(m.supportingEvidenceIds, evidenceIds);
    assertRefs(m.opposingEvidenceIds, evidenceIds);
  }
  assertRefs(p.preferredMechanismIds, mechanismIds);
  for (const c of p.candidates) {
    assertRefs(c.evidenceIds, evidenceIds);
    assertRefs(c.materialClaimIds, claimIds);
    assertRefs(c.executionBrief.proofClaimIds, claimIds);
    if (c.operationalDesignEvidenceId) assertRefs([c.operationalDesignEvidenceId], evidenceIds);
    if (c.experimentIntent !== "none" && c.workType !== "experiment")
      throw new JudgmentError(
        "EXPERIMENT_BYPASS",
        "Causal experiments cannot be relabelled as ordinary work.",
      );
    if (
      c.readiness === "ready_for_preparation" &&
      (!c.audience || !c.channel || c.unresolvedDetails.length)
    )
      throw new JudgmentError(
        "INCOMPLETE_CANDIDATE",
        "An incomplete candidate must remain a sketch.",
      );
  }
  assertRefs(p.selection.orderedCandidateIds, candidateIds);
  if (
    p.selection.orderedCandidateIds.length !== candidateIds.size ||
    p.selection.orderedCandidateIds[0] !== p.selection.candidateId ||
    (p.selection.strongestAlternativeId !== null &&
      (!candidateIds.has(p.selection.strongestAlternativeId) ||
        p.selection.strongestAlternativeId === p.selection.candidateId))
  )
    throw new JudgmentError(
      "SELECTION_MISMATCH",
      "The selected candidate and alternatives do not agree.",
    );
  for (const r of p.researchRequests) assertRefs(r.mechanismIds, mechanismIds);
  const memories = context.evidence
    .filter((e) => e.kind === "reviewed_observation")
    .map((e) => e.id);
  for (const interpretation of p.outcomeInterpretations) {
    const result = context.evidence.find((e) => e.id === interpretation.resultEvidenceId);
    if (!result || result.kind !== "result_observation")
      throw new JudgmentError(
        "RESULT_REFERENCE_INVALID",
        "Interpretation requires an original recorded outcome.",
      );
    if (interpretation.causalEffectEvidenceId) {
      const calculation = context.evidence.find(
        (e) =>
          e.id === interpretation.causalEffectEvidenceId &&
          e.kind === "measurement" &&
          e.sourceId === result.id,
      );
      const value = calculation
        ? (JSON.parse(calculation.content) as Record<string, unknown>)
        : null;
      if (
        !value ||
        value.toolVersion !== "binary-newcombe.1" ||
        typeof value.estimatedCausalEffect !== "number"
      )
        throw new JudgmentError(
          "FALSE_CAUSALITY",
          "A causal interpretation requires an applicable result from the numerical analysis tool.",
        );
    }
  }
  if (
    new Set(p.memoryConsideration.map((m) => m.evidenceId)).size !== p.memoryConsideration.length ||
    p.memoryConsideration.some((m) => !memories.includes(m.evidenceId)) ||
    memories.some((id) => !p.memoryConsideration.some((m) => m.evidenceId === id))
  )
    throw new JudgmentError(
      "MEMORY_UNADDRESSED",
      "Explain the effect or inapplicability of each retrieved local observation.",
    );
  return p;
}
export function validateAssessment(
  raw: unknown,
  proposal: Proposal,
  context: DecisionContext,
): Assessment {
  const a = assessmentSchema.parse(raw);
  if (
    a.claims.length !== proposal.claims.length ||
    new Set(a.claims.map((c) => c.claimId)).size !== a.claims.length ||
    a.claims.some((c) => !proposal.claims.some((p) => p.id === c.claimId))
  )
    throw new JudgmentError(
      "ASSESSMENT_INCOMPLETE",
      "Semantic review must assess every material claim exactly once.",
    );
  for (const c of a.claims) {
    const original = proposal.claims.find((p) => p.id === c.claimId)!;
    for (const q of c.quotes) {
      const evidence = context.evidence.find((e) => e.id === q.evidenceId);
      if (
        !evidence ||
        !original.evidenceIds.includes(q.evidenceId) ||
        !evidence.content.includes(q.quote)
      )
        throw new JudgmentError(
          "FABRICATED_QUOTE",
          "A semantic reviewer supplied an unrelated or inexact source quote.",
        );
    }
    if (
      c.status === "supported" &&
      ["business_fact", "external_fact", "observation"].includes(original.kind) &&
      !c.quotes.length
    )
      throw new JudgmentError(
        "UNSUPPORTED_ASSESSMENT",
        "Supported factual claims require exact source material.",
      );
    if (
      c.status === "supported" &&
      original.kind === "business_fact" &&
      c.quotes.every(
        (q) => context.evidence.find((e) => e.id === q.evidenceId)?.kind !== "business_fact",
      )
    )
      c.status = "uncertain";
  }
  for (const o of a.objections)
    assertRefs(o.evidenceIds, new Set(context.evidence.map((e) => e.id)));
  return a;
}
