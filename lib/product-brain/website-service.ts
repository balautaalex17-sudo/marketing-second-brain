import "server-only";

import { z } from "zod";

import { requireTenantContext } from "@/lib/auth/require-user";
import { addSourceVersion, createSource } from "@/lib/memory/services";
import { createWebsiteAuthorization } from "@/lib/product-brain/pb2-website-onboarding.mjs";
import { ingestProductWebsite } from "@/lib/product-brain/v0.1.1/website-ingestion.mjs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface ProductBrainRpcError {
  readonly message: string;
}

interface ProductBrainWebsiteRpcClient {
  rpc(
    functionName:
      | "start_product_brain_ingestion"
      | "record_product_brain_ingestion_item"
      | "finish_product_brain_ingestion"
      | "stage_product_brain_extraction_candidate"
      | "load_product_website_versions",
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<{ readonly data: unknown; readonly error: ProductBrainRpcError | null }>;
}

const inputSchema = z
  .object({
    businessId: z.string().uuid(),
    canonicalUrl: z
      .url()
      .refine((value) => new URL(value).protocol === "https:", "HTTPS is required."),
    maxPages: z.number().int().min(1).max(25).default(15),
    termsAcknowledged: z.literal(true),
    robotsAllowed: z.literal(true),
  })
  .strict();

async function callRpc(
  client: ProductBrainWebsiteRpcClient,
  functionName: Parameters<ProductBrainWebsiteRpcClient["rpc"]>[0],
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const { data, error } = await client.rpc(functionName, args);
  if (error) throw new Error(`Website staging failed: ${error.message}`);
  return data;
}

/**
 * Fetches through PB2's pinned transport, then persists metadata and untrusted
 * candidates only. The extraction code never receives a database client.
 */
export async function ingestBusinessWebsite(rawInput: {
  readonly businessId: string;
  readonly canonicalUrl: string;
  readonly maxPages?: number;
  readonly termsAcknowledged: true;
  readonly robotsAllowed: true;
}) {
  const input = inputSchema.parse(rawInput);
  const tenant = await requireTenantContext();
  const baseClient = await createSupabaseServerClient();
  const { data: business, error: businessError } = await baseClient
    .from("businesses")
    .select("id, name")
    .eq("id", input.businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (businessError || !business) throw new Error("The selected business is not available.");

  const rpc = baseClient as unknown as ProductBrainWebsiteRpcClient;
  const startedAt = new Date().toISOString();
  const runId = z
    .string()
    .uuid()
    .parse(
      await callRpc(rpc, "start_product_brain_ingestion", {
        p_business_id: input.businessId,
        p_source_kind: "WEBSITE",
        p_metadata: { max_pages: input.maxPages, canonical_url: input.canonicalUrl },
      }),
    );

  try {
    const previousSourceVersions = z.array(z.record(z.string(), z.unknown())).parse(
      await callRpc(rpc, "load_product_website_versions", {
        p_business_id: input.businessId,
      }),
    );
    const authorization = createWebsiteAuthorization({
      tenantId: tenant.tenantId,
      businessId: input.businessId,
      canonicalUrl: input.canonicalUrl,
      authorizedBy: tenant.userId,
      authorizedAt: startedAt,
      robotsAllowed: input.robotsAllowed,
      robotsCheckedAt: startedAt,
      termsAcknowledged: input.termsAcknowledged,
      allowedPaths: ["/"],
      maxPages: input.maxPages,
    });
    const result = await ingestProductWebsite({
      authorization,
      maxPages: input.maxPages,
      previousSourceVersions,
      ingestionRunId: runId,
    });

    const { data: existingSource } = await baseClient
      .from("sources")
      .select("id")
      .eq("scope", "BUSINESS")
      .eq("business_id", input.businessId)
      .eq("canonical_url", authorization.canonical_url)
      .maybeSingle();
    const source =
      existingSource ??
      (await createSource({
        scope: "BUSINESS",
        businessId: input.businessId,
        sourceType: "INTERNAL",
        rightsStatus: "USER_OWNED",
        title: `${business.name} website`,
        canonicalUrl: authorization.canonical_url,
        attribution: business.name,
        permittedUse: "Product Brain metadata and review-gated candidate extraction.",
        rightsNotes: "Website ingestion explicitly authorized by an authenticated business member.",
        accessedAt: startedAt,
        metadata: { product_brain_ingestion: true },
      }));

    const itemByOfflineVersion = new Map<string, string>();
    for (const sourceVersion of result.source_versions) {
      const canonicalVersion = await addSourceVersion({
        sourceId: source.id,
        versionLabel: `pb-v011-${sourceVersion.content_hash.slice(0, 20)}`,
        contentHash: sourceVersion.content_hash,
        retrievedAt: sourceVersion.created_at,
        locator: sourceVersion.canonical_locator,
        notes: `Parser ${sourceVersion.parser_version}; raw body not retained.`,
        provenance: {
          parser_version: sourceVersion.parser_version,
          body_stored: false,
          raw_html_retained: false,
        },
      });
      const page = result.pages.find(
        (candidatePage) => candidatePage.source_version_id === sourceVersion.source_version_id,
      );
      const itemId = z
        .string()
        .uuid()
        .parse(
          await callRpc(rpc, "record_product_brain_ingestion_item", {
            p_ingestion_run_id: runId,
            p_source_url: sourceVersion.canonical_locator,
            p_content_hash: sourceVersion.content_hash,
            p_page_kind: typeof page?.page_class === "string" ? page.page_class : "OTHER",
            p_fetched_at: sourceVersion.created_at,
            p_source_version_id: canonicalVersion.id,
            p_metadata: {
              parser_version: sourceVersion.parser_version,
              raw_html_retained: false,
            },
          }),
        );
      itemByOfflineVersion.set(sourceVersion.source_version_id, itemId);
    }

    for (const candidate of result.candidates) {
      const itemId = itemByOfflineVersion.get(candidate.source_version_id);
      if (!itemId) continue;
      const page = result.pages.find(
        (candidatePage) => candidatePage.source_version_id === candidate.source_version_id,
      );
      await callRpc(rpc, "stage_product_brain_extraction_candidate", {
        p_ingestion_item_id: itemId,
        p_candidate_type: candidate.candidate_kind,
        p_payload: {
          value: candidate.value,
          epistemic_state: candidate.state,
          claim_category: candidate.candidate_kind,
          page_class: candidate.page_class,
          promotion_blocked: true,
        },
        p_confidence: candidate.state === "OBSERVATION" ? 0.65 : 0.5,
        p_prompt_injection_flags: Array.isArray(page?.extraction_risk_flags)
          ? page.extraction_risk_flags
          : [],
        p_source_locator: candidate.source_locator,
      });
    }

    await callRpc(rpc, "finish_product_brain_ingestion", {
      p_ingestion_run_id: runId,
      p_status: "SUCCEEDED",
      p_error_code: null,
    });
    return {
      runId,
      pages: result.pages.length,
      candidates: result.candidates.length,
      promptInjectionFlags: result.extraction_risk_flags,
      rawHtmlRetained: false,
      noAuthoritativeWrites: true,
    };
  } catch (error) {
    await callRpc(rpc, "finish_product_brain_ingestion", {
      p_ingestion_run_id: runId,
      p_status: "FAILED",
      p_error_code: "WEBSITE_INGESTION_FAILED",
    }).catch(() => undefined);
    throw error;
  }
}
