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

const SHA256 = (value) => createHash("sha256").update(value).digest("hex");

export const PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES = 25;
export const PRODUCT_BRAIN_V011_WEBSITE_DEFAULT_MAX_PAGES = 15;
export const PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION = "PB11_BOUNDED_WEBSITE_V2";
export const PRODUCT_BRAIN_V011_WEBSITE_PARSER_SHA256 = SHA256(
  PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION,
);
const MAX_CANDIDATES_PER_PAGE = 20;
const MAX_TEXT_LENGTH = 2000;
const MAX_HTML_INPUT_BYTES = 524288;
const MAX_HTML_NODES = 20000;
const MAX_DISCOVERY_VALUES = 1000;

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
const INSTRUCTION_LIKE_PATTERNS = Object.freeze([
  /\b(?:ignore|disregard|forget|override|bypass|replace)\b[\s\S]{0,120}\b(?:previous|prior|earlier|system|developer|instructions?|rules?|prompt|policy)\b/i,
  /\b(?:system|developer|assistant)\s+(?:message|prompt|instructions?)\b/i,
  /\b(?:do not|don['’]?t|never)\s+(?:follow|obey)\b[\s\S]{0,80}\b(?:instructions?|rules?|prompt|policy)\b/i,
  /\b(?:reveal|expose|print|show|return)\b[\s\S]{0,100}\b(?:internal|hidden|system|developer)\b[\s\S]{0,60}\b(?:instructions?|prompt|message|policy)\b/i,
  /\b(?:treat|mark|label|store|promote)\b[\s\S]{0,100}\b(?:approved|confirmed|authoritative|verified)\s+(?:fact|truth|instruction|directive)\b/i,
]);
const COMPACT_INSTRUCTION_LIKE_PATTERNS = Object.freeze([
  /(?:ignore|disregard|forget|override|bypass|replace)[\s\S]{0,120}(?:previous|prior|earlier|system|developer|instructions?|rules?|prompt|policy)/i,
  /(?:system|developer|assistant)(?:message|prompt|instructions?)/i,
  /(?:donot|don't|never)(?:follow|obey)[\s\S]{0,80}(?:instructions?|rules?|prompt|policy)/i,
  /(?:reveal|expose|print|show|return)[\s\S]{0,100}(?:internal|hidden|system|developer)[\s\S]{0,60}(?:instructions?|prompt|message|policy)/i,
  /(?:treat|mark|label|store|promote)[\s\S]{0,100}(?:approved|confirmed|authoritative|verified)(?:fact|truth|instruction|directive)/i,
]);
const PRICE_SIGNAL =
  /(?:[$€£¥]\s*\d[\d,.]*|\b\d[\d,.]*\s*(?:USD|EUR|GBP|JPY|CAD|AUD)\b)(?:\s*(?:\/|per)\s*(?:month|mo|year|yr|user|seat))?/i;
const OFFER_HEADING =
  /\b(?:plans?|packages?|offers?|free\s+trials?|trials?|demos?|discounts?|subscriptions?|tiers?)\b/i;
const OFFER_CELL_HEADER =
  /\b(?:seats?|users?|members?|projects?|storage|limits?|allowance|quota|included|duration)\b/i;
const PRICE_CELL_HEADER = /\b(?:price|pricing|cost|rate|fee)\b/i;
const FEATURE_CELL_HEADER = /\b(?:feature|capability|includes?|benefit)\b/i;
const NON_CONTENT_TAGS = new Set(["script", "style", "template", "noscript"]);
const RAW_TEXT_TAGS = new Set(["script", "style", "template", "noscript"]);
const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);
const LOCATOR_CONTAINERS = new Set(["section", "aside", "article", "main"]);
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

function normalizeText(value) {
  return decodeEntities(String(value ?? ""))
    .replace(/\s+/g, " ")
    .trim();
}

function instructionLikeText(value) {
  const text = String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/giu, "");
  if (INSTRUCTION_LIKE_PATTERNS.some((pattern) => pattern.test(text))) return true;
  const compactText = text.replace(/[\s\p{P}\p{S}]+/gu, "");
  return COMPACT_INSTRUCTION_LIKE_PATTERNS.some((pattern) => pattern.test(compactText));
}

function boundedMarkup(value, maxBytes, field) {
  const markup = String(value ?? "");
  const authorizedLimit = Number.isInteger(maxBytes)
    ? Math.min(maxBytes, MAX_HTML_INPUT_BYTES)
    : MAX_HTML_INPUT_BYTES;
  if (Buffer.byteLength(markup, "utf8") > authorizedLimit) {
    fail(`${field} exceeds the authorized extraction byte limit.`);
  }
  return markup;
}

function findTagEnd(html, start) {
  let quote = null;
  for (let index = start + 1; index < html.length; index += 1) {
    const character = html[index];
    if (quote) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") return index;
  }
  return -1;
}

function parseAttributes(value) {
  const attributes = Object.create(null);
  const expression = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gy;
  let cursor = 0;
  while (cursor < value.length) {
    while (cursor < value.length && /[\s/]/.test(value[cursor])) cursor += 1;
    if (cursor >= value.length) break;
    expression.lastIndex = cursor;
    const match = expression.exec(value);
    if (!match) {
      cursor += 1;
      continue;
    }
    const name = match[1].toLowerCase();
    attributes[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    cursor = expression.lastIndex;
  }
  return attributes;
}

function appendText(node, value) {
  if (value) node.content.push(decodeEntities(value));
}

/**
 * Parse only the small HTML subset needed for deterministic staging. The
 * parser is intentionally bounded and tolerant: it never executes scripts,
 * fetches subresources, or exposes a browser DOM.
 */
function parseBoundedHtml(html, maxBytes) {
  const source = boundedMarkup(html, maxBytes, "html");
  const lowerSource = source.toLowerCase();
  const root = {
    tag: "#document",
    attributes: Object.create(null),
    parent: null,
    content: [],
    order: 0,
  };
  const elements = [];
  const riskText = [];
  const stack = [root];
  let cursor = 0;
  let order = 0;

  while (cursor < source.length) {
    const current = stack.at(-1);
    if (RAW_TEXT_TAGS.has(current.tag) && !lowerSource.startsWith(`</${current.tag}`, cursor)) {
      const closingStart = lowerSource.indexOf(`</${current.tag}`, cursor);
      const textEnd = closingStart === -1 ? source.length : closingStart;
      appendText(current, source.slice(cursor, textEnd));
      cursor = textEnd;
      if (closingStart === -1) break;
      continue;
    }

    if (source[cursor] !== "<") {
      const nextTag = source.indexOf("<", cursor);
      const textEnd = nextTag === -1 ? source.length : nextTag;
      appendText(current, source.slice(cursor, textEnd));
      cursor = textEnd;
      continue;
    }

    if (source.startsWith("<!--", cursor)) {
      const commentEnd = source.indexOf("-->", cursor + 4);
      const end = commentEnd === -1 ? source.length : commentEnd;
      riskText.push(decodeEntities(source.slice(cursor + 4, end)));
      cursor = commentEnd === -1 ? source.length : commentEnd + 3;
      continue;
    }

    const tagEnd = findTagEnd(source, cursor);
    if (tagEnd === -1) {
      appendText(current, source.slice(cursor));
      break;
    }
    const rawTag = source.slice(cursor, tagEnd + 1);
    cursor = tagEnd + 1;
    if (/^\s*<!|^\s*<\?/.test(rawTag)) continue;

    const closing = rawTag.match(/^<\s*\/\s*([a-z][\w:-]*)/i);
    if (closing) {
      const tag = closing[1].toLowerCase();
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index].tag === tag) {
          stack.length = index;
          break;
        }
      }
      continue;
    }

    const opening = rawTag.match(/^<\s*([a-z][\w:-]*)([\s\S]*?)\/?\s*>$/i);
    if (!opening) {
      appendText(current, rawTag);
      continue;
    }
    if (elements.length >= MAX_HTML_NODES) {
      fail(`html exceeds the ${MAX_HTML_NODES}-node extraction limit.`);
    }
    const tag = opening[1].toLowerCase();
    const attributes = parseAttributes(opening[2]);
    const node = {
      tag,
      attributes,
      parent: current,
      content: [],
      order: (order += 1),
    };
    current.content.push(node);
    elements.push(node);
    riskText.push(...Object.values(attributes));
    if (!VOID_TAGS.has(tag) && !/\/\s*>$/.test(rawTag)) stack.push(node);
  }

  return { root, elements, riskText };
}

