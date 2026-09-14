import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { JudgmentError } from "@/lib/ai-judgment/contracts";

const server = vi.hoisted(() => ({
  startJudgment: vi.fn(),
  advanceJudgment: vi.fn(),
  cancelJudgment: vi.fn(),
  recoverJudgment: vi.fn(),
  prepareJudgment: vi.fn(),
  prepareJudgmentLearning: vi.fn(),
}));
vi.mock("@/lib/ai-judgment/server", () => server);
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
import { POST } from "@/app/api/businesses/[businessId]/judgment/route";

const businessId = "10000000-0000-4000-8000-000000000002";
const runId = "10000000-0000-4000-8000-000000000050";
const origin = "http://localhost:4310";
function post(body: unknown, requestOrigin: string | null = origin) {
  return POST(
    new NextRequest(`${origin}/api/businesses/${businessId}/judgment`, {
      method: "POST",
      headers: requestOrigin === null ? {} : { origin: requestOrigin },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ businessId }) },
  );
}
function expectNoDispatch() {
  for (const fn of Object.values(server)) expect(fn).not.toHaveBeenCalled();
}

describe("judgment HTTP boundary, with authenticated service mocked", () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(["https://foreign.example", null])(
    "rejects origin %s before any service access",
    async (requestOrigin) => {
      expect((await post({ action: "advance", runId }, requestOrigin)).status).toBe(403);
      expectNoDispatch();
    },
  );

  it.each([
    { actorId: "forged-actor" },
    { approved: true },
    { proposal: { selection: { candidateId: "forged" } } },
  ])("rejects caller-supplied authority or model state: %j", async (injected) => {
    expect((await post({ action: "advance", runId, ...injected })).status).toBe(400);
    expectNoDispatch();
  });

  it("bounds input before dispatch", async () => {
    expect((await post({ action: "start", question: "x".repeat(12001) })).status).toBe(413);
    expectNoDispatch();
  });

  it("forwards only the validated operation and business identity to the service", async () => {
    const input = {
      action: "start",
      operationId: runId,
      question: "Which opportunity is supported by current evidence?",
      supersedesRunId: null,
    };
    server.startJudgment.mockResolvedValue({ id: runId, status: "pending" });
    const response = await post(input);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(server.startJudgment).toHaveBeenCalledExactlyOnceWith(businessId, input);
    expect(await response.json()).toEqual({ run: { id: runId, status: "pending" } });
  });

  it("preserves service access rejection without a substitute answer", async () => {
    server.advanceJudgment.mockRejectedValue(new JudgmentError("ACCESS_DENIED", "Access revoked."));
    const response = await post({ action: "advance", runId });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Access revoked." });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("does not expose unexpected service internals", async () => {
    server.advanceJudgment.mockRejectedValue(new Error("private-provider-token"));
    const response = await post({ action: "advance", runId });
    expect(response.status).toBe(409);
    const text = await response.text();
    expect(text).not.toContain("private-provider-token");
    expect(text).toContain("no substitute answer was generated");
  });
});
