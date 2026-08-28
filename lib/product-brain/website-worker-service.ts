import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  createWebsiteAuthorization,
  type WebsiteAuthorization,
} from "@/lib/product-brain/pb2-website-onboarding.mjs";
import { ingestProductWebsite } from "@/lib/product-brain/v0.1.1/website-ingestion.mjs";

export type WebsiteIngestionStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";

export interface WebsiteIngestionRun {
  readonly id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly canonical_url: string;
  readonly max_pages: number;
  readonly status: WebsiteIngestionStatus;
  readonly processing_authorization: Readonly<Record<string, unknown>>;
  readonly domain_ownership: Readonly<Record<string, unknown>>;
  readonly robots: Readonly<Record<string, unknown>>;
  readonly allowed_paths?: readonly string[];
  readonly previous_source_versions?: readonly Readonly<Record<string, unknown>>[];
}

export interface WebsitePageCheckpoint {
  readonly sourceUrl: string;
  readonly contentHash: string;
  readonly pageKind: string;
  readonly fetchedAt: string;
  readonly candidates: readonly Readonly<Record<string, unknown>>[];
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface WebsiteIngestionWorkerAdapter {
  /** Atomically claims an existing run and returns its canonical, immutable scope. */
  claim(runId: string): Promise<WebsiteIngestionRun | null>;
  /** Upserts one page, its source-version metadata, and review-gated candidates. */
  checkpoint(runId: string, page: WebsitePageCheckpoint): Promise<unknown>;
  /** Changes a claimed run to a terminal status. */
  finish(
    runId: string,
    status: Exclude<WebsiteIngestionStatus, "QUEUED" | "RUNNING">,
    errorCode?: string | null,
  ): Promise<string>;
  /** Records a retryable error without changing a run out of RUNNING state. */
  recordRetry?(runId: string, error: string): Promise<void>;
}

interface WebsiteWorkerRpcClient {
  rpc(
    functionName:
      | "claim_product_brain_website_ingestion_run"
      | "checkpoint_product_brain_website_page"
      | "finish_product_brain_website_ingestion"
      | "record_product_brain_website_ingestion_retry",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: { readonly message: string } | null }>;
}

function rpcError(functionName: string, error: { readonly message: string } | null): never {
  throw new Error(`${functionName} failed: ${error?.message ?? "unknown database error"}`);
}

async function rpcCall(
  client: WebsiteWorkerRpcClient,
  functionName: Parameters<WebsiteWorkerRpcClient["rpc"]>[0],
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) rpcError(functionName, result.error);
  return result.data;
}

/** The worker may use service role only through these four narrow RPC calls. */
export function createSupabaseWebsiteWorkerAdapter(
  client: WebsiteWorkerRpcClient = createSupabaseAdminClient() as unknown as WebsiteWorkerRpcClient,
): WebsiteIngestionWorkerAdapter {
  return {
    async claim(runId) {
      const data = await rpcCall(client, "claim_product_brain_website_ingestion_run", {
        p_ingestion_run_id: runId,
      });
      if (data === null || data === undefined) return null;
      const value = data as Readonly<Record<string, unknown>>;
      const nested = value.run;
      const canonical = (nested && typeof nested === "object" ? nested : value) as Readonly<
        Record<string, unknown>
      >;
      // The RPC deliberately uses an explicit run_id key. Keep the adapter
      // boundary tolerant of that wire shape while the worker uses `id`.
      return {
        ...canonical,
        id: canonical.id ?? canonical.run_id,
      } as WebsiteIngestionRun;
    },
    async checkpoint(runId, page) {
      assertNoRawBody(page);
      return rpcCall(client, "checkpoint_product_brain_website_page", {
        p_ingestion_run_id: runId,
        p_source_url: page.sourceUrl,
        p_content_hash: page.contentHash,
        p_page_kind: page.pageKind,
        p_fetched_at: page.fetchedAt,
        p_candidates: page.candidates,
        p_metadata: page.metadata,
      });
    },
    async finish(runId, status, errorCode = null) {
      const data = await rpcCall(client, "finish_product_brain_website_ingestion", {
        p_ingestion_run_id: runId,
        p_status: status,
        p_error_code: errorCode,
      });
      return String(data ?? runId);
    },
    async recordRetry(runId, error) {
      await rpcCall(client, "record_product_brain_website_ingestion_retry", {
        p_ingestion_run_id: runId,
        p_error: error.slice(0, 2000),
      });
    },
  };
}

function assertNoRawBody(value: unknown): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(assertNoRawBody);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    const normalized = key.toLowerCase();
    if (["raw_html", "raw_body", "html", "body"].includes(normalized)) {
      throw new Error("Website worker cannot checkpoint raw page bodies.");
    }
    assertNoRawBody(child);
  }
}

function objectValue(value: unknown): Readonly<Record<string, unknown>> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)
    : {};
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function arrayValue(value: unknown): readonly Readonly<Record<string, unknown>>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Readonly<Record<string, unknown>> =>
        Boolean(item && typeof item === "object" && !Array.isArray(item)),
      )
    : [];
}

