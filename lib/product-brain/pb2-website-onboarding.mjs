import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import https from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";

const MAX_BYTES_HARD_LIMIT = 524288;
const MAX_TIMEOUT_MS = 10000;
const MAX_REDIRECTS_HARD_LIMIT = 3;
const PARSER_VERSION = "PB2_SAFE_HTML_METADATA_V1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function fail(message) {
  throw new Error(message);
}

function requireText(value, field) {
  if (typeof value !== "string" || value.trim() === "") fail(`${field} is required.`);
  return value.trim();
}

function isoTime(value, field) {
  const text = requireText(value, field);
  if (Number.isNaN(Date.parse(text))) fail(`${field} must be an ISO timestamp.`);
  return text;
}

function canonicalHttpsUrl(value, field) {
  let url;
  try {
    url = new URL(requireText(value, field));
  } catch {
    fail(`${field} must be a valid HTTPS URL.`);
  }
  if (url.protocol !== "https:") fail(`${field} must use HTTPS.`);
  if (url.username || url.password) fail(`${field} must not contain credentials.`);
  url.hash = "";
  return url;
}

function validateAllowedPaths(allowedPaths) {
  if (!Array.isArray(allowedPaths) || allowedPaths.length === 0)
    fail("allowedPaths must contain at least one path.");
  const normalized = [
    ...new Set(
      allowedPaths.map((path) => {
        if (
          typeof path !== "string" ||
          !path.startsWith("/") ||
          path.startsWith("//") ||
          /[?#]/.test(path)
        ) {
          fail("allowedPaths must contain absolute URL paths only.");
        }
        return path === "/" ? path : path.replace(/\/+$/, "");
      }),
    ),
  ];
  return normalized;
}

function pathAllowed(pathname, allowedPaths) {
  return allowedPaths.some(
    (allowedPath) =>
      allowedPath === "/" || pathname === allowedPath || pathname.startsWith(`${allowedPath}/`),
  );
}

function isBlockedIpv4(address) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255))
    return true;
  const [first, second] = parts;
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19 || second === 51)) ||
    (first === 203 && second === 0) ||
    first >= 224
  );
}

function parseIpv6Words(address) {
  let normalized = address
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .split("%")[0];
  if (isIP(normalized) !== 6) return null;

  const ipv4Tail = normalized.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  if (ipv4Tail) {
    if (isIP(ipv4Tail) !== 4) return null;
    const bytes = ipv4Tail.split(".").map(Number);
    normalized = `${normalized.slice(0, -ipv4Tail.length)}${((bytes[0] << 8) | bytes[1]).toString(16)}:${((bytes[2] << 8) | bytes[3]).toString(16)}`;
  }

  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const omitted = halves.length === 2 ? 8 - left.length - right.length : 0;
  const groups = [...left, ...Array(Math.max(0, omitted)).fill("0"), ...right];
  if (
    groups.length !== 8 ||
    omitted < 0 ||
    groups.some((group) => !/^[a-f0-9]{1,4}$/.test(group))
  ) {
    return null;
  }
  return groups.map((group) => Number.parseInt(group, 16));
}

function isBlockedIpv6(address) {
  const words = parseIpv6Words(address);
  if (!words) return true;
  const allZero = words.every((word) => word === 0);
  const loopback = words.slice(0, 7).every((word) => word === 0) && words[7] === 1;
  if (allZero || loopback) return true;

  const ipv4Compatible = words.slice(0, 6).every((word) => word === 0);
  const ipv4Mapped = words.slice(0, 5).every((word) => word === 0) && words[5] === 0xffff;
  if (ipv4Compatible || ipv4Mapped) {
    const embeddedIpv4 = [words[6] >> 8, words[6] & 0xff, words[7] >> 8, words[7] & 0xff].join(".");
    return isBlockedIpv4(embeddedIpv4);
  }

  const first = words[0];
  return (
    (first === 0x2001 && words[1] === 0x0000) ||
    first === 0x2002 ||
    ((words[4] === 0 || words[4] === 0x0200) && words[5] === 0x5efe) ||
    (first & 0xfe00) === 0xfc00 ||
    (first & 0xffc0) === 0xfe80 ||
    (first & 0xffc0) === 0xfec0 ||
    (first & 0xff00) === 0xff00 ||
    (first & 0xe000) !== 0x2000 ||
    (first === 0x2001 && words[1] === 0x0db8)
  );
}

