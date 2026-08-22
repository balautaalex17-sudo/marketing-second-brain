import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A9_CMS_COMMERCE_CONTRACT_COUNT,
  A9_CMS_COMMERCE_CONTRACT_SHA256,
  A9_CMS_COMMERCE_CONTRACT_VERSION,
  A9_EVENT_MAPPING_SEMANTIC_PINS,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a9-cms-commerce-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a9");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function normalizeSourceUrl(url) {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.protocol = parsed.protocol.toLowerCase();
  if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/$/, "");
  return parsed.toString();
}
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "system_profiles.jsonl",
  "commerce_event_schema.jsonl",
  "capability_matrix.jsonl",
  "cross_pack_references.jsonl",
  "event_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const referenceOnlyPermissions = {
  store_metadata: true,
  store_original_summary: true,
  store_short_excerpt: false,
  store_full_text: false,
  create_embeddings: false,
  fine_tune: false,
  redistribute: false,
  commercial_internal_use: false,
};
const expectedSourcePins = new Map([
  [
    "MC-A9-SRC-001",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/objects/product",
      ["Product", "read_products", "collections", "2026-07"],
    ],
  ],
  [
    "MC-A9-SRC-002",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/objects/order",
      ["Order", "read_orders", "request to purchase", "60-day", "2026-07"],
    ],
  ],
  [
    "MC-A9-SRC-003",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/objects/refund",
      ["Refund", "does not guarantee money", "transactions", "idempotency", "2026-04"],
    ],
  ],
  [
    "MC-A9-SRC-004",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/objects/discountcodebasic",
      ["DiscountCodeBasic", "read_discounts", "cart", "collections"],
    ],
  ],
  [
    "MC-A9-SRC-005",
    [
      "https://shopify.dev/docs/api/usage/access-scopes",
      [
        "authenticated",
        "unauthenticated",
        "customer",
        "subscription-contract",
        "read_content/write_content",
        "Article",
        "Blog",
        "Page",
      ],
    ],
  ],
  [
    "MC-A9-SRC-006",
    [
      "https://shopify.dev/docs/api/webhooks/latest",
      ["refunds/create", "independent from movement of money", "customers/redact"],
    ],
  ],
  [
    "MC-A9-SRC-007",
    [
      "https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance",
      ["customers/data_request", "customers/redact", "shop/redact", "HMAC", "30-day"],
    ],
  ],
  [
    "MC-A9-SRC-008",
    [
      "https://shopify.dev/docs/apps/build/marketing/pixels",
      ["customer events", "Requesting consent", "Customer Privacy API", "opt-out"],
    ],
  ],
  [
    "MC-A9-SRC-009",
    [
      "https://shopify.dev/docs/api/usage/limits",
      ["calculated query cost", "throttleStatus", "429", "checkout-level"],
    ],
  ],
  [
    "MC-A9-SRC-010",
    [
      "https://developer.woocommerce.com/docs/apis/rest-api/v3/",
      ["REST API v3", "/wp-json/wc/v3/", "Products", "Refunds"],
    ],
  ],
  [
    "MC-A9-SRC-011",
    [
      "https://developer.woocommerce.com/docs/apis/store-api/",
      ["Store API", "cart", "checkout", "sensitive store data"],
    ],
  ],
  [
    "MC-A9-SRC-012",
    [
      "https://developer.woocommerce.com/docs/apis/rest-api/v3/webhooks/",
      ["Webhooks", "X-WC-Webhook-Signature", "Delivery-ID", "five consecutive"],
    ],
  ],
  [
    "MC-A9-SRC-013",
    [
      "https://developer.woocommerce.com/docs/apis/rest-api/authentication/",
      ["REST API keys", "WordPress user", "read/write", "revocation"],
    ],
  ],
  [
    "MC-A9-SRC-014",
    [
      "https://developer.wordpress.org/rest-api/reference/posts/",
      ["Posts", "publish", "draft", "categories", "per_page"],
    ],
  ],
  [
    "MC-A9-SRC-015",
    [
      "https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/",
      ["Cookie Authentication", "X-WP-Nonce", "Application Passwords", "capability"],
    ],
  ],
  [
    "MC-A9-SRC-016",
    [
      "https://developer.wordpress.org/plugins/privacy/adding-the-personal-data-eraser-to-your-plugin/",
      [
        "Personal Data Eraser",
        "wp_privacy_personal_data_erasers",
        "paginated",
        "registered user accounts are not deleted",
      ],
    ],
  ],
  [
    "MC-A9-SRC-017",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/objects/ProductFeed",
      ["ProductFeed", "read_product_listings", "channelId", "country", "language", "status"],
    ],
  ],
  [
    "MC-A9-SRC-018",
    [
      "https://shopify.dev/docs/api/admin-graphql/latest/enums/ordertransactionstatus",
      ["OrderTransactionStatus", "SUCCESS", "PENDING", "FAILURE", "UNKNOWN"],
    ],
  ],
  [
    "MC-A9-SRC-019",
    [
      "https://shopify.dev/docs/apps/build/webhooks/verify-deliveries",
      ["X-Shopify-Hmac-SHA256", "raw request body", "X-Shopify-Webhook-Id", "Ignoring duplicates"],
    ],
  ],
  [
    "MC-A9-SRC-020",
    [
      "https://shopify.dev/docs/api/admin-rest/latest",
      ["legacy", "October 1, 2024", "April 1, 2025", "GraphQL Admin API"],
    ],
  ],
  [
    "MC-A9-SRC-021",
    [
      "https://developer.woocommerce.com/docs/apis/rest-api/v3/orders/",
      ["Orders", "status", "transaction_id", "date_paid", "set_paid"],
    ],
  ],
  [
    "MC-A9-SRC-022",
    [
      "https://developer.woocommerce.com/docs/apis/rest-api/v3/order-refunds/",
      ["Order refunds", "id", "amount", "refunded_payment", "line_items"],
    ],
  ],
  [
    "MC-A9-SRC-023",
    [
      "https://developer.woocommerce.com/docs/apis/store-api/rate-limiting",
      ["disabled by default", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
    ],
  ],
  [
    "MC-A9-SRC-024",
    [
      "https://developer.woocommerce.com/docs/best-practices/gdpr-compliance",
      ["GDPR", "consent", "erasure", "Data Exporter", "cleanup"],
    ],
  ],
  [
    "MC-A9-SRC-025",
    [
      "https://developer.wordpress.org/rest-api/reference/users/",
      ["Users", "WordPress account resources", "user roles and capabilities"],
    ],
  ],
]);
const expectedClaimSourcePins = new Map([
  ["001", "MC-A9-SRC-001"],
  ["002", "MC-A9-SRC-002"],
  ["003", "MC-A9-COMMERCE-SCHEMA-001"],
  ["004", "MC-A9-SRC-003"],
  ["005", "MC-A9-SRC-004"],
  ["006", "MC-A9-SRC-005"],
  ["007", "MC-A9-SRC-005"],
  ["008", "MC-A9-SRC-006"],
  ["009", "MC-A9-SRC-007"],
  ["010", "MC-A9-SRC-008"],
  ["011", "MC-A9-SRC-009"],
  ["012", "MC-A9-SRC-017"],
  ["013", "MC-A9-SRC-010"],
  ["014", "MC-A9-SRC-011"],
  ["015", "MC-A9-SRC-012"],
  ["016", "MC-A9-SRC-013"],
  ["017", "MC-A9-COMMERCE-SCHEMA-001"],
  ["018", "MC-A9-SRC-010"],
  ["019", "MC-A9-SRC-014"],
  ["020", "MC-A9-SRC-015"],
  ["021", "MC-A9-SRC-014"],
  ["022", "MC-A9-SRC-016"],
  ["023", "MC-A9-COMMERCE-SCHEMA-001"],
  ["024", "MC-A0-EVT-PURCHASE"],
  ["025", "MC-A0-EVT-REFUND"],
  ["026", "MC-A0-PRV-CONSENT"],
  ["027", "MC-A0-PRV-DELETION"],
  ["028", "MC-A0-TRN-SERVER"],
  ["029", "MC-A9-COMMERCE-SCHEMA-001"],
  ["030", "MC-A9-COMMERCE-SCHEMA-001"],
  ["031", "MC-A9-SRC-019"],
  ["032", "MC-A9-SRC-018"],
  ["033", "MC-A9-SRC-021"],
  ["034", "MC-A9-SRC-022"],
  ["035", "MC-A9-SRC-023"],
  ["036", "MC-A9-SRC-024"],
]);
const expectedHosts = new Map([
  ["Shopify", "shopify.dev"],
  ["WooCommerce", "developer.woocommerce.com"],
  ["WordPress", "developer.wordpress.org"],
]);
const requiredCapabilities = [
  "PRODUCTS",
  "COLLECTIONS_OR_CATEGORIES",
  "CUSTOMERS",
  "CHECKOUT",
  "ORDERS",
  "REFUNDS",
  "DISCOUNTS",
  "SUBSCRIPTIONS",
  "WEBHOOKS",
  "MARKETING_CONSENT",
  "PIXELS_OR_CUSTOMER_EVENTS",
  "CATALOG_FEEDS",
  "CMS_PUBLISHING",
  "API_PERMISSIONS",
  "RATE_LIMITS",
  "DATA_DELETION",
  "EVENT_IDEMPOTENCY",
];
const requiredA0Ids = new Set([
  "MC-A0-EVT-PURCHASE",
  "MC-A0-EVT-REFUND",
  "MC-A0-PRV-CONSENT",
  "MC-A0-PRV-DELETION",
  "MC-A0-PRV-OPT_OUT",
  "MC-A0-TRN-SERVER",
  "MC-A0-TRN-BROWSER",
  "MC-A0-TRN-STORE",
]);

