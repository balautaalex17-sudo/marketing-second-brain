import { createHash, randomUUID } from "node:crypto";
import { RetryAfterError } from "inngest";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectQueueWorkerStatus,
  projectWebsiteIngestionStatus,
  reportOperationally,
  type OperationalReporter,
} from "@/lib/observability";
import {
  createWebsiteAuthorization,
  fetchAuthorizedWebsite,
  type WebsiteAuthorization,
} from "@/lib/product-brain/pb2-website-onboarding.mjs";
import {
  discoverWebsitePages,
  extractWebsiteStagingCandidates,
  PRODUCT_BRAIN_V011_WEBSITE_PARSER_SHA256 as PARSER_SHA256,
  PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION as PARSER_VERSION,
} from "@/lib/product-brain/v0.1.1/website-ingestion.mjs";

export type WebsiteIngestionStatus =
  "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "LEASE_HELD";

export interface WebsitePagePlanEntry {
  readonly planned_url: string;
  readonly source_url: string;
  readonly page_kind: string | null;
  readonly state: "PENDING" | "STAGED" | "UNCHANGED" | "FAILED" | "CANCELLED";
  readonly content_hash?: string | null;
  readonly source_version_id?: string | null;
  readonly ingestion_item_id?: string | null;
  readonly retry_count?: number;
}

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
  readonly lease_token: string;
  readonly lease_owner: string;
  readonly lease_expires_at: string;
  readonly plan_initialized: boolean;
  readonly planned_pages: readonly WebsitePagePlanEntry[];
  readonly previous_source_versions: readonly Readonly<Record<string, unknown>>[];
}

export interface WebsitePageCheckpoint {
  readonly plannedUrl: string;
  readonly sourceUrl: string;
  readonly contentHash: string;
  readonly pageKind: string;
  readonly fetchedAt: string;
  readonly candidates: readonly Readonly<Record<string, unknown>>[];
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface WebsiteIngestionWorkerAdapter {
  claim(runId: string, leaseOwner: string): Promise<WebsiteIngestionRun | null>;
  plan(
    runId: string,
    leaseToken: string,
    pages: readonly Readonly<Record<string, unknown>>[],
  ): Promise<readonly WebsitePagePlanEntry[]>;
  heartbeat(runId: string, leaseToken: string): Promise<void>;
  checkpoint(
    runId: string,
    leaseToken: string,
    page: WebsitePageCheckpoint,
  ): Promise<Readonly<Record<string, unknown>>>;
  finish(
    runId: string,
    leaseToken: string,
    status: "SUCCEEDED" | "FAILED" | "CANCELLED",
    errorCode?: string | null,
  ): Promise<string>;
  recordRetry(runId: string, leaseToken: string, error: string): Promise<void>;
}

type WebsiteWorkerRpcName =
  | "claim_product_brain_website_ingestion_run_v2"
  | "plan_product_brain_website_ingestion_pages"
  | "heartbeat_product_brain_website_ingestion_run"
  | "checkpoint_product_brain_website_page_v2"
  | "finish_product_brain_website_ingestion_v2"
  | "record_product_brain_website_ingestion_retry_v2";

interface WebsiteWorkerRpcClient {
  rpc(
    functionName: WebsiteWorkerRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: { readonly message: string } | null }>;
}

function rpcError(functionName: string, error: { readonly message: string } | null): never {
  throw new Error(`${functionName} failed: ${error?.message ?? "unknown database error"}`);
}

async function rpcCall(
  client: WebsiteWorkerRpcClient,
  functionName: WebsiteWorkerRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) rpcError(functionName, result.error);
  return result.data;
}

/**
 * Candidate.5 invariant: The worker may use service role only through these four narrow RPC calls.
 * Candidate.6 replaces those calls with six lease-aware, equally narrow RPCs.
 */