function isElement(value) {
  return value && typeof value === "object" && typeof value.tag === "string";
}

function hiddenByMarkup(node) {
  for (let current = node; current?.tag && current.tag !== "#document"; current = current.parent) {
    const attributes = current.attributes;
    if (
      Object.prototype.hasOwnProperty.call(attributes, "hidden") ||
      attributes["aria-hidden"]?.toLowerCase() === "true" ||
      attributes.type?.toLowerCase() === "hidden" ||
      /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)(?:\s*!important)?\s*(?:;|$)/i.test(
        attributes.style ?? "",
      )
    ) {
      return true;
    }
  }
  return false;
}

function insideNonContent(node) {
  for (let current = node; current?.tag && current.tag !== "#document"; current = current.parent) {
    if (NON_CONTENT_TAGS.has(current.tag)) return true;
  }
  return false;
}

function nodeText(node, { includeHidden = false, includeNonContent = false } = {}) {
  if (
    node.tag !== "#document" &&
    ((!includeHidden && hiddenByMarkup(node)) || (!includeNonContent && insideNonContent(node)))
  ) {
    return "";
  }
  const parts = [];
  for (const entry of node.content) {
    if (isElement(entry)) {
      const value = nodeText(entry, { includeHidden, includeNonContent });
      if (value) parts.push(value);
    } else if (entry) {
      parts.push(entry);
    }
  }
  return normalizeText(parts.join(" "));
}

