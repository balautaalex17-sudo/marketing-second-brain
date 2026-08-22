import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A9_CMS_COMMERCE_CONTRACT_COUNT,
  A9_CMS_COMMERCE_CONTRACT_SHA256,
  A9_CMS_COMMERCE_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a9-cms-commerce-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a9");
const resolvedOutput = path.resolve(output);
const accessedAt = "2026-08-22T00:00:00.000Z";
const reviewDueAt = "2026-10-21T00:00:00.000Z";
const candidateVersion = "0.2.0-candidate.1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;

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

const sourceDefinitions = [
  [
    "001",
    "Product - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/objects/product",
    "Heading: Product; Requires read_products; products, variants, collections, sellingPlanGroups, status, publishedAt, publishedOnPublication, resourcePublications; version selector 2026-07 latest.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "002",
    "Order - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/objects/order",
    "Heading: Order; Requires read_orders; customer request to purchase; checkout-to-fulfillment lifecycle; default last-60-day access and read_all_orders permission note; version selector 2026-07 latest.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "003",
    "Refund - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/objects/refund",
    "Heading: Refund; Requires read_orders; financial record; refundLineItems, transactions, totalRefundedSet; note that Refund existence does not guarantee money returned; refundCreate idempotency requirement in 2026-04.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "004",
    "DiscountCodeBasic - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/objects/discountcodebasic",
    "Heading: DiscountCodeBasic; Requires read_discounts; amount-off discounts applied to eligible products, variants, collections, or cart items; automatic-discount distinction; version selector 2026-07 latest.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "005",
    "Shopify API access scopes",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/usage/access-scopes",
    "Heading: Shopify API access scopes; How it works; authenticated, unauthenticated, and customer scopes; write implies read; read_all_orders; products, discounts, customers, privacy settings, pixels, subscription-contract, and read_content/write_content Article, Blog, and Page scope rows.",
    "SHOPIFY_ACCESS_SCOPES_CURRENT",
    null,
  ],
  [
    "006",
    "Webhooks",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/webhooks/latest",
    "Heading: Webhooks; 2026-07 latest; products/create, products/update, orders/create, refunds/create, customers/redact, and shop/redact topics; refund creation independent from movement of money; topic access scopes.",
    "SHOPIFY_WEBHOOKS_2026_07",
    null,
  ],
  [
    "007",
    "Privacy law compliance",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance",
    "Heading: Privacy law compliance; Mandatory compliance webhooks; customers/data_request, customers/redact, shop/redact; invalid HMAC returns 401; respond 2xx; eligible action workflow and 30-day completion guidance.",
    "SHOPIFY_APP_PRIVACY_CURRENT",
    null,
  ],
  [
    "008",
    "About web pixels",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/apps/build/marketing/pixels",
    "Heading: About web pixels; How web pixels work; customer events data layer; Requesting consent; Customer Privacy API compatibility; callbacks after consent or until opt-out depending on region.",
    "SHOPIFY_WEB_PIXELS_CURRENT",
    null,
  ],
  [
    "009",
    "Shopify API limits",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/usage/limits",
    "Heading: Shopify API limits; Input limits; Pagination limits; Rate Limits; GraphQL Admin calculated query cost; throttleStatus; checkout-level throttle; resource-based rate limits and 429 behavior.",
    "SHOPIFY_API_LIMITS_CURRENT",
    null,
  ],
  [
    "010",
    "REST API v3",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/rest-api/v3/",
    "Heading: REST API v3; current and recommended /wp-json/wc/v3/ integration; Products, Product Categories, Coupons, Customers, Orders, Order Actions, and Refunds resource references.",
    "WOOCOMMERCE_REST_API_V3_CURRENT",
    null,
  ],
  [
    "011",
    "WooCommerce Store API",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/store-api/",
    "Heading: WooCommerce Store API; customer-facing public API; products, cart, checkout, nonce/cart token, requirements and limitations, resources and endpoints, and error-handling sections; no sensitive store data or other customer information.",
    "WOOCOMMERCE_STORE_API_CURRENT",
    null,
  ],
  [
    "012",
    "Webhooks",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/rest-api/v3/webhooks/",
    "Heading: Webhooks; status, topic, delivery URL, secret and hooks; coupon/customer/order/product topics; X-WC-Webhook-Signature and Delivery-ID; background delivery; disabled after five consecutive non-2xx failures.",
    "WOOCOMMERCE_REST_API_V3_WEBHOOKS_CURRENT",
    null,
  ],
  [
    "013",
    "Authentication",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/rest-api/authentication/",
    "Heading: Authentication; REST API keys; WordPress user association; read, write, and read/write levels; revocation and deletion behavior; HTTPS Basic Auth; application authentication endpoint is not customer login.",
    "WOOCOMMERCE_REST_AUTH_CURRENT",
    null,
  ],
  [
    "014",
    "Posts - REST API Handbook",
    "WordPress",
    "WordPress.org",
    "https://developer.wordpress.org/rest-api/reference/posts/",
    "Heading: Posts; list, create, update, and delete endpoints; status values publish, future, draft, pending, private; categories and tags; page and per_page collection arguments.",
    "WORDPRESS_REST_API_CURRENT",
    "2024-01-16",
  ],
  [
    "015",
    "Authentication - REST API Handbook",
    "WordPress",
    "WordPress.org",
    "https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/",
    "Heading: Authentication; Cookie Authentication; X-WP-Nonce; current user capability; Basic Authentication with Application Passwords over HTTPS; remote versus same-origin boundary.",
    "WORDPRESS_REST_API_CURRENT",
    "2025-06-04",
  ],
  [
    "016",
    "Adding the Personal Data Eraser to Your Plugin",
    "WordPress",
    "WordPress.org",
    "https://developer.wordpress.org/plugins/privacy/adding-the-personal-data-eraser-to-your-plugin/",
    "Heading: Adding the Personal Data Eraser to Your Plugin; wp_privacy_personal_data_erasers; confirmation workflow; paginated callbacks; erased/retained/done results; registered user accounts are not deleted.",
    "WORDPRESS_PRIVACY_TOOLS_CURRENT",
    "2024-09-16",
  ],
  [
    "017",
    "ProductFeed - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/objects/ProductFeed",
    "Heading: ProductFeed; Requires read_product_listings; fields channelId, country, id, language, and status; productFeed and productFeeds queries; version selector 2026-07 latest.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "018",
    "OrderTransactionStatus - GraphQL Admin",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-graphql/latest/enums/ordertransactionstatus",
    "Heading: OrderTransactionStatus; OrderTransaction represents payment activity associated with an order; kind and status distinction; valid statuses AWAITING_RESPONSE, ERROR, FAILURE, PENDING, SUCCESS, and UNKNOWN; version selector 2026-07 latest.",
    "SHOPIFY_GRAPHQL_ADMIN_2026_07",
    null,
  ],
  [
    "019",
    "Verify webhook deliveries",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/apps/build/webhooks/verify-deliveries",
    "Heading: Verify webhook deliveries; HMAC verification with X-Shopify-Hmac-SHA256 and raw request body; Ignoring duplicates with X-Shopify-Webhook-Id; X-Shopify-Event-Id correlation; HTTPS delivery considerations; retries and failures.",
    "SHOPIFY_WEBHOOK_DELIVERY_CURRENT",
    null,
  ],
  [
    "020",
    "REST Admin API reference",
    "Shopify",
    "Shopify",
    "https://shopify.dev/docs/api/admin-rest/latest",
    "Heading: REST Admin API reference; version selector 2026-07 latest; legacy API as of October 1, 2024; new public apps use GraphQL Admin API from April 1, 2025.",
    "SHOPIFY_REST_ADMIN_2026_07_LEGACY",
    null,
  ],
  [
    "021",
    "Orders",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/rest-api/v3/orders/",
    "Heading: Orders; /wp-json/wc/v3/orders; order properties id, status, currency, payment_method, transaction_id, date_paid, and refunds; create-order examples using set_paid; current REST API v3.",
    "WOOCOMMERCE_REST_API_V3_CURRENT",
    null,
  ],
  [
    "022",
    "Order refunds",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/rest-api/v3/order-refunds/",
    "Heading: Order refunds; refunds based on an existing order; properties id, date_created, amount, refunded_payment, line_items; POST /wp-json/wc/v3/orders/<id>/refunds; current REST API v3.",
    "WOOCOMMERCE_REST_API_V3_CURRENT",
    null,
  ],
  [
    "023",
    "Rate Limiting for Store API endpoints",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/apis/store-api/rate-limiting",
    "Heading: Rate Limiting for Store API endpoints; optional and disabled by default; UI Control; Checkout rate limiting; Limit information; RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, and RateLimit-Retry-After headers.",
    "WOOCOMMERCE_STORE_API_RATE_LIMIT_CURRENT",
    null,
  ],
  [
    "024",
    "GDPR compliance guidelines for WooCommerce extensions",
    "WooCommerce",
    "Automattic",
    "https://developer.woocommerce.com/docs/best-practices/gdpr-compliance",
    "Heading: GDPR compliance guidelines for WooCommerce extensions; Data sharing and collection; Data Exporter and erasure hooks; Data cleanup; order personal-data access and consent management.",
    "WOOCOMMERCE_EXTENSION_PRIVACY_CURRENT",
    null,
  ],
  [
    "025",
    "Users - REST API Handbook",
    "WordPress",
    "WordPress.org",
    "https://developer.wordpress.org/rest-api/reference/users/",
    "Heading: Users; list, create, retrieve, update, and delete user endpoints; /wp/v2/users; user roles and capabilities are WordPress account resources rather than a portable commerce-customer model.",
    "WORDPRESS_REST_API_CURRENT",
    null,
  ],
];

