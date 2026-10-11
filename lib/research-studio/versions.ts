import {
  revisionSchema,
  snapshot,
  validatePlan,
  type Investigation,
  type PlanSnapshot,
} from "./model";
import { blockText } from "./brief";

export function savedVersions(item: Investigation) {
  return [
    {
      id: `current:${item.id}:${item.revision}`,
      number: item.revision,
      at: item.updatedAt,
      label: "Current revision",
      snapshot: snapshot(item),
    },
    ...[...item.history, ...item.future].sort((a, b) => b.number - a.number),
  ];
}

// Compare full field values; audit summaries can be truncated and are not a diff source.
export function researchDiff(before: PlanSnapshot, after: PlanSnapshot) {
  const fields = (s: PlanSnapshot) => {
    const rows = new Map<string, { section: string; field: string; value: string }>();
    const label = (v: string) => v.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
    const put = (id: string, section: string, field: string, value: unknown) =>
      rows.set(id, {
        section,
        field,
        value: Array.isArray(value) ? value.join("\n") : String(value ?? ""),
      });
    put("title", "Research brief", "Title", s.brief.title);
    put("objective", "Research brief", "Objective", s.brief.objective);
    put("document", "Research brief", "Brief content", s.brief.document.map(blockText).join("\n"));
    const sourceNames = (ids: string[]) =>
      ids.map(
        (id) => s.plan.sources.find((x) => x.id === id)?.title || `Unavailable source (${id})`,
      );
    put("references", "Sources", "Brief references", sourceNames(s.brief.referenceIds));
    Object.entries(s.protocol).forEach(([key, value]) =>
      put(`protocol:${key}`, "Research protocol", label(key), value),
    );
    for (const b of s.plan.branches)
      Object.entries(b).forEach(([key, value]) => {
        if (key === "id") return;
        const readable =
          key === "questions"
            ? b.questions.map((q) => `${q.text}${q.notes ? `\n${q.notes}` : ""}`)
            : key === "sourceIds"
              ? sourceNames(b.sourceIds)
              : key === "prerequisites"
                ? b.prerequisites.map((id) => s.plan.branches.find((x) => x.id === id)?.title || id)
                : key === "parentId"
                  ? s.plan.branches.find((x) => x.id === value)?.title || value
                  : value;
        put(
          `branch:${b.id}:${key}`,
          b.title,
          key === "sourceIds"
            ? "Source references"
            : key === "parentId"
              ? "Parent branch"
              : label(key),
          readable,
        );
      });
    for (const source of s.plan.sources)
      Object.entries(source).forEach(([key, value]) => {
        if (!["id", "fileKey"].includes(key))
          put(`source:${source.id}:${key}`, `Source · ${source.title}`, label(key), value);
      });
    for (const e of s.plan.evidence)
      put(
        `evidence:${e.id}`,
        "Evidence",
        e.statement,
        `${e.classification}\nSource: ${sourceNames([e.sourceId])[0]}\nBranch: ${s.plan.branches.find((b) => b.id === e.branchId)?.title || e.branchId}\nEvaluated: ${e.evaluatedAt}`,
      );
    return rows;
  };
  const a = fields(before),
    b = fields(after);
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((id) => {
    const old = a.get(id),
      next = b.get(id);
    if (old?.value === next?.value) return [];
    return [
      {
        id,
        section: next?.section || old!.section,
        field: next?.field || old!.field,
        before: old?.value || "",
        after: next?.value || "",
      },
    ];
  });
}

export function validatedRevision(
  item: Investigation,
  revisionId: string,
  expectedRevision: number,
) {
  if (item.revision !== expectedRevision)
    throw Error(
      "This investigation changed while you were reviewing. Reopen the comparison before restoring.",
    );
  const recorded = [...item.history, ...item.future].find((r) => r.id === revisionId);
  if (!recorded) throw Error("That saved revision is no longer available.");
  const revision = revisionSchema.parse(recorded);
  validatePlan(revision.snapshot.plan);
  return revision;
}
