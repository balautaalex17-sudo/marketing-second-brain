import type { BusinessOverviewVM, EvidenceReference } from "./contracts";

export const DEMO_BASE = "/demo/fieldwork";
export const demoEvidence: EvidenceReference[] = [
  {
    id: "pricing-current",
    title: "Current desk kit price",
    kind: "Confirmed fact",
    excerpt:
      "The Fieldwork desk kit sells for €80 including VAT. The current offer includes a desk mat, reusable planning pad and cable organiser.",
    source: "Synthetic founder brief · 31 August 2026",
    recordedAt: "2026-08-31T12:00:00Z",
    limitation:
      "Fictional evidence for interface testing. Confirmed within this synthetic scenario only.",
  },
  {
    id: "pricing-website",
    title: "An older page lists €72",
    kind: "Source",
    excerpt:
      "The complete Fieldwork desk kit. Set up a calmer workspace for €72. Delivery calculated at checkout.",
    source: "Synthetic website excerpt · /desk-kit · version 1",
    recordedAt: "2026-08-20T10:00:00Z",
    limitation:
      "This older page conflicts with the founder-confirmed €80 price. Reviewing this candidate does not automatically promote a fact.",
  },
  {
    id: "august-orders",
    title: "August order and refund reconciliation",
    kind: "Measurement",
    excerpt:
      "120 orders × €80 = €9,600 gross revenue. Four full refunds × €80 = €320. Revenue after refunds is €9,280. Fulfillment costs are not supplied; this is not profit.",
    source: "Synthetic manual import · fieldwork-august.csv",
    recordedAt: "2026-09-01T08:30:00Z",
    limitation:
      "1–31 August 2026 · EUR · Europe/Bucharest. Revenue after refunds definition v1. No tax or cost normalization is implied.",
  },
  {
    id: "audience",
    title: "Who the desk kit is for",
    kind: "Confirmed fact",
    excerpt:
      "Fieldwork sells reusable desk kits to independent professionals working from home. The core use case is setting up a small, focused workspace.",
    source: "Synthetic founder brief · version 2",
    recordedAt: "2026-08-31T12:00:00Z",
  },
  {
    id: "costs",
    title: "Fulfillment cost coverage",
    kind: "Unknown",
    excerpt:
      "No packaging, shipping, returns-handling or product-cost records were included in the August import.",
    source: "Synthetic import quality review",
    recordedAt: "2026-09-01T08:35:00Z",
    limitation:
      "Blocks contribution-profit and acquisition-budget decisions. Missing cost is not zero cost.",
  },
];

