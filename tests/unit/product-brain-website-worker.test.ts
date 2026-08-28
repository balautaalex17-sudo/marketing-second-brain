import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { ingestProductWebsite } = vi.hoisted(() => ({ ingestProductWebsite: vi.fn() }));
vi.mock("@/lib/product-brain/v0.1.1/website-ingestion.mjs", () => ({ ingestProductWebsite }));

import {
  processProductBrainWebsiteIngestion,
  type WebsiteIngestionRun,
  type WebsiteIngestionWorkerAdapter,
} from "@/lib/product-brain/website-worker-service";

const runId = "10000000-0000-4000-8000-000000000001";
const tenantId = "10000000-0000-4000-8000-000000000002";
const businessId = "10000000-0000-4000-8000-000000000003";
const actorId = "10000000-0000-4000-8000-000000000004";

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
    ...overrides,
  };
}

function ingestionResult() {
  return {
    status: "STAGING_ONLY",
    pages: [
      {
        url: "https://example.com/",
        source_version_id: "offline-version-1",
        content_hash: "a".repeat(64),
        page_class: "homepage",
        status: "NEW",
      },
    ],
    source_versions: [
      {
        source_version_id: "offline-version-1",
        canonical_locator: "https://example.com/",
        content_hash: "a".repeat(64),
        created_at: "2026-08-29T00:00:01.000Z",
        parser_version: "PB11_BOUNDED_WEBSITE_V1",
        parser_sha256: "b".repeat(64),
        body_stored: false,
        raw_html_retained: false,
      },
    ],
    candidates: [
      {
        candidate_id: "candidate-1",
        source_version_id: "offline-version-1",
        candidate_kind: "PRODUCT",
        value: "Example product",
        state: "OBSERVATION",
        source_locator: "HTML:title",
        page_class: "homepage",
      },
    ],
    extraction_risk_flags: [],
  };
}

function adapterFor(currentRun: WebsiteIngestionRun = run()) {
  return {
    claim: vi.fn().mockResolvedValue(currentRun),
    checkpoint: vi.fn().mockResolvedValue({ itemId: "item-1", candidateIds: ["candidate-1"] }),
    finish: vi.fn().mockResolvedValue(currentRun.id),
    recordRetry: vi.fn().mockResolvedValue(undefined),
  } satisfies WebsiteIngestionWorkerAdapter & { recordRetry: ReturnType<typeof vi.fn> };
}

describe("Product Brain website worker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ingestProductWebsite.mockResolvedValue(ingestionResult());
  });

  it("claims a run and preserves one-page PB2 transport authorization for a 15-page batch", async () => {
    const adapter = adapterFor();
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).resolves.toMatchObject({
      status: "SUCCEEDED",
      pagesProcessed: 1,
      candidatesStaged: 1,
    });

    expect(ingestProductWebsite).toHaveBeenCalledWith(
      expect.objectContaining({ maxPages: 15, ingestionRunId: runId }),
    );
    expect(ingestProductWebsite.mock.calls[0][0].authorization).toMatchObject({
      max_pages: 1,
      canonical_url: "https://example.com/",
    });
    expect(adapter.checkpoint).toHaveBeenCalledWith(
      runId,
      expect.objectContaining({
        candidates: [
          expect.objectContaining({
            candidate_type: "PRODUCT",
            payload: expect.objectContaining({
              claim_category: "PRODUCT",
              promotion_blocked: true,
            }),
            prompt_injection_flags: [],
          }),
        ],
        metadata: expect.objectContaining({ body_stored: false, raw_html_retained: false }),
      }),
    );
  });

  it("shares one in-flight execution across concurrent duplicate events", async () => {
    const adapter = adapterFor();
    let resolveIngestion: ((value: ReturnType<typeof ingestionResult>) => void) | undefined;
    ingestProductWebsite.mockReturnValue(
      new Promise((resolve) => {
        resolveIngestion = resolve;
      }),
    );
    const first = processProductBrainWebsiteIngestion(runId, { adapter });
    const second = processProductBrainWebsiteIngestion(runId, { adapter });
    await Promise.resolve();
    await Promise.resolve();
    resolveIngestion?.(ingestionResult());
    await expect(Promise.all([first, second])).resolves.toHaveLength(2);
    expect(adapter.claim).toHaveBeenCalledTimes(1);
    expect(adapter.checkpoint).toHaveBeenCalledTimes(1);
    expect(adapter.finish).toHaveBeenCalledTimes(1);
  });

  it("records a retryable partial failure without terminalizing the run", async () => {
    const adapter = adapterFor();
    adapter.checkpoint.mockRejectedValueOnce(new Error("transient checkpoint failure"));
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).rejects.toThrow(
      "transient checkpoint failure",
    );
    expect(adapter.recordRetry).toHaveBeenCalledWith(runId, "transient checkpoint failure");
    expect(adapter.finish).not.toHaveBeenCalled();

    adapter.checkpoint.mockResolvedValue({ itemId: "item-1", candidateIds: ["candidate-1"] });
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).resolves.toMatchObject({
      status: "SUCCEEDED",
    });
    expect(adapter.finish).toHaveBeenCalledWith(runId, "SUCCEEDED", null);
  });

  it("does not stage a cancelled or already terminal run", async () => {
    const adapter = adapterFor(run({ status: "CANCELLED" }));
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).resolves.toMatchObject({
      status: "CANCELLED",
    });
    expect(ingestProductWebsite).not.toHaveBeenCalled();
    expect(adapter.checkpoint).not.toHaveBeenCalled();
  });

  it("terminalizes cancellation requested during extraction", async () => {
    const adapter = adapterFor();
    ingestProductWebsite.mockRejectedValueOnce(
      new Error("Only an active, non-cancelled website run may checkpoint pages."),
    );
    await expect(processProductBrainWebsiteIngestion(runId, { adapter })).resolves.toMatchObject({
      status: "CANCELLED",
    });
    expect(adapter.finish).toHaveBeenCalledWith(runId, "CANCELLED", "CANCELLED_BY_USER");
    expect(adapter.checkpoint).not.toHaveBeenCalled();
  });
});