function addError(errors, message) {
  errors.push(message);
}
function requiredFields(errors, row, label, fields) {
  for (const field of fields)
    if (!(field in row)) addError(errors, `${label} is missing ${field}.`);
}
async function parseJsonl(directory, fileName, errors) {
  let content;
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    addError(errors, `${fileName} is missing.`);
    return [];
  }
  if (!content.endsWith("\n")) addError(errors, `${fileName} must end with one newline.`);
  const rows = [];
  for (const [index, line] of content.split("\n").filter(Boolean).entries()) {
    try {
      rows.push(JSON.parse(line));
    } catch {
      addError(errors, `${fileName} line ${index + 1} is not valid JSON.`);
    }
  }
  return rows;
}
function uniqueIds(errors, rows, key, fileName) {
  const seen = new Set();
  for (const row of rows) {
    if (!row[key]) addError(errors, `${fileName} has a row without ${key}.`);
    else if (seen.has(row[key])) addError(errors, `${fileName} duplicates ${row[key]}.`);
    seen.add(row[key]);
  }
}
async function readA0() {
  const records = new Map();
  for (const fileName of [
    "canonical_events.jsonl",
    "privacy_controls.jsonl",
    "conversion_transports.jsonl",
  ]) {
    const content = await readFile(
      path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0", fileName),
      "utf8",
    );
    for (const line of content.trim().split("\n")) {
      const row = JSON.parse(line);
      const id = row.canonical_event_id ?? row.privacy_control_id ?? row.transport_id;
      records.set(id, { fileName, row });
    }
  }
  const manifest = JSON.parse(
    await readFile(
      path.join(
        root,
        "data",
        "marketing-core-v0.2-candidate",
        "lane-a",
        "a0",
        "subpack_manifest.json",
      ),
      "utf8",
    ),
  );
  return { records, manifest };
}

