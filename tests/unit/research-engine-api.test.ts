import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
const service = vi.hoisted(() => ({
  startResearch: vi.fn(),
  readResearch: vi.fn(),
  cancelResearch: vi.fn(),
  configureResearch: vi.fn(),
  createResearchProposal: vi.fn(),
  loadResearchEngine: vi.fn(),
  challengeResearch: vi.fn(),
}));
vi.mock("@/lib/research-engine/server", () => service);
import { GET, POST } from "@/app/api/businesses/[businessId]/research/route";

const businessId = "20000000-0000-4000-8000-000000000001";
const runId = "30000000-0000-4000-8000-000000000001";
const url = `https://app.example/api/businesses/${businessId}/research`;
const context = () => ({ params: Promise.resolve({ businessId }) });
const post = (body: unknown, origin = "https://app.example") =>
  new NextRequest(url, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => vi.resetAllMocks());
describe("research API request boundary", () => {
  it("rejects another origin before reaching any write service", async () => {
    const result = await POST(
      post({ action: "start", requestId: runId }, "https://other.example"),
      context(),
    );
    expect(result.status).toBe(403);
    expect(service.startResearch).not.toHaveBeenCalled();
  });
  it("rejects caller-supplied actor identity and oversized input", async () => {
    expect(
      (await POST(post({ action: "start", requestId: runId, actorId: "owner" }), context())).status,
    ).toBe(409);
    expect(
      (await POST(post({ action: "challenge", runId, candidateId: "x".repeat(20001) }), context()))
        .status,
    ).toBe(413);
    expect(service.startResearch).not.toHaveBeenCalled();
    expect(service.challengeResearch).not.toHaveBeenCalled();
  });
  it("sends a draft handoff through the authorized service without cacheable private output", async () => {
    service.createResearchProposal.mockResolvedValue({ recordId: runId });
    const result = await POST(
      post({ action: "proposal", runId, candidateId: "candidate", version: 2 }),
      context(),
    );
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(service.createResearchProposal).toHaveBeenCalledWith(businessId, runId, "candidate", 2);
    expect(service.startResearch).not.toHaveBeenCalled();
  });
  it.each(["challenge", "investigate"] as const)(
    "routes %s to the authorized follow-up service with its intended mode",
    async (action) => {
      service.challengeResearch.mockResolvedValue({ id: runId });
      const result = await POST(post({ action, runId, candidateId: "candidate" }), context());
      expect(result.status).toBe(200);
      expect(result.headers.get("cache-control")).toBe("private, no-store");
      expect(service.challengeResearch).toHaveBeenCalledWith(
        businessId,
        runId,
        "candidate",
        action,
      );
      expect(service.startResearch).not.toHaveBeenCalled();
      expect(service.createResearchProposal).not.toHaveBeenCalled();
    },
  );
  it("hides inaccessible run details", async () => {
    service.readResearch.mockRejectedValue(new Error("private tenant details"));
    const result = await GET(new NextRequest(`${url}?runId=${runId}`), context());
    expect(result.status).toBe(403);
    expect(JSON.stringify(await result.json())).not.toContain("private tenant details");
  });
});