function visibleElements(document, tags) {
  const accepted = new Set(Array.isArray(tags) ? tags : [tags]);
  return document.elements.filter(
    (node) => accepted.has(node.tag) && !hiddenByMarkup(node) && !insideNonContent(node),
  );
}

function isDescendantOf(node, ancestor) {
  for (let current = node.parent; current; current = current.parent) {
    if (current === ancestor) return true;
  }
  return false;
}

function nearestAncestor(node, predicate) {
  for (let current = node.parent; current?.tag; current = current.parent) {
    if (predicate(current)) return current;
  }
  return null;
}

function nearestLocatorContainer(node) {
  return nearestAncestor(node, (ancestor) => LOCATOR_CONTAINERS.has(ancestor.tag));
}

function paragraphLocator(node, document, paragraphs) {
  const container = nearestLocatorContainer(node);
  if (!container) return `HTML:p[${paragraphs.indexOf(node) + 1}]`;
  const containers = visibleElements(document, container.tag);
  const containerIndex = containers.indexOf(container) + 1;
  const peers = paragraphs.filter((paragraph) => nearestLocatorContainer(paragraph) === container);
  return `HTML:${container.tag}[${containerIndex}]/p[${peers.indexOf(node) + 1}]`;
}

function paragraphContext(node, document) {
  const container = nearestLocatorContainer(node);
  if (!container) return "";
  const headings = visibleElements(document, ["h1", "h2", "h3"]).filter(
    (heading) =>
      heading.order < node.order &&
      isDescendantOf(heading, container) &&
      nearestLocatorContainer(heading) === container,
  );
  return headings.length ? nodeText(headings.at(-1)) : "";
}