async function readPriorTargetSnapshot() {
  const urls = new Set();
  let sourceRows = 0;
  let supportingSourceRows = 0;
  let supportingClaimRows = 0;
  for (let index = 0; index <= 8; index += 1) {
    const directory = path.join(
      root,
      "data",
      "marketing-core-v0.2-candidate",
      "lane-a",
      `a${index}`,
    );
    const content = await readFile(path.join(directory, "sources.jsonl"), "utf8");
    const rows = content
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    sourceRows += rows.length;
    if (index >= 6) supportingSourceRows += rows.length;
    for (const row of rows) urls.add(normalizeSourceUrl(row.canonical_url));
    if (index >= 6) {
      const claimContent = await readFile(path.join(directory, "claims.jsonl"), "utf8");
      supportingClaimRows += claimContent.trim().split("\n").filter(Boolean).length;
    }
  }
  return { urls, sourceRows, supportingSourceRows, supportingClaimRows };
}

function validateQueries(errors, rows, sourceIds) {
  uniqueIds(errors, rows, "query_id", "search_queries.jsonl");
  if (rows.length !== expectedSourcePins.size)
    addError(errors, "A9 needs exactly one completed official query per unique source.");
  for (const row of rows) {
    requiredFields(errors, row, row.query_id ?? "query", [
      "query_id",
      "subpack",
      "query",
      "official_only",
      "result_source_refs",
      "completion_status",
    ]);
    const sourceId = row.result_source_refs?.[0]?.replace("A9-", "MC-A9-SRC-");
    if (
      row.subpack !== "A9" ||
      row.official_only !== true ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED" ||
      row.result_source_refs?.length !== 1 ||
      !sourceIds.has(sourceId)
    )
      addError(errors, `${row.query_id} has invalid query ownership, result, or completion state.`);
  }
}

function validateSources(errors, rows, queryIds, priorUrls) {
  uniqueIds(errors, rows, "source_id", "sources.jsonl");
  if (rows.length !== expectedSourcePins.size)
    addError(errors, `A9 must retain the exact ${expectedSourcePins.size}-source official set.`);
  const sourceMap = new Map();
  const urls = new Set();
  for (const row of rows) {
    const id = row.source_id ?? "source";
    requiredFields(errors, row, id, [
      "source_version_id",
      "subpack",
      "platform",
      "title",
      "publisher",
      "source_type",
      "canonical_url",
      "accessed_at",
      "api_or_product_version",
      "exact_locator",
      "rights_status",
      "permissions",
      "review_due_at",
      "vendor_sourced",
      "discovery_query_ids",
    ]);
    if (
      row.subpack !== "A9" ||
      row.source_type !== "OFFICIAL_DOCUMENTATION" ||
      row.rights_status !== "REFERENCE_ONLY" ||
      row.vendor_sourced !== true
    )
      addError(errors, `${id} has invalid ownership, type, rights, or vendor label.`);
    let url;
    try {
      url = new URL(row.canonical_url);
    } catch {
      url = null;
    }
    if (!url || url.hostname !== expectedHosts.get(row.platform))
      addError(errors, `${id} must use its platform's first-party documentation host.`);
    const pin = expectedSourcePins.get(id);
    if (
      !pin ||
      row.canonical_url !== pin[0] ||
      !pin[1].every((term) => row.exact_locator.includes(term))
    )
      addError(errors, `${id} has a stale, fabricated, or semantically incomplete source pin.`);
    if (JSON.stringify(row.permissions) !== JSON.stringify(referenceOnlyPermissions))
      addError(errors, `${id} has non-reference-only permissions.`);
    if (
      !row.source_version_id?.startsWith(`${id}:`) ||
      !row.discovery_query_ids?.every((queryId) => queryIds.has(queryId))
    )
      addError(errors, `${id} has invalid version or query reciprocity.`);
    const dedup = normalizeSourceUrl(row.canonical_url);
    if (urls.has(dedup)) addError(errors, `${id} duplicates a canonical URL.`);
    if (priorUrls.has(dedup))
      addError(
        errors,
        `${id} duplicates a prior Lane A source instead of using an exact cross-pack reference.`,
      );
    urls.add(dedup);
    sourceMap.set(id, row);
  }
  if (sourceMap.get("MC-A9-SRC-016")?.published_or_updated_at !== "2024-09-16")
    addError(errors, "MC-A9-SRC-016 must retain the verified 2024-09-16 document update date.");
  return sourceMap;
}

