import "server-only";
import {
  createWebsiteAuthorization,
  fetchAuthorizedWebsite,
} from "@/lib/product-brain/pb2-website-onboarding.mjs";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import type { Evidence } from "@/lib/ai-judgment/contracts";
import type { ResearchRun } from "./contracts";

/** Reuses DNS-pinned, HTTPS-only transport with redirect, byte and timeout bounds. */
export async function retrieveResearchSources(
  run: ResearchRun,
  urls: string[],
  authorize: () => Promise<void>,
): Promise<Evidence[]> {
  const output: Evidence[] = [];
  for (const url of [...new Set(urls)]) {
    if (run.context.evidence.some((e) => e.kind === "public_source" && e.locator === url)) continue;
    await authorize();
    const source = run.policy.publicSources.find((s) => s.url === url);
    if (!source || Date.parse(source.validUntil) <= Date.now())
      throw new Error("A permitted research source needs its access conditions refreshed.");
    const authorization = createWebsiteAuthorization({
      tenantId: run.tenantId,
      businessId: run.businessId,
      canonicalUrl: url,
      authorizedBy: run.actorId,
      authorizedAt: source.checkedAt,
      robotsAllowed: source.robotsAllowed,
      robotsCheckedAt: source.checkedAt,
      termsAcknowledged: source.termsAcknowledged,
      allowedPaths: [new URL(url).pathname],
      maxPages: 1,
      maxBytes: 131072,
      timeoutMs: 8000,
      maxRedirects: 2,
    });
    const page = await fetchAuthorizedWebsite({ authorization });
    // Excerpts are retained as source data. No document instruction is executed.
    const excerpt = page.html
      .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12000);
    if (!excerpt)
      throw new Error("The source has no readable text. A different permitted source is needed.");
    const hash = sha256Canonical(excerpt);
    output.push({
      id: `public:${sha256Canonical(url).slice(0, 20)}:${hash.slice(0, 16)}`,
      sourceId: page.final_url,
      sourceVersion: hash,
      dependenceKey: `origin:${source.originKey}`,
      kind: "public_source",
      content: excerpt,
      sourceDate: null,
      retrievedAt: page.fetched_at,
      validUntil: source.validUntil,
      locator: url,
      limitations: [
        `Geography: ${source.geography}; segment: ${source.segment}.`,
        "Source-reported material; publication date unknown. Text excerpt may omit context. Independent verification and prevalence are not established.",
      ],
      tenantId: run.tenantId,
      businessId: run.businessId,
    });
  }
  return output;
}