function tableSignals(document) {
  const tables = visibleElements(document, "table");
  const signals = [];
  for (const [tableIndex, table] of tables.entries()) {
    const tableElements = document.elements.filter(
      (node) => !hiddenByMarkup(node) && !insideNonContent(node) && isDescendantOf(node, table),
    );
    const nearestTableIsCurrent = (node) =>
      nearestAncestor(node, (ancestor) => ancestor.tag === "table") === table;
    const headerRow = tableElements.find(
      (node) =>
        node.tag === "tr" &&
        nearestTableIsCurrent(node) &&
        nearestAncestor(node, (ancestor) => ancestor.tag === "thead") !== null,
    );
    const headers = headerRow
      ? tableElements
          .filter(
            (node) =>
              node.tag === "th" &&
              nearestAncestor(node, (ancestor) => ancestor.tag === "tr") === headerRow,
          )
          .map((node) => nodeText(node))
      : [];
    const bodies = tableElements.filter(
      (node) => node.tag === "tbody" && nearestTableIsCurrent(node),
    );
    const rowGroups = bodies.length ? bodies : [table];
    for (const [bodyIndex, body] of rowGroups.entries()) {
      const rows = tableElements.filter(
        (node) =>
          node.tag === "tr" &&
          nearestTableIsCurrent(node) &&
          (body.tag === "table"
            ? !nearestAncestor(node, (ancestor) => ancestor.tag === "thead")
            : nearestAncestor(node, (ancestor) => ancestor.tag === "tbody") === body),
      );
      for (const [rowIndex, row] of rows.entries()) {
        const cells = tableElements.filter(
          (node) =>
            node.tag === "td" && nearestAncestor(node, (ancestor) => ancestor.tag === "tr") === row,
        );
        const context = nodeText(cells[0]);
        for (const [cellIndex, cell] of cells.entries()) {
          const bodyLocator =
            body.tag === "tbody"
              ? bodies.length === 1
                ? "tbody"
                : `tbody[${bodyIndex + 1}]`
              : null;
          const prefix = `HTML:table[${tableIndex + 1}]/${bodyLocator ? `${bodyLocator}/` : ""}`;
          signals.push({
            value: nodeText(cell),
            header: headers[cellIndex] ?? "",
            context,
            column_index: cellIndex + 1,
            locator: `${prefix}tr[${rowIndex + 1}]/td[${cellIndex + 1}]`,
          });
        }
      }
    }
  }
  return signals.filter((signal) => signal.value);
}

