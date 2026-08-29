import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  buildCanonicalRoutePlan,
  hashCanonicalRoutePlan,
  loadProfessionalRoutes,
} from "@/lib/product-brain/professional-routing";
import { parseCanonicalProductContextPacket } from "@/lib/product-brain/canonical-context-packet";
import { assertRoutePlanMetadata } from "@/lib/product-brain/server-context-builder";

import { composeProductContextFromCanonicalRecords } from "@/lib/product-brain/v0.1.1/context-builder.mjs";

const tenant = "00000000-0000-4000-8000-000000000001";
const business = "00000000-0000-4000-8000-000000000002";
const at = "2026-08-25T00:00:00.000Z";

const evidence = (id: string) => ({
  evidence_item_id: id,
  tenant_id: null,
  business_id: null,
  evidence_status: "REVIEWED",
  qualified: true,
});

const professional = (id: string, text: string, extra: Record<string, unknown> = {}) => ({
  professional_record_id: id,
  tenant_id: null,
  business_id: null,
  scope: "GLOBAL",
  key: "pricing",
  text,
  problem_types: ["PRICING"],
  lane_ids: ["E"],
  route_ids: ["MC03-ROUTER-008"],
  evidence_item_ids: [`E-${id}`],
  qualification_status: "QUALIFIED",
  rights: { runtime_use: true, status: "APPROVED_RUNTIME_USE" },
  ...extra,
});

function context(overrides: Record<string, unknown> = {}, createdAt = at) {
  return composeProductContextFromCanonicalRecords({
    tenantId: tenant,
    businessId: business,
    task: "improve pricing conversion",
    query: "pricing conversion",
    problemType: "PRICING",
    createdAt,
    tokenBudget: 1800,
    routePlan: {
      route_plan_id: "PB-ROUTE-test",
      route_plan_version: "PRODUCT_BRAIN_ROUTE_PLAN_V1",
      route_plan_hash: "a".repeat(64),
      problem_types: ["PRICING"],
      route_ids: ["MC03-ROUTER-008"],
      roles: {},
      fallbacks: [],
      classification_errors: [],
    },
    records: {
      facts: [],
      hypotheses: [],
      directives: [],
      unknowns: [],
      decisions: [],
      conflicts: [],
      optional: [],
      evidenceItems: [evidence("E-P-1"), evidence("E-P-2")],
      professional: {
        records: [
          professional("P-1", "Test this price first"),
          professional("P-2", "Use a cohort"),
        ],
        rights: [],
        release: {
          release_id: "REL-1",
          status: "APPROVED",
          rights_allowed: true,
          contract_version: "0.3.1-candidate.1",
          contract_hash: "c".repeat(64),
        },
        qualifications: [
          {
            relationship_id: "Q-1",
            relationship: "QUALIFIES",
            source_record_id: "P-1",
            target_record_id: "P-2",
          },
        ],
      },
      ...overrides,
    },
  });
}

