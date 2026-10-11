import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { newBranch, newInvestigation, type SourceReference } from "@/lib/research-studio/model";
import { branchReadiness } from "@/lib/research-studio/presentation";
import {
  RESEARCH_STATUS_TONES,
  branchResearchStatus,
  preflightResearchState,
  preflightResearchTarget,
  researchStatusState,
  type ResearchStatusState,
} from "@/lib/research-studio/status";
import { ResearchStatus } from "@/components/operator/research/studio/research-status";
import { ResearchAttentionAction } from "@/components/operator/research/studio/research-attention-action";

const reference = (id: string, access: string): SourceReference => ({
  id,
  access,
  title: id,
  kind: "URL",
  stage: "Assigned",
  url: "https://example.com",
  type: "Primary",
  publishedAt: "",
  retrievedAt: "",
  freshness: "Not checked",
  excerpt: "",
  size: 0,
  content: "",
  limitations: "Disposable unit fixture",
});
const fixture = () => {
  const item = newInvestigation("Compare research tools");
  item.plan.branches = [
    newBranch("Audience", item.protocol),
    newBranch("Alternatives", item.protocol),
  ];
  item.plan.branches[0].question = "Who evaluates the tools?";
  return item;
};

describe("Semantic research status components", () => {
  it.each(Object.keys(RESEARCH_STATUS_TONES) as ResearchStatusState[])(
    "keeps %s readable without relying on color or an icon",
    (state) => {
      for (const variant of ["neutral", "emphasized"] as const) {
        const markup = renderToStaticMarkup(
          createElement(ResearchStatus, { state, variant, compact: true }),
        );
        expect(markup).toContain(`data-state="${state}"`);
        expect(markup).toContain(`>${state}</span>`);
        expect(markup).not.toContain("<svg");
        expect(markup).not.toContain("rs-marker");
        expect(markup).not.toContain('data-slot="badge"');
      }
    },
  );
  it.each([
    "Not ready",
    "Not configured",
    "Incomplete",
    "Uncertain",
    "Saved plan",
    "Draft",
    "Contradicted",
  ])("does not infer success or a blocker from %s", (label) => {
    expect(RESEARCH_STATUS_TONES[researchStatusState(label)]).toBe("neutral");
  });
  it("offers keyboard-accessible detail and an announced genuine saving state", () => {
    const markup = renderToStaticMarkup(
      createElement(ResearchStatus, {
        state: "Running",
        label: "Saving draft",
        pending: true,
        announce: true,
        description: "Saving only in this browser.",
      }),
    );
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('tabindex="0"');
    expect(markup).toContain("Saving draft");
  });
  it("renders attention as one named button with described context and no nested action", () => {
    const markup = renderToStaticMarkup(
      createElement(ResearchAttentionAction, {
        summary: "requirements need attention",
        count: 3,
        description: "Buyer landscape",
        action: "Review requirements",
        state: "Blocked",
      }),
    );
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="3 requirements need attention. Review requirements"');
    expect(markup).toContain("aria-describedby=");
    expect(markup).toContain("Buyer landscape");
    expect(markup).toContain("Blocked");
    expect(markup).not.toContain("ArrowRight");
  });
  it("disables resolving actions and preserves their issue context", () => {
    const markup = renderToStaticMarkup(
      createElement(ResearchAttentionAction, {
        summary: "Source access required",
        action: "Save assessment",
        pending: true,
        pendingLabel: "Saving assessment…",
        selected: true,
      }),
    );
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('disabled=""');
    expect(markup).toContain('data-selected="true"');
    expect(markup).toContain("Saving assessment…");
    expect(markup).toContain("Source access required");
  });
});

describe("Research status meaning and exact requirement navigation", () => {
  it("distinguishes awaiting permission from a genuinely inaccessible source without changing evidence", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    item.plan.sources = [reference("source", "Permission required")];
    branch.sourceIds = ["source"];
    expect(branchResearchStatus(branchReadiness(item, branch), false)).toEqual({
      state: "Needs input",
      label: "Source access required",
    });
    expect(preflightResearchState(item, "Source access", "Blocked")).toBe("Needs input");
    item.plan.sources[0].access = "Restricted";
    expect(branchResearchStatus(branchReadiness(item, branch), false).state).toBe("Blocked");
    expect(preflightResearchState(item, "Source access", "Blocked")).toBe("Blocked");
    expect(item.plan.evidence).toHaveLength(0);
  });
  it("does not call missing scope or a missing question an unavailable service", () => {
    const item = fixture();
    expect(preflightResearchState(item, "Question coverage", "Blocked")).toBe("Needs input");
    expect(preflightResearchState(item, "Scope & resources", "Warning")).toBe("Needs input");
    expect(preflightResearchState(item, "Exact-plan execution", "Blocked")).toBe("Unavailable");
    expect(preflightResearchTarget(item, "Exact-plan execution")).toBeNull();
  });
  it("keeps recorded public access distinct from completed retrieval and verification", () => {
    const item = fixture();
    item.plan.sources = [reference("source", "Public")];
    expect(preflightResearchState(item, "Source access", "Warning")).toBe("Needs input");
    expect(item.plan.evidence).toHaveLength(0);
    expect(item.runs).toHaveLength(0);
  });
  it("targets the specific missing question rather than the first branch", () => {
    const item = fixture();
    expect(preflightResearchTarget(item, "Question coverage")).toMatchObject({
      view: "Research Plan",
      objectId: item.plan.branches[1].id,
      focus: "questions",
    });
  });
  it("targets the specific incomplete validation and scoped population editor", () => {
    const item = fixture();
    item.plan.branches[0].quality = "Check provenance";
    item.plan.branches[0].corroboration = "Independent sources";
    item.plan.branches[0].contradictions = "Check opposing evidence";
    item.plan.branches[1].quality = "";
    expect(preflightResearchTarget(item, "Validation configured")).toMatchObject({
      view: "Research Plan",
      objectId: item.plan.branches[1].id,
      focus: "validation",
    });
    expect(preflightResearchTarget(item, "Scope & resources")).toMatchObject({
      view: "Brief",
      focus: "st-protocol-scope",
    });
  });
  it("targets the restricted reference and falls back to Add source in an empty register", () => {
    const item = fixture();
    item.plan.sources = [
      reference("public", "Public"),
      reference("waiting", "Permission required"),
      reference("restricted", "Restricted"),
    ];
    expect(preflightResearchTarget(item, "Source access")).toMatchObject({
      view: "Sources",
      objectId: "restricted",
      focus: "source-access",
    });
    item.plan.sources = [];
    expect(preflightResearchTarget(item, "Source access")).toMatchObject({
      view: "Sources",
      objectId: undefined,
      focus: "add-source",
    });
  });
  it("keeps a configured plan distinct from a completed investigation", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    branch.sourceIds = ["source"];
    branch.requiredTypes = ["Primary"];
    branch.quality = "Check provenance";
    branch.corroboration = "Independent sources";
    branch.contradictions = "Record opposing evidence";
    item.plan.sources = [reference("source", "Public")];
    expect(branchResearchStatus(branchReadiness(item, branch), false).state).toBe("Configured");
    expect(item.runs).toHaveLength(0);
    expect(item.plan.evidence).toHaveLength(0);
  });
});