function validateCrossPack(errors, rows, a0) {
  uniqueIds(errors, rows, "reference_id", "cross_pack_references.jsonl");
  const seen = new Set();
  for (const row of rows) {
    requiredFields(errors, row, row.reference_id ?? "cross-ref", [
      "subpack",
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "referenced_version_id",
      "referenced_manifest_hash",
      "reference_kind",
      "use",
    ]);
    const actual = a0.records.get(row.referenced_id);
    if (
      row.subpack !== "A9" ||
      row.referenced_subpack !== "A0" ||
      !actual ||
      actual.fileName !== row.referenced_file ||
      row.referenced_manifest_hash !== a0.manifest.content_hash ||
      !row.referenced_version_id.startsWith(`A0:${row.referenced_id}:`)
    )
      addError(errors, `${row.reference_id} has a stale or cross-wired A0 reference.`);
    seen.add(row.referenced_id);
  }
  for (const id of requiredA0Ids)
    if (!seen.has(id)) addError(errors, `A9 is missing required A0 cross-pack reference ${id}.`);
}

function validateSystemsAndCapabilities(errors, profiles, capabilities, sourceMap) {
  uniqueIds(errors, profiles, "system_profile_id", "system_profiles.jsonl");
  const expected = new Map([
    ["Shopify", "DEEP_OFFICIAL_PACK"],
    ["WooCommerce", "DEEP_OFFICIAL_PACK"],
    ["WordPress", "DEEP_OFFICIAL_PACK"],
    ["Webflow", "DEFERRED_WITH_RATIONALE"],
    ["HubSpot CMS", "DEFERRED_WITH_RATIONALE"],
    ["Contentful", "DEFERRED_WITH_RATIONALE"],
    ["BigCommerce", "DEFERRED_WITH_RATIONALE"],
  ]);
  for (const [system, status] of expected) {
    const row = profiles.find((candidate) => candidate.system === system);
    if (
      !row ||
      row.coverage_status !== status ||
      !row.rationale ||
      row.review_status !== "PENDING_HUMAN_REVIEW"
    )
      addError(
        errors,
        `${system} lacks the required deep or deferred-with-rationale system profile.`,
      );
    if (
      status === "DEFERRED_WITH_RATIONALE" &&
      row.mechanics_claim_status !== "NO_MECHANICS_CLAIM_CREATED"
    )
      addError(errors, `${system} deferred profile must not imply mechanics coverage.`);
  }
  uniqueIds(errors, capabilities, "capability_id", "capability_matrix.jsonl");
  if (capabilities.length !== 3 * requiredCapabilities.length)
    addError(
      errors,
      "A9 capability matrix must cover all seventeen capabilities for each deep system.",
    );
  for (const system of ["Shopify", "WooCommerce", "WordPress"])
    for (const capability of requiredCapabilities) {
      const row = capabilities.find(
        (candidate) => candidate.system === system && candidate.capability === capability,
      );
      const allowedSourceGap =
        system === "WordPress" &&
        capability === "RATE_LIMITS" &&
        row?.source_id === null &&
        row?.status === "DEPLOYMENT_SPECIFIC_SOURCE_GAP";
      if (
        !row ||
        (!sourceMap.has(row.source_id) && !allowedSourceGap) ||
        !row.status ||
        !row.boundary ||
        row.review_status !== "PENDING_HUMAN_REVIEW"
      )
        addError(errors, `${system}/${capability} lacks a source-pinned capability boundary.`);
    }
  const wordpressOrder = capabilities.find(
    (row) => row.system === "WordPress" && row.capability === "ORDERS",
  );
  if (wordpressOrder?.status !== "NOT_NATIVE_WORDPRESS_CORE")
    addError(errors, "WordPress core orders must remain NOT_NATIVE_WORDPRESS_CORE.");
  const wooSubscriptions = capabilities.find(
    (row) => row.system === "WooCommerce" && row.capability === "SUBSCRIPTIONS",
  );
  if (wooSubscriptions?.status !== "EXTENSION_OR_DEPLOYMENT_SPECIFIC")
    addError(errors, "WooCommerce subscriptions must remain extension-specific.");
  const capability = (system, name) =>
    capabilities.find((row) => row.system === system && row.capability === name);
  if (capability("Shopify", "CATALOG_FEEDS")?.source_id !== "MC-A9-SRC-017")
    addError(errors, "Shopify catalog feeds must be pinned directly to ProductFeed.");
  if (
    capability("Shopify", "EVENT_IDEMPOTENCY")?.status !==
    "PARTIAL_REFUND_MUTATION_IDEMPOTENCY_ONLY"
  )
    addError(errors, "Shopify idempotency must remain partial to refundCreate mechanics.");
  if (
    capability("WooCommerce", "RATE_LIMITS")?.source_id !== "MC-A9-SRC-023" ||
    capability("WooCommerce", "RATE_LIMITS")?.status !== "COVERED_WITH_OFFICIAL_BOUNDARY"
  )
    addError(errors, "WooCommerce Store API rate limits must retain their direct optional source.");
  if (capability("WooCommerce", "DATA_DELETION")?.source_id !== "MC-A9-SRC-024")
    addError(errors, "WooCommerce deletion must retain the direct GDPR/erasure source.");
  if (capability("WooCommerce", "EVENT_IDEMPOTENCY")?.status !== "PARTIAL_WEBHOOK_DELIVERY_ID_ONLY")
    addError(errors, "WooCommerce idempotency must remain limited to webhook delivery ID dedup.");
  if (
    capability("WordPress", "CUSTOMERS")?.source_id !== "MC-A9-SRC-025" ||
    capability("WordPress", "CUSTOMERS")?.status !== "NATIVE_USERS_NOT_COMMERCE_CUSTOMER"
  )
    addError(
      errors,
      "WordPress Users must not be represented as a native commerce-customer model.",
    );
  if (
    capability("WordPress", "RATE_LIMITS")?.source_id !== null ||
    capability("WordPress", "RATE_LIMITS")?.status !== "DEPLOYMENT_SPECIFIC_SOURCE_GAP"
  )
    addError(errors, "WordPress rate limiting must remain a deployment-specific source gap.");
}

