import { describe, it, expect } from "vitest";
import { deliverySample } from "@/lib/delivery/sample";
import { currentVersion } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import {
  applyDeliveryCommand,
  assetApproval,
  costPerOutcome,
  deliveryReferences,
  enrichDeliveryContext,
  executionOrigin,
  liveRecords,
  outcomeRows,
  percentChange,
  placements,
  readiness,
  trackingHealth,
  validatePlanLinks,
} from "@/lib/delivery/model";
import { type DeliveryCommand, type InsightInput } from "@/lib/delivery/contracts";

function fixture() {
  const view = deliverySample();
  const actor = { ...view.actor, mode: "demo" as const };
  let counter = 0;
  const run = (command: DeliveryCommand, role = actor.role) => {
    view.state = applyDeliveryCommand(
      view.state,
      view.state.cycles[0].id,
      command,
      { ...actor, role },
      view.execution,
      view.references,
      "2026-09-29T12:00:00.000Z",
      `test-${++counter}`,
    );
    return view.state;
  };
  return { view, actor, run };
}
describe("connected delivery and review semantics", () => {
  it("preserves legacy roadmap origins through child work and enforces their dependencies", () => {
    const { view } = fixture();
    const cycle = view.state.cycles[0];
    const priority = cycle.priorities.find((p) => p.id === "p2")!;
    const parent = view.execution[0];
    const child = view.execution[1];
    for (const p of cycle.priorities) if (p.commitment) p.commitment.executionId = "";
    priority.commitment!.executionId = parent.id;
    delete currentVersion(parent).plan.marketing;
    currentVersion(child).plan.marketing!.parentWorkId = parent.id;
    currentVersion(child).plan.marketing!.initiativeId = "";
    expect(executionOrigin(view.state, view.execution, child.id)?.priority.id).toBe("p2");
    expect(readiness(child, view.execution, view.state)).toContain(
      "The initiative or its dependencies need review before starting.",
    );
    cycle.priorities.find((p) => p.id === "p1")!.commitment!.implementation = "Completed";
    priority.reviewRequired = false;
    expect(readiness(child, view.execution, view.state)).not.toContain(
      "The initiative or its dependencies need review before starting.",
    );
  });
  it("rejects a draft assigned to an unavailable planning cycle", () => {
    const { view } = fixture();
    const record = view.execution[0];
    const plan = structuredClone(currentVersion(record).plan);
    plan.marketing!.cycleId = "missing-cycle";
    expect(() => validatePlanLinks(plan, view.state, view.execution, record.id)).toThrow(
      /planning cycle/,
    );
  });
  it("uses the latest asset review instead of an older approval", () => {
    const { view } = fixture();
    const asset = view.execution.find(
      (r) => r.workType === "creative_production" && assetApproval(r) === "Approved",
    )!;
    const approved = asset.reviews.find((r) => r.type === "creative" && r.decision === "approved")!;
    asset.reviews.push({
      ...approved,
      id: "revoked",
      decision: "changes_requested",
      notes: "The claim needs a correction",
    });
    const campaign = view.execution.find((r) =>
      currentVersion(r).plan.marketing?.bindings.some((b) => b.recordId === asset.id),
    )!;
    expect(assetApproval(asset)).toBe("Changes requested");
    expect(() =>
      validatePlanLinks(currentVersion(campaign).plan, view.state, view.execution, campaign.id),
    ).toThrow(/approved/);
  });
  it("retains both claims and their previous versions when merging learnings", () => {
    const { view, run } = fixture();
    const original = view.state.delivery!.insights[0];
    const {
      claim,
      scope,
      topic,
      supportingIds,
      opposingIds,
      limitations,
      assessment,
      lifecycle,
      rationale,
      relatedIds,
    } = original;
    run({
      type: "insight",
      id: "",
      input: {
        claim: `${claim} again`,
        scope,
        topic,
        supportingIds,
        opposingIds,
        limitations,
        assessment,
        lifecycle,
        rationale,
        relatedIds,
        supersedes: "",
      },
    });
    const duplicate = view.state.delivery!.insights.at(-1)!;
    run({
      type: "merge",
      from: duplicate.id,
      into: original.id,
      reason: "These claims have the same scope and source",
    });
    const merged = view.state.delivery!.insights.find((i) => i.id === original.id)!;
    expect(merged.history.at(-1)?.snapshot.claim).toBe(original.claim);
    expect(merged.relatedIds).toContain(duplicate.id);
    const retained = view.state.delivery!.insights.find((i) => i.id === duplicate.id)!;
    expect(retained.lifecycle).toBe("Superseded");
    expect(retained.history.at(-1)?.snapshot.claim).toBe(duplicate.claim);
  });
  it("invalidates a proposal when evidence behind its learning changes, without duplicate references", () => {
    const { view, run } = fixture();
    view.references = deliveryReferences(view.state, view.execution, view.references, true);
    const current = view.state.delivery!.measurements[0];
    run({
      type: "measure",
      recordId: current.recordId,
      resultId: current.resultId,
      corrects: current.id,
      input: { ...current.value, observed: 34 },
    });
    expect(view.state.delivery!.proposals[0].reviewRequired).toBe(true);
    const refs = deliveryReferences(view.state, view.execution, view.references, true);
    expect(refs.filter((r) => r.id === current.resultId)).toHaveLength(1);
    expect(() =>
      run({
        type: "decide",
        id: "sample-proposal",
        decision: "Approved",
        reason: "Old review",
        reconsider: "",
      }),
    ).toThrow(/changed/);
  });
  it("supersedes a learning without deleting its claim or history", () => {
    const { view, run } = fixture();
    const original = view.state.delivery!.insights[0];
    const {
      claim,
      scope,
      topic,
      supportingIds,
      opposingIds,
      limitations,
      assessment,
      lifecycle,
      rationale,
      relatedIds,
    } = original;
    run({
      type: "insight",
      id: "",
      input: {
        claim: `${claim} under a narrower scope`,
        scope,
        topic,
        supportingIds,
        opposingIds,
        limitations,
        assessment,
        lifecycle,
        rationale,
        relatedIds,
        supersedes: original.id,
      },
    });
    const retained = view.state.delivery!.insights.find((i) => i.id === original.id)!;
    expect(retained.lifecycle).toBe("Superseded");
    expect(retained.history[0].snapshot.claim).toBe(claim);
    expect(view.state.delivery!.insights).toHaveLength(2);
  });
  it("calculates percentage points, relative changes, and defined cost per outcome", () => {
    expect(percentChange(44, 56).points).toBe(12);
    expect(percentChange(44, 56).relative).toBeCloseTo(27.2727);
    expect(costPerOutcome(52000, 420)).toBeCloseTo(1.238095);
    expect(costPerOutcome(52000, 0)).toBeNull();
    expect(percentChange(0, 10).relative).toBeNull();
  });
  it("derives Live from the same campaign and preserves pending versus observed status", () => {
    const { view, actor } = fixture();
    const campaign = view.execution.find((r) => r.workType === "campaign" && r.attempts.length)!;
    expect(liveRecords(view.execution).map((r) => r.id)).toContain(campaign.id);
    expect(liveRecords(view.execution).some((r) => r.results.length > 0)).toBe(false);
    const stopped = applyCommand(
      campaign,
      { type: "stop", reason: "Stop test" },
      actor,
      campaign.id,
      "stop",
      "2026-09-29T12:00:00Z",
    );
    expect(stopped.state).toBe("running");
    expect(stopped.attempts[0].stop).toBe("pending_dispatch");
    const confirmed = applyCommand(
      stopped,
      { type: "provider_update", outcome: "confirmed", note: "Fixture receipt" },
      actor,
      campaign.id,
      "receipt",
      "2026-09-29T12:01:00Z",
    );
    expect(liveRecords([confirmed])).toHaveLength(0);
  });
  it("keeps placements and approvals bound to the reviewed asset version", () => {
    const { view, actor } = fixture();
    const original = view.execution.find(
      (r) => r.workType === "creative_production" && assetApproval(r) === "Approved",
    )!;
    const p = structuredClone(currentVersion(original).plan);
    p.assets[0].copy = "Revised wording";
    const revised = applyCommand(
      original,
      { type: "edit", plan: p },
      actor,
      original.id,
      "revise",
      "2026-09-29T12:00:00Z",
    );
    expect(assetApproval(revised)).toBe("Unreviewed");
    expect(assetApproval(revised, 1)).toBe("Approved");
    expect(placements(view.execution, original.id)[0].binding.version).toBe(1);
    expect(revised.versions[0].plan.assets[0].copy).not.toBe(p.assets[0].copy);
    const campaign = structuredClone(
      currentVersion(view.execution.find((r) => r.workType === "campaign" && r.attempts.length)!)
        .plan,
    );
    campaign.marketing!.bindings[0].version = 2;
    expect(() =>
      validatePlanLinks(
        campaign,
        view.state,
        [...view.execution.filter((r) => r.id !== original.id), revised],
        "other",
      ),
    ).toThrow(/approved/);
  });
  it("shows stale tracking honestly and acknowledgment leaves an incident unresolved", () => {
    const { view, run } = fixture();
    const incident = view.state.delivery!.incidents[0];
    expect(
      trackingHealth(view.state.delivery!, incident.recordId, "2026-09-29T12:00:00Z").label,
    ).toBe("Stale");
    expect(trackingHealth(view.state.delivery!, "missing", "2026-09-29T12:00:00Z").label).toBe(
      "Unknown",
    );
    run({ type: "acknowledge", id: incident.id, owner: "Reviewer" });
    expect(view.state.delivery!.incidents[0].state).toBe("Acknowledged");
    expect(view.state.delivery!.incidents[0].resolvedAt).toBe("");
    expect(() => run({ type: "resolve_incident", id: incident.id, evidence: "" })).toThrow();
    run({
      type: "resolve_incident",
      id: incident.id,
      evidence: "Verified against the event export",
    });
    expect(view.state.delivery!.incidents[0].state).toBe("Resolved");
  });
  it("separates reviewed, invalid, and inconclusive states and preserves corrected snapshots", () => {
    const { view, run } = fixture();
    const row = outcomeRows(view.execution, view.state.delivery!)[0];
    view.state.cycles[0].priorities[0].commitment!.executionId = row.record.id;
    run({
      type: "assess",
      recordId: row.record.id,
      resultId: row.id,
      input: {
        reviewState: "Reviewed",
        validity: "Invalid",
        interpretation: "Inconclusive",
        notes: "Event loss prevents interpretation",
        limitationsChecked: true,
        questionChecked: true,
        guardrailsChecked: true,
      },
    });
    expect(outcomeRows(view.execution, view.state.delivery!)[0]).toMatchObject({
      reviewState: "Reviewed",
      validity: "Invalid",
    });
    expect(view.state.cycles[0].priorities[0].commitment!.outcomeReview).toBe("Reviewed");
    const old = structuredClone(view.state.delivery!.measurements[0]);
    run({
      type: "measure",
      recordId: row.record.id,
      resultId: row.id,
      input: { ...old.value, observed: 35, extractedAt: "2026-09-29T10:00:00Z" },
      corrects: old.id,
    });
    expect(view.state.delivery!.measurements[0]).toEqual(old);
    expect(view.state.delivery!.measurements).toHaveLength(2);
    expect(outcomeRows(view.execution, view.state.delivery!)[0].reviewState).toBe("Unreviewed");
    expect(view.state.delivery!.assessments[0].reviewState).toBe("Reviewed");
    expect(view.state.cycles[0].priorities[0].commitment!.outcomeReview).toBe("Pending");
  });
  it("does not complete review without all evidence checks or approve as an editor", () => {
    const { view, run } = fixture();
    const row = outcomeRows(view.execution, view.state.delivery!)[0];
    const input = {
      reviewState: "Reviewed" as const,
      validity: "Usable" as const,
      interpretation: "Inconclusive" as const,
      notes: "Checked",
      limitationsChecked: true,
      questionChecked: true,
      guardrailsChecked: false,
    };
    expect(() => run({ type: "assess", recordId: row.record.id, resultId: row.id, input })).toThrow(
      /guardrails/,
    );
    expect(() =>
      run(
        {
          type: "assess",
          recordId: row.record.id,
          resultId: row.id,
          input: { ...input, guardrailsChecked: true },
        },
        "editor",
      ),
    ).toThrow(/owner or admin/);
    expect(() =>
      run(
        {
          type: "decide",
          id: "sample-proposal",
          decision: "Approved",
          reason: "Checked",
          reconsider: "",
        },
        "editor",
      ),
    ).toThrow(/owner or admin/);
  });
  it("applies a research consequence once, preserving the audit trail and existing commitments", () => {
    const { view, run } = fixture();
    const before = structuredClone(view.state.cycles[0].priorities);
    run({
      type: "decide",
      id: "sample-proposal",
      decision: "Approved",
      reason: "Investigate uncertainty",
      reconsider: "",
    });
    expect(view.state.delivery!.proposals[0].application).toBe("Not applied");
    run({ type: "apply", id: "sample-proposal" });
    const revision = view.state.revision;
    const research = view.state.cycles[0].research!.find(
      (r) => r.id === "consequence:sample-proposal",
    )!;
    expect(research.origin).toBe("Result");
    expect(research.evidenceIds).toContain("sample-learning");
    expect(view.state.cycles[0].priorities).toEqual(before);
    run({ type: "apply", id: "sample-proposal" });
    expect(view.state.revision).toBe(revision);
    expect(view.state.cycles[0].research!.filter((r) => r.id === research.id)).toHaveLength(1);
  });
  it("rejects stale evidence and deferral without a condition", () => {
    const { view, run } = fixture();
    expect(() =>
      run({
        type: "decide",
        id: "sample-proposal",
        decision: "Deferred",
        reason: "Later",
        reconsider: "",
      }),
    ).toThrow(/condition/);
    run({
      type: "decide",
      id: "sample-proposal",
      decision: "Approved",
      reason: "Checked",
      reconsider: "",
    });
    const insight = view.state.delivery!.insights[0];
    const {
      claim,
      scope,
      topic,
      supportingIds,
      opposingIds,
      limitations,
      assessment,
      lifecycle,
      rationale,
      relatedIds,
      supersedes,
    } = insight;
    run({
      type: "insight",
      id: insight.id,
      input: {
        claim,
        scope,
        topic,
        supportingIds,
        opposingIds,
        limitations,
        assessment,
        lifecycle,
        rationale: `${rationale} New limitation`,
        relatedIds,
        supersedes,
      },
    });
    run({ type: "apply", id: "sample-proposal" });
    expect(view.state.delivery!.proposals[0].application).toBe("Conflict");
    expect(view.state.cycles[0].research!.some((r) => r.id === "consequence:sample-proposal")).toBe(
      false,
    );
  });
  it("rejects stale target revisions without changing Direction", () => {
    const { view, run } = fixture();
    run({
      type: "propose",
      input: {
        title: "Reconsider goal",
        kind: "Strategic revision",
        sourceIds: ["sample-learning"],
        targetId: "goal",
        proposed: "Clarify metric ownership",
        reason: "Source changed",
        uncertainty: "Scope remains local",
        owner: "Operator",
      },
    });
    const id = view.state.delivery!.proposals.at(-1)!.id;
    run({ type: "decide", id, decision: "Approved", reason: "Draft only", reconsider: "" });
    view.state.cycles[0].choices[0].version++;
    const before = structuredClone(view.state.cycles[0].choices);
    run({ type: "apply", id });
    expect(view.state.delivery!.proposals.at(-1)!.application).toBe("Conflict");
    expect(view.state.cycles[0].choices).toEqual(before);
  });
  it("promotes only scoped reviewed learnings through an approved decision and exposes linked knowledge", () => {
    const { view, run } = fixture();
    const input: InsightInput = {
      claim: "The sample suggests clear guidance merits follow-up",
      scope: "Local illustrative landing cohort only",
      topic: "Activation",
      supportingIds: [view.execution.find((r) => r.results.length)!.results[0].id],
      opposingIds: [],
      limitations: "Before/after; no causal attribution",
      assessment: "Supported",
      lifecycle: "Reviewed",
      rationale: "Supports an investigation, not causal improvement",
      relatedIds: [],
      supersedes: "",
    };
    run({ type: "insight", id: "sample-learning", input });
    run({
      type: "propose",
      input: {
        title: "Capture local interpretation",
        kind: "Knowledge revision",
        sourceIds: ["sample-learning"],
        targetId: "",
        proposed: input.claim,
        reason: "Retain scoped evidence",
        uncertainty: input.limitations,
        owner: "Reviewer",
      },
    });
    const p = view.state.delivery!.proposals.at(-1)!;
    run({
      type: "decide",
      id: p.id,
      decision: "Approved",
      reason: "Scope and limitations verified",
      reconsider: "",
    });
    run({ type: "apply", id: p.id });
    const k = view.state.delivery!.knowledge[0];
    expect(k.scope).toBe(input.scope);
    expect(k.sourceIds).toContain("sample-learning");
    expect(view.state.delivery!.insights[0].id).toBe("sample-learning");
    expect(
      enrichDeliveryContext(view.context, view.state).records.some(
        (r) => r.id === `delivery:${k.id}`,
      ),
    ).toBe(true);
  });
  it("rejects out-of-workspace evidence and viewer writes", () => {
    const { view, actor } = fixture();
    const incident = {
      type: "incident" as const,
      recordId: view.execution[0].id,
      title: "Issue",
      owner: "Operator",
    };
    expect(() =>
      applyDeliveryCommand(
        view.state,
        view.state.cycles[0].id,
        incident,
        { ...actor, businessId: "another" },
        view.execution,
        view.references,
        "2026-09-29T12:00:00Z",
        "scope",
      ),
    ).toThrow(/access/);
    expect(() =>
      applyDeliveryCommand(
        view.state,
        view.state.cycles[0].id,
        incident,
        { ...actor, role: "viewer" },
        view.execution,
        view.references,
        "2026-09-29T12:00:00Z",
        "scope",
      ),
    ).toThrow(/read-only/);
  });
  it("does not combine incompatible attribution totals", () => {
    const { view } = fixture();
    const refs = deliveryReferences(view.state, view.execution, view.references, true);
    expect(
      refs.filter(
        (r) =>
          r.kind === "result" && view.execution.some((e) => e.results.some((o) => o.id === r.id)),
      ),
    ).toHaveLength(view.execution.flatMap((r) => r.results).length);
    expect(
      outcomeRows(view.execution, view.state.delivery!)[0].measurement!.value.attribution,
    ).toBe("Deduplicated business outcomes");
  });
});