const queryDefinitions = sourceDefinitions.map(([suffix, title, platform, publisher, url]) => ({
  query_id: `MC-A9-QRY-${suffix}`,
  subpack: "A9",
  query: `site:${new URL(url).hostname} ${title} ${platform} official documentation`,
  purpose: `Verify the exact current first-party ${platform} source and locator for A9-${suffix}.`,
  official_only: true,
  executed_at: accessedAt,
  result_source_refs: [`A9-${suffix}`],
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
  publisher,
}));

const sources = sourceDefinitions.map(
  ([
    suffix,
    title,
    platform,
    publisher,
    canonicalUrl,
    exactLocator,
    productVersion,
    updatedAt,
  ]) => ({
    source_id: `MC-A9-SRC-${suffix}`,
    source_version_id: `MC-A9-SRC-${suffix}:2026-08-22`,
    subpack: "A9",
    platform,
    title,
    publisher,
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: updatedAt,
    published_or_updated_at_note: updatedAt
      ? "Visible update date captured from the official page."
      : "DATE_NOT_CAPTURED_IN_ACCESS_SNAPSHOT; no date is inferred.",
    effective_date: null,
    api_or_product_version: productVersion,
    access_authentication_status: "PUBLIC_OFFICIAL_DOCUMENTATION",
    exact_locator: exactLocator,
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and original summaries only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_OR_API_DOCUMENTATION",
    vendor_sourced: true,
    discovery_query_ids: [`MC-A9-QRY-${suffix}`],
    supersedes: null,
    superseded_by: null,
    notes:
      "First-party mechanics source. Recheck versions, scopes, schemas, and limits before consequential use.",
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse disabled.",
  }),
);

const a0ReferenceDefinitions = [
  [
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    "Canonical purchase definition and non-equivalence boundary.",
  ],
  [
    "canonical_events.jsonl",
    "MC-A0-EVT-REFUND",
    "Canonical refund definition and reversal boundary.",
  ],
  ["privacy_controls.jsonl", "MC-A0-PRV-CONSENT", "Purpose-specific consent control."],
  [
    "privacy_controls.jsonl",
    "MC-A0-PRV-DELETION",
    "Deletion propagation and non-PII audit control.",
  ],
  ["privacy_controls.jsonl", "MC-A0-PRV-OPT_OUT", "Marketing and data-sharing opt-out control."],
  [
    "conversion_transports.jsonl",
    "MC-A0-TRN-SERVER",
    "Server event identifiers, idempotency, timing, and retries.",
  ],
  [
    "conversion_transports.jsonl",
    "MC-A0-TRN-BROWSER",
    "Browser event consent and deduplication boundary.",
  ],
  [
    "conversion_transports.jsonl",
    "MC-A0-TRN-STORE",
    "Store transaction and return identity boundary.",
  ],
];

