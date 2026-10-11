import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.stubGlobal("React", React);
afterAll(() => vi.unstubAllGlobals());
import { JudgmentWorkspace } from "@/components/operator/judgment-workspace";
import { newRun } from "@/lib/ai-judgment/runner";
import { context, proposal, assessment, policy, route, now, actorId, runId } from "./fixtures";
function render(
  withRun: boolean,
  props: Partial<React.ComponentProps<typeof JudgmentWorkspace>> = {},
  history = false,
) {
  const c = context(),
    p = proposal();
  const run = newRun({
    id: runId,
    operationId: runId,
    actorId,
    question: "What should this synthetic business inspect next?",
    context: c,
    policy,
    routes: [route],
    now,
  });
  run.status = "ready_for_review";
  run.phase = "complete";
  run.stopReason =
    "Synthetic rendering fixture is ready for inspection; no inference was performed.";
  run.nextStep = {
    owner: "operator",
    action: "Review the synthetic proposal",
    resolvesWhen: "The rendered information is inspected; this artifact grants no approval",
  };
  run.proposal = p;
  run.assessment = assessment(p);
  const markup = renderToStaticMarkup(
    React.createElement(JudgmentWorkspace, {
      businessId: c.businessId,
      initial: {
        runs: withRun
          ? [
              run,
              ...(history
                ? [{ ...run, id: `${runId}-previous`, question: "Previous saved direction" }]
                : []),
            ]
          : [],
        available: false,
        readOnly: !withRun,
        message: withRun
          ? "Synthetic component rendering check. No model or authentication connection."
          : "AI reasoning is unavailable: no approved model connection is configured.",
      },
      ...props,
    }),
  );
  if (process.env.WRITE_JUDGMENT_UI_FIXTURE === "1") {
    const output = path.join(process.cwd(), "reports/ai-judgment");
    mkdirSync(output, { recursive: true });
    const cssRoot = path.join(process.cwd(), ".next/static/css");
    const css = existsSync(cssRoot)
      ? readdirSync(cssRoot)
          .filter((f) => f.endsWith(".css"))
          .map((f) => readFileSync(path.join(cssRoot, f), "utf8"))
          .join("\n")
      : "";
    writeFileSync(
      path.join(output, `interface-${withRun ? "synthetic" : "unavailable"}.html`),
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Judgment interface verification</title><style>${css}</style><body><main style="padding:24px;max-width:1050px;margin:auto"><p>Static interface check. No inference, authentication or execution is connected in this artifact.</p>${markup}</main></body></html>`,
    );
  }
  return markup;
}
describe("judgment interface rendering, with Next navigation mocked", () => {
  it("makes missing provider configuration explicit and disables generation", () => {
    const html = render(false);
    expect(html).toContain("AI reasoning is unavailable");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Investigate and recommend<\/button>/);
    expect(html).not.toContain("Review lead fit");
  });
  it("shows selected work, alternatives, sources and review boundaries without claiming execution", () => {
    const html = render(true);
    expect(html).toContain("Synthetic component rendering check");
    expect(html).toContain("Review lead fit");
    expect(html).toContain("Review sales delay");
    expect(html).toContain("Unpublished draft");
    expect(html).toContain("Prepare selected work for review");
    expect(html).not.toContain("confirmed_executed");
  });
  it("renders the embedded goal and decision panels with saved direction and interventions", () => {
    const goal = render(true, { embedded: true, panel: "goal" });
    expect(goal).toContain('class="op-panel wf-judgment"');
    expect(goal).toContain('aria-label="Goal and direction"');
    expect(goal).toContain("Saved original goal");
    expect(goal).toContain("Revise goal or direction");

    const decision = render(true, { embedded: true, panel: "decision" });
    expect(decision).toContain("Decision");
    expect(decision).toContain("Review lead fit");
    expect(decision).toContain("Review sales delay");
    expect(decision).toContain("Prepare selected work for review");
  });
  it("keeps an unavailable embedded goal read-only and exposes history when supplied", () => {
    const html = render(false, { embedded: true, panel: "goal" });
    expect(html).toContain('aria-label="Goal and direction"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Investigate and recommend<\/button>/);
    const withHistory = render(true, { embedded: true, panel: "goal" }, true);
    expect(withHistory).toContain("Decision history");
  });
});