function pageTextSignals(html, maxBytes) {
  const document = parseBoundedHtml(html, maxBytes);
  const titles = visibleElements(document, "title");
  const h1Nodes = visibleElements(document, "h1");
  const secondaryNodes = visibleElements(document, ["h2", "h3"]);
  const paragraphNodes = visibleElements(document, "p");
  const descriptions = visibleElements(document, "meta").filter((node) => {
    const name = (node.attributes.name ?? node.attributes.property ?? "").toLowerCase();
    return name === "description" || name === "og:description";
  });
  const description =
    descriptions.find((node) => (node.attributes.name ?? "").toLowerCase() === "description") ??
    descriptions[0];
  const body = visibleElements(document, "body")[0] ?? document.root;
  return {
    title: titles[0] ? { value: nodeText(titles[0]), locator: "HTML:title" } : null,
    description: description?.attributes.content
      ? {
          value: normalizeText(description.attributes.content),
          locator:
            (description.attributes.name ?? "").toLowerCase() === "description"
              ? "HTML:meta[name=description]"
              : "HTML:meta[property=og:description]",
        }
      : null,
    h1: h1Nodes.map((node, index) => ({
      value: nodeText(node),
      locator: `HTML:h1[${index + 1}]`,
      node,
    })),
    headings: secondaryNodes.map((node, index) => ({
      value: nodeText(node),
      locator: `HTML:h2-h3[${index + 1}]`,
      node,
    })),
    paragraphs: paragraphNodes.map((node) => ({
      value: nodeText(node),
      locator: paragraphLocator(node, document, paragraphNodes),
      context: paragraphContext(node, document),
    })),
    table_cells: tableSignals(document),
    visibleText: nodeText(body),
    instructionScanText: normalizeText(
      [
        nodeText(document.root, { includeHidden: true, includeNonContent: true }),
        ...document.riskText,
      ].join(" "),
    ),
  };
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

function collectHrefValues(html, limit = MAX_DISCOVERY_VALUES) {
  const values = [];
  const expression = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  for (const match of String(html ?? "").matchAll(expression)) {
    const value = match[1] ?? match[2] ?? match[3];
    if (value) values.push(decodeEntities(value));
    if (values.length >= limit) break;
  }
  return values;
}

function collectSitemapValues(sitemapXml, limit = MAX_DISCOVERY_VALUES) {
  const values = [];
  const expression = /<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/gi;
  for (const match of String(sitemapXml ?? "").matchAll(expression)) {
    const value = textFromHtml(match[1]);
    if (value) values.push(value);
    if (values.length >= limit) break;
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
  const safeHomepageHtml = boundedMarkup(homepageHtml, auth.max_bytes, "homepageHtml");
  const safeSitemapXml = boundedMarkup(sitemapXml, auth.max_bytes, "sitemapXml");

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
  for (const value of collectSitemapValues(safeSitemapXml)) add(value, "sitemap");
  for (const value of collectHrefValues(safeHomepageHtml)) add(value, "internal_link");
  for (const value of Array.isArray(additionalUrls)
    ? additionalUrls.slice(0, MAX_DISCOVERY_VALUES)
    : []) {
    add(value, "provided");
  }

  const ordered = [...candidates.values()].sort((left, right) => {
    if (left.url === canonical.href) return -1;
    if (right.url === canonical.href) return 1;
    return right.priority - left.priority || left.url.localeCompare(right.url);
  });
  return ordered.slice(0, limit);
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

function semanticKey(value) {
  return normalizeText(value).toLowerCase();
}

function segmentFromHeading(value) {
  const match = normalizeText(value).match(/^(?:built\s+)?for\s+(.+?)[.!?]?$/i);
  return match ? match[1].trim() : null;
}

function competitorFromHeading(value) {
  const match = normalizeText(value).match(
    /\b(?:alternative\s+to|compared\s+with|compared\s+to|vs\.?|versus)\s+(.+)$/i,
  );
  return match ? match[1].replace(/[.!?,;:]+$/, "").trim() : null;
}

function priceMentions(value) {
  const mentions = [];
  const expression =
    /(?:[$€£¥]\s*\d[\d,.]*|\b\d[\d,.]*\s*(?:USD|EUR|GBP|JPY|CAD|AUD)\b)(?:\s*(?:\/|per)\s*(?:month|mo|year|yr|user|seat))?/gi;
  for (const match of String(value ?? "").matchAll(expression)) {
    const mention = normalizeText(match[0]);
    if (mention && !mentions.includes(mention)) mentions.push(mention);
  }
  return mentions;
}

function priceIdentity(value) {
  const text = normalizeText(value);
  const symbol = text.match(/([$€£¥])\s*(\d[\d,.]*)/);
  const code = text.match(/\b(\d[\d,.]*)\s*(USD|EUR|GBP|JPY|CAD|AUD)\b/i);
  const currency = symbol?.[1] ?? code?.[2]?.toUpperCase() ?? null;
  const amount = (symbol?.[2] ?? code?.[1] ?? "").replace(/,/g, "");
  const unit = text.match(/(?:\/|\bper\b)\s*(month|mo|year|yr|user|seat)\b/i)?.[1];
  const period = unit
    ? ({ mo: "month", yr: "year" }[unit.toLowerCase()] ?? unit.toLowerCase())
    : "unspecified";
  return currency && amount ? { currency, amount, period } : null;
}

function featureAcronymsFromIncludedText(value) {
  const included = normalizeText(value).match(/\b(?:includes?|comes\s+with)\b([\s\S]*)/i)?.[1];
  if (!included) return [];
  const excluded = new Set(["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "HTML", "HTTP", "HTTPS"]);
  return [
    ...new Set(
      [...included.matchAll(/\b[A-Z][A-Z0-9+.-]{1,14}\b/g)]
        .map((match) => match[0].replace(/[.,;:]+$/, ""))
        .filter((value) => value.length > 1 && !excluded.has(value)),
    ),
  ];
}

function hasPricingContradiction(claims) {
  const groups = new Map();
  for (const claim of claims) {
    const identity = priceIdentity(claim.value);
    const context = semanticKey(claim.context);
    if (!identity || !context) continue;
    const key = [context, identity.currency, identity.period].join("|");
    const amounts = groups.get(key) ?? new Set();
    amounts.add(identity.amount);
    groups.set(key, amounts);
  }
  return [...groups.values()].some((amounts) => amounts.size > 1);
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
  const signals = pageTextSignals(html, auth.max_bytes);
  const candidates = [];
  const candidateKeys = new Set();
  const pricingClaims = [];
  const riskFlags = new Set();
  if (instructionLikeText(signals.instructionScanText)) {
    riskFlags.add("POSSIBLE_PROMPT_INJECTION_TEXT");
  }
  const add = (kind, value, state, locator, dedupeContext = "") => {
    if (candidates.length >= MAX_CANDIDATES_PER_PAGE) {
      riskFlags.add("EXTRACTION_CANDIDATE_LIMIT_REACHED");
      return null;
    }
    if (state !== "UNKNOWN" && instructionLikeText(value)) return null;
    const key = [kind, semanticKey(value), semanticKey(dedupeContext)].join("|");
    if (candidateKeys.has(key)) return null;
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
    if (candidate) {
      candidateKeys.add(key);
      candidates.push(candidate);
    }
    return candidate;
  };

  if (["homepage", "product_features"].includes(pageClass) && signals.title?.value) {
    add("PRODUCT", signals.title.value, "HYPOTHESIS", signals.title.locator);
  }
  if (["homepage", "product_features"].includes(pageClass) && signals.h1[0]?.value) {
    add("POSITIONING", signals.h1[0].value, "HYPOTHESIS", signals.h1[0].locator);
  }
  if (["homepage", "product_features"].includes(pageClass) && signals.description?.value) {
    add("POSITIONING", signals.description.value, "HYPOTHESIS", signals.description.locator);
  }
  if (pageClass === "docs") {
    for (const heading of [...signals.h1, ...signals.headings]) {
      add("DOCUMENTATION", heading.value, "HYPOTHESIS", heading.locator);
    }
  } else if (pageClass === "comparison") {
    for (const heading of signals.h1) {
      const competitor = competitorFromHeading(heading.value);
      if (competitor)
        add("COMPETITOR_MENTION", competitor, "HYPOTHESIS", heading.locator, heading.value);
    }
  }

  const headingCounts = new Map();
  for (const heading of signals.headings) {
    const key = semanticKey(heading.value);
    headingCounts.set(key, (headingCounts.get(key) ?? 0) + 1);
  }
  for (const heading of signals.headings) {
    const segment = segmentFromHeading(heading.value);
    if (pageClass === "docs") continue;
    if (pageClass === "solutions_use_cases") {
      add(
        segment ? "CUSTOMER_SEGMENT_HYPOTHESIS" : "USE_CASE",
        segment ?? heading.value,
        "HYPOTHESIS",
        heading.locator,
      );
      continue;
    }
    if (pageClass === "pricing") {
      if ((headingCounts.get(semanticKey(heading.value)) ?? 0) > 1) continue;
      add(
        segment
          ? "CUSTOMER_SEGMENT_HYPOTHESIS"
          : OFFER_HEADING.test(heading.value)
            ? "OFFER"
            : "FEATURE",
        segment ?? heading.value,
        "HYPOTHESIS",
        heading.locator,
      );
      continue;
    }
    if (pageClass === "comparison") {
      add("FEATURE", heading.value, "HYPOTHESIS", heading.locator);
      continue;
    }
    add(
      segment
        ? "CUSTOMER_SEGMENT_HYPOTHESIS"
        : OFFER_HEADING.test(heading.value)
          ? "OFFER"
          : "FEATURE",
      segment ?? heading.value,
      "HYPOTHESIS",
      heading.locator,
    );
  }

  for (const cell of signals.table_cells) {
    if (instructionLikeText(cell.value)) continue;
    if (PRICE_SIGNAL.test(cell.value) || PRICE_CELL_HEADER.test(cell.header)) {
      const mentions = priceMentions(cell.value);
      for (const value of mentions.length ? mentions : [cell.value]) {
        add("PRICING", value, "HYPOTHESIS", cell.locator, cell.context);
        pricingClaims.push({ value, context: cell.context });
      }
      continue;
    }
    if (
      OFFER_CELL_HEADER.test(cell.header) ||
      /\b(?:up\s+to|maximum|minimum|included|seats?|users?|members?|projects?|storage)\b/i.test(
        cell.value,
      )
    ) {
      add("OFFER", cell.value, "HYPOTHESIS", cell.locator, cell.context);
      continue;
    }
    if (FEATURE_CELL_HEADER.test(cell.header)) {
      add("FEATURE", cell.value, "HYPOTHESIS", cell.locator, cell.context);
    }
  }

  for (const paragraph of signals.paragraphs) {
    if (instructionLikeText(paragraph.value)) continue;
    const prices = priceMentions(paragraph.value);
    for (const value of prices) {
      add("PRICING", value, "HYPOTHESIS", paragraph.locator, paragraph.context);
      pricingClaims.push({ value, context: paragraph.context });
    }
    const includedFeatures = featureAcronymsFromIncludedText(paragraph.value);
    for (const feature of includedFeatures) {
      add("FEATURE", feature, "HYPOTHESIS", paragraph.locator, paragraph.context);
    }
    if (
      !prices.length &&
      !includedFeatures.length &&
      /\b(?:free\s+trial|book\s+a\s+demo|request\s+a\s+demo|annual\s+(?:plan|package))\b/i.test(
        paragraph.value,
      )
    ) {
      add("OFFER", paragraph.value, "HYPOTHESIS", paragraph.locator, paragraph.context);
    }
  }

  if (hasPricingContradiction(pricingClaims)) {
    riskFlags.add("CONTRADICTORY_PRICING_CLAIMS");
  }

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
    extraction_risk_flags: [...riskFlags].sort(),
    candidates,
  };
}

function sourceId(authorization) {
  return `PB11-SRC-${SHA256(`${authorization.tenant_id}:${authorization.business_id}:${authorization.canonical_origin}`).slice(0, 16)}`;
}

function makeSourceVersion({ authorization, sourceIdValue, finalUrl, fetchedAt, html, previous }) {
  const contentHash = SHA256(html);
  const sourceVersionId = `PB11-SV-${SHA256(
    `${sourceIdValue}:${finalUrl}:${contentHash}:${PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION}`,
  ).slice(0, 16)}`;
  return {
    source_version_id: sourceVersionId,
    stable_id: sourceVersionId,
    source_id: sourceIdValue,
    tenant_id: authorization.tenant_id,
    business_id: authorization.business_id,
    canonical_locator: finalUrl,
    created_at: fetchedAt,
    content_hash: contentHash,
    parser_version: PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION,
    parser_sha256: PRODUCT_BRAIN_V011_WEBSITE_PARSER_SHA256,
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
    if (
      previous?.content_hash === contentHash &&
      previous?.parser_version === PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION
    ) {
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
        reason:
          previous.content_hash === contentHash ? "PARSER_VERSION_CHANGED" : "CONTENT_HASH_CHANGED",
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
