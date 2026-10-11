import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  calculatePilotEconomics,
  economicsCategories,
  type economicsInputSchema,
} from "@/lib/pilot/economics";
import { importPilotEvents, summarizePilotCohort } from "@/lib/pilot/measurement";
import { assignedPilot, pilotWorkPlan } from "@/lib/pilot/work";
import type { z } from "zod";
import { scope } from "./fixtures";
function baseline(): z.infer<typeof economicsInputSchema> {
  const periodStart = "2026-09-01T00:00:00.000Z",
    periodEnd = "2026-10-01T00:00:00.000Z";
  return {
    ...scope,
    currency: "EUR",
    periodStart,
    periodEnd,
    revenueTreatment: "recognized_gross_including_tax_before_refunds",
    cashCollectedMinor: 120000,
    founderLaborHours: 20,
    rows: [
      {
        id: "sale-period",
        source: "synthetic fixture",
        sourceVersion: "1",
        category: "recognized_gross_revenue",
        amountMinor: 10000,
        currency: "EUR",
        periodStart,
        periodEnd,
      },
      ...(
        [
          ["tax_collected", 1000],
          ["refunds", 500],
          ["payment_fees", 300],
          ["paid_delivery", 1200],
          ["free_delivery", 600],
          ["hosting", 400],
        ] as const
      ).map(([category, amountMinor]) => ({
        id: category,
        source: "synthetic fixture",
        sourceVersion: "1",
        category,
        amountMinor,
        currency: "EUR",
        periodStart,
        periodEnd,
      })),
    ],
    coverage: economicsCategories.map((category) => ({
      category,
      status: "complete",
      includedIn: null,
      evidence: "Synthetic complete-category fixture including explicit zeros",
    })),
  };
}
describe("profitability boundaries", () => {
  it("keeps contribution, complete operating result and collected cash distinct", () => {
    const result = calculatePilotEconomics(baseline());
    expect(result.netRevenueMinor).toBe(8500);
    expect(result.contributionMinor).toBe(7000);
    expect(result.cashOperatingResultMinor).toBe(6000);
    expect(result.cashCollectedMinor).toBe(120000);
    expect(result.founderLaborHours).toBe(20);
  });
  it("withholds an operating result for missing costs and contribution for missing delivery cost", () => {
    const data = baseline();
    data.coverage.find((c) => c.category === "hosting")!.status = "missing";
    expect(calculatePilotEconomics(data).cashOperatingResultMinor).toBeNull();
    expect(calculatePilotEconomics(data).contributionMinor).toBe(7000);
    data.coverage.find((c) => c.category === "paid_delivery")!.status = "missing";
    expect(calculatePilotEconomics(data).contributionMinor).toBeNull();
  });
  it("rejects duplicate charges, already-net revenue, mixed currencies and annual cash as monthly revenue", () => {
    let data = baseline();
    data.rows.push(data.rows[0]);
    expect(() => calculatePilotEconomics(data)).toThrow(/Duplicate/);
    data = baseline();
    data.rows[0].currency = "USD";
    expect(() => calculatePilotEconomics(data)).toThrow(/currency/);
    data = baseline();
    data.rows[0].periodEnd = "2027-09-01T00:00:00.000Z";
    expect(() => calculatePilotEconomics(data)).toThrow(/Annual cash/);
    expect(() =>
      calculatePilotEconomics({ ...baseline(), revenueTreatment: "net_already_refunded" }),
    ).toThrow();
  });
  it("prevents double-counting free servicing included elsewhere", () => {
    const data = baseline(),
      row = data.coverage.find((c) => c.category === "free_delivery")!;
    row.status = "included_elsewhere";
    row.includedIn = "paid_delivery";
    expect(() => calculatePilotEconomics(data)).toThrow(/subtracted again/);
    data.rows = data.rows.filter((r) => r.category !== "free_delivery");
    expect(calculatePilotEconomics(data).cashOperatingResultMinor).toBe(6600);
  });
  it("never makes a pilot profile visible to an unassigned business", () => {
    vi.stubEnv(
      "BUSINESS_PILOT_ASSIGNMENTS",
      JSON.stringify({ [scope.businessId]: "nexas-work-profitability-v1" }),
    );
    expect(assignedPilot(scope.businessId)?.businessName).toBe("Nexas Work");
    expect(assignedPilot(crypto.randomUUID())).toBeNull();
    const plan = pilotWorkPlan("nexas-work-profitability-v1");
    expect(plan.assets).toEqual([]);
    expect(plan.scope.currency).toBe("XXX");
    expect(plan.budget.lifetimeMinor).toBe(0);
    vi.unstubAllEnvs();
  });
});
const event = (
  id: string,
  kind: "signup" | "paid_access_granted" | "repeat_use",
  occurredAt: string,
) => ({
  id,
  event: kind,
  occurredAt,
  receivedAt: occurredAt,
  subjectKey: "a".repeat(64),
  cohort: "synthetic-B2",
  plan: null,
  workId: null,
  creativeVariantId: null,
  creativeVersion: null,
  attribution: "unknown",
  sourceVersion: "fixture.v1",
});
describe("read-only outcome import and cohorts", () => {
  it("imports through existing Measurement contracts with stable scoped identities and no causal claim", () => {
    const row = event("event-1", "paid_access_granted", "2026-09-01T10:00:00.000Z");
    const result = importPilotEvents(
      [row, row],
      { ...scope, sourceIdentity: "consented-export" },
      "2026-09-14T10:00:00.000Z",
    );
    expect(result).toHaveLength(1);
    expect(result[0].metadata.causalEffect).toBe("not_estimated");
    const other = importPilotEvents(
      [row],
      { ...scope, businessId: crypto.randomUUID(), sourceIdentity: "consented-export" },
      "2026-09-14T10:00:00.000Z",
    );
    expect(other[0].recordId).not.toBe(result[0].recordId);
    expect(other[0].identifiers).not.toEqual(result[0].identifiers);
    expect(() =>
      importPilotEvents(
        [{ ...row, studentName: "Forbidden" }],
        { ...scope, sourceIdentity: "consented-export" },
        "2026-09-14T10:00:00.000Z",
      ),
    ).toThrow();
  });
  it("allows payment before seven-day return and excludes immature cohorts", () => {
    const rows = [
      event("signup", "signup", "2026-09-01T10:00:00.000Z"),
      event("paid", "paid_access_granted", "2026-09-01T11:00:00.000Z"),
      event("return", "repeat_use", "2026-09-08T15:00:00.000Z"),
    ];
    const result = summarizePilotCohort(rows, "2026-09-14T10:00:00.000Z");
    expect(result.counts.paid_access_granted).toBe(1);
    expect(result.day7.rate).toBe(1);
    expect(result.unknownAttributionPaidAccess).toBe(1);
    expect(summarizePilotCohort(rows, "2026-09-07T10:00:00.000Z").day7.rate).toBeNull();
  });
});
