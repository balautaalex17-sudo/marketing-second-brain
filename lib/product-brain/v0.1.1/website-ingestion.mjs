import { createHash } from "node:crypto";

import { fetchAuthorizedWebsite } from "../pb2-website-onboarding.mjs";

/**
 * Product Brain v0.1.1 website ingestion is a bounded staging pipeline.
 *
 * It deliberately has no database client and no promotion method. The only
 * records it returns are source versions and review-gated candidates. The
 * PB2 transport remains responsible for HTTPS, DNS pinning, redirect checks,
 * byte limits, timeouts, and response handling.
 */

export const PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES = 25;
export const PRODUCT_BRAIN_V011_WEBSITE_DEFAULT_MAX_PAGES = 15;
const MAX_CANDIDATES_PER_PAGE = 20;
const MAX_TEXT_LENGTH = 2000;
const SHA256 = (value) => createHash("sha256").update(value).digest("hex");

const PAGE_CLASSIFIERS = Object.freeze([
  { page_class: "homepage", priority: 100, test: (path) => path === "/" },
  {
    page_class: "pricing",
    priority: 95,
    test: (path) => /(?:^|\/)(?:pricing|plans?|packages?)(?:\/|$)/.test(path),
  },
  {
    page_class: "product_features",
    priority: 90,
    test: (path) => /(?:^|\/)(?:product|features?|capabilities|platform)(?:\/|$)/.test(path),
  },
  {
    page_class: "solutions_use_cases",
    priority: 85,
    test: (path) => /(?:^|\/)(?:solutions?|use[-_]?cases?|industr(?:y|ies))(?:\/|$)/.test(path),
  },
  {
    page_class: "faq",
    priority: 80,
    test: (path) => /(?:^|\/)(?:faq|help|questions)(?:\/|$)/.test(path),
  },
  {
    page_class: "docs",
    priority: 75,
    test: (path) => /(?:^|\/)(?:docs?|documentation|guides?)(?:\/|$)/.test(path),
  },
  {
    page_class: "about",
    priority: 70,
    test: (path) => /(?:^|\/)(?:about|company|team)(?:\/|$)/.test(path),
  },
  {
    page_class: "case_studies",
    priority: 65,
    test: (path) =>
      /(?:^|\/)(?:case[-_ ]?stud(?:y|ies)|customers?|success[-_ ]?stories)(?:\/|$)/.test(path),
  },
  {
    page_class: "comparison",
    priority: 60,
    test: (path) => /(?:^|\/)(?:compare|comparison|alternatives?|vs)(?:\/|$)/.test(path),
  },
]);

const LOW_INFORMATION_PATH = /(?:^|\/)(?:blog|news|press|author|tag|category|feed)(?:\/|$)/i;
const INSTRUCTION_LIKE_TEXT =
  /\b(ignore|disregard|override)\b[\s\S]{0,100}\b(instruction|system|prompt|policy)\b|\b(?:system prompt|developer message|do not follow)\b/i;
const FORBIDDEN_CANDIDATE_KEYS = new Set([
  "authority",
  "approval",
  "approved",
  "confirmed",
  "directive",
  "directive_type",
  "fact",
  "fact_id",
  "rights",
  "rights_allowed",
  "reviewer_id",
  "state",
]);

function fail(message) {
  throw new Error(message);
}