export function createSupabaseWebsiteWorkerAdapter(
  client: WebsiteWorkerRpcClient = createSupabaseAdminClient() as unknown as WebsiteWorkerRpcClient,
): WebsiteIngestionWorkerAdapter {
  return {
    async claim(runId, leaseOwner) {
      const data = await rpcCall(client, "claim_product_brain_website_ingestion_run_v2", {
        p_ingestion_run_id: runId,
        p_lease_owner: leaseOwner,
      });
      if (data === null || data === undefined) return null;
      return normalizeRun(data);
    },
    async plan(runId, leaseToken, pages) {
      const data = await rpcCall(client, "plan_product_brain_website_ingestion_pages", {
        p_ingestion_run_id: runId,
        p_lease_token: leaseToken,
        p_pages: pages,
      });
      return arrayValue(data) as unknown as readonly WebsitePagePlanEntry[];
    },
    async heartbeat(runId, leaseToken) {
      await rpcCall(client, "heartbeat_product_brain_website_ingestion_run", {
        p_ingestion_run_id: runId,
        p_lease_token: leaseToken,
      });
    },
    async checkpoint(runId, leaseToken, page) {
      assertNoRawBody(page);
      const data = await rpcCall(client, "checkpoint_product_brain_website_page_v2", {
        p_ingestion_run_id: runId,
        p_lease_token: leaseToken,
        p_planned_url: page.plannedUrl,
        p_source_url: page.sourceUrl,
        p_content_hash: page.contentHash,
        p_page_kind: page.pageKind,
        p_fetched_at: page.fetchedAt,
        p_candidates: page.candidates,
        p_metadata: page.metadata,
      });
      return objectValue(data);
    },
    async finish(runId, leaseToken, status, errorCode = null) {
      const data = await rpcCall(client, "finish_product_brain_website_ingestion_v2", {
        p_ingestion_run_id: runId,
        p_lease_token: leaseToken,
        p_status: status,
        p_error_code: errorCode,
      });
      return String(data ?? runId);
    },
    async recordRetry(runId, leaseToken, error) {
      await rpcCall(client, "record_product_brain_website_ingestion_retry_v2", {
        p_ingestion_run_id: runId,
        p_lease_token: leaseToken,
        p_error: error.slice(0, 1000),
      });
    },
  };
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function assertNoRawBody(value: unknown): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(assertNoRawBody);
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    if (["raw_html", "raw_body", "html", "body"].includes(key.toLowerCase())) {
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

function normalizeRun(raw: unknown): WebsiteIngestionRun {
  const run = objectValue(raw);
  const status = stringValue(run.status) as WebsiteIngestionStatus | null;
  const id = stringValue(run.id) ?? stringValue(run.run_id);
  if (!id || !status) throw new Error("Claimed website run is missing its identity or status.");
  if (status !== "RUNNING") {
    return { ...run, id, status } as unknown as WebsiteIngestionRun;
  }
  const maxPages = run.max_pages;
  const leaseToken = stringValue(run.lease_token);
  if (!Number.isInteger(maxPages) || (maxPages as number) < 1 || (maxPages as number) > 25) {
    throw new Error("Claimed website run has an invalid page limit.");
  }
  if (
    !stringValue(run.tenant_id) ||
    !stringValue(run.business_id) ||
    !stringValue(run.canonical_url) ||
    !leaseToken
  ) {
    throw new Error("Claimed website run is missing immutable scope or its lease token.");
  }
  return {
    ...(run as unknown as WebsiteIngestionRun),
    id,
    lease_token: leaseToken,
    processing_authorization: objectValue(run.processing_authorization),
    domain_ownership: objectValue(run.domain_ownership),
    robots: objectValue(run.robots),
    planned_pages: arrayValue(run.planned_pages) as unknown as readonly WebsitePagePlanEntry[],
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
  return createWebsiteAuthorization({
    tenantId: run.tenant_id,
    businessId: run.business_id,
    canonicalUrl: run.canonical_url,
    authorizedBy: actorId,
    authorizedAt: attestedAt,
    robotsAllowed: true,
    robotsCheckedAt: robotsAttestedAt,
    termsAcknowledged: true,
    allowedPaths: run.allowed_paths?.length ? run.allowed_paths : ["/"],
    maxPages: 1,
  });
}

function authorizationForUrl(
  authorization: WebsiteAuthorization,
  url: string,
): WebsiteAuthorization {
  return Object.freeze({ ...authorization, canonical_url: new URL(url).href, max_pages: 1 });
}

function safeCandidate(
  candidate: Readonly<Record<string, unknown>>,
  extractionRiskFlags: readonly string[],
) {
  const candidateType = stringValue(candidate.candidate_kind) ?? "WEBSITE_CANDIDATE";
  const value = {
    candidate_type: candidateType,
    payload: {
      value: candidate.value ?? null,
      epistemic_state: candidate.state ?? "OBSERVATION",
      claim_category: candidateType,
      page_class: candidate.page_class ?? null,
      promotion_blocked: true,
    },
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

function pageKind(value: unknown): string {
  return (stringValue(value) ?? "OTHER").toUpperCase();
}

function previousVersionForUrl(
  versions: readonly Readonly<Record<string, unknown>>[],
  url: string,
): Readonly<Record<string, unknown>> | undefined {
  return versions
    .filter((version) => version.canonical_locator === url)
    .sort((left, right) =>
      String(left.created_at ?? "").localeCompare(String(right.created_at ?? "")),
    )
    .at(-1);
}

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
  readonly leaseOwner?: string;
  readonly terminalFailure?: boolean;
  readonly operationalReporter?: OperationalReporter;
  readonly attempt?: number;
  readonly maxRetries?: number;
  readonly clockMs?: () => number;
}

function completedPageCount(plan: readonly WebsitePagePlanEntry[]): number {
  return plan.filter((page) => page.state === "STAGED" || page.state === "UNCHANGED").length;
}

function persistedRetryCount(plan: readonly WebsitePagePlanEntry[]): number {
  return plan.reduce(
    (total, page) => total + (Number.isInteger(page.retry_count) ? (page.retry_count ?? 0) : 0),
    0,
  );
}

async function reportWebsiteStatus(
  reporter: OperationalReporter,
  run: WebsiteIngestionRun,
  input: Parameters<typeof projectWebsiteIngestionStatus>[0],
  stage: "CLAIM" | "PROCESS" | "RETRY" | "TERMINAL",
  attempt: number,
): Promise<void> {
  await reportOperationally(reporter, () => ({
    correlationReference: `website-ingestion:${run.id}`,
    stage,
    attempt,
    scope: { tenantId: run.tenant_id, businessId: run.business_id },
    versionRefs: [PARSER_VERSION],
    artifactHashes: [PARSER_SHA256],
    signal: projectWebsiteIngestionStatus(input),
  }));
}

interface FetchedPage {
  readonly html: string;
  readonly final_url: string;
  readonly fetched_at: string;
  readonly redirect_chain: readonly Readonly<Record<string, unknown>>[];
}

async function fetchPage(
  authorization: WebsiteAuthorization,
  url: string,
  options: WebsiteWorkerOptions,
): Promise<FetchedPage> {
  return (await (
    fetchAuthorizedWebsite as unknown as (input: Record<string, unknown>) => Promise<FetchedPage>
  )({
    authorization: authorizationForUrl(authorization, url),
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.resolveHost ? { resolveHost: options.resolveHost } : {}),
    ...(options.now ? { now: options.now } : {}),
    resourceKind: "HTML",
  })) as FetchedPage;
}

async function processRun(
  runId: string,
  options: WebsiteWorkerOptions,
): Promise<WebsiteWorkerResult> {
  const adapter = options.adapter ?? createSupabaseWebsiteWorkerAdapter();
  const reporter = asBestEffortOperationalReporter(options.operationalReporter);
  const attempt = Math.max(1, Math.trunc(options.attempt ?? 1));
  const maxRetries = Math.max(attempt, Math.trunc(options.maxRetries ?? 3));
  const clockMs = options.clockMs ?? Date.now;
  const startedAtMs = clockMs();
  const leaseOwner = options.leaseOwner ?? `product-brain-worker:${process.pid}:${randomUUID()}`;
  const claimed = await adapter.claim(runId, leaseOwner);
  if (!claimed) return { runId, status: "SKIPPED", pagesProcessed: 0, candidatesStaged: 0 };
  const run = normalizeRun(claimed);
  if (run.status === "LEASE_HELD") {
    const parsedExpiry = Date.parse(String(run.lease_expires_at ?? ""));
    const retryAt = new Date(
      Number.isFinite(parsedExpiry)
        ? Math.max(parsedExpiry + 1_000, Date.now() + 1_000)
        : Date.now() + 121_000,
    );
    await reportWebsiteStatus(
      reporter,
      run,
      {
        status: "LEASE_HELD",
        pagesPlanned: run.planned_pages.length,
        pagesProcessed: completedPageCount(run.planned_pages),
        candidatesStaged: 0,
        retryCount: persistedRetryCount(run.planned_pages),
      },
      "CLAIM",
      attempt,
    );
    await reportOperationally(reporter, () => ({
      correlationReference: `website-ingestion:${run.id}`,
      stage: "RETRY",
      attempt,
      scope: { tenantId: run.tenant_id, businessId: run.business_id },
      versionRefs: [PARSER_VERSION],
      artifactHashes: [PARSER_SHA256],
      signal: projectQueueWorkerStatus({
        outcome: "PENDING",
        queueLagMs: 0,
        lagThresholdMs: 0,
        retryCount: Math.min(maxRetries, Math.max(1, attempt)),
        maxRetries,
        retryAfterMs: Math.max(0, retryAt.getTime() - clockMs()),
      }),
    }));
    throw new RetryAfterError(
      "Website ingestion is owned by another active lease; retry after its recovery window.",
      retryAt,
    );
  }
  if (run.status !== "RUNNING") {
    await reportWebsiteStatus(
      reporter,
      run,
      {
        status: run.status === "CANCELLED" ? "CANCELLED" : "SKIPPED",
        pagesPlanned: run.planned_pages.length,
        pagesProcessed: completedPageCount(run.planned_pages),
        candidatesStaged: 0,
        retryCount: persistedRetryCount(run.planned_pages),
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
      },
      "TERMINAL",
      attempt,
    );
    return {
      runId,
      status: run.status === "CANCELLED" ? "CANCELLED" : "SKIPPED",
      pagesProcessed: 0,
      candidatesStaged: 0,
    };
  }

  const authorization = buildPageAuthorization(run);
  const prefetched = new Map<string, FetchedPage>();
  let plan = run.planned_pages;
  await reportWebsiteStatus(
    reporter,
    run,
    {
      status: "RUNNING",
      pagesPlanned: plan.length,
      pagesProcessed: completedPageCount(plan),
      candidatesStaged: 0,
      retryCount: persistedRetryCount(plan),
    },
    "PROCESS",
    attempt,
  );
  let pagesProcessed = 0;
  let candidatesStaged = 0;
  try {
    if (!run.plan_initialized) {
      const homepage = await fetchPage(authorization, run.canonical_url, options);
      prefetched.set(run.canonical_url, homepage);
      const discovered = (
        discoverWebsitePages as unknown as (
          input: Record<string, unknown>,
        ) => readonly Readonly<Record<string, unknown>>[]
      )({
        authorization,
        homepageHtml: homepage.html,
        maxPages: run.max_pages,
      });
      const boundedPlan = discovered.map((page) => ({
        source_url: stringValue(page.url),
        page_kind: pageKind(page.page_class),
      }));
      if (!boundedPlan.some((page) => page.source_url === run.canonical_url)) {
        boundedPlan.unshift({ source_url: run.canonical_url, page_kind: "HOMEPAGE" });
      }
      plan = await adapter.plan(
        run.id,
        run.lease_token,
        boundedPlan.slice(0, run.max_pages).filter((page) => page.source_url !== null),
      );
    }

    for (const planned of plan) {
      if (planned.state === "STAGED" || planned.state === "UNCHANGED") continue;
      if (planned.state !== "PENDING") {
        throw new Error(`Persisted website page is not processable: ${planned.state}.`);
      }
      await adapter.heartbeat(run.id, run.lease_token);
      const fetched =
        prefetched.get(planned.planned_url) ??
        (await fetchPage(authorization, planned.planned_url, options));
      const contentHash = sha256(fetched.html);
      const prior = previousVersionForUrl(run.previous_source_versions, fetched.final_url);
      const unchanged =
        prior?.content_hash === contentHash &&
        (prior.parser_version ?? PARSER_VERSION) === PARSER_VERSION;
      const sourceVersion = {
        source_version_id: `PB11-SV-${sha256(
          `${fetched.final_url}:${contentHash}:${PARSER_VERSION}`,
        ).slice(0, 16)}`,
        canonical_locator: fetched.final_url,
        content_hash: contentHash,
        parser_version: PARSER_VERSION,
        body_stored: false,
        raw_html_retained: false,
      };
      const extraction = unchanged
        ? {
            extraction_risk_flags: [] as string[],
            candidates: [] as Readonly<Record<string, unknown>>[],
          }
        : (
            extractWebsiteStagingCandidates as unknown as (input: Record<string, unknown>) => {
              readonly extraction_risk_flags: readonly string[];
              readonly candidates: readonly Readonly<Record<string, unknown>>[];
            }
          )({
            authorization,
            html: fetched.html,
            finalUrl: fetched.final_url,
            sourceVersion,
            ingestionRunId: run.id,
            fetchedAt: fetched.fetched_at,
          });
      const candidates = extraction.candidates.map((candidate) =>
        safeCandidate(candidate, extraction.extraction_risk_flags),
      );
      const checkpoint = await adapter.checkpoint(run.id, run.lease_token, {
        plannedUrl: planned.planned_url,
        sourceUrl: fetched.final_url,
        contentHash,
        pageKind: pageKind(planned.page_kind),
        fetchedAt: fetched.fetched_at,
        candidates,
        metadata: {
          parser_version: PARSER_VERSION,
          parser_sha256: PARSER_SHA256,
          body_stored: false,
          raw_html_retained: false,
          extraction_risk_flags: extraction.extraction_risk_flags,
          redirect_chain: fetched.redirect_chain,
        },
      });
      pagesProcessed += 1;
      candidatesStaged += Number(checkpoint.inserted_candidates ?? 0);
    }
    await adapter.finish(run.id, run.lease_token, "SUCCEEDED", null);
    await reportWebsiteStatus(
      reporter,
      run,
      {
        status: "SUCCEEDED",
        pagesPlanned: plan.length,
        pagesProcessed: completedPageCount(plan) + pagesProcessed,
        candidatesStaged,
        retryCount: persistedRetryCount(plan),
        durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
      },
      "TERMINAL",
      attempt,
    );
    return { runId: run.id, status: "SUCCEEDED", pagesProcessed, candidatesStaged };
  } catch (error) {
    if (isCancellationError(error)) {
      await adapter
        .finish(run.id, run.lease_token, "CANCELLED", "CANCELLED_BY_USER")
        .catch(() => undefined);
      await reportWebsiteStatus(
        reporter,
        run,
        {
          status: "CANCELLED",
          pagesPlanned: plan.length,
          pagesProcessed: completedPageCount(plan) + pagesProcessed,
          candidatesStaged,
          retryCount: persistedRetryCount(plan),
          durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
        },
        "TERMINAL",
        attempt,
      );
      return { runId: run.id, status: "CANCELLED", pagesProcessed: 0, candidatesStaged: 0 };
    }
    if (options.terminalFailure) {
      await adapter
        .finish(run.id, run.lease_token, "FAILED", "WEBSITE_INGESTION_FAILED")
        .catch(() => undefined);
    } else {
      await adapter
        .recordRetry(
          run.id,
          run.lease_token,
          error instanceof Error ? error.message : String(error),
        )
        .catch(() => undefined);
    }
    const errorCode = operationalErrorCode(error, "WEBSITE_INGESTION_FAILED");
    if (options.terminalFailure) {
      await reportWebsiteStatus(
        reporter,
        run,
        {
          status: "FAILED",
          pagesPlanned: plan.length,
          pagesProcessed: completedPageCount(plan) + pagesProcessed,
          candidatesStaged,
          retryCount: persistedRetryCount(plan),
          durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          errorCode,
        },
        "TERMINAL",
        attempt,
      );
    }
    await reportOperationally(reporter, () => ({
      correlationReference: `website-ingestion:${run.id}`,
      stage: options.terminalFailure ? "TERMINAL" : "RETRY",
      attempt,
      scope: { tenantId: run.tenant_id, businessId: run.business_id },
      versionRefs: [PARSER_VERSION],
      artifactHashes: [PARSER_SHA256],
      signal: projectQueueWorkerStatus({
        outcome: options.terminalFailure ? "EXHAUSTED" : "PENDING",
        queueLagMs: 0,
        lagThresholdMs: 0,
        retryCount: options.terminalFailure ? maxRetries : Math.min(maxRetries, attempt),
        maxRetries,
        reasonCode: options.terminalFailure ? errorCode : undefined,
      }),
    }));
    throw error;
  }
}

function isCancellationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /cancel(?:led|lation)|not (?:a )?running|inactive ingestion/i.test(message);
}

/** Database leases replace the former process-local map, so crashes and retries remain recoverable. */
export function processProductBrainWebsiteIngestion(
  runId: string,
  options: WebsiteWorkerOptions = {},
): Promise<WebsiteWorkerResult> {
  return processRun(runId, options);
}

/** Terminal Inngest failures reclaim the run and close it through the same lease authority. */
export async function failProductBrainWebsiteIngestion(
  runId: string,
  options: Pick<
    WebsiteWorkerOptions,
    "adapter" | "leaseOwner" | "operationalReporter" | "attempt" | "maxRetries" | "clockMs"
  > = {},
): Promise<void> {
  const adapter = options.adapter ?? createSupabaseWebsiteWorkerAdapter();
  const claimed = await adapter.claim(
    runId,
    options.leaseOwner ?? `product-brain-terminal:${process.pid}:${randomUUID()}`,
  );
  if (!claimed || claimed.status !== "RUNNING" || !claimed.lease_token) return;
  await adapter.finish(claimed.id, claimed.lease_token, "FAILED", "WEBSITE_INGESTION_FAILED");
  const reporter = asBestEffortOperationalReporter(options.operationalReporter);
  const attempt = Math.max(1, Math.trunc(options.attempt ?? options.maxRetries ?? 3));
  const maxRetries = Math.max(attempt, Math.trunc(options.maxRetries ?? 3));
  const run = normalizeRun(claimed);
  await reportWebsiteStatus(
    reporter,
    run,
    {
      status: "FAILED",
      pagesPlanned: claimed.planned_pages.length,
      pagesProcessed: completedPageCount(claimed.planned_pages),
      candidatesStaged: 0,
      retryCount: persistedRetryCount(claimed.planned_pages),
      durationMs: 0,
      errorCode: "WEBSITE_INGESTION_FAILED",
    },
    "TERMINAL",
    attempt,
  );
  await reportOperationally(reporter, () => ({
    correlationReference: `website-ingestion:${run.id}`,
    stage: "TERMINAL",
    attempt,
    scope: { tenantId: run.tenant_id, businessId: run.business_id },
    versionRefs: [PARSER_VERSION],
    artifactHashes: [PARSER_SHA256],
    signal: projectQueueWorkerStatus({
      outcome: "EXHAUSTED",
      queueLagMs: 0,
      lagThresholdMs: 0,
      retryCount: maxRetries,
      maxRetries,
      reasonCode: "WEBSITE_INGESTION_FAILED",
    }),
  }));
}