function validateSchemaAndMappings(errors, schemaRows, mappings, sourceMap, claimMap, evidence) {
  if (schemaRows.length !== 1) {
    addError(errors, "A9 needs exactly one canonical commerce-event schema.");
    return;
  }
  const schema = schemaRows[0];
  for (const rule of [
    "cart_is_not_checkout",
    "checkout_is_not_order",
    "order_is_not_paid",
    "authorization_is_not_capture",
    "refund_record_is_not_refund_settlement",
    "webhook_delivery_is_not_business_outcome",
    "provider_attribution_is_not_incrementality",
  ])
    if (!schema.non_equivalence_rules?.includes(rule))
      addError(errors, `Commerce schema lacks ${rule}.`);
  if (
    schema.purchase_mapping?.canonical_event_id !== "MC-A0-EVT-PURCHASE" ||
    !schema.purchase_mapping?.prohibited_shortcuts?.includes("order_created")
  )
    addError(errors, "Purchase mapping collapses an order or lacks the A0 purchase pin.");
  if (
    schema.refund_mapping?.canonical_event_id !== "MC-A0-EVT-REFUND" ||
    !schema.refund_mapping?.prohibited_shortcuts?.includes("negative_purchase_count")
  )
    addError(errors, "Refund mapping collapses reversal semantics or lacks the A0 refund pin.");
  if (
    schema.consent_mapping?.canonical_control_id !== "MC-A0-PRV-CONSENT" ||
    !schema.consent_mapping?.required_fields?.includes("withdrawn_at")
  )
    addError(errors, "Commerce schema fails to preserve withdrawal-aware consent.");
  uniqueIds(errors, mappings, "event_mapping_id", "event_mappings.jsonl");
  const evidenceMap = new Map(evidence.map((row) => [row.evidence_id, row]));
  const semanticPins = new Map(
    A9_EVENT_MAPPING_SEMANTIC_PINS.map((pin) => [pin.event_mapping_id, pin]),
  );
  if (mappings.length !== semanticPins.size)
    addError(errors, "A9 event mappings must have one semantic pin per mapping.");
  for (const row of mappings) {
    requiredFields(errors, row, row.event_mapping_id ?? "mapping", [
      "source_id",
      "source_version_id",
      "mechanics_claim_id",
      "mechanics_evidence_id",
      "normalization_claim_ids",
      "guardrail",
    ]);
    const mechanicsClaim = claimMap.get(row.mechanics_claim_id);
    const mechanicsEvidence = evidenceMap.get(row.mechanics_evidence_id);
    if (
      !sourceMap.has(row.source_id) ||
      sourceMap.get(row.source_id)?.source_version_id !== row.source_version_id ||
      mechanicsClaim?.source_id !== row.source_id ||
      mechanicsEvidence?.claim_id !== row.mechanics_claim_id ||
      mechanicsEvidence?.source_id !== row.source_id ||
      !row.normalization_claim_ids?.every((id) => claimMap.has(id))
    )
      addError(errors, `${row.event_mapping_id} has missing or cross-wired mapping evidence.`);
    const pin = semanticPins.get(row.event_mapping_id);
    if (!pin) {
      addError(errors, `${row.event_mapping_id} has no semantic provider-state pin.`);
    } else if (
      row.system !== pin.system ||
      row.provider_state !== pin.provider_state ||
      row.commerce_state !== pin.commerce_state ||
      row.canonical_event_id !== pin.canonical_event_id ||
      row.source_id !== pin.source_id ||
      row.mechanics_claim_id !== pin.mechanics_claim_id ||
      row.mechanics_evidence_id !== pin.mechanics_evidence_id ||
      row.mapping_status !== pin.mapping_status ||
      JSON.stringify(row.normalization_claim_ids) !== JSON.stringify(pin.normalization_claim_ids)
    )
      addError(
        errors,
        `${row.event_mapping_id} violates its semantic provider-state/mechanics-claim pin.`,
      );
  }
  const guard = (system, state) =>
    mappings.find((row) => row.system === system && row.provider_state === state);
  if (
    guard("Shopify", "Order")?.canonical_event_id !== null ||
    guard("WooCommerce", "order resource")?.canonical_event_id !== null
  )
    addError(errors, "Provider order objects must not map directly to purchase.");
  if (guard("Shopify", "Refund object")?.canonical_event_id !== null)
    addError(errors, "A Shopify Refund object must not map directly to settled canonical refund.");
  for (const [mappingId, sourceId] of [
    ["MC-A9-MAP-003", "MC-A9-SRC-018"],
    ["MC-A9-MAP-005", "MC-A9-SRC-018"],
    ["MC-A9-MAP-009", "MC-A9-SRC-021"],
    ["MC-A9-MAP-010", "MC-A9-SRC-022"],
    ["MC-A9-MAP-012", "MC-A9-SRC-022"],
  ])
    if (mappings.find((row) => row.event_mapping_id === mappingId)?.source_id !== sourceId)
      addError(errors, `${mappingId} lacks its required exact provider source.`);
  const genericWooRefund = guard("WooCommerce", "generic refund resource");
  if (
    genericWooRefund?.commerce_state !== "REFUND_RECORDED" ||
    genericWooRefund?.canonical_event_id !== null
  )
    addError(errors, "A generic WooCommerce refund must not map to canonical refund.");
  const settledWooRefund = guard("WooCommerce", "gateway-verified reconciled refund");
  if (
    settledWooRefund?.commerce_state !== "REFUND_SETTLED" ||
    settledWooRefund?.canonical_event_id !== "MC-A0-EVT-REFUND" ||
    !/REFUND_ID.*PARENT_ORDER_OR_TRANSACTION.*AMOUNT.*CURRENCY.*SUCCESSFUL_GATEWAY_REFUND_EVIDENCE.*RECONCILIATION/.test(
      settledWooRefund?.guardrail ?? "",
    )
  )
    addError(errors, "WooCommerce canonical refund requires complete settled-reversal evidence.");
  const paidWooOrder = guard("WooCommerce", "gateway-verified paid order");
  if (
    paidWooOrder?.canonical_event_id !== "MC-A0-EVT-PURCHASE" ||
    !/GATEWAY_SUCCESS.*SET_PAID_ORDER_STATUS_OR_HTTP_SUCCESS_ALONE_IS_INSUFFICIENT/.test(
      paidWooOrder?.guardrail ?? "",
    )
  )
    addError(
      errors,
      "WooCommerce purchase mapping must require gateway success beyond set_paid, status, or HTTP success.",
    );
  if (guard("WordPress", "post status publish")?.canonical_event_id !== null)
    addError(errors, "WordPress publication must not map to a business event.");
}

