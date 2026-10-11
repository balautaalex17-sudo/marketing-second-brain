import { describe, expect, it } from "vitest";
import { blankResearch, newResearch } from "@/lib/research/contracts";
import { competitorFromRecord } from "@/components/operator/research/competitor-data";

const profile = () =>
  newResearch(
    {
      ...blankResearch("competitor"),
      title: "Notion",
      source: "https://notion.so/about",
      strengths: ["Saved strength"],
      evidenceIds: ["source-profile"],
    },
    "saved-notion",
    "fixture-owner",
    "2026-10-04T00:00:00Z",
  );
const finding = (title: string, observedAt: string, updatedAt: string) => ({
  ...newResearch(
    {
      ...blankResearch("finding"),
      title,
      linkedIds: ["saved-notion"],
      observedAt,
      evidenceIds: [`source-${title}`],
    },
    title,
    "fixture-owner",
    updatedAt,
  ),
  updatedAt,
});

describe("saved competitor presentation", () => {
  it("never imports screenshot analytics into a saved profile with the same company name", () => {
    expect(competitorFromRecord(profile(), [])).toMatchObject({
      name: "Notion",
      domain: "notion.so",
      illustrative: false,
      share: null,
      growth: null,
      visits: null,
      revenue: null,
      threat: "Not assessed",
      trend: [],
      strengths: ["Saved strength"],
      evidenceIds: ["source-profile"],
    });
  });
  it("shows moves by observed date, falls back to update date, and preserves linked evidence", () => {
    const older = finding("Older", "2026-06-01", "2026-10-03T00:00:00Z");
    const newest = finding("Newest", "2026-09-15", "2026-09-16T00:00:00Z");
    const undated = finding("Undated", "not recorded", "2026-08-01T00:00:00Z");
    const unrelated = {
      ...finding("Unrelated", "2026-10-04", "2026-10-04T00:00:00Z"),
      linkedIds: ["another-company"],
    };
    const input = [older, newest, undated, unrelated];
    const value = competitorFromRecord(profile(), input);
    expect(value.moves.map((move) => move.text)).toEqual(["Newest", "Undated", "Older"]);
    expect(value.keyMove).toBe("Newest");
    expect(value.evidenceIds).toEqual([
      "source-profile",
      "source-Newest",
      "source-Undated",
      "source-Older",
    ]);
    expect(input[0]).toBe(older);
  });
  it("keeps a source description or non-web URL from becoming a company domain", () => {
    expect(competitorFromRecord({ ...profile(), source: "Customer interview" }, []).domain).toBe(
      "Domain not recorded",
    );
    expect(competitorFromRecord({ ...profile(), source: "javascript:alert(1)" }, []).domain).toBe(
      "Domain not recorded",
    );
  });
});
