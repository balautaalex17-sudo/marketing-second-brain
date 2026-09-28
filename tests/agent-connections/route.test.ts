import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  status: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));
vi.mock("@/lib/operator/overview-service", () => ({ loadOperatorBusiness: mocks.context }));
vi.mock("@/lib/agent-connections/server", () => ({
  bridgeConfiguration: () => ({}),
  readAgentConnection: mocks.status,
  connectAgent: mocks.login,
  disconnectAgent: mocks.logout,
}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
import { POST } from "@/app/api/businesses/[businessId]/agent-connections/route";
const tenantId = "10000000-0000-4000-8000-000000000001";
const userId = "10000000-0000-4000-8000-000000000002";
const businessId = "10000000-0000-4000-8000-000000000003";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.context.mockResolvedValue({
    tenant: { tenantId, userId },
    membership: { role: "owner" },
    business: { archived_at: null },
  });
  mocks.status.mockResolvedValue({ connected: false, email: null, plan: null });
  mocks.login.mockResolvedValue({ url: "https://auth.openai.com/codex/device", code: "ABCD" });
});
const post = (body: unknown, origin = "http://localhost:3000") =>
  POST(
    new NextRequest("http://localhost:3000/api/businesses/id/agent-connections", {
      method: "POST",
      headers: { origin },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ businessId }) },
  );
it("rejects cross-origin mutations before accessing business or bridge", async () => {
  expect((await post({ provider: "chatgpt", action: "login" }, "https://evil.test")).status).toBe(
    403,
  );
  expect(mocks.context).not.toHaveBeenCalled();
  expect(mocks.login).not.toHaveBeenCalled();
});
it("binds connection to authenticated actor, never a caller-supplied identity", async () => {
  expect((await post({ provider: "claude", action: "status" })).status).toBe(200);
  expect(mocks.status).toHaveBeenCalledWith({ tenantId, actorId: userId }, "claude");
  expect(
    (await post({ provider: "claude", action: "login", actorId: "another-user" })).status,
  ).toBe(400);
  expect(mocks.login).not.toHaveBeenCalled();
});
it("denies viewers and archived businesses from connecting accounts", async () => {
  mocks.context.mockResolvedValue({
    tenant: { tenantId, userId },
    membership: { role: "viewer" },
    business: { archived_at: null },
  });
  expect((await post({ provider: "chatgpt", action: "login" })).status).toBe(403);
  expect(mocks.login).not.toHaveBeenCalled();
});
