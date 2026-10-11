import {
  strategyCommandSchema,
  strategySchema,
  fields,
  type Cycle,
  type Priority,
  type ProposalInput,
  type Reference,
  type Strategy,
  type StrategyActor,
  type StrategyCommand,
} from "./contracts";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { applyResearch } from "@/lib/research/model";
import { blankResearch, newResearch } from "@/lib/research/contracts";

export function emptyStrategy(tenantId: string, businessId: string): Strategy {
  return { schemaVersion: 1, tenantId, businessId, revision: 0, cycles: [] };
}
export function newPriority(
  input: ProposalInput,
  id: string,
  version: number,
  sourceKey = "",
): Priority {
  return {
    ...input,
    id,
    sourceKey,
    rank: null,
    orderReason: "",
    state: "Needs evidence",
    reason: "",
    reconsider: "",
    reviewRequired: false,
    strategyVersion: version,
    evidenceVersions: {},
    prerequisitesResolved: !input.prerequisites,
    investigationId: "",
    commitment: null,
  };
}
export function approvedChoice(cycle: Cycle, section: string) {
  return cycle.choices.find((choice) => choice.id === section);
}
export function strategySentence(cycle: Cycle) {
  const customer = approvedChoice(cycle, "customer")?.values.Audience;
  const offer = approvedChoice(cycle, "offer")?.values["Primary promise"];
  const growth = approvedChoice(cycle, "growth")?.values.Approach;
  const goal = approvedChoice(cycle, "goal")?.values.Outcome;
  return (
    [
      customer && `Serve ${customer.charAt(0).toLowerCase() + customer.slice(1)}`,
      offer && `with ${offer.charAt(0).toLowerCase() + offer.slice(1)}`,
      growth && `through ${growth.charAt(0).toLowerCase() + growth.slice(1)}`,
      goal && `to ${goal.charAt(0).toLowerCase() + goal.slice(1)}`,
    ]
      .filter(Boolean)
      .join(", ") || "Choose a goal, audience, offer and growth approach to define your strategy."
  );
}
export function executionState(priority: Priority, execution: ExecutionRecord[]) {
  const record = execution.find((item) => item.id === priority.commitment?.executionId);
  if (priority.commitment?.executionId && !record) return "Unavailable";
  if (!record) return priority.commitment?.implementation ?? "Not started";
  if (["running", "scheduled"].includes(record.state)) return "In progress";
  if (["blocked", "failed", "changes_requested", "stopped", "cancelled"].includes(record.state))
    return "Blocked";
  if (
    ["awaiting_outcomes", "ready_for_result_review", "completed", "inconclusive"].includes(
      record.state,
    )
  )
    return "Completed";
  return "Not started";
}
export function blockers(cycle: Cycle, priority: Priority, execution: ExecutionRecord[]) {
  return [
    ...(executionState(priority, execution) === "Unavailable"
      ? ["Linked execution status is unavailable. Reload or inspect Create & test."]
      : []),
    ...(priority.prerequisites && !priority.prerequisitesResolved ? [priority.prerequisites] : []),
    ...priority.dependencies.flatMap((id) => {
      const dependency = cycle.priorities.find((item) => item.id === id);
      return !dependency || executionState(dependency, execution) !== "Completed"
        ? [dependency?.title ?? "Unavailable dependency"]
        : [];
    }),
    ...(priority.reviewRequired ? ["Decision needs review"] : []),
  ];
}
export function commitmentStatus(cycle: Cycle, priority: Priority, execution: ExecutionRecord[]) {
  const status = executionState(priority, execution);
  if (status === "Completed" || !blockers(cycle, priority, execution).length) return status;
  return status === "Not started" && priority.commitment?.horizon !== "Now" ? "Waiting" : "Blocked";
}
export function summary(
  cycle: Cycle,
  execution: ExecutionRecord[],
  references: Reference[],
  actorId: string,
) {
  const commitments = cycle.priorities.filter((p) => p.state === "Approved" && p.commitment);
  const now = commitments.filter(
    (p) => p.commitment!.horizon === "Now" && executionState(p, execution) !== "Completed",
  );
  const attention = cycle.priorities
    .filter(
      (p) => p.reviewRequired || p.state === "Ready to decide" || p.state === "Needs evidence",
    )
    .sort(
      (a, b) =>
        cycle.priorities.filter((p) => p.dependencies.includes(b.id)).length -
        cycle.priorities.filter((p) => p.dependencies.includes(a.id)).length,
    );
  return {
    goal: approvedChoice(cycle, "goal"),
    main: cycle.stages.find((s) => s.id === cycle.mainStageId),
    commitments,
    now,
    attention,
    inProgress: now.filter(
      (p) =>
        executionState(p, execution) === "In progress" && !blockers(cycle, p, execution).length,
    ).length,
    blocked: now.filter(
      (p) => executionState(p, execution) === "Blocked" || blockers(cycle, p, execution).length,
    ).length,
    checkpoints: commitments
      .filter((p) => p.commitment!.checkpoint && p.commitment!.checkpointDate)
      .sort((a, b) => a.commitment!.checkpointDate.localeCompare(b.commitment!.checkpointDate)),
    changes: cycle.events.filter(
      (e) => !cycle.reviewedAt[actorId] || e.at > cycle.reviewedAt[actorId],
    ),
    counts: Object.fromEntries(
      ["All", "Ready to decide", "Needs evidence", "Deferred", "Approved", "Rejected"].map(
        (status) => [
          status,
          status === "All"
            ? cycle.priorities.length
            : cycle.priorities.filter((p) => p.state === status).length,
        ],
      ),
    ),
    gaps: references.filter((r) => r.kind === "gap"),
  };
}
export function staleDecisions(cycle: Cycle, references: Reference[]) {
  return cycle.priorities
    .filter(
      (p) =>
        p.state === "Approved" &&
        p.evidenceIds.some((id) => {
          const ref = references.find((r) => r.id === id);
          return !ref || p.evidenceVersions[id] !== ref.version;
        }),
    )
    .map((p) => p.id);
}
export function applyStrategyCommand(
  previous: Strategy,
  cycleId: string,
  raw: StrategyCommand,
  actor: StrategyActor,
  references: Reference[],
  execution: ExecutionRecord[],
  at: string,
  operationId: string,
  linkedExecutionId = "",
): Strategy {
  const command = strategyCommandSchema.parse(raw);
  if (previous.tenantId !== actor.tenantId || previous.businessId !== actor.businessId)
    throw new Error("Workspace scope mismatch.");
  if (actor.role === "viewer")
    throw new Error("Read-only access. An editor or owner must save this change.");
  if (
    ["apply", "decide", "review_outcome"].includes(command.type) &&
    !["owner", "admin"].includes(actor.role)
  )
    throw new Error("An owner or admin must review this decision.");
  const state = structuredClone(previous);
  let cycle = state.cycles.find((c) => c.id === cycleId);
  let target = "";
  let detail = "";
  let evidenceIds: string[] = [];
  const validateRefs = (ids: string[]) => {
    if (ids.some((id) => !references.some((r) => r.id === id)))
      throw new Error("A linked context record is unavailable. Reload and review the evidence.");
  };
  if (
    command.type === "cycle" ||
    (command.type === "research" && !cycle && !cycleId && state.cycles.length === 0)
  ) {
    cycle = {
      id: operationId,
      title: command.type === "cycle" ? command.title : "Current planning cycle",
      capacity: command.type === "cycle" ? command.capacity : null,
      nextReview: command.type === "cycle" ? command.nextReview : "",
      strategyVersion: 0,
      choices: [],
      drafts: [],
      stages: [],
      mainStageId: "",
      priorities: [],
      investigations: {},
      events: [],
      reviewedAt: {},
    };
    state.cycles.push(cycle);
    detail = `Created planning cycle: ${cycle.title}`;
  }
  if (!cycle) throw new Error("Choose an existing planning cycle.");
  for (const id of staleDecisions(cycle, references))
    cycle.priorities.find((p) => p.id === id)!.reviewRequired = true;
  if (command.type === "research") {
    const result = applyResearch(cycle, command.command, actor, references, at, operationId);
    if (!result) return previous;
    ({ target, detail, evidenceIds } = result);
  } else if (command.type === "settings") {
    const allocated = summary(cycle, execution, references, actor.id).now.length;
    if (command.capacity !== null && command.capacity < allocated)
      throw new Error(`Move work out of Now before reducing capacity below ${allocated}.`);
    Object.assign(cycle, {
      title: command.title,
      capacity: command.capacity,
      nextReview: command.nextReview,
    });
    detail = "Updated cycle settings";
  } else if (command.type === "draft") {
    validateRefs(command.evidenceIds);
    if (Object.keys(command.values).some((key) => !fields[command.section].includes(key)))
      throw new Error("Unknown strategy field.");
    if (!command.values[fields[command.section][0]]?.trim())
      throw new Error("Set the main choice before saving this revision.");
    const current = approvedChoice(cycle, command.section);
    cycle.drafts = cycle.drafts.filter((d) => d.id !== command.section);
    cycle.drafts.push({
      id: command.section,
      draftId: operationId,
      basedOn: current?.version ?? 0,
      version: (current?.version ?? 0) + 1,
      values: command.values,
      rationale: command.rationale,
      alternatives: command.alternatives,
      evidenceIds: command.evidenceIds,
      approvedAt: null,
      approvedBy: null,
    });
    target = `choice:${command.section}`;
    detail = `Saved a draft revision of ${command.section}`;
    evidenceIds = command.evidenceIds;
  } else if (command.type === "apply") {
    const draft = cycle.drafts.find(
      (d) => d.id === command.section && d.draftId === command.draftId,
    );
    if (!draft || draft.basedOn !== (approvedChoice(cycle, command.section)?.version ?? 0))
      throw new Error("This revision has changed. Review the latest draft.");
    validateRefs(draft.evidenceIds);
    const choice = {
      id: draft.id,
      version: draft.version,
      values: draft.values,
      rationale: draft.rationale,
      alternatives: draft.alternatives,
      evidenceIds: draft.evidenceIds,
      approvedAt: draft.approvedAt,
      approvedBy: draft.approvedBy,
    };
    cycle.choices = [
      ...cycle.choices.filter((c) => c.id !== command.section),
      { ...choice, approvedAt: at, approvedBy: actor.id },
    ];
    cycle.drafts = cycle.drafts.filter((d) => d.id !== command.section);
    cycle.strategyVersion++;
    cycle.priorities
      .filter((p) => p.state === "Approved")
      .forEach((p) => {
        p.reviewRequired = true;
      });
    target = `choice:${command.section}`;
    detail = `Approved ${command.section} version ${choice.version}. Existing commitments require review.`;
    evidenceIds = choice.evidenceIds;
  } else if (command.type === "discard") {
    cycle.drafts = cycle.drafts.filter((d) => d.id !== command.section);
    target = `choice:${command.section}`;
    detail = "Discarded proposed revision; approved choice unchanged";
  } else if (command.type === "stage") {
    validateRefs([
      ...command.stage.evidenceIds,
      ...command.stage.causes.flatMap((c) => c.evidenceIds),
      ...command.stage.causes.flatMap((c) => c.opposingIds ?? []),
    ]);
    if (
      command.stage.value &&
      (!command.stage.definition ||
        !command.stage.window ||
        !command.stage.measuredAt ||
        !command.stage.evidenceIds.length)
    )
      throw new Error("A measurement needs a definition, window, date and source record.");
    if (command.stage.assessment === "Supported" && !command.stage.evidenceIds.length)
      throw new Error("A supported diagnosis needs linked evidence.");
    cycle.stages = [...cycle.stages.filter((s) => s.id !== command.stage.id), command.stage];
    if (command.main) cycle.mainStageId = command.stage.id;
    cycle.priorities
      .filter((p) => p.stageId === command.stage.id && p.state === "Approved")
      .forEach((p) => {
        p.reviewRequired = true;
      });
    target = `stage:${command.stage.id}`;
    detail = "Updated observation and diagnosis";
    evidenceIds = command.stage.evidenceIds;
  } else if (command.type === "propose") {
    validateRefs(command.proposal.evidenceIds);
    if (command.proposal.stageId && !cycle.stages.some((s) => s.id === command.proposal.stageId))
      throw new Error("Diagnosis is unavailable.");
    if (command.proposal.dependencies.some((id) => !cycle!.priorities.some((p) => p.id === id)))
      throw new Error("Dependency is outside this cycle.");
    if (command.sourceKey && cycle.priorities.some((p) => p.sourceKey === command.sourceKey))
      return previous;
    cycle.priorities.push(
      newPriority(command.proposal, operationId, cycle.strategyVersion, command.sourceKey),
    );
    target = `priority:${operationId}`;
    detail = `Proposed ${command.proposal.title}`;
    evidenceIds = command.proposal.evidenceIds;
  } else if (command.type === "investigate") {
    const found = cycle.priorities.find((p) => p.id === command.target);
    if (
      !found &&
      !cycle.stages.some(
        (s) => s.id === command.target || s.causes.some((c) => c.id === command.target),
      )
    )
      throw new Error("Investigation target is unavailable.");
    if (cycle.investigations[command.target]) return previous;
    if (!linkedExecutionId) throw new Error("Research storage is unavailable.");
    cycle.investigations[command.target] = linkedExecutionId;
    const input = blankResearch("question");
    Object.assign(input, {
      title: command.question,
      why: found?.why || "Investigate the selected bottleneck",
      origin: found ? "Priority" : "Bottleneck",
      evidenceIds: found?.evidenceIds ?? [],
      nextAction: "Gather evidence and record findings",
    });
    const question = newResearch(input, `investigation:${linkedExecutionId}`, actor.id, at);
    question.executionId = linkedExecutionId;
    (cycle.research ??= []).push(question);
    if (found) {
      found.investigationId = linkedExecutionId;
      if (found.state !== "Approved") found.state = "Needs evidence";
    }
    target = found ? `priority:${found.id}` : `stage:${command.target}`;
    detail = `Requested evidence: ${command.question}`;
  } else if (command.type === "review") {
    cycle.reviewedAt[actor.id] = at;
    detail = "Recorded your review point";
  } else if ("id" in command) {
    const p = cycle.priorities.find((p) => p.id === command.id);
    if (!p) throw new Error("Priority is unavailable in this cycle.");
    target = `priority:${p.id}`;
    evidenceIds = p.evidenceIds;
    if (command.type === "decide") {
      if (p.commitment && command.decision !== "Approved")
        throw new Error(
          "This is an approved commitment. Change its planning horizon in Roadmap; its approval history is retained.",
        );
      if (command.decision === "Deferred" && !command.reconsider.trim())
        throw new Error("Add a review date or an observable reconsideration condition.");
      if (command.decision === "Approved") {
        if (!approvedChoice(cycle, "goal"))
          throw new Error("Approve a goal in Direction before committing work.");
        validateRefs(p.evidenceIds);
        p.commitment ??= {
          horizon: "Next",
          owner: "",
          condition: "Awaiting allocation",
          executionId: "",
          implementation: "Not started",
          outcomeReview: "Not due",
          outcome: "",
          checkpoint: "",
          checkpointDate: "",
          checkpointDecision: "",
        };
        p.strategyVersion = cycle.strategyVersion;
        p.reviewRequired = false;
        p.evidenceVersions = Object.fromEntries(
          p.evidenceIds.map((id) => [id, references.find((r) => r.id === id)!.version]),
        );
      }
      p.state = command.decision;
      p.reason = command.reason;
      p.reconsider = command.reconsider;
      detail = `${command.decision}: ${command.reason}`;
    } else if (command.type === "resolve") {
      p.prerequisitesResolved = true;
      detail = `Prerequisites resolved: ${command.reason}`;
    } else {
      const commitment = p.commitment;
      if (p.state !== "Approved" || !commitment)
        throw new Error("Approve this proposal before planning execution.");
      target = `initiative:${p.id}`;
      if (command.type === "move") {
        if (command.horizon === "Now") {
          const blocked = blockers(cycle, p, execution);
          if (blocked.length) throw new Error(`Resolve before allocating: ${blocked.join("; ")}`);
          if (cycle.capacity === null)
            throw new Error("Set cycle capacity before allocating work to Now.");
          const others = summary(cycle, execution, references, actor.id).now.filter(
            (item) => item.id !== p.id,
          );
          if (others.length >= cycle.capacity)
            throw new Error(
              "Capacity is full. Move another commitment to Next or revise capacity first.",
            );
        }
        if (command.horizon === "Later" && !command.condition.trim())
          throw new Error("Later needs a reconsideration condition.");
        commitment.horizon = command.horizon;
        commitment.condition = command.condition;
        detail = `Moved to ${command.horizon}: ${command.reason}`;
      } else if (command.type === "details") {
        if (
          (command.checkpointDate || command.checkpoint) &&
          (!command.checkpoint || !command.checkpointDate || !command.checkpointDecision)
        )
          throw new Error("A checkpoint needs a date, review question and decision it enables.");
        Object.assign(commitment, {
          owner: command.owner,
          checkpoint: command.checkpoint,
          checkpointDate: command.checkpointDate,
          checkpointDecision: command.checkpointDecision,
        });
        detail = "Updated owner and decision checkpoint";
      } else if (command.type === "prepare") {
        if (commitment.executionId) return previous;
        if (p.reviewRequired)
          throw new Error("Review the changed decision before preparing execution.");
        if (!linkedExecutionId) throw new Error("Execution storage is unavailable.");
        commitment.executionId = linkedExecutionId;
        detail = "Created a linked execution draft. Execution approval remains separate.";
      } else if (command.type === "complete") {
        if (commitment.executionId)
          throw new Error("Record completion in the linked Create & test record.");
        if (blockers(cycle, p, execution).length)
          throw new Error("Resolve dependencies before recording completion.");
        commitment.implementation = "Completed";
        commitment.outcomeReview = "Pending";
        detail = `Implementation completed: ${command.reason}. Outcome review is still pending.`;
      } else if (command.type === "review_outcome") {
        if (executionState(p, execution) !== "Completed")
          throw new Error("Implementation is not completed.");
        validateRefs(command.evidenceIds);
        if (!command.evidenceIds.length)
          throw new Error("Link the result evidence before recording an outcome review.");
        commitment.outcomeReview = "Reviewed";
        commitment.outcome = command.finding;
        evidenceIds = command.evidenceIds;
        detail = `Outcome reviewed: ${command.finding}`;
        const resultInput = blankResearch("finding");
        Object.assign(resultInput, {
          title: `Outcome: ${p.title}`,
          summary: command.finding,
          origin: "Result",
          source: p.commitment?.executionId
            ? "Linked execution outcome review"
            : "Operator outcome review",
          observedAt: at,
          evidenceIds: command.evidenceIds,
        });
        const learning = newResearch(resultInput, operationId, actor.id, at);
        Object.assign(learning, {
          status: "Validated",
          validatedAt: at,
          validatedBy: actor.id,
          reviewReason: command.finding,
        });
        (cycle.research ??= []).push(learning);
        if (command.reviewLinked) {
          cycle.priorities
            .filter(
              (other) =>
                other.id !== p.id &&
                other.state === "Approved" &&
                (other.dependencies.includes(p.id) ||
                  other.evidenceIds.some((id) => command.evidenceIds.includes(id))),
            )
            .forEach((other) => {
              other.reviewRequired = true;
            });
          detail += ". Requested review of related priorities.";
        }
      }
    }
  } else if (command.type === "import")
    throw new Error("Import must be resolved by the saved reasoning service.");
  state.revision++;
  cycle.events.push({
    id: operationId,
    at,
    actor: actor.id,
    action: command.type,
    target,
    detail: detail || "Planning cycle created",
    strategyVersion: cycle.strategyVersion,
    evidenceIds,
  });
  return strategySchema.parse(state);
}
