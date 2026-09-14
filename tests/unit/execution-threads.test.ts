import { describe, expect, it } from "vitest";
import { demoRecords } from "@/lib/execution/demo";
import { commandSchema, currentVersion } from "@/lib/execution/contracts";
import {
  executionLane,
  threadCommand,
  threadSteps,
  appForChannel,
  matchesExecutionApp,
} from "@/lib/execution/threads";

describe("execution thread projections", () => {
  it("normalizes app variants without substring matches and retains unknown destinations", () => {
    expect(
      [
        "Google Ads",
        "Instagram Reels",
        "TikTok Ads",
        "YouTube Shorts",
        "Meta catalogue",
        "lifecycle email",
        "X Ads",
        "Example community",
      ].map(appForChannel),
    ).toEqual(["google", "instagram", "tiktok", "youtube", "meta", "email", "x", "other"]);
  });
  it("filters current plan and asset channels without changing lane or older versions", () => {
    const record = demoRecords()[3];
    expect(matchesExecutionApp(record, "meta")).toBe(true);
    expect(matchesExecutionApp(record, "website")).toBe(true);
    expect(matchesExecutionApp(record, "google")).toBe(false);
    expect(executionLane(record)).toBe("organic");
    const newVersion = { ...structuredClone(currentVersion(record)), number: 2, id: "updated" };
    newVersion.plan.channel = "Google Ads";
    newVersion.plan.assets = [];
    record.versions.push(newVersion);
    expect(matchesExecutionApp(record, "google")).toBe(true);
    expect(matchesExecutionApp(record, "meta")).toBe(false);
    expect(matchesExecutionApp(record, "all")).toBe(true);
  });
  it("classifies legacy records and preserves an explicit paid monitoring lane without spend", () => {
    const records = demoRecords();
    expect(records.map(executionLane)).toEqual(["organic", "organic", "paid", "organic"]);
    const plan = threadCommand("paid", "stats", "Check paid campaign performance", "demo");
    expect(commandSchema.parse(plan).type).toBe("create");
    currentVersion(records[0]).plan = plan.plan;
    expect(executionLane(records[0])).toBe("paid");
    expect(plan.plan.budget.lifetimeMinor).toBe(0);
  });
  it("creates a video brief with no rendered asset, approval or generated script", () => {
    const command = threadCommand("organic", "video", "Prepare a product video", "demo");
    expect(commandSchema.safeParse(command).success).toBe(true);
    expect(command.plan.assets[0]).toMatchObject({
      format: "video",
      assetUrl: "",
      rights: "unknown",
    });
    expect(command.plan.prerequisitesResolved).toBe(false);
    const record = demoRecords()[0];
    currentVersion(record).plan = command.plan;
    expect(threadSteps(record).find((s) => s.id === "video")?.status).toBe("blocked");
  });
  it("shows unknown measurements instead of fabricated zeroes or claimed agent runs", () => {
    const steps = threadSteps(demoRecords()[2]);
    expect(steps.find((s) => s.id === "stats")?.status).toBe("blocked");
    expect(
      steps.find((s) => s.id === "stats")?.fields.find((f) => f.label.startsWith("Conversions"))
        ?.value,
    ).toContain("Unknown");
    expect(steps.find((s) => s.id === "creative")?.summary).toContain(
      "Agent generation has not been recorded",
    );
    expect(
      steps.find((s) => s.id === "publish")?.fields.filter((f) => f.value.includes("per-app")),
    ).not.toHaveLength(0);
  });
  it("does not use an older version's execution receipt and preserves an unknown current attempt", () => {
    const record = demoRecords()[0];
    const attempt = {
      id: "attempt",
      version: 1,
      requestedAt: record.createdAt,
      confirmedAt: null,
      confirmation: "unknown" as const,
      stop: "unknown" as const,
      account: "Demo",
      channel: "Website",
      reservationMinor: 0,
      simulation: true,
      note: "Outcome unknown",
    };
    record.attempts.push(attempt);
    expect(threadSteps(record).find((s) => s.id === "publish")?.status).toBe("unknown");
    record.versions.push({
      ...structuredClone(currentVersion(record)),
      number: 2,
      id: "second-version",
    });
    expect(threadSteps(record).find((s) => s.id === "publish")?.status).toBe("blocked");
  });
  it("projects without mutating records or creating learning", () => {
    const record = demoRecords()[0];
    const before = JSON.stringify(record);
    threadSteps(record);
    expect(JSON.stringify(record)).toBe(before);
    expect(threadSteps(record).find((s) => s.id === "learning")?.status).toBe("planned");
  });
});