function normalizeRun(raw: WebsiteIngestionRun): WebsiteIngestionRun {
  const run = objectValue(raw);
  const status = run.status;
  if (status !== "RUNNING") {
    // Claim is intentionally strict. A replay after completion/cancellation is
    // a no-op and must never stage another candidate.
    return {
      ...run,
      status: (status ?? "CANCELLED") as WebsiteIngestionStatus,
    } as WebsiteIngestionRun;
  }
  const maxPages = run.max_pages;
  if (!Number.isInteger(maxPages) || (maxPages as number) < 1 || (maxPages as number) > 25) {
    throw new Error("Claimed website run has an invalid page limit.");
  }
  const runId = stringValue(run.id) ?? stringValue(run.run_id);
  if (!runId || !stringValue(run.tenant_id) || !stringValue(run.business_id)) {
    throw new Error("Claimed website run is missing immutable scope.");
  }
  if (!stringValue(run.canonical_url)) throw new Error("Claimed website run has no canonical URL.");
  return {
    ...(run as unknown as WebsiteIngestionRun),
    id: runId,
    processing_authorization: objectValue(run.processing_authorization),
    domain_ownership: objectValue(run.domain_ownership),
    robots: objectValue(run.robots),
    previous_source_versions: arrayValue(run.previous_source_versions),
  };
}

function buildPageAuthorization(run: WebsiteIngestionRun): WebsiteAuthorization {
  const processing = objectValue(run.processing_authorization);
  const robots = objectValue(run.robots);
  const actorId = stringValue(processing.actor_id) ?? stringValue(processing.actorId);
  const attestedAt = stringValue(processing.attested_at) ?? stringValue(processing.attestedAt);
  const robotsAttestedAt = stringValue(robots.attested_at) ?? attestedAt;
  if (!actorId || !attestedAt || !robotsAttestedAt) {
    throw new Error("Website run is missing authenticated authorization provenance.");
  }
  if (robots.method !== "USER_ATTESTED" || robots.allowed !== true) {
    throw new Error("Website run does not contain a user-attested robots authorization.");
  }
  if (processing.method !== "USER_ATTESTED" || processing.terms_acknowledged !== true) {
    throw new Error("Website run does not contain a user-attested processing authorization.");
  }

  // PB2 authorizes one network fetch at a time. The requested batch limit is
  // deliberately not passed through as the transport max_pages value.
  return createWebsiteAuthorization({
    tenantId: run.tenant_id,
    businessId: run.business_id,
    canonicalUrl: run.canonical_url,
    authorizedBy: actorId,
    authorizedAt: attestedAt,
    robotsAllowed: true,
    // PB2's field predates the explicit provenance object. Its timestamp is
    // populated from the attestation and is never described as an automated
    // robots.txt fetch by this worker.
    robotsCheckedAt: robotsAttestedAt,
    termsAcknowledged: true,
    allowedPaths: run.allowed_paths?.length ? run.allowed_paths : ["/"],
    maxPages: 1,
  });
}

function safeCandidate(
  candidate: Readonly<Record<string, unknown>>,
  extractionRiskFlags: readonly string[],
) {
  // The checkpoint RPC accepts only review-gated candidate records. In
  // particular, payload is data, never an approval/authority instruction;
  // database review remains the only promotion path.
  const candidateType = stringValue(candidate.candidate_kind) ?? "WEBSITE_CANDIDATE";
  const payload = {
    value: candidate.value ?? null,
    epistemic_state: candidate.state ?? "OBSERVATION",
    claim_category: candidateType,
    page_class: candidate.page_class ?? null,
    promotion_blocked: true,
  };
  const value = {
    candidate_type: candidateType,
    payload,
    confidence:
      typeof candidate.confidence === "number"
        ? candidate.confidence
        : candidate.state === "OBSERVATION"
          ? 0.65
          : 0.5,
    prompt_injection_flags: extractionRiskFlags,
    source_locator: candidate.source_locator ?? null,
  };
  assertNoRawBody(value);
  return value;
}

function safePageMetadata(
  page: Readonly<Record<string, unknown>>,
  sourceVersion: Readonly<Record<string, unknown>> | undefined,
) {
  const metadata = {
    ingestion_page_status: page.status ?? "NEW",
    source_version_id: page.source_version_id ?? sourceVersion?.source_version_id ?? null,
    parser_version: sourceVersion?.parser_version ?? null,
    parser_sha256: sourceVersion?.parser_sha256 ?? null,
    body_stored: false,
    raw_html_retained: false,
    extraction_risk_flags: Array.isArray(page.extraction_risk_flags)
      ? page.extraction_risk_flags
      : [],
    redirect_chain: Array.isArray(page.redirect_chain) ? page.redirect_chain : [],
  };
  assertNoRawBody(metadata);
  return metadata;
}

const inFlightRuns = new Map<string, Promise<WebsiteWorkerResult>>();

export interface WebsiteWorkerResult {
  readonly runId: string;
  readonly status: "SUCCEEDED" | "CANCELLED" | "SKIPPED";
  readonly pagesProcessed: number;
  readonly candidatesStaged: number;
}

