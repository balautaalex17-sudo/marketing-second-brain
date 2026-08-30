import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  fetchAuthorizedWebsite: vi.fn(),
  discoverWebsitePages: vi.fn(),
  extractWebsiteStagingCandidates: vi.fn(),
}));

vi.mock("@/lib/product-brain/pb2-website-onboarding.mjs", () => ({
  createWebsiteAuthorization: (input: Record<string, unknown>) => ({
    tenant_id: input.tenantId,
    business_id: input.businessId,
    canonical_url: input.canonicalUrl,
    canonical_origin: "https://example.com",
    authorized_by: input.authorizedBy,
    authorized_at: input.authorizedAt,
    robots_allowed: input.robotsAllowed,
    robots_checked_at: input.robotsCheckedAt,
    terms_acknowledged: input.termsAcknowledged,
    allowed_paths: input.allowedPaths,
    max_pages: input.maxPages,
    max_bytes: 2_000_000,
    timeout_ms: 10_000,
    max_redirects: 3,
  }),
  fetchAuthorizedWebsite: mocks.fetchAuthorizedWebsite,
}));

vi.mock("@/lib/product-brain/v0.1.1/website-ingestion.mjs", () => ({
  discoverWebsitePages: mocks.discoverWebsitePages,
  extractWebsiteStagingCandidates: mocks.extractWebsiteStagingCandidates,
  PRODUCT_BRAIN_V011_WEBSITE_PARSER_SHA256: "v2-parser-sha256",
  PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION: "PB11_BOUNDED_WEBSITE_V2",
}));

import {
  processProductBrainWebsiteIngestion,
  type WebsiteIngestionRun,
  type WebsiteIngestionWorkerAdapter,
  type WebsitePagePlanEntry,
} from "@/lib/product-brain/website-worker-service";

const runId = "10000000-0000-4000-8000-000000000001";
const tenantId = "10000000-0000-4000-8000-000000000002";
const businessId = "10000000-0000-4000-8000-000000000003";
const actorId = "10000000-0000-4000-8000-000000000004";
const leaseToken = "10000000-0000-4000-8000-000000000005";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function page(
  plannedUrl = "https://example.com/",
  state: WebsitePagePlanEntry["state"] = "PENDING",
): WebsitePagePlanEntry {
  return {
    planned_url: plannedUrl,
    source_url: plannedUrl,
    page_kind: plannedUrl.endsWith("pricing") ? "PRICING" : "HOMEPAGE",
    state,
  };
}

function run(overrides: Partial<WebsiteIngestionRun> = {}): WebsiteIngestionRun {
  return {
    id: runId,
    tenant_id: tenantId,
    business_id: businessId,
    canonical_url: "https://example.com/",
    max_pages: 15,
    status: "RUNNING",
    processing_authorization: {
      method: "USER_ATTESTED",
      actor_id: actorId,
      attested_at: "2026-08-29T00:00:00.000Z",
      terms_acknowledged: true,
    },
    domain_ownership: { status: "UNVERIFIED", method: "NONE" },
    robots: {
      allowed: true,
      method: "USER_ATTESTED",
      attested_at: "2026-08-29T00:00:00.000Z",
    },
    lease_token: leaseToken,
    lease_owner: "test-worker",
    lease_expires_at: "2026-08-29T00:02:00.000Z",
    plan_initialized: false,
    planned_pages: [],
    previous_source_versions: [],
    ...overrides,
  };
}

function adapterFor(currentRun: WebsiteIngestionRun = run()) {
  const persistedPlan = currentRun.planned_pages.length ? currentRun.planned_pages : [page()];
  return {
    claim: vi.fn().mockResolvedValue(currentRun),
    plan: vi.fn().mockResolvedValue(persistedPlan),
    heartbeat: vi.fn().mockResolvedValue(undefined),
    checkpoint: vi.fn().mockResolvedValue({ inserted_candidates: 1, page_state: "STAGED" }),
    finish: vi.fn().mockResolvedValue(currentRun.id),
    recordRetry: vi.fn().mockResolvedValue(undefined),
  } satisfies WebsiteIngestionWorkerAdapter;
}

