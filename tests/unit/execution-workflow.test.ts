import { describe, expect, it } from "vitest";
import { demoActor, demoRecords } from "@/lib/execution/demo";
import {
  currentVersion,
  resultInputSchema,
  type Command,
  type ExecutionRecord,
} from "@/lib/execution/contracts";
import { applyCommand, blockers, reviewTarget } from "@/lib/execution/workflow";

let sequence = 0;
const at = "2026-09-07T14:00:00.000Z";
function send(record: ExecutionRecord, command: Command) {
  return applyCommand(record, command, demoActor, record.id, `test:${++sequence}`, at);
}
function approved(record = demoRecords()[0]) {
  record = send(record, {
    type: "edit",
    plan: {
      ...currentVersion(record).plan,
      prerequisitesResolved: true,
      evidenceState: "current",
      measurementHealth: "fit_for_completion_check",
    },
  });
  for (const type of ["study", "execution"] as const) {
    record = send(record, { type: "request_review", reviewType: type });
    record = send(record, {
      type: "review",
      reviewType: type,
      decision: "approved",
      notes: "Reviewed exact scope",
      conditions: "",
    });
  }
  return record;
}
function outcome() {
  let record = send(approved(), { type: "start" });
  record = send(record, {
    type: "provider_update",
    outcome: "confirmed",
    note: "Synthetic five-surface check",
  });
  record = send(record, { type: "finish" });
  return record;
}
function result(record = outcome()) {
  return send(record, {
    type: "result",
    result: {
      deliveredVersion: currentVersion(record).number,
      actualAt: at,
      actualChannel: "Website",
      actualAccount: "Synthetic",
      deviations: "None in the simulation",
      failures: "",
      interruptions: "",
      primaryOutcome: "Five selected surfaces matched €80",
      secondaryOutcomes: "No customer outcomes collected",
      baseline: "Older €72 source retained",
      period: "One synthetic verification session",
      sample: "Five surfaces",
      delayedOutcomes: "Not measured",
      attributionLimitations: "No causal conclusion",
      dataQuality: "completion_only",
      evidence: "Synthetic checklist",
      actualSpendMinor: 0,
      productionCostMinor: null,
      conclusion: "operationally_completed",
      interpretation: "Operational consistency only",
      nextAction: "gather_more_evidence",
    },
  });
}
describe("Execution workflow", () => {
  it("keeps operational, research, campaign and experiment work distinct", () => {
    expect(demoRecords().map((r) => r.workType)).toEqual([
      "operational_verification",
      "research_study",
      "campaign",
      "experiment",
    ]);
    expect(currentVersion(demoRecords()[0]).plan.hypothesis).toBe("");
  });
  it("creates a new version and preserves the approved snapshot", () => {
    const before = approved();
    const frozen = JSON.stringify(before);
    const after = send(before, {
      type: "edit",
      plan: { ...currentVersion(before).plan, title: "Revised scope" },
    });
    expect(JSON.stringify(before)).toBe(frozen);
    expect(after.versions).toHaveLength(before.versions.length + 1);
    expect(after.state).toBe("draft");
    expect(() => send(after, { type: "start" })).toThrow();
  });
  it("rejects invalid transitions and unrequested review decisions", () => {
    const record = demoRecords()[0];
    expect(() => send(record, { type: "finish" })).toThrow();
    expect(() =>
      send(record, {
        type: "review",
        reviewType: "execution",
        decision: "approved",
        notes: "skip",
        conditions: "",
      }),
    ).toThrow();
  });
  it("does not equate study review with execution approval", () => {
    let record = demoRecords()[0];
    record = send(record, { type: "request_review", reviewType: "study" });
    record = send(record, {
      type: "review",
      reviewType: "study",
      decision: "approved",
      notes: "Study only",
      conditions: "",
    });
    expect(() => send(record, { type: "start" })).toThrow();
  });
  it("preserves pending, acknowledged and unknown outcomes without retrying", () => {
    let record = send(approved(), { type: "start" });
    expect(record.state).not.toBe("running");
    record = send(record, { type: "provider_update", outcome: "acknowledged", note: "Received" });
    expect(record.attempts[0].confirmation).toBe("provider_acknowledged");
    record = send(record, { type: "provider_update", outcome: "unknown", note: "Timeout" });
    expect(record.attempts[0].confirmation).toBe("unknown");
    expect(record.state).toBe("blocked");
    expect(() => send(record, { type: "start" })).toThrow();
    expect(() => send(record, { type: "finish" })).toThrow();
  });
  it("records stop requests without claiming a confirmed pause", () => {
    let record = send(approved(), { type: "start" });
    record = send(record, {
      type: "provider_update",
      outcome: "confirmed",
      note: "Synthetic execution",
    });
    record = send(record, { type: "stop", reason: "Operator stop" });
    expect(record.attempts[0].stop).toBe("pending_dispatch");
    expect(record.state).not.toBe("stopped");
    expect(() => send(record, { type: "finish" })).toThrow();
    record = send(record, { type: "provider_update", outcome: "unknown", note: "Unknown pause" });
    expect(record.attempts[0].stop).toBe("unknown");
    record = send(record, {
      type: "provider_update",
      outcome: "confirmed",
      note: "Synthetic readback confirms pause",
    });
    expect(record.state).toBe("stopped");
  });
  it("allows inconclusive results and never automatically promotes learning", () => {
    let record = result();
    const changed = { ...record.results[0], conclusion: "inconclusive" as const };
    const input = resultInputSchema.strip().parse(changed);
    record = send(record, { type: "result", result: input });
    record = send(record, { type: "request_review", reviewType: "result" });
    record = send(record, {
      type: "review",
      reviewType: "result",
      decision: "approved",
      notes: "Evidence insufficient",
      conditions: "",
    });
    expect(record.state).toBe("inconclusive");
    expect(record.learnings).toEqual([]);
    record = send(record, {
      type: "learning",
      learning: {
        statement: "Consistency does not prove comprehension",
        evidence: "Checklist only",
        counterevidence: "No customer observations",
        conditions: "This offer and five surfaces",
        applicabilityLimits: "One fictional business; no causal or global claim",
        replication: "replication_needed",
      },
    });
    expect(record.learnings[0]).toMatchObject({
      recordId: record.id,
      resultId: record.results.at(-1)!.id,
      evidenceState: "observation_candidate",
      promotionState: "candidate",
      evidenceIds: ["pricing-current", "pricing-website"],
    });
  });
  it("rejects causal conclusions from an operational check", () => {
    const record = result();
    expect(() =>
      send(outcome(), {
        type: "result",
        result: { ...stripResult(record), conclusion: "supported" },
      }),
    ).toThrow();
  });
  it("cannot record real spend in a no-spend simulation", () => {
    expect(() =>
      send(outcome(), {
        type: "result",
        result: { ...stripResult(result()), actualSpendMinor: 30 },
      }),
    ).toThrow();
  });
  it.each(["tenantId", "businessId"] as const)("enforces %s isolation", (key) => {
    const record = demoRecords()[0];
    expect(() =>
      applyCommand(
        record,
        { type: "cancel", reason: "test" },
        { ...demoActor, [key]: "other" },
        record.id,
        "scope",
        at,
      ),
    ).toThrow(/scope/);
  });
  it("denies viewer changes and editor approval", () => {
    const record = send(demoRecords()[0], { type: "request_review", reviewType: "study" });
    expect(() =>
      applyCommand(
        record,
        { type: "cancel", reason: "test" },
        { ...demoActor, role: "viewer" },
        record.id,
        "viewer",
        at,
      ),
    ).toThrow();
    expect(() =>
      applyCommand(
        record,
        {
          type: "review",
          reviewType: "study",
          decision: "approved",
          notes: "test",
          conditions: "",
        },
        { ...demoActor, role: "editor" },
        record.id,
        "editor",
        at,
      ),
    ).toThrow();
  });
  it("blocks stale and conflicting evidence before running", () => {
    for (const evidenceState of ["stale", "conflicting"] as const) {
      let record = approved();
      record = send(record, {
        type: "edit",
        plan: { ...currentVersion(record).plan, evidenceState },
      });
      expect(() => send(record, { type: "start" })).toThrow();
    }
  });
  it("keeps reporting scopes distinct and traceable in every event", () => {
    const record = result();
    expect(currentVersion(record).plan.scope.dataset).toBe("Fieldwork execution scenario");
    expect(currentVersion(record).plan.scope.period).toContain("independent");
    for (const event of record.events)
      expect(event).toMatchObject({
        recordId: record.id,
        evidenceIds: ["pricing-current", "pricing-website"],
      });
    expect(record.events.at(-1)?.resultId).toBe(record.results[0].id);
  });
});
function stripResult(record: ExecutionRecord) {
  const input = resultInputSchema.strip().parse(record.results.at(-1)!);
  return input;
}

