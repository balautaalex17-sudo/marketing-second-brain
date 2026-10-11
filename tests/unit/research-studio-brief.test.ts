import { describe, expect, it } from "vitest";
import {
  briefObjective,
  generatePlan,
  newInvestigation,
  workspaceSchema,
  emptyWorkspace,
} from "@/lib/research-studio/model";
import {
  briefSection,
  planFreshness,
  planningFingerprint,
  removeSource,
} from "@/lib/research-studio/brief";
import { MAX_ATTACHMENT_BYTES, prepareAttachments } from "@/lib/research-studio/attachments";

const heading = (sectionKey: string, text: string) => ({
  type: "h2",
  sectionKey,
  children: [{ text }],
});
const paragraph = (text: string) => ({ type: "p", children: [{ text }] });
describe("Authoritative structured research brief", () => {
  it("extracts the explicit objective, never background or another empty section", () => {
    const document = [
      heading("background", "Background and context"),
      paragraph("An existing market change."),
      heading("objective", "Research objective"),
      paragraph(""),
    ];
    expect(briefObjective(document)).toBe("");
    document.push(paragraph("Compare two adoption pathways."));
    expect(briefObjective(document)).toBe("Compare two adoption pathways.");
  });
  it("supports a multi-paragraph objective without duplicating it as another input", () => {
    const document = [
      heading("objective", "Research objective"),
      paragraph("Compare adoption."),
      paragraph("Inform product packaging."),
      heading("background", "Background and context"),
      paragraph("Context is not part of the objective."),
    ];
    expect(briefObjective(document)).toBe("Compare adoption.\nInform product packaging.");
    expect(briefSection(document, "background")).toBe("Context is not part of the objective.");
  });
  it("uses saved optional sections in a real local outline", () => {
    const item = newInvestigation("Compare adoption.");
    item.brief.document.push(
      heading("questions", "Research questions"),
      paragraph("Which approvals delay adoption?\nWhat alternatives are considered?"),
      heading("background", "Background and context"),
      paragraph("Interview context."),
      heading("hypotheses", "Hypotheses"),
      paragraph("Access may delay evaluation."),
      heading("constraints", "Constraints and exclusions"),
      paragraph("Exclude unverified estimates."),
      heading("outcomes", "Expected research outcomes"),
      paragraph("A supported segment comparison."),
    );
    const branches = generatePlan(item);
    expect(branches).toHaveLength(3);
    expect(branches[0].questions.map((q) => q.text)).toContain("Which approvals delay adoption?");
    expect(branches[0].notes).toBe("Interview context.");
    expect(branches[2].notes).toBe("Access may delay evaluation.");
    expect(branches[0].restrictions).toBe("Exclude unverified estimates.");
    expect(branches[2].expectedFindings).toBe("A supported segment comparison.");
  });
  it("detects changed planning inputs while ignoring text formatting and branch edits", () => {
    const item = newInvestigation("Compare enterprise adoption.");
    expect(planFreshness(item)).toBe("none");
    item.plan.branches = generatePlan(item);
    expect(planFreshness(item)).toBe("unknown");
    item.plan.builtFrom = planningFingerprint(item);
    expect(planFreshness(item)).toBe("current");
    item.brief.document[0].children[0].bold = true;
    item.plan.branches[0].question = "A researcher-edited question.";
    expect(planFreshness(item)).toBe("current");
    item.protocol.population = "Enterprise buyers";
    expect(planFreshness(item)).toBe("stale");
  });
  it("keeps unknown old plan freshness unknown when restoring a workspace", () => {
    const workspace = emptyWorkspace(),
      item = newInvestigation("Legacy brief");
    item.plan.branches = generatePlan(item);
    workspace.investigations.push(item);
    expect(planFreshness(workspaceSchema.parse(workspace).investigations[0])).toBe("unknown");
  });
  it("removes source links and turns inline references into readable text", () => {
    const item = newInvestigation("Compare buyers.");
    const source = {
      id: "source-a",
      title: "Interview notes",
      kind: "Document" as const,
      stage: "Assigned" as const,
      url: "",
      type: "text/plain",
      publishedAt: "",
      retrievedAt: "",
      freshness: "Not checked",
      access: "User supplied",
      excerpt: "",
      size: 10,
      content: "Buyer notes",
      limitations: "Not evaluated",
    };
    item.plan.sources.push(source);
    item.plan.branches = generatePlan(item);
    item.plan.branches[0].sourceIds = [source.id];
    item.brief.referenceIds = [source.id];
    item.chatDraft.attachmentIds = [source.id];
    item.brief.document[0].children.push({
      type: "mention",
      key: source.id,
      value: source.title,
      children: [{ text: "" }],
    });
    removeSource(item, source.id);
    expect(item.plan.sources).toEqual([]);
    expect(item.brief.referenceIds).toEqual([]);
    expect(item.plan.branches[0].sourceIds).toEqual([]);
    expect(item.chatDraft.attachmentIds).toEqual([]);
    expect(item.brief.document[0].children.at(-1)).toEqual({ text: "Interview notes" });
  });
  it("preserves a source supporting evidence rather than silently detaching it", () => {
    const item = newInvestigation("Compare buyers.");
    item.plan.evidence.push({
      id: "evidence-a",
      sourceId: "source-a",
      branchId: "branch-a",
      statement: "Recorded finding",
      classification: "Supported",
      evaluatedAt: "",
    });
    expect(() => removeSource(item, "source-a")).toThrow("supports saved evidence");
  });
  it("rejects oversized and unsupported attachments before touching file storage", async () => {
    await expect(
      prepareAttachments([
        new File([new Uint8Array(MAX_ATTACHMENT_BYTES + 1)], "too-large.pdf", {
          type: "application/pdf",
        }),
      ]),
    ).rejects.toThrow("larger than 10 MB");
    await expect(
      prepareAttachments([new File(["<script>"], "active.html", { type: "text/html" })]),
    ).rejects.toThrow("not supported");
  });
});
