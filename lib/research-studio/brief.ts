import type { Investigation, ResearchBrief } from "./model";

export const researchSections = [
  {
    key: "objective",
    title: "Research objective",
    description: "The decision this research should inform",
    placeholder: "What do you need to learn, and why?",
  },
  {
    key: "background",
    title: "Background and context",
    description: "What is known and what prompted the investigation",
    placeholder: "Explain the situation and the context you already have.",
  },
  {
    key: "questions",
    title: "Research questions",
    description: "Specific questions the evidence should answer",
    placeholder: "Write a question on each line.",
  },
  {
    key: "hypotheses",
    title: "Hypotheses",
    description: "Explanations to test, rather than established facts",
    placeholder: "What do you suspect? What evidence could disprove it?",
  },
  {
    key: "assumptions",
    title: "Assumptions",
    description: "Things you are taking as given",
    placeholder: "State assumptions that may affect the interpretation.",
  },
  {
    key: "constraints",
    title: "Constraints and exclusions",
    description: "The boundaries of a useful answer",
    placeholder: "Name limits, exclusions, deadlines or access constraints.",
  },
  {
    key: "outcomes",
    title: "Expected research outcomes",
    description: "What you want to have when the work is done",
    placeholder: "Describe the answers, comparisons or decisions you need.",
  },
] as const;
export type ResearchSectionKey = (typeof researchSections)[number]["key"];
type BriefBlock = ResearchBrief["document"][number];
export const blockText = (block: BriefBlock) =>
  block.children
    .map((child) => (typeof child.text === "string" ? child.text : String(child.value || "")))
    .join("");

export function sectionKey(block: BriefBlock): ResearchSectionKey | null {
  if (!/^h[1-3]$/.test(block.type)) return null;
  const key = String(block.sectionKey || "");
  if (researchSections.some((s) => s.key === key)) return key as ResearchSectionKey;
  const title = blockText(block).trim().toLowerCase().replace(/&/g, "and");
  const aliases: Record<string, ResearchSectionKey> = {
    "research objective": "objective",
    "research objectives": "objective",
    objective: "objective",
    "background and context": "background",
    "background and known facts": "background",
    "research questions": "questions",
    questions: "questions",
    hypotheses: "hypotheses",
    assumptions: "assumptions",
    constraints: "constraints",
    exclusions: "constraints",
    "constraints and exclusions": "constraints",
    "expected research outcomes": "outcomes",
    "expected outcomes": "outcomes",
  };
  return aliases[title] || null;
}

export function briefSection(document: ResearchBrief["document"], key: ResearchSectionKey) {
  const start = document.findIndex((block) => sectionKey(block) === key);
  if (start < 0) return "";
  const result: string[] = [];
  for (let i = start + 1; i < document.length && !/^h[1-3]$/.test(document[i].type); i++)
    result.push(blockText(document[i]).trim());
  return result.filter(Boolean).join("\n");
}

/** A deterministic input identity, not a security hash or an execution status. */
export function planningFingerprint(item: Investigation): string {
  const input = JSON.stringify({
    document: item.brief.document.map((block) => ({
      type: block.type,
      section: sectionKey(block),
      text: blockText(block),
      references: block.children
        .filter((child) => child.type === "mention")
        .map((child) => child.key),
    })),
    protocol: item.protocol,
    references: [...item.brief.referenceIds].sort(),
    sources: item.plan.sources
      .filter((source) => item.brief.referenceIds.includes(source.id))
      .map(({ id, title, access, url, content, fileKey }) => ({
        id,
        title,
        access,
        url,
        content,
        fileKey,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  });
  let first = 2166136261,
    second = 2246822507;
  for (let i = 0; i < input.length; i++) {
    first = Math.imul(first ^ input.charCodeAt(i), 16777619);
    second = Math.imul(second ^ input.charCodeAt(i), 3266489909);
  }
  return `brief-v1:${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}
export function planFreshness(item: Investigation): "none" | "unknown" | "current" | "stale" {
  if (!item.plan.branches.length) return "none";
  if (!item.plan.builtFrom) return "unknown";
  return item.plan.builtFrom === planningFingerprint(item) ? "current" : "stale";
}

export function removeSource(item: Investigation, id: string) {
  if (item.plan.evidence.some((e) => e.sourceId === id))
    throw Error(
      "This source supports saved evidence. Move that evidence before removing the source.",
    );
  item.plan.sources = item.plan.sources.filter((s) => s.id !== id);
  item.plan.branches.forEach((branch) => {
    branch.sourceIds = branch.sourceIds.filter((sourceId) => sourceId !== id);
  });
  item.brief.referenceIds = item.brief.referenceIds.filter((referenceId) => referenceId !== id);
  item.brief.document = item.brief.document.map((block) => ({
    ...block,
    children: block.children.map((child) =>
      child.type === "mention" && child.key === id ? { text: String(child.value || "") } : child,
    ),
  }));
  item.chatDraft.attachmentIds = item.chatDraft.attachmentIds.filter((sourceId) => sourceId !== id);
}