function validateClaims(errors, claims, evidence, qualifications, sourceMap, a0) {
  uniqueIds(errors, claims, "claim_id", "claims.jsonl");
  uniqueIds(errors, evidence, "evidence_id", "evidence.jsonl");
  uniqueIds(errors, qualifications, "qualification_id", "qualifications.jsonl");
  if (
    claims.length !== A9_CMS_COMMERCE_CONTRACT_COUNT ||
    evidence.length !== claims.length ||
    qualifications.length !== claims.length
  )
    addError(
      errors,
      "A9 claims, evidence, and qualifications must be one-to-one with the coverage contract.",
    );
  const claimMap = new Map(claims.map((row) => [row.claim_id, row]));
  for (const [suffix, topic, system, , , statement] of atomicCoverageDefinitions) {
    const id = `MC-A9-CLM-${suffix}`;
    const claim = claimMap.get(id);
    const expectedSourceId = expectedClaimSourcePins.get(suffix);
    if (
      !claim ||
      claim.topic !== topic ||
      claim.platform !== system ||
      claim.statement !== statement ||
      claim.memory_state !== "UNVERIFIED" ||
      claim.review_status !== "PENDING_HUMAN_REVIEW"
    )
      addError(errors, `${id} has an invalid or semantically drifted atomic contract.`);
    if (claim?.source_id !== expectedSourceId)
      addError(errors, `${id} violates its semantic claim-source pin.`);
    if (
      /guarantee(?:s|d)? (?:payment|sale|visibility|profit)|always (?:paid|succeeds)/i.test(
        claim?.statement ?? "",
      )
    )
      addError(errors, `${id} makes an unsupported guarantee.`);
    if (claim?.supporting_evidence_ids?.length !== 1)
      addError(errors, `${id} must have exactly one evidence row.`);
    const ev = evidence.find((row) => row.evidence_id === claim?.supporting_evidence_ids?.[0]);
    if (
      !ev ||
      ev.claim_id !== id ||
      ev.source_id !== claim.source_id ||
      ev.source_id !== expectedSourceId ||
      ev.rights_check_passed !== true ||
      !ev.exact_locator
    )
      addError(errors, `${id} has missing or cross-wired evidence.`);
    if (
      claim?.source_id?.startsWith("MC-A9-SRC-") &&
      sourceMap.get(claim.source_id)?.source_version_id !== ev?.source_version_id
    )
      addError(errors, `${id} has a stale local source version.`);
    if (claim?.source_id?.startsWith("MC-A0-") && !a0.records.has(claim.source_id))
      addError(errors, `${id} has an unknown A0 internal source.`);
  }
  for (const q of qualifications)
    if (
      !claimMap.has(q.claim_id) ||
      q.review_status !== "PENDING_HUMAN_REVIEW" ||
      !q.supporting_evidence_ids?.every((id) => evidence.some((row) => row.evidence_id === id))
    )
      addError(errors, `${q.qualification_id} has invalid reciprocity or review state.`);
  return claimMap;
}