export interface WebsiteWorkerOptions {
  readonly adapter?: WebsiteIngestionWorkerAdapter;
  readonly fetchImpl?: unknown;
  readonly resolveHost?: unknown;
  readonly now?: Date | string | (() => Date | string);
  /** Used by direct tests or a terminal Inngest failure handler. */
  readonly terminalFailure?: boolean;
}

async function processRun(
  runId: string,
  options: WebsiteWorkerOptions,
): Promise<WebsiteWorkerResult> {
  const adapter = options.adapter ?? createSupabaseWebsiteWorkerAdapter();
  const claimed = await adapter.claim(runId);
  if (!claimed) return { runId, status: "SKIPPED", pagesProcessed: 0, candidatesStaged: 0 };
  const run = normalizeRun(claimed);
  if (run.status !== "RUNNING") {
    return {
      runId,
      status: run.status === "CANCELLED" ? "CANCELLED" : "SKIPPED",
      pagesProcessed: 0,
      candidatesStaged: 0,
    };
  }

  try {
    const authorization = buildPageAuthorization(run);
    const ingestion = await (
      ingestProductWebsite as unknown as (input: Record<string, unknown>) => Promise<{
        readonly status: string;
        readonly pages: readonly Readonly<Record<string, unknown>>[];
        readonly source_versions: readonly Readonly<Record<string, unknown>>[];
        readonly candidates: readonly Readonly<Record<string, unknown>>[];
        readonly extraction_risk_flags: readonly string[];
      }>
    )({
      authorization,
      maxPages: run.max_pages,
      previousSourceVersions: run.previous_source_versions ?? [],
      ingestionRunId: run.id,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      ...(options.resolveHost ? { resolveHost: options.resolveHost } : {}),
      ...(options.now ? { now: options.now } : {}),
    });
    if (ingestion.status !== "STAGING_ONLY")
      throw new Error("Website extraction returned an invalid status.");
    if (ingestion.pages.length > run.max_pages)
      throw new Error("Website extraction exceeded the run page limit.");

    let candidatesStaged = 0;
    for (const page of ingestion.pages) {
      const sourceVersion = ingestion.source_versions.find(
        (candidate) => candidate.source_version_id === page.source_version_id,
      );
      const sourceUrl = stringValue(page.url) ?? stringValue(sourceVersion?.canonical_locator);
      const contentHash =
        stringValue(page.content_hash) ?? stringValue(sourceVersion?.content_hash);
      const fetchedAt =
        stringValue(sourceVersion?.created_at) ??
        stringValue(page.fetched_at) ??
        new Date().toISOString();
      if (!sourceUrl || !contentHash)
        throw new Error("Website page checkpoint is missing URL or content hash.");
      const pageRiskFlags = Array.isArray(page.extraction_risk_flags)
        ? page.extraction_risk_flags.filter((flag): flag is string => typeof flag === "string")
        : ingestion.extraction_risk_flags;
      const pageCandidates = ingestion.candidates
        .filter((candidate) => candidate.source_version_id === page.source_version_id)
        .map((candidate) => safeCandidate(candidate, pageRiskFlags));
      await adapter.checkpoint(run.id, {
        sourceUrl,
        contentHash,
        pageKind: stringValue(page.page_class) ?? "OTHER",
        fetchedAt,
        candidates: pageCandidates,
        metadata: safePageMetadata(page, sourceVersion),
      });
      candidatesStaged += pageCandidates.length;
    }
    await adapter.finish(run.id, "SUCCEEDED", null);
    return {
      runId: run.id,
      status: "SUCCEEDED",
      pagesProcessed: ingestion.pages.length,
      candidatesStaged,
    };
  } catch (error) {
    if (isCancellationError(error)) {
      // Cancellation can be requested between claim and a page checkpoint.
      // Terminalize through the same idempotent RPC so a successful worker
      // invocation never leaves a cancelled run stuck in RUNNING.
      await adapter.finish(run.id, "CANCELLED", "CANCELLED_BY_USER").catch(() => undefined);
      return { runId: run.id, status: "CANCELLED", pagesProcessed: 0, candidatesStaged: 0 };
    }
    if (options.terminalFailure) {
      await adapter.finish(run.id, "FAILED", "WEBSITE_INGESTION_FAILED").catch(() => undefined);
    } else {
      if (adapter.recordRetry) {
        await adapter
          .recordRetry(run.id, error instanceof Error ? error.message : String(error))
          .catch(() => undefined);
      }
    }
    throw error;
  }
}

function isCancellationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /cancel(?:led|lation)|not (?:a )?running|inactive ingestion/i.test(message);
}

/**
 * Run-scoped idempotency guard. Concurrent duplicate events share one promise;
 * terminal database upserts make sequential replays safe as well.
 */
export function processProductBrainWebsiteIngestion(
  runId: string,
  options: WebsiteWorkerOptions = {},
): Promise<WebsiteWorkerResult> {
  const existing = inFlightRuns.get(runId);
  if (existing) return existing;
  const work = processRun(runId, options);
  const tracked = work.finally(() => {
    if (inFlightRuns.get(runId) === tracked) inFlightRuns.delete(runId);
  });
  inFlightRuns.set(runId, tracked);
  return tracked;
}
