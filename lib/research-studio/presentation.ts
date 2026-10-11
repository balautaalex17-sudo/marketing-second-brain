import {
  applyProposal,
  coverage,
  type ChatProposal,
  type Investigation,
  type ResearchBranch,
  type SourceReference,
} from "./model";

export type Requirement = {
  id: "questions" | "methodology" | "sources" | "validation";
  label: string;
  detail: string;
  status: "Ready" | "Warning" | "Blocked";
};

export function branchReadiness(item: Investigation, branch: ResearchBranch) {
  const sources = item.plan.sources.filter((s) => branch.sourceIds.includes(s.id));
  const assigned = sources.filter((s) => s.stage !== "Planned");
  const coveredTypes = branch.requiredTypes.filter((type) =>
    assigned.some((source) => source.type.trim().toLowerCase() === type.trim().toLowerCase()),
  );
  const missingTypes = branch.requiredTypes.filter((type) => !coveredTypes.includes(type));
  const unavailable = assigned.filter((s) => /Permission required|Restricted/i.test(s.access));
  const questions = [branch.question, ...branch.questions.map((q) => q.text)];
  const defined = questions.filter((q) => q.trim()).length;
  const validation = [branch.corroboration, branch.contradictions, branch.quality];
  const validationCount = validation.filter((v) => v.trim()).length;
  const requirements: Requirement[] = [
    {
      id: "questions",
      label: "Research questions",
      detail: `${defined} of ${questions.length} questions defined`,
      status: defined === questions.length ? "Ready" : "Warning",
    },
    {
      id: "methodology",
      label: "Methodology",
      detail:
        branch.approach && branch.methods.length
          ? `${branch.approach} · ${branch.methods.length} ${branch.methods.length === 1 ? "method" : "methods"}`
          : "Add an approach and research methods",
      status: branch.approach.trim() && branch.methods.length ? "Ready" : "Warning",
    },
    {
      id: "sources",
      label: "Source requirements",
      detail: unavailable.length
        ? `${unavailable.length} assigned sources need access`
        : !assigned.length
          ? "No sources assigned"
          : !branch.requiredTypes.length
            ? "Specify required source types"
            : `${coveredTypes.length} of ${branch.requiredTypes.length} required types assigned`,
      status: unavailable.length
        ? "Blocked"
        : assigned.length && branch.requiredTypes.length && !missingTypes.length
          ? "Ready"
          : "Warning",
    },
    {
      id: "validation",
      label: "Validation rules",
      detail: `${validationCount} of 3 rules defined`,
      status: validationCount === 3 ? "Ready" : "Warning",
    },
  ];
  const missing = requirements.filter((r) => r.status !== "Ready");
  const blocked = branch.status === "Blocked" || requirements.some((r) => r.status === "Blocked");
  return {
    requirements,
    missing,
    sources,
    assigned,
    coveredTypes,
    missingTypes,
    unavailable,
    defined,
    questionCount: questions.length,
    lifecycle: coverage(item, branch),
    status: blocked ? "Blocked" : missing.length ? "Missing input" : "Configured",
    label: blocked
      ? unavailable.length
        ? "Access blocked"
        : "Branch blocked"
      : missing.length
        ? `${missing.length} ${missing.length === 1 ? "requirement" : "requirements"} missing`
        : "Plan configured",
  };
}

export function sourceAddress(source: SourceReference): string {
  if (!source.url) return source.kind === "Document" ? "Attached document" : source.kind;
  try {
    return new URL(source.url).hostname;
  } catch {
    return "Source URL needs review";
  }
}

export type ProposalChange = NonNullable<ChatProposal["changes"]>[number];

// Preview uses the actual application rule, including inherited child settings.
// A retained base snapshot lets resolved/stale proposals remain inspectable.
export function proposalChanges(
  item: Investigation,
  proposal: ChatProposal,
): ProposalChange[] | null {
  if (
    proposal.changes &&
    (proposal.status !== "Pending" || proposal.baseRevision !== item.revision)
  )
    return proposal.changes;
  const base =
    item.revision === proposal.baseRevision
      ? item
      : item.history.find((r) => r.number === proposal.baseRevision)?.snapshot;
  if (!base) return null;
  const before: Investigation = {
    ...structuredClone(item),
    ...structuredClone(base),
    revision: proposal.baseRevision,
    history: [],
    future: [],
  };
  const after = applyProposal(before, { ...proposal, status: "Pending" });
  const changes: ProposalChange[] = [];
  for (const branch of after.plan.branches) {
    const previous = before.plan.branches.find((b) => b.id === branch.id);
    if (!previous) {
      changes.push({
        title: branch.title,
        kind: "added",
        fields: [
          { label: "Primary question", before: null, after: branch.question },
          {
            label: "Methodology (inherited)",
            before: null,
            after: [branch.approach, ...branch.methods].filter(Boolean).join(" · "),
          },
          { label: "Corroboration", before: null, after: branch.corroboration },
        ],
      });
      continue;
    }
    const fields: ProposalChange["fields"] = [];
    if (previous.corroboration !== branch.corroboration)
      fields.push({
        label: "Corroboration",
        before: previous.corroboration,
        after: branch.corroboration,
      });
    for (const question of branch.questions)
      if (!previous.questions.some((q) => q.id === question.id))
        fields.push({ label: "Research question", before: null, after: question.text });
    if (fields.length) changes.push({ title: branch.title, kind: "changed", fields });
  }
  return changes;
}