export function demoOverview(scenario = "missing-costs"): BusinessOverviewVM {
  const empty = scenario === "empty";
  return {
    business: {
      id: "fieldwork",
      name: "Fieldwork",
      description: "Reusable desk kits for focused work.",
      industry: "Physical products",
    },
    role: "owner",
    generatedAt: "2026-09-05T09:00:00Z",
    integration: "SIMULATION_ONLY",
    synthetic: true,
    brief: empty
      ? "This business needs a brief. Start with the product, the people it serves, and the offer you want to test."
      : "Fieldwork makes reusable desk kits for independent professionals. Orders are recorded, but conflicting prices and missing fulfillment costs limit the next growth decision.",
    nextAction: {
      label: empty ? "Build business brief" : "Review pricing",
      href: `${DEMO_BASE}/brief?candidate=pricing-website`,
      reason: empty
        ? "Tell the system what your business does"
        : "Confirm which price customers should see",
    },
    facts: empty ? 0 : 6,
    assumptions: empty ? 0 : 2,
    unknowns: empty ? 3 : 3,
    reconciliation: empty
      ? undefined
      : {
          gross: 9600,
          refunds: 320,
          net: 9280,
          orders: 120,
          refundedOrders: 4,
          currency: "EUR",
          period: "1–31 Aug 2026",
          evidenceId: "august-orders",
        },
    reviewItems: empty
      ? []
      : [
          {
            id: "price",
            title: "The website and business brief show different prices",
            detail:
              "The website lists €72. Your confirmed offer is €80. This affects offer comparisons.",
            href: `${DEMO_BASE}/brief?candidate=pricing-website`,
            status: "Conflicting evidence",
            tone: "warning",
          },
          {
            id: "costs",
            title: "Profitability analysis needs fulfillment costs",
            detail:
              "August revenue is recorded. Shipping, packaging and product costs are still unknown.",
            href: `${DEMO_BASE}/measurement?scenario=missing-costs`,
            status: "Data needed",
            tone: "warning",
          },
          {
            id: "experiment",
            title: "Compare two ways to test the offer",
            detail:
              "An interview study and a pricing-clarity check are ready for synthetic review.",
            href: `${DEMO_BASE}/execution?view=experiments`,
            status: "Advisory example",
            tone: "info",
          },
        ],
    metrics: [
      {
        label: "Revenue after refunds",
        value: empty ? null : "€9,280",
        detail: empty
          ? "Import revenue and refund records."
          : "1–31 Aug 2026 · EUR · definition v1",
        evidenceId: empty ? undefined : "august-orders",
      },
      {
        label: "Orders",
        value: empty ? null : "120",
        detail: empty ? "No order records imported." : "Manual import · 1–31 Aug 2026",
        evidenceId: empty ? undefined : "august-orders",
      },
      {
        label: "Contribution profit",
        value: null,
        detail: "Fulfillment costs are missing.",
        evidenceId: empty ? undefined : "costs",
      },
    ],
    dataStatus:
      scenario === "stale" ? "Snapshot stale" : empty ? "Not imported" : "Costs incomplete",
    dataDetail:
      scenario === "stale"
        ? "The snapshot predates a source change. Review a new snapshot before making a decision."
        : "Revenue can be inspected. Profit and acquisition budgets cannot yet be assessed.",
    changes: empty
      ? []
      : [
          {
            id: "import",
            title: "August orders reconciled",
            detail: "1 Sep · 120 orders, 4 refunds · synthetic",
            href: `${DEMO_BASE}/measurement`,
          },
          {
            id: "conflict",
            title: "Pricing conflict identified",
            detail: "1 Sep · Website versus confirmed offer",
            href: `${DEMO_BASE}/brief?candidate=pricing-website`,
          },
        ],
    limitations: [
      "These records are fictional and isolated from your business.",
      "Revenue after refunds is not profit.",
      "Recommendations are hypotheses, not promised uplift.",
    ],
    evidence: empty ? [] : demoEvidence,
  };
}

export const demoActivityRows = [
  {
    title: "August orders reconciled",
    detail: "120 orders and four refunds reviewed. Fulfillment costs remain unknown.",
    status: "Confirmed",
    href: "/measurement",
    at: "1 September · 08:35 UTC",
  },
  {
    title: "Website ingestion failed",
    detail:
      "The synthetic source returned an unavailable response. Open Business to review retained evidence.",
    status: "Failed",
    href: "/brief",
    at: "1 September · 08:20 UTC",
  },
  {
    title: "Pricing conflict recorded",
    detail: "An older source lists €72; the founder brief confirms €80.",
    status: "Needs review",
    href: "/brief?candidate=pricing-website",
    at: "1 September · 08:15 UTC",
  },
  {
    title: "Provider stop outcome unknown",
    detail:
      "The example stop request has no provider confirmation. Do not assume the campaign is paused.",
    status: "Unknown",
    href: "/canary?scenario=unknown",
    at: "Synthetic scenario · no provider contacted",
  },
];
export const demoImportRows = [
  { id: "fw-aug-001", order: "2026-08-04", gross: "80", refund: "0", status: "accepted" },
  { id: "fw-aug-002", order: "2026-08-12", gross: "80", refund: "80", status: "duplicate" },
  { id: "fw-aug-003", order: "2026-08-22", gross: "80", refund: "0", status: "rejected" },
] as const;