describe("Product Brain website worker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchAuthorizedWebsite.mockResolvedValue({
      html: "<html><title>Example</title><h1>Product</h1></html>",
      final_url: "https://example.com/",
      fetched_at: "2026-08-29T00:00:01.000Z",
      redirect_chain: [],
    });
    mocks.discoverWebsitePages.mockReturnValue([
      { url: "https://example.com/", page_class: "homepage", priority: 100 },
    ]);
    mocks.extractWebsiteStagingCandidates.mockReturnValue({
      extraction_risk_flags: [],
      candidates: [
        {
          candidate_kind: "PRODUCT",
          value: "Example product",
          state: "OBSERVATION",
          source_locator: "HTML:title",
          page_class: "homepage",
        },
      ],
    });
  });

  it("persists a bounded plan and checkpoints each page under one lease", async () => {
    const adapter = adapterFor();
    await expect(
      processProductBrainWebsiteIngestion(runId, { adapter, leaseOwner: "worker-a" }),
    ).resolves.toMatchObject({ status: "SUCCEEDED", pagesProcessed: 1, candidatesStaged: 1 });

    expect(adapter.claim).toHaveBeenCalledWith(runId, "worker-a");
    expect(adapter.plan).toHaveBeenCalledWith(runId, leaseToken, [
      { source_url: "https://example.com/", page_kind: "HOMEPAGE" },
    ]);
    expect(adapter.heartbeat).toHaveBeenCalledWith(runId, leaseToken);
    expect(adapter.checkpoint).toHaveBeenCalledWith(
      runId,
      leaseToken,
      expect.objectContaining({
        plannedUrl: "https://example.com/",
        sourceUrl: "https://example.com/",
        candidates: [
          expect.objectContaining({
            candidate_type: "PRODUCT",
            payload: expect.objectContaining({ promotion_blocked: true }),
          }),
        ],
        metadata: expect.objectContaining({ body_stored: false, raw_html_retained: false }),
      }),
    );
    expect(adapter.finish).toHaveBeenCalledWith(runId, leaseToken, "SUCCEEDED", null);
  });

  it("resumes a persisted plan without refetching completed pages", async () => {
    const adapter = adapterFor(
      run({
        plan_initialized: true,
        planned_pages: [
          page("https://example.com/", "STAGED"),
          page("https://example.com/pricing"),
        ],
      }),
    );
    mocks.fetchAuthorizedWebsite.mockResolvedValueOnce({
      html: "<html><title>Pricing</title></html>",
      final_url: "https://example.com/pricing",
      fetched_at: "2026-08-29T00:01:00.000Z",
      redirect_chain: [],
    });

    await processProductBrainWebsiteIngestion(runId, { adapter });

    expect(adapter.plan).not.toHaveBeenCalled();
    expect(mocks.fetchAuthorizedWebsite).toHaveBeenCalledTimes(1);
    expect(adapter.checkpoint).toHaveBeenCalledTimes(1);
    expect(adapter.checkpoint).toHaveBeenCalledWith(
      runId,
      leaseToken,
      expect.objectContaining({ plannedUrl: "https://example.com/pricing" }),
    );
  });

  it("defers a live foreign lease so crash recovery can reclaim it after expiry", async () => {
    const adapter = adapterFor(
      run({
        status: "LEASE_HELD",
        lease_expires_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    );
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).rejects.toMatchObject({
      name: "RetryAfterError",
      retryAfter: expect.any(String),
    });
    expect(adapter.plan).not.toHaveBeenCalled();
    expect(mocks.fetchAuthorizedWebsite).not.toHaveBeenCalled();
    expect(adapter.checkpoint).not.toHaveBeenCalled();
    expect(adapter.recordRetry).not.toHaveBeenCalled();
  });

  it("releases a retryable failure through the matching lease token", async () => {
    const adapter = adapterFor();
    adapter.checkpoint.mockRejectedValueOnce(new Error("transient checkpoint failure"));
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).rejects.toThrow(
      "transient checkpoint failure",
    );
    expect(adapter.recordRetry).toHaveBeenCalledWith(
      runId,
      leaseToken,
      "transient checkpoint failure",
    );
    expect(adapter.finish).not.toHaveBeenCalled();
  });

  it("does not extract unchanged URL, content, and parser versions", async () => {
    const html = "<html><title>Example</title><h1>Product</h1></html>";
    const adapter = adapterFor(
      run({
        previous_source_versions: [
          {
            canonical_locator: "https://example.com/",
            content_hash: sha256(html),
            parser_version: "PB11_BOUNDED_WEBSITE_V2",
            created_at: "2026-08-28T00:00:00.000Z",
          },
        ],
      }),
    );

    await processProductBrainWebsiteIngestion(runId, { adapter });

    expect(mocks.extractWebsiteStagingCandidates).not.toHaveBeenCalled();
    expect(adapter.checkpoint).toHaveBeenCalledWith(
      runId,
      leaseToken,
      expect.objectContaining({ candidates: [] }),
    );
  });

  it("reprocesses identical V1 content under the V2 parser identity", async () => {
    const html = "<html><title>Example</title><h1>Product</h1></html>";
    const adapter = adapterFor(
      run({
        previous_source_versions: [
          {
            canonical_locator: "https://example.com/",
            content_hash: sha256(html),
            parser_version: "PB11_BOUNDED_WEBSITE_V1",
            created_at: "2026-08-28T00:00:00.000Z",
          },
        ],
      }),
    );

    await processProductBrainWebsiteIngestion(runId, { adapter });

    expect(mocks.extractWebsiteStagingCandidates).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceVersion: expect.objectContaining({
          parser_version: "PB11_BOUNDED_WEBSITE_V2",
        }),
      }),
    );
    expect(adapter.checkpoint).toHaveBeenCalledWith(
      runId,
      leaseToken,
      expect.objectContaining({
        metadata: expect.objectContaining({
          parser_version: "PB11_BOUNDED_WEBSITE_V2",
          parser_sha256: "v2-parser-sha256",
        }),
      }),
    );
  });

  it("terminalizes cancellation detected between claim and checkpoint", async () => {
    const adapter = adapterFor();
    adapter.heartbeat.mockRejectedValueOnce(
      new Error("Cancelled website ingestion cannot continue."),
    );
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).resolves.toMatchObject({
      status: "CANCELLED",
    });
    expect(adapter.finish).toHaveBeenCalledWith(
      runId,
      leaseToken,
      "CANCELLED",
      "CANCELLED_BY_USER",
    );
    expect(adapter.checkpoint).not.toHaveBeenCalled();
  });
});
