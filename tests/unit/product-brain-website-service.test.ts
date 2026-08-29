import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { requireTenantContext, createSupabaseServerClient, send, createEvent } = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  send: vi.fn().mockResolvedValue({ ids: ["event-id"] }),
  createEvent: vi.fn((data: { runId: string }, options?: { id?: string }) => ({
    name: "product-brain/website-ingestion.requested",
    data,
    id: options?.id,
  })),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireTenantContext }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));
vi.mock("@/lib/inngest/client", () => ({
  inngest: { send },
  productBrainWebsiteIngestionEvent: { create: createEvent },
}));

import { ingestBusinessWebsite } from "@/lib/product-brain/website-service";

const tenantId = "00000000-0000-4000-8000-000000000001";
const businessId = "00000000-0000-4000-8000-000000000002";
const userId = "00000000-0000-4000-8000-000000000003";
const runId = "00000000-0000-4000-8000-000000000004";
const requestId = "00000000-0000-4000-8000-000000000005";
const laterRequestId = "00000000-0000-4000-8000-000000000006";
const laterRunId = "00000000-0000-4000-8000-000000000007";

function createClient() {
  const requests = new Map<string, { signature: string; runId: string }>();
  const businessQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: { id: businessId },
      error: null,
    }),
  };
  return {
    from: vi.fn().mockReturnValue(businessQuery),
    rpc: vi.fn(async (functionName: string, args: Record<string, unknown>) => {
      if (functionName === "create_product_brain_website_ingestion_run") {
        const key = String(args.p_idempotency_key);
        const signature = JSON.stringify([
          args.p_business_id,
          args.p_canonical_url,
          args.p_max_pages,
          (args.p_processing_authorization as Record<string, unknown>)?.actor_id,
        ]);
        const previous = requests.get(key);
        if (previous && previous.signature !== signature) {
          return {
            data: null,
            error: { message: "Idempotency key belongs to a different request." },
          };
        }
        if (previous) return { data: previous.runId, error: null };
        const nextRunId = requests.size === 0 ? runId : laterRunId;
        requests.set(key, { signature, runId: nextRunId });
        return { data: nextRunId, error: null };
      }
      if (functionName === "cancel_product_brain_website_ingestion") {
        return { data: runId, error: null };
      }
      throw new Error(`Unexpected RPC ${functionName}`);
    }),
  };
}

describe("Product Brain website service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireTenantContext.mockResolvedValue({ tenantId, userId, role: "owner" });
    createSupabaseServerClient.mockResolvedValue(createClient());
  });

  it.each([1, 15, 25])(
    "accepts a %s-page batch and enqueues without crawling",
    async (maxPages) => {
      await expect(
        ingestBusinessWebsite({
          businessId,
          canonicalUrl: "https://example.com/",
          maxPages,
          idempotencyKey: requestId,
          termsAcknowledged: true,
          robotsAllowed: true,
        }),
      ).resolves.toMatchObject({ runId, status: "QUEUED", maxPages });

      expect(send).toHaveBeenCalledTimes(1);
      expect(createEvent).toHaveBeenCalledWith({ runId }, { id: runId });
    },
  );

  it("rejects 26 pages before authentication, database writes, or enqueue", async () => {
    await expect(
      ingestBusinessWebsite({
        businessId,
        canonicalUrl: "https://example.com/",
        maxPages: 26,
        idempotencyKey: requestId,
        termsAcknowledged: true,
        robotsAllowed: true,
      }),
    ).rejects.toThrow();
    expect(requireTenantContext).not.toHaveBeenCalled();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("records processing authorization separately from ownership and robots provenance", async () => {
    await ingestBusinessWebsite({
      businessId,
      canonicalUrl: "https://example.com/",
      maxPages: 15,
      idempotencyKey: requestId,
      termsAcknowledged: true,
      robotsAllowed: true,
    });
    const client = await createSupabaseServerClient.mock.results[0].value;
    const call = client.rpc.mock.calls[0];
    expect(call[0]).toBe("create_product_brain_website_ingestion_run");
    expect(call[1]).toMatchObject({
      p_max_pages: 15,
      p_idempotency_key: requestId,
      p_processing_authorization: {
        method: "USER_ATTESTED",
        actor_id: userId,
        terms_acknowledged: true,
      },
      p_domain_ownership: { status: "UNVERIFIED", method: "NONE" },
      p_robots: { allowed: true, method: "USER_ATTESTED" },
    });
    expect(call[1].p_robots).not.toHaveProperty("robots_checked_at");
  });

  it("reuses one form token for retries and permits a later refresh token", async () => {
    const submission = {
      businessId,
      canonicalUrl: "https://example.com/",
      maxPages: 15,
      idempotencyKey: requestId,
      termsAcknowledged: true as const,
      robotsAllowed: true as const,
    };

    const first = await ingestBusinessWebsite(submission);
    const replay = await ingestBusinessWebsite(submission);
    const later = await ingestBusinessWebsite({ ...submission, idempotencyKey: laterRequestId });

    expect(first.runId).toBe(runId);
    expect(replay.runId).toBe(runId);
    expect(later.runId).toBe(laterRunId);
  });

  it("rejects reusing one form token for a different request", async () => {
    await ingestBusinessWebsite({
      businessId,
      canonicalUrl: "https://example.com/",
      maxPages: 15,
      idempotencyKey: requestId,
      termsAcknowledged: true,
      robotsAllowed: true,
    });
    await expect(
      ingestBusinessWebsite({
        businessId,
        canonicalUrl: "https://example.com/pricing",
        maxPages: 15,
        idempotencyKey: requestId,
        termsAcknowledged: true,
        robotsAllowed: true,
      }),
    ).rejects.toThrow("different request");
  });

  it("cancels a queued run when the worker event cannot be sent", async () => {
    send.mockRejectedValueOnce(new Error("event transport unavailable"));
    await expect(
      ingestBusinessWebsite({
        businessId,
        canonicalUrl: "https://example.com/",
        maxPages: 15,
        idempotencyKey: requestId,
        termsAcknowledged: true,
        robotsAllowed: true,
      }),
    ).rejects.toThrow("worker event could not be sent");
    const client = await createSupabaseServerClient.mock.results[0].value;
    expect(client.rpc).toHaveBeenLastCalledWith("cancel_product_brain_website_ingestion", {
      p_ingestion_run_id: runId,
    });
  });
});