function validateCoverageLifecycleEvaluation(errors, datasets, claimMap, queryIds, sourceMap) {
  const coverage = datasets.coverage_matrix;
  uniqueIds(errors, coverage, "coverage_topic_id", "coverage_matrix.jsonl");
  if (coverage.length !== A9_CMS_COMMERCE_CONTRACT_COUNT)
    addError(errors, "Coverage matrix must cover every A9 contract topic.");
  for (const row of coverage)
    if (
      row.status !== "COVERED" ||
      !claimMap.has(row.claim_id) ||
      !datasets.evidence.some((ev) => ev.evidence_id === row.evidence_id) ||
      row.review_status !== "PENDING_HUMAN_REVIEW"
    )
      addError(errors, `${row.coverage_topic_id} has invalid coverage reciprocity.`);
  uniqueIds(errors, datasets.lifecycle_records, "lifecycle_id", "lifecycle_records.jsonl");
  for (const row of datasets.lifecycle_records)
    if (
      !sourceMap.has(row.source_id) ||
      !row.interpretation ||
      row.review_status !== "PENDING_HUMAN_REVIEW"
    )
      addError(errors, `${row.lifecycle_id} has an invalid source or lifecycle interpretation.`);
  uniqueIds(errors, datasets.challenge_records, "challenge_id", "challenge_records.jsonl");
  if (datasets.challenge_records.length !== claimMap.size)
    addError(errors, "Every A9 claim needs a truthful pending challenge record.");
  for (const row of datasets.challenge_records)
    if (
      !claimMap.has(row.claim_id) ||
      row.challenge_query_ids?.length !== 0 ||
      !row.discovery_query_ids?.every((id) => queryIds.has(id)) ||
      row.discovery_queries_are_not_challenge_evidence !== true ||
      row.challenge_search_status !== "NOT_EXECUTED_WITHOUT_TRACEABLE_CHALLENGE_SEARCH" ||
      row.result !== "PENDING_TRACEABLE_CHALLENGE_SEARCH" ||
      row.agent_agreement_is_evidence !== false
    )
      addError(
        errors,
        `${row.challenge_id} must remain pending without fabricated challenge evidence.`,
      );
  if (datasets.held_out_scenarios.length < 10)
    addError(errors, "A9 needs at least ten held-out scenarios.");
  for (const row of datasets.held_out_scenarios)
    if (
      row.status !== "HELD_OUT_NOT_EXECUTED" ||
      !row.required_claim_ids?.every((id) => claimMap.has(id)) ||
      !row.required_response_labels?.some((label) =>
        /DO_NOT|KEEP|REQUIRE|VERIFY|HONOR|BLOCK|CHECK|READ|LABEL/i.test(label),
      )
    )
      addError(errors, `${row.scenario_id} lacks safe held-out response coverage.`);
  if (datasets.retrieval_specs.length < 3 || datasets.retrieval_specs.length > 4)
    addError(errors, "A9 needs three to four retrieval specs.");
  if (datasets.retrieval_tests.length < 8)
    addError(errors, "A9 needs at least eight retrieval tests.");
  for (const row of datasets.retrieval_tests)
    if (
      !row.expected_record_ids?.every((id) => claimMap.has(id)) ||
      row.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      row.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT" ||
      !/DO_NOT|KEEP|REQUIRE|VERIFY|HONOR|BLOCK|CHECK|READ|LABEL/i.test(
        `${row.must_not_state} ${row.expected_response_labels?.join(" ")}`,
      )
    )
      addError(errors, `${row.retrieval_test_id} has invalid safe retrieval expectations.`);
}

function expectedTargetSnapshot(priorSnapshot, sources, claims) {
  const allUrls = new Set(priorSnapshot.urls);
  for (const row of sources) allUrls.add(normalizeSourceUrl(row.canonical_url));
  return {
    total_lane: {
      target: "150-220 unique official source URLs across A0-A10",
      prior_source_rows: priorSnapshot.sourceRows,
      prior_unique_urls: priorSnapshot.urls.size,
      a9_source_rows: sources.length,
      post_a9_unique_urls: allUrls.size,
      upper_bound_overage: Math.max(0, allUrls.size - 220),
    },
    supporting_batch: {
      source_target: "35-55 source rows across A6-A10",
      claim_target: "60-100 claims across A6-A10",
      prior_source_rows: priorSnapshot.supportingSourceRows,
      prior_claim_rows: priorSnapshot.supportingClaimRows,
      a9_source_rows: sources.length,
      a9_claim_rows: claims.length,
      post_a9_source_rows: priorSnapshot.supportingSourceRows + sources.length,
      post_a9_claim_rows: priorSnapshot.supportingClaimRows + claims.length,
      source_upper_bound_overage: Math.max(
        0,
        priorSnapshot.supportingSourceRows + sources.length - 55,
      ),
      claim_upper_bound_overage: Math.max(
        0,
        priorSnapshot.supportingClaimRows + claims.length - 100,
      ),
    },
  };
}

