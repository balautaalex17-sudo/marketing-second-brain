import "server-only";

import { diagnoseGrowthFromDecisionEvidence } from "@/lib/growth-diagnostician/v0/server";
import { loadMeasurementWorkspace } from "@/lib/measurement/manual-import-service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { loadOperatorBusiness } from "./overview-service";
import type { EvidenceReference } from "./contracts";

export interface DiagnosisView {
  readonly status: string;
  readonly finding: string;
  readonly engineConfidence: number;
  readonly supportingEvidence: readonly EvidenceReference[];
  readonly counterevidence: readonly EvidenceReference[];
  readonly alternatives: readonly string[];
  readonly unknowns: readonly string[];
  readonly conclusionChanges: readonly string[];
  readonly nextStep: string;
  readonly prohibitedActions: readonly string[];
  readonly evidence: readonly EvidenceReference[];
  readonly generatedAt: string;
  readonly synthetic: boolean;
}

export interface LedgerExperimentView {
  readonly id: string;
  readonly state: string;
  readonly title: string;
  readonly hypothesis: string;
  readonly primaryMetric: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly transitionCount: number;
  readonly evidenceId: string;
}

export interface LedgerView {
  readonly experiments: readonly LedgerExperimentView[];
  readonly evidence: readonly EvidenceReference[];
}

function evidenceReference(id: string, role: "supporting" | "counter"): EvidenceReference {
  return {
    id,
    title: `${role === "supporting" ? "Supporting" : "Counter"} evidence pin`,
    kind: "Source",
    excerpt:
      "This record is pinned by the authenticated Decision Evidence bundle. Open the originating Business or Data workspace to inspect its governed source.",
    source: "Decision Evidence bundle",
    limitation:
      "This page exposes the reference and its role, not raw business payloads. The source remains authoritative.",
    technical: { evidenceId: id, role },
  };
}

/** Builds a read-only diagnosis from the authoritative server composition. */
export async function loadDiagnosisView(businessId: string): Promise<DiagnosisView> {
  await loadOperatorBusiness(businessId);
  const measurement = await loadMeasurementWorkspace(businessId);
  const latestSnapshot = measurement.snapshots[0]?.id;
  const result = await diagnoseGrowthFromDecisionEvidence(
    {
      businessId,
      task: "Review the current evidence for the next bounded growth decision.",
      query: "What conclusion can the current governed business and measurement evidence support?",
      requestedUses: ["GROWTH_DIAGNOSIS", "EXPERIMENT_ANALYSIS"],
      measurementSnapshotId: latestSnapshot,
    },
    {},
  );
  const diagnosis = result.diagnosis;
  const supportingEvidence = diagnosis.supporting_evidence_ids.map((id) =>
    evidenceReference(id, "supporting"),
  );
  const counterevidence = diagnosis.counterevidence_ids.map((id) =>
    evidenceReference(id, "counter"),
  );
  const blocked = diagnosis.status !== "DIAGNOSIS_AVAILABLE";
  return {
    status: diagnosis.status,
    finding: blocked
      ? `The engine cannot support a growth bottleneck conclusion yet: ${diagnosis.primary_bottleneck.toLowerCase().replaceAll("_", " ")}.`
      : `Current evidence points to ${diagnosis.primary_bottleneck.toLowerCase().replaceAll("_", " ")} as the primary bottleneck.`,
    engineConfidence: diagnosis.confidence,
    supportingEvidence,
    counterevidence,
    alternatives: diagnosis.alternative_explanations,
    unknowns: diagnosis.important_unknowns,
    conclusionChanges: [
      "A new authoritative evidence bundle is required after any source, definition, or snapshot changes.",
      ...diagnosis.stop_conditions.map(
        (condition) =>
          `Reconsider this conclusion if ${condition.toLowerCase().replaceAll("_", " ")}.`,
      ),
    ],
    nextStep: diagnosis.recommended_next_step,
    prohibitedActions: diagnosis.prohibited_actions.map((action) =>
      action.toLowerCase().replaceAll("_", " "),
    ),
    evidence: [...supportingEvidence, ...counterevidence],
    generatedAt: result.analysis_window.as_of,
    synthetic: false,
  };
}

function plainObject(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Reads persisted Ledger rows through the authenticated RLS client. It never constructs a draft. */
export async function loadLedgerView(businessId: string): Promise<LedgerView> {
  await loadOperatorBusiness(businessId);
  const client = await createSupabaseServerClient();
  const { data: rows, error } = await client
    .from("experiment_ledger_experiments")
    .select("id, current_state, definition, created_at, updated_at")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Experiment Ledger history could not load. Refresh to try again.");
  const ids = (rows ?? []).map((row) => row.id);
  const { data: transitions, error: transitionsError } = ids.length
    ? await client
        .from("experiment_ledger_transitions")
        .select("experiment_id")
        .in("experiment_id", ids)
    : { data: [], error: null };
  if (transitionsError)
    throw new Error("Experiment Ledger history could not load. Refresh to try again.");
  const counts = new Map<string, number>();
  for (const transition of transitions ?? []) {
    counts.set(transition.experiment_id, (counts.get(transition.experiment_id) ?? 0) + 1);
  }
  const experiments = (rows ?? []).map((row): LedgerExperimentView => {
    const definition = plainObject(row.definition);
    const hypothesis = plainObject(definition.hypothesis);
    const metric = plainObject(definition.primary_metric);
    return {
      id: row.id,
      state: row.current_state,
      title: text(definition.experiment_id, "Ledger experiment"),
      hypothesis: text(hypothesis.statement, "The stored experiment has no readable hypothesis."),
      primaryMetric: text(metric.metric_key, "Metric unavailable"),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      transitionCount: counts.get(row.id) ?? 0,
      evidenceId: `ledger-${row.id}`,
    };
  });
  return {
    experiments,
    evidence: experiments.map((experiment) => ({
      id: experiment.evidenceId,
      title: "Persisted Experiment Ledger record",
      kind: "Source",
      excerpt: `Ledger experiment ${experiment.id} is stored in the authenticated business scope with ${experiment.transitionCount} recorded state transitions.`,
      source: "Experiment Ledger · tenant-scoped read",
      recordedAt: experiment.createdAt,
      limitation:
        "This is read-only history. Draft construction remains blocked until an authoritative candidate-composition provider exists.",
      technical: { experimentId: experiment.id, state: experiment.state },
    })),
  };
}