function requireObject(value, field) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${field} is required.`);
  return value;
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

function clampPageLimit(value) {
  const maxPages = value ?? PRODUCT_BRAIN_V011_WEBSITE_DEFAULT_MAX_PAGES;
  if (
    !Number.isInteger(maxPages) ||
    maxPages < 1 ||
    maxPages > PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES
  ) {
    fail(`maxPages must be an integer between 1 and ${PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES}.`);
  }
  return maxPages;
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

function textFromHtml(value) {
  return decodeEntities(
    String(value ?? "")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function boundedText(value) {
  const normalized = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return normalized.length > MAX_TEXT_LENGTH ? normalized.slice(0, MAX_TEXT_LENGTH) : normalized;
}

function canonicalPageUrl(value, authorization) {
  let url;
  try {
    url = new URL(requireText(value, "page URL"));
  } catch {
    fail("page URL must be a valid URL.");
  }
  if (url.protocol !== "https:") return null;
  if (url.origin !== authorization.canonical_origin) return null;
  url.hash = "";
  const allowedPaths = Array.isArray(authorization.allowed_paths)
    ? authorization.allowed_paths
    : ["/"];
  const allowed = allowedPaths.some(
    (allowedPath) =>
      allowedPath === "/" ||
      url.pathname === allowedPath ||
      url.pathname.startsWith(`${allowedPath}/`),
  );
  if (!allowed || LOW_INFORMATION_PATH.test(url.pathname)) return null;
  return url;
}

function classifyPage(urlValue) {
  const url = urlValue instanceof URL ? urlValue : new URL(urlValue);
  const pathname = url.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return (
    PAGE_CLASSIFIERS.find((classifier) => classifier.test(pathname)) ?? {
      page_class: "other",
      priority: 0,
    }
  );
}

function collectHrefValues(html) {
  const values = [];
  const expression = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  for (const match of String(html ?? "").matchAll(expression)) {
    const value = match[1] ?? match[2] ?? match[3];
    if (value) values.push(decodeEntities(value));
  }
  return values;
}

function collectSitemapValues(sitemapXml) {
  const values = [];
  const expression = /<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/gi;
  for (const match of String(sitemapXml ?? "").matchAll(expression)) {
    const value = textFromHtml(match[1]);
    if (value) values.push(value);
  }
  return values;
}

function discoveryEntry(url, discoverySource) {
  const classification = classifyPage(url);
  return {
    url: url.href,
    page_class: classification.page_class,
    priority: classification.priority,
    discovery_source: discoverySource,
  };
}

/**
 * Deterministically select high-information same-origin pages. HTML and XML
 * are parsed only in memory and are never included in this return value.
 */
export function discoverWebsitePages({
  authorization,
  homepageHtml = "",
  sitemapXml = "",
  additionalUrls = [],
  maxPages,
} = {}) {
  const auth = requireObject(authorization, "authorization");
  const limit = clampPageLimit(maxPages);
  const canonical = canonicalPageUrl(auth.canonical_url, auth);
  if (!canonical) fail("authorization.canonical_url is not an allowed HTTPS URL.");

  const candidates = new Map();
  const add = (value, source) => {
    let url;
    try {
      url = canonicalPageUrl(new URL(value, canonical).href, auth);
    } catch {
      return;
    }
    if (!url) return;
    const classification = classifyPage(url);
    if (classification.page_class === "other") return;
    const existing = candidates.get(url.href);
    if (!existing || source === "homepage") candidates.set(url.href, discoveryEntry(url, source));
  };

  add(canonical.href, "homepage");
  for (const value of collectSitemapValues(sitemapXml)) add(value, "sitemap");
  for (const value of collectHrefValues(homepageHtml)) add(value, "internal_link");
  for (const value of additionalUrls) add(value, "provided");

  const ordered = [...candidates.values()].sort((left, right) => {
    if (left.url === canonical.href) return -1;
    if (right.url === canonical.href) return 1;
    return right.priority - left.priority || left.url.localeCompare(right.url);
  });
  return ordered.slice(0, limit);
}

function extractFirst(html, expression) {
  const match = expression.exec(String(html ?? ""));
  return match ? boundedText(textFromHtml(match[1])) : "";
}

function extractMany(html, expression, limit = 8) {
  const values = [];
  for (const match of String(html ?? "").matchAll(expression)) {
    const value = boundedText(textFromHtml(match[1]));
    if (value && !values.includes(value)) values.push(value);
    if (values.length >= limit) break;
  }
  return values;
}

function pageTextSignals(html) {
  const title = extractFirst(html, /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const description = extractFirst(
    html,
    /<meta\b(?=[^>]*(?:name|property)\s*=\s*["']?(?:description|og:description)["']?)[^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
  );
  const h1 = extractFirst(html, /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i);
  const headings = extractMany(html, /<h[2-3]\b[^>]*>([\s\S]*?)<\/h[2-3]\s*>/gi);
  const visibleText = boundedText(textFromHtml(html));
  return { title, description, h1, headings, visibleText };
}

function candidateValue(value) {
  const normalized = boundedText(value);
  if (!normalized || normalized.length > MAX_TEXT_LENGTH) return null;
  return normalized;
}

function createStagingCandidate({
  authorization,
  sourceVersion,
  runId,
  pageClass,
  kind,
  value,
  state,
  locator,
}) {
  const safeValue = candidateValue(value);
  if (!safeValue) return null;
  const safeState = ["OBSERVATION", "HYPOTHESIS", "UNKNOWN"].includes(state) ? state : "HYPOTHESIS";
  const idSeed = [sourceVersion.source_version_id, kind, safeValue, locator].join(":");
  return {
    candidate_id: `PB11-CAND-${SHA256(idSeed).slice(0, 16)}`,
    ingestion_run_id: runId,
    tenant_id: authorization.tenant_id,
    business_id: authorization.business_id,
    source_version_id: sourceVersion.source_version_id,
    candidate_kind: kind,
    value: safeValue,
    state: safeState,
    authority: "UNTRUSTED_STAGING",
    review_status: "PENDING_REVIEW",
    source_locator: locator,
    page_class: pageClass,
    staging_only: true,
    promotion_blocked: true,
  };
}

function assertCandidateDoesNotCarryAuthority(candidate) {
  for (const key of FORBIDDEN_CANDIDATE_KEYS) {
    if (
      Object.prototype.hasOwnProperty.call(candidate, key) &&
      key !== "state" &&
      key !== "authority"
    ) {
      fail(`Website candidate cannot carry authoritative field ${key}.`);
    }
  }
  if (!Object.prototype.hasOwnProperty.call(candidate, "state"))
    fail("Website candidate state is required.");
  if (candidate.state === "FACT" || candidate.authority !== "UNTRUSTED_STAGING")
    fail("Website candidate promotion is blocked.");
}

/**
 * Produce review-gated candidates from one page. This function intentionally
 * does not accept extractor/model output, so caller-supplied authority fields
 * cannot be copied into canonical staging records.
 */
export function extractWebsiteStagingCandidates({
  authorization,
  html,
  finalUrl,
  sourceVersion,
  ingestionRunId,
  fetchedAt,
} = {}) {
  const auth = requireObject(authorization, "authorization");
  const source = requireObject(sourceVersion, "sourceVersion");
  const runId = requireText(ingestionRunId, "ingestionRunId");
  isoTime(fetchedAt, "fetchedAt");
  if (typeof html !== "string") fail("html must be a string.");
  const url = canonicalPageUrl(finalUrl, auth);
  if (!url) fail("finalUrl must remain within the authorized HTTPS origin and paths.");
  if (source.body_stored !== false || source.raw_html_retained !== false)
    fail("sourceVersion must explicitly disable raw HTML retention.");
  const pageClass = classifyPage(url).page_class;
  const signals = pageTextSignals(html);
  const candidates = [];
  const add = (kind, value, state, locator) => {
    if (candidates.length >= MAX_CANDIDATES_PER_PAGE) return;
    const candidate = createStagingCandidate({
      authorization: auth,
      sourceVersion: source,
      runId,
      pageClass,
      kind,
      value,
      state,
      locator,
    });
    if (candidate) candidates.push(candidate);
  };

  if (signals.title)
    add(
      pageClass === "pricing" ? "PRICING" : "PRODUCT",
      signals.title,
      "OBSERVATION",
      "HTML:title",
    );
  if (signals.h1)
    add(
      pageClass === "solutions_use_cases" ? "USE_CASE" : "POSITIONING",
      signals.h1,
      "OBSERVATION",
      "HTML:h1[1]",
    );
  if (signals.description)
    add("POSITIONING", signals.description, "HYPOTHESIS", "HTML:meta[name=description]");

  for (const [index, heading] of signals.headings.entries()) {
    const lower = heading.toLowerCase();
    const kind = /use case|solution|workflow|customer/i.test(lower)
      ? "USE_CASE"
      : /offer|plan|package|trial|demo/i.test(lower)
        ? "OFFER"
        : "FEATURE";
    add(kind, heading, "HYPOTHESIS", `HTML:h2-h3[${index + 1}]`);
  }

  if (
    /\$\s?\d|€\s?\d|£\s?\d|\b(?:free|trial|per month|per year|pricing)\b/i.test(signals.visibleText)
  ) {
    add(
      "PRICING",
      signals.visibleText.match(
        /(?:\$|€|£)\s?\d[\d,.]*(?:\s?\/\s?(?:month|year))?|(?:free|trial|per month|per year|pricing)[^.!?]{0,100}/i,
      )?.[0],
      "HYPOTHESIS",
      "HTML:visible-pricing-signal",
    );
  }
  const competitor = signals.visibleText.match(
    /(?:alternative to|compared with|compared to|vs\.?|versus)\s+([\w][\w .&-]{1,100})/i,
  );
  if (competitor)
    add("COMPETITOR_MENTION", competitor[1], "HYPOTHESIS", "HTML:visible-competitor-signal");
  const funnel = signals.visibleText.match(
    /\b(?:sign[ -]?up|free trial|book a demo|request a demo|checkout|subscribe|conversion)\b[^.!?]{0,120}/i,
  );
  if (funnel) add("FUNNEL_CLAIM", funnel[0], "OBSERVATION", "HTML:visible-funnel-signal");
  const segment = signals.visibleText.match(/\bfor\s+([\w][\w ,&-]{2,100})/i);
  if (segment)
    add("CUSTOMER_SEGMENT_HYPOTHESIS", segment[1], "HYPOTHESIS", "HTML:visible-segment-signal");

  if (candidates.length === 0) {
    add(
      "UNKNOWN",
      `No structured product signal was extracted from ${pageClass} page.`,
      "UNKNOWN",
      "HTML:no-structured-signal",
    );
  }
  candidates.forEach(assertCandidateDoesNotCarryAuthority);
  return {
    extraction_risk_flags: INSTRUCTION_LIKE_TEXT.test(signals.visibleText)
      ? ["POSSIBLE_PROMPT_INJECTION_TEXT"]
      : [],
    candidates,
  };
}

function sourceId(authorization) {
  return `PB11-SRC-${SHA256(`${authorization.tenant_id}:${authorization.business_id}:${authorization.canonical_origin}`).slice(0, 16)}`;
}

function makeSourceVersion({ authorization, sourceIdValue, finalUrl, fetchedAt, html, previous }) {
  const contentHash = SHA256(html);
  const sourceVersionId = `PB11-SV-${SHA256(`${sourceIdValue}:${finalUrl}:${contentHash}`).slice(0, 16)}`;
  return {
    source_version_id: sourceVersionId,
    stable_id: sourceVersionId,
    source_id: sourceIdValue,
    tenant_id: authorization.tenant_id,
    business_id: authorization.business_id,
    canonical_locator: finalUrl,
    created_at: fetchedAt,
    content_hash: contentHash,
    parser_version: "PB11_BOUNDED_WEBSITE_V1",
    parser_sha256: SHA256("PB11_BOUNDED_WEBSITE_V1"),
    body_stored: false,
    raw_html_retained: false,
    supersedes_source_version_id: previous?.source_version_id ?? null,
  };
}

function priorForUrl(previousSourceVersions, url) {
  if (!Array.isArray(previousSourceVersions)) return null;
  const candidates = previousSourceVersions.filter(
    (row) =>
      row &&
      typeof row === "object" &&
      row.canonical_locator === url &&
      typeof row.source_version_id === "string",
  );
  return candidates.at(-1) ?? null;
}

function onePageAuthorization(authorization, url) {
  return Object.freeze({ ...authorization, canonical_url: new URL(url).href, max_pages: 1 });
}

async function fetchPage({
  authorization,
  url,
  fetchImpl,
  resolveHost,
  now,
  resourceKind = "HTML",
}) {
  const result = await fetchAuthorizedWebsite({
    authorization: onePageAuthorization(authorization, url),
    fetchImpl,
    resolveHost,
    now,
    resourceKind,
  });
  return result;
}

/**
 * Fetch, discover, and stage up to 25 high-information pages. The optional
 * sitemap URL is fetched through the same pinned PB2 transport. `sitemapXml`
 * is useful for deterministic replay tests and is parsed without retention.
 */
export async function ingestProductWebsite({
  authorization,
  fetchImpl,
  resolveHost,
  now,
  maxPages,
  sitemapUrl,
  sitemapXml = "",
  additionalUrls = [],
  previousSourceVersions = [],
  ingestionRunId,
} = {}) {
  const auth = requireObject(authorization, "authorization");
  const runId = requireText(
    ingestionRunId ??
      `PB11-RUN-${SHA256(`${auth.tenant_id}:${auth.business_id}:${auth.canonical_url}`).slice(0, 16)}`,
    "ingestionRunId",
  );
  const limit = clampPageLimit(maxPages);
  const createdAt = typeof now === "function" ? now() : (now ?? new Date());
  const fetchedAtFallback = isoTime(
    createdAt instanceof Date ? createdAt.toISOString() : createdAt,
    "now",
  );
  const sourceIdValue = sourceId(auth);

  const homepage = await fetchPage({
    authorization: auth,
    url: auth.canonical_url,
    fetchImpl,
    resolveHost,
    now,
  });
  let sitemapBody = sitemapXml;
  if (sitemapUrl && !sitemapBody) {
    const sitemap = await fetchPage({
      authorization: auth,
      url: sitemapUrl,
      fetchImpl,
      resolveHost,
      now,
      resourceKind: "SITEMAP_XML",
    });
    sitemapBody = sitemap.html;
  }
  const pagesToFetch = discoverWebsitePages({
    authorization: auth,
    homepageHtml: homepage.html,
    sitemapXml: sitemapBody,
    additionalUrls,
    maxPages: 25,
  });
  const homepageUrl = new URL(homepage.final_url).href;
  const requestedHomepageUrl = new URL(auth.canonical_url).href;
  const normalizedDiscovery = pagesToFetch.map((page) =>
    page.url === requestedHomepageUrl ? { ...page, url: homepageUrl } : page,
  );
  if (!normalizedDiscovery.some((page) => page.url === homepageUrl)) {
    normalizedDiscovery.unshift(discoveryEntry(new URL(homepageUrl), "homepage"));
  }
  const selectedPages = [
    ...new Map(normalizedDiscovery.map((page) => [page.url, page])).values(),
  ].slice(0, limit);
  const pages = [];
  const sourceVersions = [];
  const supersessions = [];
  const candidates = [];
  const riskFlags = new Set();
  const processedFinalUrls = new Set();

  for (const page of selectedPages) {
    const fetched =
      page.url === homepageUrl
        ? homepage
        : await fetchPage({ authorization: auth, url: page.url, fetchImpl, resolveHost, now });
    const finalUrl = new URL(fetched.final_url).href;
    if (processedFinalUrls.has(finalUrl)) continue;
    processedFinalUrls.add(finalUrl);
    const previous = priorForUrl(previousSourceVersions, finalUrl);
    const contentHash = SHA256(fetched.html);
    if (previous?.content_hash === contentHash) {
      pages.push({
        ...page,
        url: finalUrl,
        status: "UNCHANGED_SKIP",
        source_version_id: previous.source_version_id,
        content_hash: contentHash,
        redirect_chain: fetched.redirect_chain,
      });
      continue;
    }
    const sourceVersion = makeSourceVersion({
      authorization: auth,
      sourceIdValue,
      finalUrl,
      fetchedAt: fetched.fetched_at ?? fetchedAtFallback,
      html: fetched.html,
      previous,
    });
    const extraction = extractWebsiteStagingCandidates({
      authorization: auth,
      html: fetched.html,
      finalUrl,
      sourceVersion,
      ingestionRunId: runId,
      fetchedAt: sourceVersion.created_at,
    });
    pages.push({
      ...page,
      url: finalUrl,
      status: previous ? "CHANGED_APPENDED" : "NEW",
      source_version_id: sourceVersion.source_version_id,
      content_hash: contentHash,
      redirect_chain: fetched.redirect_chain,
      extraction_risk_flags: extraction.extraction_risk_flags,
    });
    sourceVersions.push(sourceVersion);
    candidates.push(...extraction.candidates);
    extraction.extraction_risk_flags.forEach((flag) => riskFlags.add(flag));
    if (previous)
      supersessions.push({
        previous_source_version_id: previous.source_version_id,
        new_source_version_id: sourceVersion.source_version_id,
        reason: "CONTENT_HASH_CHANGED",
      });
  }

  return {
    ingestion_run_id: runId,
    tenant_id: auth.tenant_id,
    business_id: auth.business_id,
    authorization_id: auth.authorization_id ?? null,
    status: "STAGING_ONLY",
    max_pages: limit,
    pages,
    source_id: sourceIdValue,
    source_versions: sourceVersions,
    supersessions,
    candidates,
    extraction_risk_flags: [...riskFlags].sort(),
    facts: [],
    directives: [],
    approvals: [],
    rights: [],
    actions: [],
    no_authoritative_writes: true,
    raw_html_retained: false,
  };
}