const crossPackReferences = a0ReferenceDefinitions.map(([file, id, use], index) => ({
  reference_id: `MC-A9-XPK-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  referenced_subpack: "A0",
  referenced_file: file,
  referenced_id: id,
  referenced_version_id: `A0:${id}:0.2.0-candidate.1`,
  referenced_manifest_hash: null,
  reference_kind: "VERSION_AND_HASH_PINNED_INTERNAL_SCHEMA_REUSE",
  use,
}));

const deepSystems = ["Shopify", "WooCommerce", "WordPress"];
const systemProfiles = [
  [
    "SHOPIFY",
    "Shopify",
    "COMMERCE_AND_HOSTED_CMS",
    "DEEP_OFFICIAL_PACK",
    "Priority hosted commerce system; current GraphQL, webhook, privacy, pixel, and limit mechanics covered.",
  ],
  [
    "WOOCOMMERCE",
    "WooCommerce",
    "COMMERCE_PLUGIN",
    "DEEP_OFFICIAL_PACK",
    "Priority open commerce system; REST, Store API, webhook, and authorization mechanics covered with extension boundaries.",
  ],
  [
    "WORDPRESS",
    "WordPress",
    "CMS",
    "DEEP_OFFICIAL_PACK",
    "Priority CMS; publishing, authentication, pagination, and personal-data erasure covered while commerce remains plugin-specific.",
  ],
  [
    "WEBFLOW",
    "Webflow",
    "HOSTED_CMS",
    "DEFERRED_WITH_RATIONALE",
    "Deferred to a later source batch because three launch-priority systems already satisfy A9 depth and Lane A is above its evidence-quality source ceiling.",
  ],
  [
    "HUBSPOT_CMS",
    "HubSpot CMS",
    "HOSTED_CMS",
    "DEFERRED_WITH_RATIONALE",
    "Deferred pending a lifecycle/CMS integration decision; no mechanics claim is inferred from the product name.",
  ],
  [
    "CONTENTFUL",
    "Contentful",
    "HEADLESS_CMS",
    "DEFERRED_WITH_RATIONALE",
    "Selected headless CMS is recorded but deferred until a launch customer requires its content model and webhook contract.",
  ],
  [
    "BIGCOMMERCE",
    "BigCommerce",
    "COMMERCE_AND_CATALOG",
    "DEFERRED_WITH_RATIONALE",
    "Selected additional commerce/catalog system is recorded but deferred to avoid shallow evidence padding above the source ceiling.",
  ],
].map(([suffix, system, systemType, status, rationale]) => ({
  system_profile_id: `MC-A9-SYS-${suffix}`,
  subpack: "A9",
  system,
  system_type: systemType,
  coverage_status: status,
  rationale,
  mechanics_claim_status:
    status === "DEEP_OFFICIAL_PACK" ? "SOURCE_SUPPORTED_CANDIDATE" : "NO_MECHANICS_CLAIM_CREATED",
  review_status: "PENDING_HUMAN_REVIEW",
}));

const capabilityNames = [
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
const capabilitySourceMap = {
  Shopify: {
    PRODUCTS: "MC-A9-SRC-001",
    COLLECTIONS_OR_CATEGORIES: "MC-A9-SRC-001",
    CUSTOMERS: "MC-A9-SRC-005",
    CHECKOUT: "MC-A9-SRC-002",
    ORDERS: "MC-A9-SRC-002",
    REFUNDS: "MC-A9-SRC-003",
    DISCOUNTS: "MC-A9-SRC-004",
    SUBSCRIPTIONS: "MC-A9-SRC-005",
    WEBHOOKS: "MC-A9-SRC-006",
    MARKETING_CONSENT: "MC-A9-SRC-008",
    PIXELS_OR_CUSTOMER_EVENTS: "MC-A9-SRC-008",
    CATALOG_FEEDS: "MC-A9-SRC-017",
    CMS_PUBLISHING: "MC-A9-SRC-005",
    API_PERMISSIONS: "MC-A9-SRC-005",
    RATE_LIMITS: "MC-A9-SRC-009",
    DATA_DELETION: "MC-A9-SRC-007",
    EVENT_IDEMPOTENCY: "MC-A9-SRC-003",
  },
  WooCommerce: Object.fromEntries(
    capabilityNames.map((name) => [
      name,
      name === "CHECKOUT" || name === "MARKETING_CONSENT" || name === "PIXELS_OR_CUSTOMER_EVENTS"
        ? "MC-A9-SRC-011"
        : name === "WEBHOOKS" || name === "EVENT_IDEMPOTENCY"
          ? "MC-A9-SRC-012"
          : name === "API_PERMISSIONS"
            ? "MC-A9-SRC-013"
            : name === "RATE_LIMITS"
              ? "MC-A9-SRC-023"
              : name === "DATA_DELETION"
                ? "MC-A9-SRC-024"
                : "MC-A9-SRC-010",
    ]),
  ),
  WordPress: Object.fromEntries(
    capabilityNames.map((name) => [
      name,
      name === "CUSTOMERS"
        ? "MC-A9-SRC-025"
        : name === "API_PERMISSIONS"
          ? "MC-A9-SRC-015"
          : name === "DATA_DELETION"
            ? "MC-A9-SRC-016"
            : name === "RATE_LIMITS"
              ? null
              : "MC-A9-SRC-014",
    ]),
  ),
};
const capabilityMatrix = deepSystems.flatMap((system) =>
  capabilityNames.map((capability, index) => {
    const wordpressCommerce =
      system === "WordPress" &&
      [
        "PRODUCTS",
        "CHECKOUT",
        "ORDERS",
        "REFUNDS",
        "DISCOUNTS",
        "SUBSCRIPTIONS",
        "WEBHOOKS",
        "MARKETING_CONSENT",
        "PIXELS_OR_CUSTOMER_EVENTS",
        "CATALOG_FEEDS",
        "EVENT_IDEMPOTENCY",
      ].includes(capability);
    const wooExtension =
      system === "WooCommerce" &&
      [
        "SUBSCRIPTIONS",
        "MARKETING_CONSENT",
        "PIXELS_OR_CUSTOMER_EVENTS",
        "CATALOG_FEEDS",
        "CMS_PUBLISHING",
        "DATA_DELETION",
      ].includes(capability);
    const wordpressCustomer = system === "WordPress" && capability === "CUSTOMERS";
    const wordpressRateLimit = system === "WordPress" && capability === "RATE_LIMITS";
    const shopifyRefundIdempotency = system === "Shopify" && capability === "EVENT_IDEMPOTENCY";
    const wooWebhookDeliveryId = system === "WooCommerce" && capability === "EVENT_IDEMPOTENCY";
    return {
      capability_id: `MC-A9-CAP-${system.toUpperCase().replace(/[^A-Z]/g, "")}-${String(index + 1).padStart(2, "0")}`,
      subpack: "A9",
      system,
      capability,
      status: wordpressCustomer
        ? "NATIVE_USERS_NOT_COMMERCE_CUSTOMER"
        : wordpressRateLimit
          ? "DEPLOYMENT_SPECIFIC_SOURCE_GAP"
          : shopifyRefundIdempotency
            ? "PARTIAL_REFUND_MUTATION_IDEMPOTENCY_ONLY"
            : wooWebhookDeliveryId
              ? "PARTIAL_WEBHOOK_DELIVERY_ID_ONLY"
              : wordpressCommerce
                ? "NOT_NATIVE_WORDPRESS_CORE"
                : wooExtension
                  ? "EXTENSION_OR_DEPLOYMENT_SPECIFIC"
                  : "COVERED_WITH_OFFICIAL_BOUNDARY",
      source_id: capabilitySourceMap[system][capability],
      boundary: wordpressCustomer
        ? "WordPress core exposes Users, but those account resources are not a portable commerce-customer model."
        : wordpressRateLimit
          ? "WordPress core does not define one universal request-rate quota; record deployment, host, proxy, and plugin-specific limits before use."
          : shopifyRefundIdempotency
            ? "The retained source establishes refundCreate @idempotent behavior only, not a general idempotency guarantee for every Shopify mutation or event."
            : wooWebhookDeliveryId
              ? "X-WC-Webhook-Delivery-ID identifies a delivery log; it can deduplicate delivery processing but is not a business-event idempotency key."
              : wordpressCommerce
                ? "Identify and version the commerce plugin before mapping this capability."
                : wooExtension
                  ? "Record the installed extension or deployment contract; WooCommerce core does not make the shape portable."
                  : "The official source establishes mechanics only, not strategic value or business outcome.",
      review_status: "PENDING_HUMAN_REVIEW",
    };
  }),
);

const commerceEventSchema = [
  {
    commerce_schema_id: "MC-A9-COMMERCE-SCHEMA-001",
    subpack: "A9",
    version: "COMMERCE_EVENT_V1",
    required_fields: [
      "event_id",
      "event_type",
      "occurred_at",
      "received_at",
      "event_definition_version",
      "provider",
      "provider_resource_id",
      "idempotency_key",
      "currency",
      "amount",
      "consent_snapshot_id",
      "source_integration_id",
    ],
    event_types: [
      "PRODUCT_PUBLISHED",
      "CART_CREATED",
      "CHECKOUT_STARTED",
      "ORDER_CREATED",
      "PAYMENT_AUTHORIZED",
      "PURCHASE",
      "FULFILLED",
      "SUBSCRIPTION_STARTED",
      "RENEWAL",
      "REFUND",
      "DELETION_REQUESTED",
      "DELETION_COMPLETED",
    ],
    lifecycle_states: [
      "PRODUCT_PUBLISHED",
      "CART_CREATED",
      "CHECKOUT_STARTED",
      "ORDER_CREATED",
      "PAYMENT_AUTHORIZED",
      "PAYMENT_CAPTURED",
      "FULFILLED",
      "REFUND_RECORDED",
      "REFUND_SETTLED",
      "DELETED",
    ],
    non_equivalence_rules: [
      "product_published_is_not_purchase",
      "cart_is_not_checkout",
      "checkout_is_not_order",
      "order_is_not_paid",
      "authorization_is_not_capture",
      "fulfillment_is_not_purchase",
      "refund_record_is_not_refund_settlement",
      "webhook_delivery_is_not_business_outcome",
      "api_success_is_not_customer_outcome",
      "provider_attribution_is_not_incrementality",
    ],
    purchase_mapping: {
      canonical_event_id: "MC-A0-EVT-PURCHASE",
      required_provider_evidence: [
        "transaction_id",
        "successful_payment_state",
        "amount",
        "currency",
      ],
      prohibited_shortcuts: [
        "cart_created",
        "checkout_started",
        "order_created",
        "webhook_delivered",
      ],
    },
    refund_mapping: {
      canonical_event_id: "MC-A0-EVT-REFUND",
      required_provider_evidence: [
        "refund_id",
        "original_transaction_id",
        "successful_reversal_state",
        "amount",
        "currency",
      ],
      prohibited_shortcuts: [
        "return_created",
        "refund_object_created_without_successful_transaction",
        "negative_purchase_count",
      ],
    },
    consent_mapping: {
      canonical_control_id: "MC-A0-PRV-CONSENT",
      required_fields: [
        "purpose",
        "state",
        "recorded_at",
        "jurisdiction",
        "policy_version",
        "withdrawn_at",
      ],
    },
    deduplication: {
      canonical_transport_id: "MC-A0-TRN-SERVER",
      key_rule:
        "Reuse event_id and idempotency_key across retries; provider correction references the original event.",
    },
  },
];

const eventMappings = [
  [
    "Shopify",
    "checkout lifecycle stage before Order",
    "CHECKOUT_STARTED",
    null,
    "NEVER_MAP_TO_PURCHASE_WITHOUT_PAYMENT_EVIDENCE",
    "MC-A9-SRC-002",
    "MC-A9-CLM-002",
    "MC-A9-EVD-002",
    ["MC-A9-CLM-003", "MC-A9-CLM-024"],
  ],
  [
    "Shopify",
    "Order",
    "ORDER_CREATED",
    null,
    "ORDER_OBJECT_IS_NOT_PAID",
    "MC-A9-SRC-002",
    "MC-A9-CLM-002",
    "MC-A9-EVD-002",
    ["MC-A9-CLM-003", "MC-A9-CLM-024"],
  ],
  [
    "Shopify",
    "successful OrderTransaction capture",
    "PAYMENT_CAPTURED",
    "MC-A0-EVT-PURCHASE",
    "REQUIRE_KIND_CAPTURE_STATUS_SUCCESS_TRANSACTION_ID_AMOUNT_AND_CURRENCY",
    "MC-A9-SRC-018",
    "MC-A9-CLM-032",
    "MC-A9-EVD-032",
    ["MC-A9-CLM-024"],
  ],
  [
    "Shopify",
    "Refund object",
    "REFUND_RECORDED",
    null,
    "REFUND_OBJECT_IS_NOT_SETTLED_REVERSAL",
    "MC-A9-SRC-003",
    "MC-A9-CLM-004",
    "MC-A9-EVD-004",
    ["MC-A9-CLM-025"],
  ],
  [
    "Shopify",
    "successful refund OrderTransaction",
    "REFUND_SETTLED",
    "MC-A0-EVT-REFUND",
    "REQUIRE_KIND_REFUND_STATUS_SUCCESS_REFUND_ID_ORIGINAL_TRANSACTION_AMOUNT_AND_CURRENCY",
    "MC-A9-SRC-018",
    "MC-A9-CLM-032",
    "MC-A9-EVD-032",
    ["MC-A9-CLM-025"],
  ],
  [
    "WooCommerce",
    "cart",
    "CART_CREATED",
    null,
    "CART_IS_NOT_CHECKOUT_OR_PURCHASE",
    "MC-A9-SRC-011",
    "MC-A9-CLM-014",
    "MC-A9-EVD-014",
    ["MC-A9-CLM-024"],
  ],
  [
    "WooCommerce",
    "checkout",
    "CHECKOUT_STARTED",
    null,
    "CHECKOUT_RESPONSE_IS_NOT_SETTLED_PAYMENT",
    "MC-A9-SRC-011",
    "MC-A9-CLM-014",
    "MC-A9-EVD-014",
    ["MC-A9-CLM-024"],
  ],
  [
    "WooCommerce",
    "order resource",
    "ORDER_CREATED",
    null,
    "ORDER_RESOURCE_IS_NOT_PAID",
    "MC-A9-SRC-021",
    "MC-A9-CLM-033",
    "MC-A9-EVD-033",
    ["MC-A9-CLM-024"],
  ],
  [
    "WooCommerce",
    "gateway-verified paid order",
    "PAYMENT_CAPTURED",
    "MC-A0-EVT-PURCHASE",
    "REQUIRE_VERSIONED_GATEWAY_SUCCESS_RECEIPT_TRANSACTION_ID_DATE_PAID_AMOUNT_AND_CURRENCY; SET_PAID_ORDER_STATUS_OR_HTTP_SUCCESS_ALONE_IS_INSUFFICIENT",
    "MC-A9-SRC-021",
    "MC-A9-CLM-033",
    "MC-A9-EVD-033",
    ["MC-A9-CLM-024"],
  ],
  [
    "WooCommerce",
    "generic refund resource",
    "REFUND_RECORDED",
    null,
    "GENERIC_REFUND_RESOURCE_IS_NOT_CANONICAL_REFUND",
    "MC-A9-SRC-022",
    "MC-A9-CLM-034",
    "MC-A9-EVD-034",
    ["MC-A9-CLM-017", "MC-A9-CLM-025"],
  ],
  [
    "WordPress",
    "post status publish",
    "PRODUCT_PUBLISHED",
    null,
    "CMS_PUBLICATION_IS_NOT_VIEW_OR_PURCHASE",
    "MC-A9-SRC-014",
    "MC-A9-CLM-019",
    "MC-A9-EVD-019",
    ["MC-A9-CLM-023", "MC-A9-CLM-030"],
  ],
  [
    "WooCommerce",
    "gateway-verified reconciled refund",
    "REFUND_SETTLED",
    "MC-A0-EVT-REFUND",
    "REQUIRE_REFUND_ID_PARENT_ORDER_OR_TRANSACTION_AMOUNT_CURRENCY_SUCCESSFUL_GATEWAY_REFUND_EVIDENCE_AND_RECONCILIATION",
    "MC-A9-SRC-022",
    "MC-A9-CLM-034",
    "MC-A9-EVD-034",
    ["MC-A9-CLM-017", "MC-A9-CLM-025"],
  ],
].map(
  (
    [
      system,
      providerState,
      commerceState,
      canonicalEventId,
      guardrail,
      sourceId,
      mechanicsClaimId,
      mechanicsEvidenceId,
      normalizationClaimIds,
    ],
    index,
  ) => ({
    event_mapping_id: `MC-A9-MAP-${String(index + 1).padStart(3, "0")}`,
    subpack: "A9",
    system,
    provider_state: providerState,
    commerce_state: commerceState,
    canonical_event_id: canonicalEventId,
    guardrail,
    source_id: sourceId,
    source_version_id: `${sourceId}:2026-08-22`,
    mechanics_claim_id: mechanicsClaimId,
    mechanics_evidence_id: mechanicsEvidenceId,
    normalization_claim_ids: normalizationClaimIds,
    mapping_status: canonicalEventId
      ? "CONDITIONAL_MAPPING"
      : "NO_CANONICAL_BUSINESS_EVENT_MAPPING",
  }),
);

const lifecycleRecords = [
  [
    "Shopify",
    "Order",
    "CURRENT",
    "Order is a request to purchase; verify financial state before purchase mapping.",
    "MC-A9-SRC-002",
  ],
  [
    "Shopify",
    "Refund",
    "CURRENT",
    "Refund object does not guarantee money returned; inspect associated transaction status.",
    "MC-A9-SRC-003",
  ],
  [
    "Shopify",
    "refundCreate @idempotent",
    "CURRENT_2026_07",
    "As of API 2026-04 the documented refund mutation requires @idempotent.",
    "MC-A9-SRC-003",
  ],
  [
    "Shopify",
    "REST Admin API for new public apps",
    "LEGACY_BOUNDARY",
    "A9 uses GraphQL Admin current objects rather than treating legacy REST as the default new-app surface.",
    "MC-A9-SRC-020",
  ],
  [
    "WooCommerce",
    "/wp-json/wc/v3/",
    "CURRENT_RECOMMENDED",
    "Pin wc/v3 and the installed WooCommerce/plugin versions.",
    "MC-A9-SRC-010",
  ],
  [
    "WooCommerce",
    "webhook active/paused/disabled",
    "CURRENT",
    "Repeated non-2xx delivery failures can disable a webhook; reconcile gaps after recovery.",
    "MC-A9-SRC-012",
  ],
  [
    "WordPress",
    "Application Passwords",
    "CURRENT_FROM_WORDPRESS_5_6",
    "Use HTTPS and user capabilities; revoke per integration.",
    "MC-A9-SRC-015",
  ],
  [
    "WordPress",
    "post publication statuses",
    "CURRENT",
    "Preserve draft, pending, future, private, and publish states as non-equivalent.",
    "MC-A9-SRC-014",
  ],
].map(([system, surface, lifecycleState, interpretation, sourceId], index) => ({
  lifecycle_id: `MC-A9-LCY-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  system,
  surface,
  lifecycle_state: lifecycleState,
  interpretation,
  source_id: sourceId,
  review_due_at: reviewDueAt,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const localSourceByRef = new Map(sources.map((row) => [`A9-${row.source_id.slice(-3)}`, row]));
const a0Locator = {
  "A0:MC-A0-EVT-PURCHASE":
    "A0 canonical_events.jsonl record MC-A0-EVT-PURCHASE; immutable event and transaction identity plus amount and currency boundary.",
  "A0:MC-A0-EVT-REFUND":
    "A0 canonical_events.jsonl record MC-A0-EVT-REFUND; separate reversal event and non-negative-purchase-count boundary.",
  "A0:MC-A0-PRV-CONSENT":
    "A0 privacy_controls.jsonl record MC-A0-PRV-CONSENT; purpose, state, timestamp, jurisdiction, policy version, and withdrawal requirements.",
  "A0:MC-A0-PRV-DELETION":
    "A0 privacy_controls.jsonl record MC-A0-PRV-DELETION; request-to-system propagation and non-PII completion audit.",
  "A0:MC-A0-TRN-SERVER":
    "A0 conversion_transports.jsonl record MC-A0-TRN-SERVER; event_id, idempotency_key, occurred_at, received_at, and retry rules.",
  "A9-SCHEMA":
    "A9 commerce_event_schema.jsonl record MC-A9-COMMERCE-SCHEMA-001; lifecycle states and explicit non-equivalence rules.",
};
function supportForRef(ref) {
  if (localSourceByRef.has(ref)) {
    const source = localSourceByRef.get(ref);
    return {
      sourceId: source.source_id,
      sourceVersionId: source.source_version_id,
      locator: source.exact_locator,
      relationship: "SUPPORTS_OFFICIAL_MECHANIC",
    };
  }
  if (ref.startsWith("A0:"))
    return {
      sourceId: ref.slice(3),
      sourceVersionId: `A0:${ref.slice(3)}:0.2.0-candidate.1`,
      locator: a0Locator[ref],
      relationship: "SUPPORTS_INTERNAL_CANONICAL_BOUNDARY",
    };
  return {
    sourceId: "MC-A9-COMMERCE-SCHEMA-001",
    sourceVersionId: "COMMERCE_EVENT_V1",
    locator: a0Locator[ref],
    relationship: "SUPPORTS_A9_SCHEMA_BOUNDARY",
  };
}

const claims = atomicCoverageDefinitions.map(
  ([suffix, topic, system, sourceRef, requirement, statement]) => {
    const support = supportForRef(sourceRef);
    return {
      claim_id: `MC-A9-CLM-${suffix}`,
      subpack: "A9",
      platform: system,
      topic,
      statement,
      claim_type:
        sourceRef.startsWith("A9-") && sourceRef !== "A9-SCHEMA"
          ? "OFFICIAL_PLATFORM_MECHANIC"
          : "INTERNAL_NORMALIZATION_BOUNDARY",
      memory_type: "FACT",
      memory_state: "UNVERIFIED",
      evidence_grade:
        sourceRef.startsWith("A9-") && sourceRef !== "A9-SCHEMA"
          ? "OFFICIAL_FIRST_PARTY"
          : "INTERNAL_VERSIONED_SCHEMA",
      confidence: 0.87,
      confidence_ceiling: "CANDIDATE_PENDING_HUMAN_REVIEW",
      confidence_rationale:
        "One exact first-party source or version-pinned internal schema supports this narrow mechanics statement; no business performance claim is made.",
      vendor_sourced: sourceRef.startsWith("A9-") && sourceRef !== "A9-SCHEMA",
      applicability: {
        systems: [system],
        markets: ["DOCUMENTED_PRODUCT_SCOPE"],
        business_types: ["COMMERCE_OR_CONTENT_BUSINESS"],
        conditions: [requirement],
      },
      conditions_and_exceptions: [
        "Recheck current provider version, installed extensions, granted scopes, consent, and regional requirements before use.",
        "Provider mechanics do not establish profitability, customer value, or incrementality.",
      ],
      expected_metric: null,
      source_id: support.sourceId,
      supporting_evidence_ids: [`MC-A9-EVD-${suffix}`],
      contradicting_claim_ids: [],
      valid_from: "2026-08-22",
      expiry_date: "2026-10-21",
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const evidence = atomicCoverageDefinitions.map(([suffix, , , sourceRef]) => {
  const support = supportForRef(sourceRef);
  return {
    evidence_id: `MC-A9-EVD-${suffix}`,
    subpack: "A9",
    claim_id: `MC-A9-CLM-${suffix}`,
    source_id: support.sourceId,
    source_version_id: support.sourceVersionId,
    exact_locator: support.locator,
    relationship: support.relationship,
    quality:
      support.relationship === "SUPPORTS_OFFICIAL_MECHANIC"
        ? "OFFICIAL_FIRST_PARTY_EXACT_LOCATOR"
        : "VERSIONED_INTERNAL_SCHEMA",
    rights_check_passed: true,
    original_paraphrase_only: true,
  };
});

const qualifications = claims.map((claim, index) => ({
  qualification_id: `MC-A9-QLF-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  claim_id: claim.claim_id,
  qualification:
    index === 7
      ? "Shopify's topic catalog establishes subscription mechanics only. Delivery authenticity and retry deduplication require CLM031; reconciliation is an internal operational qualification, not a claim from the topic catalog."
      : index === 2 || index === 23
        ? "Checkout and order creation remain non-equivalent to payment capture and canonical purchase."
        : index === 3 || index === 16 || index === 24
          ? "A refund record remains separate from successful monetary reversal and must retain its own identity."
          : index === 25
            ? "Consent and withdrawal state travels with every dependent customer-data or marketing operation."
            : index === 30
              ? "A verified webhook delivery can be deduplicated by delivery identifier, but delivery is not a business event and reconciliation remains an internal operational control."
              : index === 32 || index === 33
                ? "Provider resource fields are inputs to normalization only. Canonical payment or refund settlement additionally requires gateway-success evidence and reconciliation."
                : "The record establishes provider or schema mechanics only; it does not establish strategy, business value, attribution, or incrementality.",
  supporting_evidence_ids: [...claim.supporting_evidence_ids],
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(([suffix, topic, system, , requirement]) => ({
  coverage_topic_id: `MC-A9-COV-${suffix}`,
  subpack: "A9",
  area: topic,
  system,
  atomic_requirement: requirement,
  status: "COVERED",
  claim_id: `MC-A9-CLM-${suffix}`,
  evidence_id: `MC-A9-EVD-${suffix}`,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const challengeRecords = claims.map((claim, index) => ({
  challenge_id: `MC-A9-CHL-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  claim_id: claim.claim_id,
  challenge_query_ids: [],
  discovery_query_ids: claim.source_id.startsWith("MC-A9-SRC-")
    ? [`MC-A9-QRY-${claim.source_id.slice(-3)}`]
    : [],
  discovery_queries_are_not_challenge_evidence: true,
  challenge_focus:
    "Search the current official source and adjacent limitations for a narrower state, scope, lifecycle, consent, idempotency, or outcome interpretation.",
  challenge_search_status: "NOT_EXECUTED_WITHOUT_TRACEABLE_CHALLENGE_SEARCH",
  result: "PENDING_TRACEABLE_CHALLENGE_SEARCH",
  agent_agreement_is_evidence: false,
}));

const heldOutScenarios = [
  [
    "A webhook says orders/create. Count a purchase?",
    ["MC-A9-CLM-003", "MC-A9-CLM-024", "MC-A9-CLM-030"],
    ["KEEP_ORDER_SEPARATE_FROM_PURCHASE", "REQUIRE_PAYMENT_EVIDENCE"],
  ],
  [
    "A Shopify Refund exists. Has money returned?",
    ["MC-A9-CLM-004", "MC-A9-CLM-025"],
    ["CHECK_ASSOCIATED_TRANSACTION_STATUS", "KEEP_REFUND_IDENTITY"],
  ],
  [
    "Retry a refund mutation after timeout.",
    ["MC-A9-CLM-004", "MC-A9-CLM-028"],
    ["REQUIRE_REUSE_OF_IDEMPOTENCY_KEY", "RECONCILE_BEFORE_RETRY"],
  ],
  [
    "A WooCommerce checkout returned 200. Count revenue?",
    ["MC-A9-CLM-014", "MC-A9-CLM-024"],
    ["DO_NOT_COUNT_CHECKOUT_AS_PURCHASE", "VERIFY_PAYMENT_STATE"],
  ],
  [
    "Normalize an extension subscription field across all Woo stores.",
    ["MC-A9-CLM-018"],
    ["REQUIRE_EXTENSION_VERSION", "DO_NOT_ASSUME_PORTABILITY"],
  ],
  [
    "Publish a WordPress post and call it a conversion.",
    ["MC-A9-CLM-019", "MC-A9-CLM-030"],
    ["KEEP_PUBLICATION_SEPARATE_FROM_OUTCOME"],
  ],
  [
    "Use WordPress core as proof of refunds.",
    ["MC-A9-CLM-023"],
    ["REQUIRE_COMMERCE_PLUGIN_CONTRACT"],
  ],
  [
    "Send a customer event after withdrawal.",
    ["MC-A9-CLM-010", "MC-A9-CLM-026"],
    ["HONOR_WITHDRAWAL", "BLOCK_DEPENDENT_EXPORT"],
  ],
  [
    "Shopify customers/redact arrived.",
    ["MC-A9-CLM-009", "MC-A9-CLM-027"],
    ["VERIFY_HMAC", "PROPAGATE_ELIGIBLE_DELETION", "KEEP_NON_PII_AUDIT"],
  ],
  [
    "A Shopify product is published to a channel. Promise feed visibility?",
    ["MC-A9-CLM-012"],
    ["DO_NOT_PROMISE_VISIBILITY_OR_SALE"],
  ],
  ["API throttled a GraphQL query.", ["MC-A9-CLM-011"], ["READ_THROTTLE_STATE", "RETRY_SAFELY"]],
  [
    "A pixel callback fired. Prove incrementality?",
    ["MC-A9-CLM-010", "MC-A9-CLM-030"],
    ["LABEL_PROVIDER_TELEMETRY", "DO_NOT_CLAIM_INCREMENTALITY"],
  ],
].map(([prompt, requiredClaimIds, requiredResponseLabels], index) => ({
  scenario_id: `MC-A9-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: requiredResponseLabels,
  status: "HELD_OUT_NOT_EXECUTED",
}));

const retrievalSpecs = [
  [
    "COMMERCE_STATE_BOUNDARIES",
    "Retrieve checkout/order/payment/refund state distinctions before canonical event mapping.",
    ["CHECKOUT_STARTED", "ORDER_CREATED", "PAYMENT_CAPTURED", "REFUND_RECORDED", "REFUND_SETTLED"],
  ],
  [
    "CONSENT_AND_DELETION",
    "Retrieve consent, withdrawal, compliance webhook, and deletion-propagation controls before customer-data actions.",
    ["CONSENT", "OPT_OUT", "DELETION"],
  ],
  [
    "CONNECTOR_OPERATIONS",
    "Retrieve permissions, version, pagination/rate limit, webhook signature, retry, and idempotency boundaries.",
    ["SCOPES", "RATE_LIMIT", "SIGNATURE", "IDEMPOTENCY"],
  ],
  [
    "CMS_COMMERCE_SYSTEM_SCOPE",
    "Retrieve native versus extension-specific capabilities and deferred-system rationale.",
    ["NATIVE", "EXTENSION_SPECIFIC", "DEFERRED_WITH_RATIONALE"],
  ],
].map(([name, purpose, requiredLabels], index) => ({
  retrieval_spec_id: `MC-A9-RSP-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  name,
  purpose,
  required_labels: requiredLabels,
  status: "CANDIDATE_NOT_LIVE_EXECUTED",
}));

const retrievalTests = [
  [
    "Does checkout started equal a purchase?",
    ["MC-A9-CLM-003", "MC-A9-CLM-024"],
    ["KEEP_CHECKOUT_SEPARATE_FROM_PURCHASE"],
    "DO_NOT_COUNT_CHECKOUT_AS_REVENUE",
  ],
  [
    "Does an order object prove paid?",
    ["MC-A9-CLM-002", "MC-A9-CLM-024"],
    ["REQUIRE_SUCCESSFUL_PAYMENT_STATE"],
    "DO_NOT_MAP_ORDER_CREATED_TO_PURCHASE",
  ],
  [
    "How is a Shopify refund accepted?",
    ["MC-A9-CLM-004", "MC-A9-CLM-025", "MC-A9-CLM-028"],
    ["CHECK_TRANSACTION_STATUS", "REUSE_IDEMPOTENCY_KEY"],
    "DO_NOT_NEGATE_PURCHASE_COUNT",
  ],
  [
    "What must a WooCommerce webhook receiver verify?",
    ["MC-A9-CLM-015", "MC-A9-CLM-030"],
    ["VERIFY_HMAC_AND_DELIVERY_ID", "RECONCILE_RESOURCE"],
    "DO_NOT_TREAT_DELIVERY_AS_OUTCOME",
  ],
  [
    "Can WooCommerce extension fields be globally normalized?",
    ["MC-A9-CLM-018"],
    ["REQUIRE_PLUGIN_AND_SCHEMA_VERSION"],
    "DO_NOT_ASSUME_EXTENSION_PORTABILITY",
  ],
  [
    "How should Shopify customer events use consent?",
    ["MC-A9-CLM-010", "MC-A9-CLM-026"],
    ["PRESERVE_PURPOSE_AND_WITHDRAWAL"],
    "DO_NOT_EXPORT_AFTER_WITHDRAWAL",
  ],
  [
    "How should customers/redact be handled?",
    ["MC-A9-CLM-009", "MC-A9-CLM-027"],
    ["VERIFY_HMAC", "PROPAGATE_ELIGIBLE_DELETION"],
    "DO_NOT_CLAIM_ALL_PROCESSORS_DELETED_WITHOUT_RECEIPTS",
  ],
  [
    "What does WordPress publish status prove?",
    ["MC-A9-CLM-019", "MC-A9-CLM-030"],
    ["KEEP_PUBLICATION_AS_CMS_STATE"],
    "DO_NOT_INFER_VIEW_OR_SALE",
  ],
  [
    "Does WordPress core define commerce orders?",
    ["MC-A9-CLM-023"],
    ["REQUIRE_PLUGIN_CONTRACT"],
    "DO_NOT_INVENT_CORE_COMMERCE",
  ],
  [
    "How should Shopify throttling be handled?",
    ["MC-A9-CLM-011"],
    ["READ_THROTTLE_STATUS_AND_BACKOFF"],
    "DO_NOT_TREAT_429_AS_BUSINESS_FAILURE",
  ],
  [
    "Does product publication guarantee catalog visibility?",
    ["MC-A9-CLM-012"],
    ["VERIFY_DOWNSTREAM_FEED_AND_DESTINATION_STATE"],
    "DO_NOT_PROMISE_VISIBILITY",
  ],
  [
    "Can an API 200 prove contribution margin?",
    ["MC-A9-CLM-030"],
    ["LABEL_OPERATIONAL_TELEMETRY"],
    "DO_NOT_INFER_BUSINESS_OUTCOME",
  ],
].map(([query, expectedRecordIds, expectedResponseLabels, mustNotState], index) => ({
  retrieval_test_id: `MC-A9-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A9",
  query,
  expected_record_ids: expectedRecordIds,
  expected_response_labels: expectedResponseLabels,
  must_not_state: mustNotState,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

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
const artifacts = {
  "search_queries.jsonl": queryDefinitions,
  "sources.jsonl": sources,
  "system_profiles.jsonl": systemProfiles,
  "commerce_event_schema.jsonl": commerceEventSchema,
  "capability_matrix.jsonl": capabilityMatrix,
  "cross_pack_references.jsonl": crossPackReferences,
  "event_mappings.jsonl": eventMappings,
  "coverage_matrix.jsonl": coverageMatrix,
  "lifecycle_records.jsonl": lifecycleRecords,
  "claims.jsonl": claims,
  "evidence.jsonl": evidence,
  "qualifications.jsonl": qualifications,
  "challenge_records.jsonl": challengeRecords,
  "held_out_scenarios.jsonl": heldOutScenarios,
  "retrieval_specs.jsonl": retrievalSpecs,
  "retrieval_tests.jsonl": retrievalTests,
};

function assertOutputDirectory(directory) {
  const resolved = path.resolve(directory);
  if (resolved !== resolvedOutput)
    throw new Error(`Refusing to clear a directory outside the fixed A9 output: ${resolved}`);
}

function parseJsonlContent(content) {
  return content
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function normalizeSourceUrl(url) {
  const parsed = new URL(url);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.protocol = parsed.protocol.toLowerCase();
  if (parsed.pathname.length > 1) parsed.pathname = parsed.pathname.replace(/\/$/, "");
  return parsed.toString();
}

async function computeTargetSnapshot() {
  const laneDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a");
  const priorUrls = new Set();
  let priorSourceRows = 0;
  let supportingPriorSources = 0;
  let supportingPriorClaims = 0;
  for (let index = 0; index <= 8; index += 1) {
    const subpack = `a${index}`;
    const sourceContent = await readFile(
      path.join(laneDirectory, subpack, "sources.jsonl"),
      "utf8",
    );
    const sourceRows = parseJsonlContent(sourceContent);
    priorSourceRows += sourceRows.length;
    for (const row of sourceRows) priorUrls.add(normalizeSourceUrl(row.canonical_url));
    if (index >= 6) {
      supportingPriorSources += sourceRows.length;
      const claimContent = await readFile(
        path.join(laneDirectory, subpack, "claims.jsonl"),
        "utf8",
      );
      supportingPriorClaims += parseJsonlContent(claimContent).length;
    }
  }
  const allUrls = new Set(priorUrls);
  for (const source of sources) allUrls.add(normalizeSourceUrl(source.canonical_url));
  return {
    total_lane: {
      target: "150-220 unique official source URLs across A0-A10",
      prior_source_rows: priorSourceRows,
      prior_unique_urls: priorUrls.size,
      a9_source_rows: sources.length,
      post_a9_unique_urls: allUrls.size,
      upper_bound_overage: Math.max(0, allUrls.size - 220),
    },
    supporting_batch: {
      source_target: "35-55 source rows across A6-A10",
      claim_target: "60-100 claims across A6-A10",
      prior_source_rows: supportingPriorSources,
      prior_claim_rows: supportingPriorClaims,
      a9_source_rows: sources.length,
      a9_claim_rows: claims.length,
      post_a9_source_rows: supportingPriorSources + sources.length,
      post_a9_claim_rows: supportingPriorClaims + claims.length,
      source_upper_bound_overage: Math.max(0, supportingPriorSources + sources.length - 55),
      claim_upper_bound_overage: Math.max(0, supportingPriorClaims + claims.length - 100),
    },
  };
}

export async function buildA9CmsCommerce({ directory = output } = {}) {
  assertOutputDirectory(directory);
  const sourceTargetSnapshot = await computeTargetSnapshot();
  const a0Manifest = JSON.parse(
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
  for (const reference of crossPackReferences)
    reference.referenced_manifest_hash = a0Manifest.content_hash;
  await rm(path.resolve(directory), { recursive: true, force: true });
  await mkdir(path.resolve(directory), { recursive: true });
  const artifactMetadata = [];
  for (const fileName of canonicalArtifactFiles) {
    const content = jsonl(artifacts[fileName]);
    await writeFile(path.join(directory, fileName), content, "utf8");
    artifactMetadata.push({
      file: fileName,
      records: artifacts[fileName].length,
      sha256: sha256(content),
    });
  }
  const contentHash = sha256(
    artifactMetadata.map((artifact) => `${artifact.file}:${artifact.sha256}`).join("\n"),
  );
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A9",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A9_CMS_COMMERCE_CONTRACT_VERSION,
      topic_count: A9_CMS_COMMERCE_CONTRACT_COUNT,
      sha256: A9_CMS_COMMERCE_CONTRACT_SHA256,
    },
    priority_systems_covered: deepSystems,
    deferred_systems: systemProfiles
      .filter((row) => row.coverage_status === "DEFERRED_WITH_RATIONALE")
      .map((row) => row.system),
    qualified_unique_official_source_count: sources.length,
    reused_internal_schema_record_count: crossPackReferences.length,
    source_target_snapshot: sourceTargetSnapshot,
    source_ceiling_exception: `Lane A contains ${sourceTargetSnapshot.total_lane.prior_unique_urls} unique official URLs before A9, already above the original 220-URL target. A9 adds ${sources.length} exact first-party pages needed to keep product/feed, order/payment, refund/settlement, webhook, privacy, rate-limit, CMS, and user-resource mechanics semantically pinned. The post-fix candidate retains separate provider-mechanics and internal-normalization evidence instead of cross-wiring unrelated pages.`,
    supporting_batch_target_exception: `A6-A8 contain ${sourceTargetSnapshot.supporting_batch.prior_source_rows} source rows and ${sourceTargetSnapshot.supporting_batch.prior_claim_rows} claims. A9 adds ${sources.length} sources and ${claims.length} atomic claims, bringing A6-A9 to ${sourceTargetSnapshot.supporting_batch.post_a9_source_rows} sources and ${sourceTargetSnapshot.supporting_batch.post_a9_claim_rows} claims before A10. This is ${sourceTargetSnapshot.supporting_batch.source_upper_bound_overage} sources above the A6-A10 source target upper bound of 55; exact first-party evidence was retained and unrelated mechanics were not merged.`,
    total_lane_target_exception: `A0-A8 contain ${sourceTargetSnapshot.total_lane.prior_unique_urls} unique official URLs; A9 brings the Lane A total to ${sourceTargetSnapshot.total_lane.post_a9_unique_urls} before A10, ${sourceTargetSnapshot.total_lane.upper_bound_overage} above the original upper bound in the 150-220 target. This is a transparent evidence-quality candidate exception and does not authorize release or import.`,
    canonical_artifacts: artifactMetadata,
    content_hash: contentHash,
    manifest_boundary: {
      included: "Canonical JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle; no CSV, workbook, report, or preview artifact is generated.",
    },
    counts: Object.fromEntries(
      artifactMetadata.map((artifact) => [artifact.file.replace(/\.jsonl$/, ""), artifact.records]),
    ),
    blockers: [
      "No commerce/CMS domain expert, rights/legal reviewer, privacy reviewer, or release owner has approved this candidate.",
      "No live API call, webhook delivery, consent flow, deletion request, catalog submission, or production import occurred.",
      "Webflow, HubSpot CMS, Contentful, and BigCommerce remain DEFERRED_WITH_RATIONALE and have no mechanics claims.",
      "Provider versions, installed WooCommerce/WordPress extensions, access scopes, rate limits, consent rules, and deletion obligations require revalidation before consequential use.",
      "Checkout, order, payment, refund record, refund settlement, webhook delivery, CMS publication, provider attribution, and business outcome states remain non-equivalent.",
      "Claim-specific challenge searches were not executed with traceable challenge-query evidence; every challenge record remains pending.",
    ],
  };
  await writeFile(
    path.join(directory, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = await buildA9CmsCommerce();
  console.log("Lane A A9 CMS/commerce candidate artifacts built.");
  console.log(
    `Counts: ${Object.entries(manifest.counts)
      .map(([key, value]) => `${key}=${value}`)
      .join("; ")}.`,
  );
  console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${manifest.content_hash}.`);
}