// These checks exercise guardrails at the command boundary, independently of disabled UI controls.
describe("execution review and evidence boundaries", () => {
  it("keeps work-type methodology constraints on edits", () => {
    const record = demoRecords()[0];
    expect(() =>
      send(record, {
        type: "edit",
        plan: { ...currentVersion(record).plan, methodology: "controlled" },
      }),
    ).toThrow(/completion criteria/);
  });
  it("blocks unmet review conditions even after distinct approvals", () => {
    let record = send(demoRecords()[0], { type: "request_review", reviewType: "study" });
    record = send(record, {
      type: "review",
      reviewType: "study",
      decision: "approved",
      notes: "Bounded approval",
      conditions: "Resolve the five exact surfaces first",
    });
    expect(blockers(record).join(" ")).toMatch(/Incorporate review conditions/);
  });
  it("requires separate budget authority and respects its cap", () => {
    let record = approved();
    record = send(record, {
      type: "edit",
      plan: {
        ...currentVersion(record).plan,
        budget: {
          ...currentVersion(record).plan.budget,
          lifetimeMinor: 3000,
          authorityCapMinor: 2000,
        },
      },
    });
    expect(blockers(record).join(" ")).toMatch(/Separate budget review/);
    expect(blockers(record).join(" ")).toMatch(/exceeds or lacks an authority cap/);
    record = send(record, { type: "request_review", reviewType: "budget" });
    record = send(record, {
      type: "review",
      reviewType: "budget",
      decision: "approved",
      notes: "Budget only",
      conditions: "",
    });
    expect(() => send(record, { type: "start" })).toThrow();
    expect(record.attempts).toHaveLength(0);
  });
  it("does not accept a controlled-evidence label as proof of causality", () => {
    const record = outcome();
    expect(() =>
      send(record, {
        type: "result",
        result: {
          ...stripResult(result()),
          dataQuality: "reviewed_controlled",
          conclusion: "supported",
        },
      }),
    ).toThrow(/authoritative outcome-analysis/);
  });
  it("allows stopped-before-interpretation while keeping delivery unknown", () => {
    let record = send(approved(), { type: "start" });
    record = send(record, {
      type: "provider_update",
      outcome: "unknown",
      note: "Unknown delivery",
    });
    record = send(record, { type: "stop", reason: "Stop uncertain action" });
    record = send(record, {
      type: "provider_update",
      outcome: "confirmed",
      note: "Synthetic pause readback",
    });
    record = send(record, {
      type: "result",
      result: { ...stripResult(result()), conclusion: "stopped_before_interpretation" },
    });
    expect(record.results[0].confirmation).toBe("unknown");
  });
  it("requires known started work before a failure can be recorded", () => {
    expect(() =>
      send(send(approved(), { type: "start" }), { type: "fail", reason: "No reply" }),
    ).toThrow(/Reconcile unknown/);
    let record = send(approved(), { type: "start" });
    record = send(record, {
      type: "provider_update",
      outcome: "confirmed",
      note: "Synthetic delivery",
    });
    record = send(record, { type: "fail", reason: "Completion check failed" });
    expect(record.state).toBe("failed");
    expect(record.events.at(-1)?.detail).toContain("Completion check failed");
  });
  it("cannot use a superseded result review to approve a correction", () => {
    let record = result();
    record = send(record, { type: "request_review", reviewType: "result" });
    const originalReview = record.reviews.at(-1)!;
    record = send(record, {
      type: "result",
      result: { ...stripResult(record), interpretation: "Corrected limits" },
    });
    expect(originalReview.targetId).not.toBe(reviewTarget(record, "result"));
    expect(() =>
      send(record, {
        type: "review",
        reviewType: "result",
        decision: "approved",
        notes: "Old review",
        conditions: "",
      }),
    ).toThrow(/Request review/);
  });
});