async function validateManifest(errors, directory, datasets, priorSnapshot) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    addError(errors, "subpack_manifest.json is missing or invalid JSON.");
    return null;
  }
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A9" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    addError(errors, "A9 manifest must remain candidate/in-progress.");
  if (
    manifest.coverage_contract?.version !== A9_CMS_COMMERCE_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A9_CMS_COMMERCE_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A9_CMS_COMMERCE_CONTRACT_SHA256
  )
    addError(errors, "A9 manifest has a drifted coverage contract pin.");
  const targetSnapshot = expectedTargetSnapshot(
    priorSnapshot,
    datasets["sources.jsonl"].rows,
    datasets["claims.jsonl"].rows,
  );
  if (JSON.stringify(manifest.source_target_snapshot) !== JSON.stringify(targetSnapshot))
    addError(errors, "A9 manifest source target snapshot must be dynamically recomputed.");
  if (
    manifest.qualified_unique_official_source_count !== datasets["sources.jsonl"].rows.length ||
    !manifest.source_ceiling_exception?.includes(
      `${targetSnapshot.total_lane.prior_unique_urls} unique official URLs before A9`,
    ) ||
    !manifest.source_ceiling_exception?.includes(
      `${datasets["sources.jsonl"].rows.length} exact first-party`,
    ) ||
    !manifest.source_ceiling_exception?.includes("post-fix candidate")
  )
    addError(
      errors,
      "A9 manifest must retain the transparent evidence-quality source ceiling exception.",
    );
  if (
    !manifest.supporting_batch_target_exception?.includes(
      `A6-A9 to ${targetSnapshot.supporting_batch.post_a9_source_rows} sources and ${targetSnapshot.supporting_batch.post_a9_claim_rows} claims`,
    ) ||
    !manifest.supporting_batch_target_exception?.includes("source target upper bound of 55")
  )
    addError(errors, "A9 manifest must retain the supporting-batch target overage and rationale.");
  if (
    !manifest.total_lane_target_exception?.includes(
      `Lane A total to ${targetSnapshot.total_lane.post_a9_unique_urls}`,
    ) ||
    !manifest.total_lane_target_exception?.includes("150-220 target")
  )
    addError(errors, "A9 manifest must retain the total Lane A target overage and rationale.");
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    addError(errors, "A9 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (
      artifact.file !== fileName ||
      artifact.records !== datasets[fileName].rows.length ||
      artifact.sha256 !== sha256(datasets[fileName].content)
    )
      addError(errors, `Manifest drift for ${fileName}.`);
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      addError(errors, `Manifest count drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    addError(errors, "A9 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    addError(errors, "A9 manifest must explain its JSONL-only self-reference boundary.");
  return manifest;
}

export async function validateLaneAA9CmsCommerce(directory = defaultDirectory) {
  const errors = [];
  const datasets = {};
  for (const fileName of canonicalArtifactFiles) {
    const content = await readFile(path.join(directory, fileName), "utf8").catch(() => "");
    datasets[fileName] = { content, rows: await parseJsonl(directory, fileName, errors) };
  }
  const rows = Object.fromEntries(
    Object.entries(datasets).map(([file, value]) => [file.replace(".jsonl", ""), value.rows]),
  );
  const a0 = await readA0();
  const priorSnapshot = await readPriorTargetSnapshot();
  const sourceIds = new Set(rows.sources.map((row) => row.source_id));
  const queryIds = new Set(rows.search_queries.map((row) => row.query_id));
  validateQueries(errors, rows.search_queries, sourceIds);
  const sourceMap = validateSources(errors, rows.sources, queryIds, priorSnapshot.urls);
  validateCrossPack(errors, rows.cross_pack_references, a0);
  validateSystemsAndCapabilities(errors, rows.system_profiles, rows.capability_matrix, sourceMap);
  const claimMap = validateClaims(
    errors,
    rows.claims,
    rows.evidence,
    rows.qualifications,
    sourceMap,
    a0,
  );
  validateSchemaAndMappings(
    errors,
    rows.commerce_event_schema,
    rows.event_mappings,
    sourceMap,
    claimMap,
    rows.evidence,
  );
  validateCoverageLifecycleEvaluation(errors, rows, claimMap, queryIds, sourceMap);
  const manifest = await validateManifest(errors, directory, datasets, priorSnapshot);
  return {
    errors,
    counts: Object.fromEntries(
      canonicalArtifactFiles.map((file) => [
        file.replace(/\.jsonl$/, ""),
        datasets[file].rows.length,
      ]),
    ),
    manifestHash: manifest?.content_hash ?? null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneAA9CmsCommerce(directory);
  if (result.errors.length) {
    console.error("Lane A A9 CMS/commerce validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A9 CMS/commerce validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