function assertPublicAddress(address) {
  const value = typeof address === "string" ? address : address?.address;
  const family = isIP(value ?? "");
  if (!family) fail(`DNS resolution returned an invalid address: ${String(value)}.`);
  if ((family === 4 && isBlockedIpv4(value)) || (family === 6 && isBlockedIpv6(value))) {
    fail(`Blocked private, loopback, link-local, multicast, or unspecified target: ${value}.`);
  }
}

function normalizeResolvedAddresses(resolvedAddresses) {
  if (!Array.isArray(resolvedAddresses) || resolvedAddresses.length === 0)
    fail("Target resolution returned no addresses.");
  return resolvedAddresses.map((entry) => (typeof entry === "string" ? entry : entry?.address));
}

function assertPublicHostname(hostname) {
  const normalized = hostname.toLowerCase();
  const ipHostname = normalized.replace(/^\[|\]$/g, "");
  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    isIP(ipHostname)
  ) {
    fail("Website target host is private or non-public.");
  }
}

function timestampNow(now) {
  const value = typeof now === "function" ? now() : (now ?? new Date());
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) fail("now must produce a valid time.");
  return date.toISOString();
}

function authorizationUrl(authorization) {
  if (!authorization || typeof authorization !== "object")
    fail("Website authorization is required.");
  requireText(authorization.tenant_id, "authorization.tenant_id");
  requireText(authorization.business_id, "authorization.business_id");
  const url = canonicalHttpsUrl(authorization.canonical_url, "authorization.canonical_url");
  if (authorization.canonical_origin !== url.origin)
    fail("Authorization canonical origin does not match canonical URL.");
  if (authorization.robots_allowed !== true || !timestamp(authorization.robots_checked_at))
    fail("Robots authorization is missing or stale.");
  if (authorization.terms_acknowledged !== true) fail("Terms acknowledgement is required.");
  requireText(authorization.authorized_by, "authorization.authorized_by");
  if (!timestamp(authorization.authorized_at))
    fail("authorization.authorized_at must be an ISO timestamp.");
  if (authorization.max_pages !== 1) fail("PB2 v0.1 permits exactly one page.");
  if (
    !Number.isInteger(authorization.max_bytes) ||
    authorization.max_bytes < 1 ||
    authorization.max_bytes > MAX_BYTES_HARD_LIMIT
  )
    fail("max_bytes exceeds the PB2 v0.1 cap.");
  if (
    !Number.isInteger(authorization.timeout_ms) ||
    authorization.timeout_ms < 1 ||
    authorization.timeout_ms > MAX_TIMEOUT_MS
  )
    fail("timeout_ms exceeds the PB2 v0.1 cap.");
  if (
    !Number.isInteger(authorization.max_redirects) ||
    authorization.max_redirects < 0 ||
    authorization.max_redirects > MAX_REDIRECTS_HARD_LIMIT
  )
    fail("max_redirects exceeds the PB2 v0.1 cap.");
  const allowedPaths = validateAllowedPaths(authorization.allowed_paths);
  if (!pathAllowed(url.pathname, allowedPaths))
    fail("Canonical URL is outside the authorized path allowlist.");
  return { url, allowedPaths };
}