describe("Product Brain candidate 5 routing and identity", () => {
  it("classifies task and query together and preserves both problem signals", () => {
    const plan = buildCanonicalRoutePlan({
      task: "price packaging",
      query: "activation time to value",
      routes: loadProfessionalRoutes(),
    });
    expect(plan.problem_types).toEqual(["ACTIVATION", "PRICING"]);
    expect(plan.route_ids).toHaveLength(2);
    expect(plan.route_plan_hash).toBe(hashCanonicalRoutePlan(plan));
    expect(plan.route_plan_id).toContain(plan.route_plan_hash.slice(0, 16));
  });

  it("preserves non-lexical problem and route priority across the RPC contract", () => {
    const plan = buildCanonicalRoutePlan({
      task: "Set pricing",
      query: "Acquire new customers",
      structuredSignals: { problem_types: ["PRICING", "ACQUISITION"] },
      routes: loadProfessionalRoutes(),
    });
    expect(plan.problem_types).toEqual(["PRICING", "ACQUISITION"]);
    expect(plan.route_ids).toEqual(["MC03-ROUTER-008", "MC03-ROUTER-002"]);
    expect(() =>
      assertRoutePlanMetadata(
        {
          problem_types: [...plan.problem_types],
          route_ids: [...plan.route_ids],
          route_plan_hash: plan.route_plan_hash,
        },
        plan,
      ),
    ).not.toThrow();
  });

  it("emits stable, purpose-specific hashes and no persisted revision identifier", () => {
    const first = context();
    const second = context();
    expect(first.product_context_hash).toBe(second.product_context_hash);
    expect(first.product_memory_snapshot_hash).toBe(second.product_memory_snapshot_hash);
    expect(first.omission_audit_hash).toBe(second.omission_audit_hash);
    expect(first.professional_release_hash).toBe(second.professional_release_hash);
    expect(context({}, "2026-08-25T00:01:00.000Z").product_context_hash).toBe(
      first.product_context_hash,
    );
    expect(first).toMatchObject({
      product_context_contract_version: "0.1.1-candidate.5",
      professional_release_id: "REL-1",
      professional_contract_version: "0.3.1-candidate.1",
      professional_contract_hash: "c".repeat(64),
    });
    expect(JSON.stringify(first)).not.toContain("product_brain_revision_id");

    const changedFact = context({
      facts: [
        {
          business_fact_id: "F-1",
          tenant_id: tenant,
          business_id: business,
          key: "price",
          value: "$99",
        },
      ],
    });
    expect(changedFact.product_memory_snapshot_hash).not.toBe(first.product_memory_snapshot_hash);
    const changedRelease = context({
      professional: {
        records: [],
        rights: [],
        release: { release_id: "REL-2", status: "APPROVED", rights_allowed: true },
      },
    });
    expect(changedRelease.professional_release_hash).not.toBe(first.professional_release_hash);
  });

  it("returns eligible one-hop qualifications and withholds gated related claims", () => {
    const first = context();
    expect(first.professional_qualifications).toHaveLength(1);
    expect(first.professional_qualifications[0]).toMatchObject({
      relationship: "QUALIFIES",
      source_record_id: "P-1",
      target_record_id: "P-2",
    });
    expect(first.professional_qualifications[0].related_record).toBeTruthy();

    const blocked = context({
      professional: {
        records: [
          professional("P-1", "Test this price first"),
          professional("P-2", "Use a cohort", {
            rights: { runtime_use: false, status: "REVOKED" },
          }),
        ],
        rights: [],
        release: { release_id: "REL-1", status: "APPROVED", rights_allowed: true },
        qualifications: [
          {
            relationship_id: "Q-1",
            relationship: "QUALIFIES",
            source_record_id: "P-1",
            target_record_id: "P-2",
          },
        ],
      },
    });
    expect(blocked.professional_qualifications).toHaveLength(0);
    expect(blocked.professional_unresolved_relationships).toEqual(
      expect.arrayContaining([expect.objectContaining({ reason: "RELATED_RECORD_GATE_REJECTED" })]),
    );
    expect(JSON.stringify(blocked.professional_unresolved_relationships)).not.toContain(
      "Use a cohort",
    );
  });

  it("parses v2 route metadata and typed relationship partitions", () => {
    const packet = {
      tenant_id: tenant,
      business_id: business,
      problem_types: ["PRICING", "ACTIVATION"],
      route_ids: ["R-1", "R-2"],
      route_plan_hash: "b".repeat(64),
      facts: [],
      hypotheses: [],
      directives: [],
      unknowns: [],
      decisions: [],
      conflicts: [],
      optional: [],
      evidenceItems: [],
      retrieval: { mandatory_truncated: false },
      professional_qualifications: [
        { relationship: "QUALIFIES", source_record_id: "P-1", target_record_id: "P-2" },
      ],
      professional_conflicts: [
        { relationship: "CONTRADICTS", source_record_id: "P-1", target_record_id: "P-3" },
      ],
      professional_unresolved_relationships: [
        {
          relationship: "SUPERSEDES",
          source_record_id: "P-1",
          target_record_id: "P-4",
          reason: "RELATED_RECORD_GATE_REJECTED",
        },
      ],
      professional: {
        release: null,
        rights: [],
        records: [],
        route_filter: {
          mode: "CANONICAL_MULTI_PROBLEM_ROUTE_PLAN",
          problem_types: ["PRICING", "ACTIVATION"],
          route_ids: ["R-1", "R-2"],
          route_plan_hash: "b".repeat(64),
          route_compatible: true,
          omission_reason: null,
        },
      },
    };
    expect(parseCanonicalProductContextPacket(packet)).toEqual(packet);
  });
});
