import assert from "node:assert/strict";
import test from "node:test";

import { createWebsiteAuthorization } from "../../lib/product-brain/pb2-website-onboarding.mjs";
import { ingestProductWebsite } from "../../lib/product-brain/v0.1.1/website-ingestion.mjs";

const fixedTime = "2026-08-25T00:00:00.000Z";

function networkResponse(body, init = {}) {
  const result = new Response(body, init);
  Object.defineProperty(result, "remote_address", { value: "93.184.216.34" });
  return result;
}

test("Candidate.5 extracts a redirected homepage once by final canonical URL", async () => {
  const authorization = createWebsiteAuthorization({
    tenantId: "tenant_test",
    businessId: "business_test",
    canonicalUrl: "https://example.com/",
    authorizedBy: "owner_test",
    authorizedAt: fixedTime,
    robotsAllowed: true,
    robotsCheckedAt: fixedTime,
    termsAcknowledged: true,
    allowedPaths: ["/"],
    maxPages: 1,
    maxBytes: 4096,
    timeoutMs: 1000,
    maxRedirects: 2,
  });
  const requested = [];
  const fetchImpl = async (url) => {
    const pathname = new URL(url).pathname;
    requested.push(pathname);
    if (pathname === "/") {
      return networkResponse(null, {
        status: 302,
        headers: { location: "https://example.com/pricing" },
      });
    }
    return networkResponse('<title>Plans</title><h1>Pricing</h1><a href="/pricing">Pricing</a>', {
      status: 200,
      headers: { "content-type": "text/html" },
    });
  };
  Object.defineProperty(fetchImpl, "pb2_pins_address", { value: true });

  const result = await ingestProductWebsite({
    authorization,
    maxPages: 2,
    ingestionRunId: "PB11-RUN-REDIRECT",
    fetchImpl,
    resolveHost: async () => ["93.184.216.34"],
    now: () => fixedTime,
  });

  assert.deepEqual(requested, ["/", "/pricing"]);
  assert.equal(result.pages.length, 1);
  assert.deepEqual(
    result.pages.map((page) => page.url),
    ["https://example.com/pricing"],
  );
  assert.equal(
    new Set(result.candidates.map((candidate) => candidate.candidate_id)).size,
    result.candidates.length,
  );
});
