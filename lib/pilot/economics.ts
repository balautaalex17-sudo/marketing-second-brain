import { z } from "zod";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";

export const economicsCategories = [
  "recognized_gross_revenue",
  "tax_collected",
  "refunds",
  "payment_fees",
  "paid_delivery",
  "free_delivery",
  "acquisition",
  "research",
  "reasoning",
  "image_generation",
  "rendering",
  "hosting",
  "storage",
  "tooling_licensing",
  "other_operating",
] as const;
const category = z.enum(economicsCategories);
const money = z.number().int().nonnegative().max(1_000_000_000_000);
export const economicsInputSchema = z.strictObject({
  tenantId: z.uuid(),
  businessId: z.uuid(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  periodStart: z.iso.datetime(),
  periodEnd: z.iso.datetime(),
  // Explicit boundary avoids deducting tax/refunds from already-net revenue a second time.
  revenueTreatment: z.literal("recognized_gross_including_tax_before_refunds"),
  rows: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(200),
        source: z.string().min(1).max(1000),
        sourceVersion: z.string().min(1).max(200),
        category,
        amountMinor: money,
        currency: z.string().regex(/^[A-Z]{3}$/),
        periodStart: z.iso.datetime(),
        periodEnd: z.iso.datetime(),
      }),
    )
    .max(10000),
  coverage: z
    .array(
      z.strictObject({
        category,
        status: z.enum(["complete", "missing", "included_elsewhere"]),
        includedIn: category.nullable(),
        evidence: z.string().min(1).max(1000),
      }),
    )
    .length(economicsCategories.length),
  cashCollectedMinor: money.nullable(),
  founderLaborHours: z.number().nonnegative().max(10000).nullable(),
});
export function calculatePilotEconomics(raw: unknown) {
  const input = economicsInputSchema.parse(raw);
  if (input.currency === "XXX" || Date.parse(input.periodStart) >= Date.parse(input.periodEnd))
    throw new Error("A known currency and valid reporting period are required.");
  if (
    new Set(input.rows.map((r) => r.id)).size !== input.rows.length ||
    new Set(input.coverage.map((c) => c.category)).size !== economicsCategories.length
  )
    throw new Error("Duplicate economic rows or category coverage.");
  const amounts = Object.fromEntries(economicsCategories.map((c) => [c, 0])) as Record<
    (typeof economicsCategories)[number],
    number
  >;
  if (!Number.isSafeInteger(input.rows.reduce((total, row) => total + row.amountMinor, 0)))
    throw new Error("Economic amounts exceed safe minor-unit arithmetic.");
  for (const row of input.rows) {
    if (
      row.currency !== input.currency ||
      row.periodStart !== input.periodStart ||
      row.periodEnd !== input.periodEnd
    )
      throw new Error(
        "Reconcile currency and revenue recognition period before calculating. Annual cash is not monthly recognized revenue.",
      );
    if (input.coverage.find((c) => c.category === row.category)?.status === "included_elsewhere")
      throw new Error("A cost cannot be included elsewhere and subtracted again.");
    amounts[row.category] += row.amountMinor;
  }
  for (const coverage of input.coverage) {
    if (coverage.status === "included_elsewhere") {
      if (
        ![
          "paid_delivery",
          "free_delivery",
          "acquisition",
          "research",
          "reasoning",
          "image_generation",
          "rendering",
          "hosting",
          "storage",
          "tooling_licensing",
          "other_operating",
        ].includes(coverage.category) ||
        !coverage.includedIn ||
        coverage.includedIn === coverage.category ||
        input.coverage.find((c) => c.category === coverage.includedIn)?.status !== "complete"
      )
        throw new Error("Included costs need one complete, distinct cost category and evidence.");
      if (["recognized_gross_revenue", "tax_collected", "refunds"].includes(coverage.includedIn))
        throw new Error("Costs cannot be included in revenue or tax/refunds.");
    } else if (coverage.includedIn) throw new Error("Unexpected overlapping cost allocation.");
  }
  const missing = input.coverage.filter((c) => c.status === "missing").map((c) => c.category);
  const complete = (categories: readonly string[]) => !missing.some((c) => categories.includes(c));
  const netRevenue = amounts.recognized_gross_revenue - amounts.tax_collected - amounts.refunds;
  const contribution = netRevenue - amounts.payment_fees - amounts.paid_delivery;
  const contributionAllocationUnknown = input.coverage.some(
    (c) =>
      c.status === "included_elsewhere" &&
      ((c.category === "paid_delivery" && c.includedIn !== "payment_fees") ||
        (c.category !== "paid_delivery" &&
          ["payment_fees", "paid_delivery"].includes(c.includedIn ?? ""))),
  );
  const operating = contribution - economicsCategories.slice(5).reduce((n, c) => n + amounts[c], 0);
  return {
    sourceHash: sha256Canonical(input),
    currency: input.currency,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    netRevenueMinor: complete(economicsCategories.slice(0, 3)) ? netRevenue : null,
    contributionMinor:
      complete(economicsCategories.slice(0, 5)) && !contributionAllocationUnknown
        ? contribution
        : null,
    contributionAllocationUnknown,
    cashOperatingResultMinor: missing.length ? null : operating,
    knownSubtotalMinor: operating,
    missing,
    label: missing.length
      ? "Incomplete operating-cost baseline"
      : "Cash operating result before founder labor",
    cashCollectedMinor: input.cashCollectedMinor,
    founderLaborHours: input.founderLaborHours,
    boundary:
      "Recognized revenue, cash collection and contribution are distinct. Founder labor is reported separately. No incremental causal return is inferred.",
  };
}
