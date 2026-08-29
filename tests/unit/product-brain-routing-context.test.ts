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

describe("Product Brain candidate 6 routing and identity", () => {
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
      product_context_contract_version: "0.1.1-candidate.6",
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
    expect(first.professional_qualifications[0]).not.toHaveProperty("related_record");
    expect(
      first.partitions.professional.find(
        (entry) => entry.relationship_id === first.professional_qualifications[0].relationship_id,
      )?.related_record,
    ).toBeTruthy();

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

  it("preserves stored direction when the selected endpoint is the target", () => {
    const packet = context({
      professional: {
        records: [professional("P-2", "Use a cohort")],
        rights: [
          { record_id: "P-1", runtime_use: true, status: "APPROVED_RUNTIME_USE" },
          { record_id: "P-2", runtime_use: true, status: "APPROVED_RUNTIME_USE" },
        ],
        release: { release_id: "REL-1", status: "APPROVED", rights_allowed: true },
        qualifications: [
          {
            relationship_id: "Q-TARGET",
            relationship: "QUALIFIES",
            stored_source_record_id: "P-1",
            stored_target_record_id: "P-2",
            selected_record_id: "P-2",
            related_record_id: "P-1",
            selected_endpoint: "TARGET",
            related_record: professional("P-1", "Test this price first"),
          },
        ],
      },
    });

    expect(packet.professional_qualifications).toEqual([
      expect.objectContaining({
        stored_source_record_id: "P-1",
        stored_target_record_id: "P-2",
        source_record_id: "P-1",
        target_record_id: "P-2",
        selected_record_id: "P-2",
        related_record_id: "P-1",
        selected_endpoint: "TARGET",
      }),
    ]);
    const relation = packet.partitions.professional.find(
      (entry) => entry.relationship_id === "Q-TARGET",
    );
    expect(relation?.related_record).toMatchObject({ record_id: "P-1" });
    expect(relation?.related_evidence).toEqual([
      expect.objectContaining({ evidence_item_id: "E-P-1" }),
    ]);
    expect(relation?.related_rights).toMatchObject({
      runtime_use: true,
      status: "APPROVED_RUNTIME_USE",
    });
    expect(JSON.stringify(packet).match(/Test this price first/g)).toHaveLength(1);
  });

  it.each([
    {
      selectedId: "P-NEW",
      relatedId: "P-OLD",
      selectedEndpoint: "SOURCE",
      records: [professional("P-NEW", "pricing newer method")],
      related: professional("P-OLD", "pricing older method"),
    },
    {
      selectedId: "P-OLD",
      relatedId: "P-NEW",
      selectedEndpoint: "TARGET",
      records: [professional("P-OLD", "pricing older method")],
      related: professional("P-NEW", "pricing newer method"),
    },
  ])(
    "keeps SUPERSEDES direction when the selected endpoint is $selectedEndpoint",
    ({ selectedId, relatedId, selectedEndpoint, records, related }) => {
      const packet = context({
        evidenceItems: [evidence("E-P-OLD"), evidence("E-P-NEW")],
        professional: {
          records,
          rights: [
            { record_id: "P-OLD", runtime_use: true, status: "APPROVED_RUNTIME_USE" },
            { record_id: "P-NEW", runtime_use: true, status: "APPROVED_RUNTIME_USE" },
          ],
          release: { release_id: "REL-1", status: "APPROVED", rights_allowed: true },
          qualifications: [
            {
              relationship_id: `S-${selectedEndpoint}`,
              relationship: "SUPERSEDES",
              stored_source_record_id: "P-NEW",
              stored_target_record_id: "P-OLD",
              selected_record_id: selectedId,
              related_record_id: relatedId,
              selected_endpoint: selectedEndpoint,
              related_record: related,
            },
          ],
        },
      });

      expect(packet.professional_qualifications).toEqual([
        expect.objectContaining({
          relationship: "SUPERSEDES",
          kind: "PROFESSIONAL_SUPERSESSION",
          stored_source_record_id: "P-NEW",
          stored_target_record_id: "P-OLD",
          selected_record_id: selectedId,
          related_record_id: relatedId,
          selected_endpoint: selectedEndpoint,
        }),
      ]);
    },
  );

  it("budgets large relationship sets once and keeps top-level references compact", () => {
    const related = Array.from({ length: 40 }, (_, index) =>
      professional(`P-R-${index}`, `pricing relationship detail marker-${index}`),
    );
    const packet = context({
      evidenceItems: [
        evidence("E-P-1"),
        ...related.map((row) => evidence(`E-${row.professional_record_id}`)),
      ],
      professional: {
        records: [professional("P-1", "pricing anchor"), ...related],
        rights: [],
        release: { release_id: "REL-1", status: "APPROVED", rights_allowed: true },
        qualifications: related.map((row, index) => ({
          relationship_id: `Q-HIGH-${index}`,
          relationship: "QUALIFIES",
          source_record_id: "P-1",
          target_record_id: row.professional_record_id,
        })),
      },
    });

    expect(packet.estimated_tokens).toBeLessThanOrEqual(packet.max_context_tokens);
    expect(packet.professional_qualifications.length).toBeLessThanOrEqual(32);
    expect(packet.professional_qualifications.every((entry) => !("related_record" in entry))).toBe(
      true,
    );
    const relationshipIds = new Set(
      packet.partitions.professional
        .filter((entry) => entry.relationship_id)
        .map((entry) => entry.relationship_id),
    );
    expect(
      packet.professional_qualifications.every((entry) =>
        relationshipIds.has(entry.relationship_id),
      ),
    ).toBe(true);
    for (const index of Array.from({ length: 40 }, (_, value) => value)) {
      expect(
        (JSON.stringify(packet).match(new RegExp(`marker-${index}(?!\\d)`, "g")) ?? []).length,
      ).toBeLessThanOrEqual(1);
    }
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
