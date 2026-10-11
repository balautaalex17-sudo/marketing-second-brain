import { describe, expect, it } from "vitest";
import {
  defaultProtocol,
  emptyWorkspace,
  newInvestigation,
  protocolSchema,
  workspaceSchema,
} from "@/lib/research-studio/model";
import {
  dayKey,
  parseDay,
  presetTimeframe,
  rangeError,
  timeframeDraft,
  sameProtocol,
  protocolConflicts,
} from "@/lib/research-studio/protocol";

describe("Research Protocol compatibility and calendar dates", () => {
  it("accepts every new and saved legacy approach without rewriting settings", () => {
    for (const approach of [
      "Exploratory",
      "Comparative",
      "Explanatory",
      "Validation",
      "Systematic",
      "Qualitative",
      "Quantitative",
      "Mixed methods",
      "Hypothesis testing",
    ]) {
      const original = {
        ...defaultProtocol(),
        approach,
        timeframe: "Archived 2022 research window",
        startDate: "2022-03-01",
        endDate: "2022-05-31",
      };
      expect(protocolSchema.parse(original)).toEqual(original);
    }
  });
  it("uses inclusive day presets and clamps calendar months at leap and month boundaries", () => {
    expect(presetTimeframe("Last 30 days", new Date(2026, 9, 10, 12))).toEqual({
      timeframe: "Last 30 days",
      startDate: "2026-09-11",
      endDate: "2026-10-10",
    });
    expect(presetTimeframe("Last 90 days", new Date(2026, 9, 10, 12)).startDate).toBe("2026-07-13");
    expect(presetTimeframe("Last 6 months", new Date(2026, 7, 31, 12)).startDate).toBe(
      "2026-03-01",
    );
    expect(presetTimeframe("Last 12 months", new Date(2024, 1, 29, 12)).startDate).toBe(
      "2023-03-01",
    );
  });
  it("keeps local date-only values stable and rejects impossible or reversed ranges", () => {
    expect(dayKey(new Date(2026, 9, 25, 0, 15))).toBe("2026-10-25");
    expect(dayKey(parseDay("2024-02-29")!)).toBe("2024-02-29");
    expect(parseDay("2026-02-29")).toBeNull();
    expect(parseDay("2026-04-31")).toBeNull();
    expect(parseDay("2026-13-01")).toBeNull();
    expect(parseDay("2026-01-01T00:00:00Z")).toBeNull();
    expect(rangeError("2026-06-01", "2026-05-31")).toContain("on or after");
    expect(rangeError("2026-06-01", "2026-06-01")).toBe("");
  });
  it("does not recompute saved ranges when opening the picker", () => {
    const historical = {
      timeframe: "Last 90 days",
      startDate: "2022-01-01",
      endDate: "2022-03-31",
    };
    expect(timeframeDraft(historical, new Date(2026, 9, 10))).toEqual(historical);
    const legacy = { timeframe: "Before the product launch", startDate: "", endDate: "" };
    expect(timeframeDraft(legacy, new Date(2026, 9, 10))).toEqual(legacy);
  });
  it("derives preset identity from all configuration fields and preserves the objective", () => {
    const workspace = emptyWorkspace();
    const item = newInvestigation("Preserve the research objective");
    workspace.investigations.push(item);
    workspace.presets.push({ name: "Original", protocol: structuredClone(item.protocol) });
    expect(sameProtocol(item.protocol, workspace.presets[0].protocol)).toBe(true);
    item.protocol.geography = "Romania";
    expect(sameProtocol(item.protocol, workspace.presets[0].protocol)).toBe(false);
    expect(
      workspaceSchema.parse(JSON.parse(JSON.stringify(workspace))).investigations[0].brief
        .objective,
    ).toBe("Preserve the research objective");
  });
  it("reports actual conflicts without manufacturing validation evidence", () => {
    const p = defaultProtocol();
    expect(protocolConflicts(p)).toEqual([]);
    p.includedDomains = ["Example.com"];
    p.excludedDomains = [" example.com "];
    expect(protocolConflicts(p)).toEqual(["Included and excluded domains overlap: Example.com."]);
    p.includedDomains = [];
    p.excludedDomains = [];
    p.timeframe = "Custom range";
    expect(protocolConflicts(p)).toEqual(["Choose a start and an end date."]);
  });
});
