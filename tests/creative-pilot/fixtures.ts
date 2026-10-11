import { randomUUID } from "node:crypto";
import { blankPlan } from "@/lib/execution/demo";
import { applyCommand } from "@/lib/execution/workflow";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import type { Actor } from "@/lib/execution/contracts";
import type { CreativeInput } from "@/lib/creative/contracts";
import type { LoadedCreativeJob } from "@/lib/creative/worker";
export const scope = {
  tenantId: "e2000000-0000-4000-8000-000000000001",
  businessId: "e3000000-0000-4000-8000-000000000001",
};
export const actor: Actor = {
  ...scope,
  id: "e1000000-0000-4000-8000-000000000001",
  role: "owner",
  mode: "authenticated",
};
export function creativeInput(): CreativeInput {
  return {
    brief: {
      customer: "Synthetic adult writer",
      problem: "Understanding a proposed offer",
      promise: "Private illustration of the workflow",
      proof: null,
      hook: "Inspect before you publish",
      callToAction: "Review the proposed offer",
      destination: null,
      outcomeMetric: "Offer comprehension, unmeasured",
      intendedUse: "private_draft",
      claimEvidenceIds: [],
      promptVersion: "synthetic-fixture.v1",
      modelVersion: null,
    },
    sources: [],
    spec: {
      engine: "svg",
      title: "Synthetic private creative fixture",
      width: 1080,
      height: 1350,
      background: "#FDFCF8",
      elements: [
        { tag: "rect", id: "line", x: 80, y: 100, width: 920, height: 5, rx: 0, fill: "#5D7052" },
        {
          tag: "text",
          id: "label",
          x: 80,
          y: 180,
          fontSize: 26,
          fill: "#5D7052",
          text: "SYNTHETIC FIXTURE / PRIVATE DRAFT",
        },
        {
          tag: "text",
          id: "title",
          x: 80,
          y: 380,
          fontSize: 54,
          fill: "#18271D",
          text: "Inspect before you publish",
        },
        {
          tag: "text",
          id: "body",
          x: 80,
          y: 480,
          fontSize: 34,
          fill: "#18271D",
          text: "Readability, claims and source rights.",
        },
        {
          tag: "text",
          id: "romanian",
          x: 80,
          y: 560,
          fontSize: 34,
          fill: "#18271D",
          text: "Știință, învățare și exerciții.",
        },
        {
          tag: "text",
          id: "cta",
          x: 80,
          y: 1130,
          fontSize: 32,
          fill: "#5D7052",
          text: "Review the proposed offer",
        },
      ],
    },
  };
}
export function creativeJob(input = creativeInput()): LoadedCreativeJob {
  const id = randomUUID(),
    at = new Date().toISOString();
  const work = applyCommand(
    null,
    {
      type: "create",
      workType: "creative_production",
      plan: {
        ...blankPlan("authenticated"),
        assets: [
          {
            id: "variant-a",
            name: "Private creative fixture",
            hook: "Inspect before publishing",
            angle: "comprehension",
            claim: "",
            offer: "Unverified",
            format: "image",
            cta: "Review",
            audience: "Fixture",
            channel: "Private",
            concept: "Synthetic pipeline fixture",
            copy: "Private draft",
            assetUrl: "",
            destinationVersion: "",
            rights: "review_required",
            creative: { input, receipt: null },
          },
        ],
      },
    },
    actor,
    id,
    id,
    at,
  );
  return {
    id: randomUUID(),
    tenant_id: scope.tenantId,
    business_id: scope.businessId,
    actor_id: actor.id,
    record_id: work.id,
    asset_id: "variant-a",
    content_version: 1,
    input_hash: sha256Canonical(input),
    input,
    policy: null,
    settings: null,
    status: "queued",
    lease_id: null,
    lease_until: null,
    held_microusd: 0,
    cost_microusd: null,
    receipt: null,
    note: "",
    work,
    role: "owner",
  };
}