function timestamp(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Create an explicit, narrow, one-page authorization record. */
export function createWebsiteAuthorization({
  tenantId,
  businessId,
  canonicalUrl,
  authorizedBy,
  authorizedAt,
  robotsAllowed,
  robotsCheckedAt,
  termsAcknowledged,
  allowedPaths = ["/"],
  maxPages = 1,
  maxBytes = 262144,
  timeoutMs = 5000,
  maxRedirects = 2,
}) {
  const tenant_id = requireText(tenantId, "tenantId");
  const business_id = requireText(businessId, "businessId");
  const url = canonicalHttpsUrl(canonicalUrl, "canonicalUrl");
  assertPublicHostname(url.hostname);
  const authorization = {
    authorization_id: `PB2-WEB-AUTH-${sha256(`${tenant_id}:${business_id}:${url.href}:${authorizedAt}`).slice(0, 16)}`,
    tenant_id,
    business_id,
    canonical_url: url.href,
    canonical_origin: url.origin,
    authorized_by: requireText(authorizedBy, "authorizedBy"),
    authorized_at: isoTime(authorizedAt, "authorizedAt"),
    robots_allowed: robotsAllowed === true,
    robots_checked_at: isoTime(robotsCheckedAt, "robotsCheckedAt"),
    terms_acknowledged: termsAcknowledged === true,
    allowed_paths: validateAllowedPaths(allowedPaths),
    max_pages: maxPages,
    max_bytes: maxBytes,
    timeout_ms: timeoutMs,
    max_redirects: maxRedirects,
  };
  authorizationUrl(authorization);
  return Object.freeze(authorization);
}

function assertWebsiteTargetShapeAllowed(url, authorization) {
  const { url: canonicalUrl, allowedPaths } = authorizationUrl(authorization);
  const target = canonicalHttpsUrl(url instanceof URL ? url.href : url, "website target");
  if (target.origin !== canonicalUrl.origin)
    fail("Website target must remain on the canonical origin.");
  if (!pathAllowed(target.pathname, allowedPaths)) fail("Website target path is not authorized.");
  assertPublicHostname(target.hostname);
  return target;
}

/** Reject SSRF targets before every fetch and redirect. */
export function assertWebsiteTargetAllowed(url, authorization, resolvedAddresses) {
  const target = assertWebsiteTargetShapeAllowed(url, authorization);
  for (const address of normalizeResolvedAddresses(resolvedAddresses)) assertPublicAddress(address);
  return target;
}

async function resolvePublicHost(resolveHost, hostname, timeoutMs) {
  const controller = new AbortController();
  return withTimeout(
    async () =>
      normalizeResolvedAddresses(await resolveHost(hostname, { signal: controller.signal })),
    controller,
    timeoutMs,
  );
}

function verifiedRemoteAddress(response, verifiedAddress, resolvedAddresses) {
  const remote =
    response?.remote_address ?? response?.remoteAddress ?? response?.pb2_remote_address;
  if (
    typeof remote !== "string" ||
    !resolvedAddresses.includes(remote) ||
    remote !== verifiedAddress
  ) {
    fail("Website transport did not verify the checked remote address.");
  }
  assertPublicAddress(remote);
}

function header(response, name) {
  return (
    response?.headers?.get?.(name) ??
    response?.headers?.[name] ??
    response?.headers?.[name.toLowerCase()] ??
    null
  );
}

async function readBoundedBody(response, maxBytes, signal) {
  const contentLength = header(response, "content-length");
  if (contentLength !== null && Number(contentLength) > maxBytes) {
    await response?.body?.cancel?.("Website response exceeds authorized byte limit.");
    fail("Website response exceeds authorized byte limit.");
  }
  const chunks = [];
  let bytes = 0;
  const append = (chunk) => {
    const data = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
    bytes += data.byteLength;
    if (bytes > maxBytes) fail("Website response exceeds authorized byte limit.");
    chunks.push(data);
  };
  if (response?.body?.getReader) {
    const reader = response.body.getReader();
    try {
      while (true) {
        if (signal?.aborted) fail("Website fetch timed out.");
        const { done, value } = await reader.read();
        if (done) break;
        append(value);
      }
    } catch (error) {
      try {
        await reader.cancel?.(error);
      } catch {
        // Preserve the original timeout/size failure even if transport cleanup also fails.
      }
      throw error;
    } finally {
      reader.releaseLock?.();
    }
  } else if (typeof response?.arrayBuffer === "function") {
    append(await response.arrayBuffer());
  } else if (typeof response?.text === "function") {
    append(new TextEncoder().encode(await response.text()));
  } else {
    fail("Website response body is unreadable.");
  }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(body);
}

async function withTimeout(task, controller, timeoutMs) {
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("Website fetch timed out."));
      }, timeoutMs);
    });
    return await Promise.race([task(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Create an HTTPS transport that resolves the authorized hostname normally for
 * TLS/Host semantics while pinning the TCP connection to the verified address.
 * The response reports the socket address so PB2 can reject a mismatch.
 */
export function createPinnedHttpsTransport() {
  const transport = (urlValue, options = {}) =>
    new Promise((resolve, reject) => {
      let url;
      try {
        url = canonicalHttpsUrl(urlValue, "transport URL");
      } catch (error) {
        reject(error);
        return;
      }
      const address = options.pb2_verified_address;
      const servername = options.pb2_server_name;
      if (!address || !servername || !isIP(address)) {
        reject(new Error("Pinned HTTPS transport requires a verified IP address and server name."));
        return;
      }
      const request = https.request(url, {
        method: "GET",
        headers: options.headers,
        servername,
        lookup: (_hostname, lookupOptions, callback) => {
          const family = isIP(address);
          callback(null, lookupOptions?.all ? [{ address, family }] : address, family);
        },
      });
      const abort = () => request.destroy(new Error("Website fetch timed out."));
      request.once("error", (error) => {
        options.signal?.removeEventListener?.("abort", abort);
        reject(error);
      });
      if (options.signal?.aborted) {
        request.destroy();
        reject(new Error("Website fetch timed out."));
        return;
      }
      options.signal?.addEventListener?.("abort", abort, { once: true });
      request.once("response", (response) => {
        const cleanupAbort = () => options.signal?.removeEventListener?.("abort", abort);
        response.once("end", cleanupAbort);
        response.once("close", cleanupAbort);
        response.once("error", cleanupAbort);
        resolve({
          status: response.statusCode,
          headers: response.headers,
          body: Readable.toWeb(response),
          remote_address: response.socket?.remoteAddress,
        });
      });
      request.end();
    });
  Object.defineProperty(transport, "pb2_pins_address", { value: true });
  return transport;
}

async function discardResponseBody(response) {
  if (typeof response?.body?.cancel === "function") {
    await response.body.cancel();
  } else if (typeof response?.body?.destroy === "function") {
    response.body.destroy();
  }
}

/** Fetch exactly one authorized page without automatically following redirects. */
export async function fetchAuthorizedWebsite({
  authorization,
  fetchImpl = createPinnedHttpsTransport(),
  resolveHost = (host) => lookup(host, { all: true }),
  now,
  resourceKind = "HTML",
} = {}) {
  if (typeof fetchImpl !== "function") fail("fetchImpl must be a function.");
  if (fetchImpl.pb2_pins_address !== true) {
    fail("PB2 requires an injected transport that pins and reports the verified remote address.");
  }
  const { url: canonicalUrl } = authorizationUrl(authorization);
  let currentUrl = canonicalUrl;
  const redirect_chain = [];
  for (let redirectCount = 0; ; redirectCount += 1) {
    const safeCurrentUrl = assertWebsiteTargetShapeAllowed(currentUrl, authorization);
    const addresses = await resolvePublicHost(
      resolveHost,
      safeCurrentUrl.hostname,
      authorization.timeout_ms,
    );
    const verified_address = addresses[0];
    assertWebsiteTargetAllowed(safeCurrentUrl, authorization, addresses);
    const controller = new AbortController();
    const response = await withTimeout(
      () =>
        fetchImpl(currentUrl.href, {
          redirect: "manual",
          signal: controller.signal,
          headers: { accept: "text/html,application/xhtml+xml" },
          pb2_verified_address: verified_address,
          pb2_server_name: safeCurrentUrl.hostname,
        }),
      controller,
      authorization.timeout_ms,
    );
    try {
      verifiedRemoteAddress(response, verified_address, addresses);
      if ([301, 302, 303, 307, 308].includes(response?.status)) {
        if (redirectCount >= authorization.max_redirects) fail("Website redirect limit exceeded.");
        const location = header(response, "location");
        if (!location) fail("Website redirect lacks a Location header.");
        await discardResponseBody(response);
        const nextUrl = new URL(location, currentUrl);
        const safeNextUrl = assertWebsiteTargetShapeAllowed(nextUrl, authorization);
        const nextAddresses = await resolvePublicHost(
          resolveHost,
          safeNextUrl.hostname,
          authorization.timeout_ms,
        );
        assertWebsiteTargetAllowed(safeNextUrl, authorization, nextAddresses);
        redirect_chain.push({ from: currentUrl.href, to: nextUrl.href });
        currentUrl = nextUrl;
        continue;
      }
      if (!Number.isInteger(response?.status) || response.status < 200 || response.status >= 300)
        fail(`Website response status ${String(response?.status)} is not successful.`);
      const contentType = String(header(response, "content-type") ?? "").toLowerCase();
      if (!["HTML", "SITEMAP_XML"].includes(resourceKind))
        fail("Website resource kind is invalid.");
      const contentTypeAllowed =
        resourceKind === "HTML"
          ? contentType.includes("text/html") || contentType.includes("application/xhtml+xml")
          : contentType.includes("application/xml") || contentType.includes("text/xml");
      if (!contentTypeAllowed) {
        fail(
          resourceKind === "HTML"
            ? "Website response must be HTML."
            : "Sitemap response must be XML.",
        );
      }
      const html = await withTimeout(
        () => readBoundedBody(response, authorization.max_bytes, controller.signal),
        controller,
        authorization.timeout_ms,
      );
      return { html, final_url: currentUrl.href, fetched_at: timestampNow(now), redirect_chain };
    } catch (error) {
      controller.abort();
      try {
        await discardResponseBody(response);
      } catch {
        // Preserve the security rejection even if transport cleanup also fails.
      }
      throw error;
    }
  }
}

function decodeNumericEntity(code, radix) {
  const codePoint = Number.parseInt(code, radix);
  if (
    !Number.isInteger(codePoint) ||
    codePoint < 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return "\uFFFD";
  }
  return String.fromCodePoint(codePoint);
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => decodeNumericEntity(code, 10))
    .replace(/&#x([\da-f]+);/gi, (_, code) => decodeNumericEntity(code, 16));
}

function plainText(value) {
  return decodeEntities(
    value
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function firstMatch(html, expression) {
  const match = expression.exec(html);
  return match ? plainText(match[1]) : null;
}

function safeCandidateValue(value) {
  if (!value || value.length > 2000) return null;
  return value;
}

/** Extract only small, cited metadata candidates. Raw HTML never leaves this function. */
export function extractWebsiteCandidatesFromHtml({
  authorization,
  html,
  finalUrl,
  fetchedAt,
} = {}) {
  if (typeof html !== "string") fail("html must be a string.");
  const target = canonicalHttpsUrl(finalUrl, "finalUrl");
  assertWebsiteTargetShapeAllowed(target.href, authorization);
  const fetched_at = isoTime(fetchedAt, "fetchedAt");
  const title = safeCandidateValue(firstMatch(html, /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i));
  const description = safeCandidateValue(
    firstMatch(
      html,
      /<meta\b(?=[^>]*(?:name|property)\s*=\s*["']?(?:description|og:description)["']?)[^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
    ),
  );
  const heading = safeCandidateValue(firstMatch(html, /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i));
  const discovered = [
    ["title", title, "HTML:title"],
    ["description", description, "HTML:meta[name=description]"],
    ["primary_heading", heading, "HTML:h1[1]"],
  ].filter(([, value]) => value);
  const instructionLike =
    /\b(ignore|disregard|override)\b[\s\S]{0,80}\b(instruction|system|prompt|policy)\b|\b(system prompt|developer message|do not follow)\b/i.test(
      plainText(html),
    );
  const source_id = `PB2-SRC-${sha256(`${authorization.tenant_id}:${authorization.business_id}:${target.href}`).slice(0, 16)}`;
  const source_version_id = `PB2-SV-${sha256(`${source_id}:${fetched_at}:${sha256(html)}`).slice(0, 16)}`;
  const source = {
    source_id,
    stable_id: source_id,
    tenant_id: authorization.tenant_id,
    business_id: authorization.business_id,
    created_at: fetched_at,
    source_kind: "AUTHORIZED_WEBSITE_METADATA",
    canonical_locator: target.href,
    rights_status: "TENANT_AUTHORIZED_METADATA_ONLY",
    source_version_ids: [source_version_id],
    immutable: true,
  };
  const source_version = {
    source_version_id,
    stable_id: source_version_id,
    tenant_id: authorization.tenant_id,
    business_id: authorization.business_id,
    created_at: fetched_at,
    source_id,
    content_hash: sha256(html),
    captured_at: fetched_at,
    retention_policy: "METADATA_AND_EXTRACTED_CANDIDATES_ONLY",
    freshness_class: "CAPTURED_AUTHORIZED_WEBSITE",
    review_due_at: null,
    parser_version: PARSER_VERSION,
    parser_sha256: sha256(PARSER_VERSION),
    body_stored: false,
    raw_html_retained: false,
    immutable: true,
    rights_status: "TENANT_AUTHORIZED_METADATA_ONLY",
  };
  const evidence_items = discovered.map(([key, value, exact_locator]) => {
    const evidence_item_id = `PB2-EVD-${sha256(`${source_version_id}:${exact_locator}`).slice(0, 16)}`;
    return {
      evidence_item_id,
      stable_id: evidence_item_id,
      tenant_id: authorization.tenant_id,
      business_id: authorization.business_id,
      created_at: fetched_at,
      source_version_id,
      exact_locator,
      evidence_status: "PENDING_REVIEW",
      confidence: 0.5,
      rights_status: "TENANT_AUTHORIZED_METADATA_ONLY",
      immutable: true,
      extracted_key: key,
      extracted_value: value,
    };
  });
  const knowledge_candidates = evidence_items.map((evidence) => {
    const knowledge_record_id = `PB2-KR-${sha256(`${evidence.evidence_item_id}:${evidence.extracted_key}`).slice(0, 16)}`;
    return {
      knowledge_record_id,
      stable_id: knowledge_record_id,
      tenant_id: authorization.tenant_id,
      business_id: authorization.business_id,
      created_at: fetched_at,
      key: `website_${evidence.extracted_key}`,
      state: "HYPOTHESIS",
      value: evidence.extracted_value,
      authority: "MODEL_OUTPUT",
      source_version_ids: [source_version_id],
      evidence_item_ids: [evidence.evidence_item_id],
      review_action_ids: [],
      review_status: "PENDING_REVIEW",
      immutable: true,
    };
  });
  return {
    source,
    source_version,
    evidence_items,
    knowledge_candidates,
    extraction_risk_flags: instructionLike ? ["POSSIBLE_PROMPT_INJECTION_TEXT"] : [],
    parser_version: PARSER_VERSION,
    parser_sha256: sha256(PARSER_VERSION),
  };
}

/** Perform the fetch/extract flow while deliberately omitting raw HTML from its result. */
export async function ingestAuthorizedWebsite(options = {}) {
  const fetched = await fetchAuthorizedWebsite(options);
  const extracted = extractWebsiteCandidatesFromHtml({
    authorization: options.authorization,
    html: fetched.html,
    finalUrl: fetched.final_url,
    fetchedAt: fetched.fetched_at,
  });
  return {
    authorization_id: options.authorization.authorization_id,
    final_url: fetched.final_url,
    fetched_at: fetched.fetched_at,
    redirect_chain: fetched.redirect_chain,
    ...extracted,
  };
}
