import { z } from "zod";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { JudgmentError, type Evidence, type ResearchRequest } from "./contracts";

const count = z.number().int().min(0).max(100_000_000);
const arm = z
  .strictObject({ successes: count, total: count.positive() })
  .refine((a) => a.successes <= a.total);
export const binaryAnalysisInputSchema = z
  .strictObject({
    design: z.literal("independent_randomized_binary_fixed_horizon"),
    metricDefinitionId: z.string().min(1),
    metricDefinitionVersion: z.number().int().positive(),
    allocationUnit: z.literal("independent_customer"),
    windowFrom: z.iso.datetime(),
    windowTo: z.iso.datetime(),
    asOf: z.iso.datetime(),
    control: arm,
    treatment: arm,
    assignmentIntegrity: z.enum(["verified", "unknown", "failed"]),
    measurementIntegrity: z.enum(["verified", "unknown", "failed"]),
    missingOutcomes: count,
    unplannedRepeatedLooks: z.boolean(),
    synthetic: z.boolean(),
    confounders: z.array(z.string()).max(15),
    guardrailStatus: z.enum(["pass", "failed", "unknown"]),
  })
  .refine((v) => Date.parse(v.windowTo) > Date.parse(v.windowFrom));
const Z975 = 1.959963984540054;
function wilson(successes: number, n: number): [number, number] {
  const p = successes / n,
    z2 = Z975 ** 2,
    d = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / d,
    width = (Z975 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return [Math.max(0, center - width), Math.min(1, center + width)];
}
export function analyzeBinaryStudy(raw: unknown) {
  const v = binaryAnalysisInputSchema.parse(raw);
  const from = v.control.successes / v.control.total,
    to = v.treatment.successes / v.treatment.total;
  const difference = to - from;
  const c = wilson(v.control.successes, v.control.total),
    t = wilson(v.treatment.successes, v.treatment.total);
  // Newcombe hybrid-score interval for the difference of two independent proportions.
  const interval: [number, number] = [
    difference - Math.sqrt((to - t[0]) ** 2 + (c[1] - from) ** 2),
    difference + Math.sqrt((t[1] - to) ** 2 + (from - c[0]) ** 2),
  ];
  const mature = Date.parse(v.asOf) >= Date.parse(v.windowTo);
  const identified =
    !v.synthetic &&
    mature &&
    v.assignmentIntegrity === "verified" &&
    v.measurementIntegrity === "verified" &&
    !v.missingOutcomes &&
    !v.unplannedRepeatedLooks &&
    !v.confounders.length;
  return {
    toolVersion: "binary-newcombe.1",
    inputHash: sha256Canonical(v),
    metricDefinitionId: v.metricDefinitionId,
    metricDefinitionVersion: v.metricDefinitionVersion,
    allocationUnit: v.allocationUnit,
    window: [v.windowFrom, v.windowTo],
    observedControlRate: from,
    observedTreatmentRate: to,
    observedRateDifference: difference,
    interval95: identified ? interval : null,
    descriptiveInterval95: interval,
    estimatedCausalEffect: identified ? difference : null,
    status: !mature
      ? "delayed"
      : !identified
        ? "descriptive_only"
        : v.guardrailStatus === "failed"
          ? "adverse"
          : interval[0] <= 0 && interval[1] >= 0
            ? "inconclusive"
            : difference > 0
              ? "positive_difference"
              : "negative_difference",
    limitations: [
      "Only two independent randomized binary arms at a fixed analysis horizon are supported",
      "A nominal 95% interval is measurement uncertainty, not a probability that the marketing explanation is true",
      "No transferable lesson or launch/scale approval follows from this calculation",
      ...(v.guardrailStatus !== "pass"
        ? ["Guardrail outcomes do not establish safety for scaling"]
        : []),
      ...v.confounders,
    ],
  };
}
export const binarySampleInputSchema = z
  .strictObject({
    baselineRate: z.number().gt(0).lt(1),
    minimumDetectableAbsoluteEffect: z.number().positive().lt(1),
    eligibleCustomersPerDay: z.number().positive().max(1e8),
    maximumDays: z.number().int().positive().max(365),
    conversionDelayDays: z.number().int().nonnegative().max(365),
    metricDefinitionId: z.string().min(1),
    metricDefinitionVersion: z.number().int().positive(),
    allocation: z.literal("equal_independent_randomized"),
  })
  .refine((v) => v.baselineRate + v.minimumDetectableAbsoluteEffect < 1);
export function planBinarySample(raw: unknown) {
  const v = binarySampleInputSchema.parse(raw),
    p0 = v.baselineRate,
    p1 = p0 + v.minimumDetectableAbsoluteEffect,
    mean = (p0 + p1) / 2;
  const n = Math.ceil(
    (Z975 * Math.sqrt(2 * mean * (1 - mean)) +
      0.8416212335729143 * Math.sqrt(p0 * (1 - p0) + p1 * (1 - p1))) **
      2 /
      (p1 - p0) ** 2,
  );
  const days = Math.ceil((2 * n) / v.eligibleCustomersPerDay) + v.conversionDelayDays;
  return {
    toolVersion: "binary-sample-normal-approximation.1",
    inputHash: sha256Canonical(v),
    samplePerArm: n,
    metricDefinitionId: v.metricDefinitionId,
    metricDefinitionVersion: v.metricDefinitionVersion,
    baselineRate: v.baselineRate,
    minimumDetectableAbsoluteEffect: v.minimumDetectableAbsoluteEffect,
    maximumDays: v.maximumDays,
    conversionDelayDays: v.conversionDelayDays,
    totalSample: 2 * n,
    minimumCalendarDays: days,
    alpha: 0.05,
    targetPower: 0.8,
    allocation: [0.5, 0.5],
    status: days > v.maximumDays ? "infeasible_within_horizon" : "planning_estimate",
    limitations: [
      "Approximation for one fixed-horizon independent two-arm binary comparison; not achieved power",
      "Requires supported baseline and detectable effect; no sequential peeking, clustering or component attribution",
      "Traffic, allocation, guardrails, stopping and conversion maturity still require review",
    ],
  };
}
export function runNumericalResearch(
  request: ResearchRequest,
  evidence: Evidence[],
  now: string,
): { evidence: Evidence[]; limitation: string } {
  const source = evidence.find((e) => e.id === request.sourceRecordId);
  if (!source || !["business_fact", "measurement"].includes(source.kind))
    throw new JudgmentError(
      "NUMERICAL_SOURCE_MISSING",
      "A numerical tool needs an authorized record containing the complete supported study inputs.",
    );
  const record = JSON.parse(source.content) as Record<string, unknown>;
  const input = record.analysis_input ?? record.value ?? record.observed_value;
  const result =
    request.method === "binary_analysis" ? analyzeBinaryStudy(input) : planBinarySample(input);
  return {
    evidence: [
      {
        ...source,
        id: `calculation:${sha256Canonical({ source: source.id, result })}`,
        sourceId: source.id,
        sourceVersion: sha256Canonical(result),
        kind: "measurement",
        content: JSON.stringify(result),
        retrievedAt: now,
        limitations: result.limitations,
      },
    ],
    limitation: result.limitations.join("; "),
  };
}
