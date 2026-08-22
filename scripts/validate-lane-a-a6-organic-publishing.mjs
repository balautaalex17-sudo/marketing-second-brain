import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A6_ORGANIC_PUBLISHING_CONTRACT_COUNT,
  A6_ORGANIC_PUBLISHING_CONTRACT_SHA256,
  A6_ORGANIC_PUBLISHING_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "../lib/marketing-core/lane-a/a6-organic-publishing-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDirectory = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a6");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "publishing_schema.jsonl",
  "platform_capabilities.jsonl",
  "cross_pack_references.jsonl",
  "platform_metric_mappings.jsonl",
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
const expectedPlatforms = [
  "Facebook",
  "Instagram",
  "TikTok",
  "YouTube",
  "LinkedIn",
  "Reddit",
  "Pinterest",
  "X",
  "Snapchat",
];
const supportedPlatforms = new Set(expectedPlatforms.slice(0, 5));
const deferredPlatforms = new Set(expectedPlatforms.slice(5));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const errorsFor = (errors, message) => errors.push(message);
const requiredFields = (errors, row, id, fields) => {
  for (const field of fields) if (!(field in row)) errorsFor(errors, `${id} is missing ${field}.`);
};
const idKeyByFile = {
  "search_queries.jsonl": "query_id",
  "sources.jsonl": "source_id",
  "publishing_schema.jsonl": "schema_id",
  "platform_capabilities.jsonl": "platform",
  "cross_pack_references.jsonl": "reference_id",
  "platform_metric_mappings.jsonl": "mapping_id",
  "coverage_matrix.jsonl": "coverage_topic_id",
  "lifecycle_records.jsonl": "lifecycle_id",
  "claims.jsonl": "claim_id",
  "evidence.jsonl": "evidence_id",
  "qualifications.jsonl": "qualification_id",
  "challenge_records.jsonl": "challenge_id",
  "held_out_scenarios.jsonl": "scenario_id",
  "retrieval_specs.jsonl": "retrieval_spec_id",
  "retrieval_tests.jsonl": "retrieval_test_id",
};

async function parseJsonl(directory, fileName, errors) {
  let content = "";
  try {
    content = await readFile(path.join(directory, fileName), "utf8");
  } catch {
    errorsFor(errors, `${fileName} is missing.`);
    return { content, rows: [] };
  }
  const rows = [];
  const ids = new Set();
  for (const [index, line] of content.trim().split("\n").filter(Boolean).entries()) {
    try {
      const row = JSON.parse(line);
      rows.push(row);
      const id = row[idKeyByFile[fileName]];
      if (id) {
        if (ids.has(id)) errorsFor(errors, `${fileName} duplicates ${id}.`);
        ids.add(id);
      }
    } catch {
      errorsFor(errors, `${fileName} line ${index + 1} is not valid JSON.`);
    }
  }
  return { content, rows };
}

async function validateShape(directory, errors) {
  let names = [];
  try {
    names = await readdir(directory);
  } catch {
    errorsFor(errors, "A6 output directory is missing.");
    return;
  }
  const expected = new Set([...canonicalArtifactFiles, "subpack_manifest.json"]);
  for (const fileName of expected)
    if (!names.includes(fileName)) errorsFor(errors, `A6 output is missing ${fileName}.`);
  for (const name of names) {
    if (!expected.has(name))
      errorsFor(
        errors,
        `A6 output contains non-canonical artifact ${name}; JSONL-only output is required.`,
      );
  }
}

async function readA0(errors) {
  const eventRows = [];
  const attributionRows = [];
  for (const [fileName, target] of [
    ["canonical_events.jsonl", eventRows],
    ["attribution_terms.jsonl", attributionRows],
  ]) {
    try {
      const content = await readFile(
        path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a0", fileName),
        "utf8",
      );
      for (const line of content.trim().split("\n").filter(Boolean)) target.push(JSON.parse(line));
    } catch {
      errorsFor(errors, `A0 ${fileName} is required for A6 cross-pack validation.`);
    }
  }
  return {
    events: new Map(eventRows.map((row) => [row.canonical_event_id, row])),
    attributions: new Map(attributionRows.map((row) => [row.attribution_id, row])),
  };
}

function validateQueries(errors, rows) {
  const queryIds = new Set();
  for (const row of rows) {
    requiredFields(errors, row, row.query_id ?? "query", [
      "subpack",
      "query",
      "purpose",
      "source_constraint",
      "executed_at",
      "result_source_ids",
      "completion_status",
    ]);
    if (
      row.subpack !== "A6" ||
      row.source_constraint !== "FIRST_PARTY_OFFICIAL_DOCUMENTATION_ONLY" ||
      row.completion_status !== "COMPLETED_OFFICIAL_RESULT_REVIEWED" ||
      !Array.isArray(row.result_source_ids) ||
      !row.result_source_ids.length
    )
      errorsFor(
        errors,
        `${row.query_id ?? "query"} has invalid query ownership or completion state.`,
      );
    if (queryIds.has(row.query_id))
      errorsFor(errors, `search_queries.jsonl duplicates ${row.query_id}.`);
    queryIds.add(row.query_id);
  }
  if (rows.length < 8) errorsFor(errors, "A6 needs at least eight official retrieval queries.");
  return queryIds;
}

function validateSources(errors, rows, queryIds) {
  const sources = new Map();
  const officialDomains = [
    "developers.facebook.com",
    "developers.tiktok.com",
    "developers.google.com",
    "learn.microsoft.com",
  ];
  const knownDeadCanonicalUrls = new Set([
    "https://developers.facebook.com/documentation/pages-api/insights",
    "https://developers.facebook.com/documentation/instagram-platform/api-reference/instagram-media/insights",
    "https://developers.google.com/youtube/analytics",
  ]);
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
      "access_authentication_status",
      "exact_locator",
      "rights_status",
      "permissions",
      "review_due_at",
      "vendor_sourced",
      "discovery_query_ids",
    ]);
    if (
      row.subpack !== "A6" ||
      row.source_type !== "OFFICIAL_DOCUMENTATION" ||
      row.rights_status !== "REFERENCE_ONLY" ||
      row.vendor_sourced !== true
    )
      errorsFor(errors, `${id} has invalid ownership, source type, rights, or vendor label.`);
    try {
      const host = new URL(row.canonical_url).hostname;
      if (!officialDomains.some((domain) => host === domain || host.endsWith(`.${domain}`)))
        errorsFor(errors, `${id} must use a first-party official documentation domain.`);
    } catch {
      errorsFor(errors, `${id} has an invalid canonical URL.`);
    }
    if (knownDeadCanonicalUrls.has(row.canonical_url))
      errorsFor(errors, `${id} uses a known dead or superseded canonical URL.`);
    if (!row.exact_locator || row.exact_locator.length < 20)
      errorsFor(
        errors,
        `${id} lacks an exact heading, endpoint, API object, or parameter locator.`,
      );
    if (!row.source_version_id?.startsWith(`${id}:`))
      errorsFor(errors, `${id} has an invalid source version identifier.`);
    if (
      !Array.isArray(row.discovery_query_ids) ||
      !row.discovery_query_ids.length ||
      !row.discovery_query_ids.every((queryId) => queryIds.has(queryId))
    )
      errorsFor(errors, `${id} has invalid discovery query references.`);
    for (const [permission, value] of Object.entries(row.permissions ?? {})) {
      if (
        permission !== "store_metadata" &&
        permission !== "store_original_summary" &&
        value !== false
      )
        errorsFor(errors, `${id} has non-reference-only permission ${permission}.`);
    }
    if (
      row.permissions?.store_metadata !== true ||
      row.permissions?.store_original_summary !== true ||
      row.permissions?.store_full_text !== false ||
      row.permissions?.create_embeddings !== false ||
      row.permissions?.fine_tune !== false ||
      row.permissions?.redistribute !== false ||
      row.permissions?.commercial_internal_use !== false
    )
      errorsFor(errors, `${id} must retain the A6 REFERENCE_ONLY permissions boundary.`);
    sources.set(id, row);
  }
  if (rows.length < 10 || rows.length > 15)
    errorsFor(errors, `A6 requires 10 to 15 qualified official sources, found ${rows.length}.`);
  return sources;
}

function validateCurrentMetaReferences(errors, sources, claimById) {
  const expectedUrls = new Map([
    ["MC-A6-SRC-001", "https://developers.facebook.com/documentation/pages-api/posts"],
    [
      "MC-A6-SRC-002",
      "https://developers.facebook.com/documentation/instagram-platform/content-publishing",
    ],
    [
      "MC-A6-SRC-003",
      "https://developers.facebook.com/documentation/instagram-platform/api-reference/instagram-user/insights",
    ],
    ["MC-A6-SRC-004", "https://developers.facebook.com/documentation/instagram-platform/webhooks"],
    [
      "MC-A6-SRC-006",
      "https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video",
    ],
    ["MC-A6-SRC-009", "https://developers.google.com/youtube/analytics/reference/reports/query"],
    [
      "MC-A6-SRC-012",
      "https://developers.facebook.com/documentation/pages-api/platforminsights/page",
    ],
    [
      "MC-A6-SRC-013",
      "https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights",
    ],
    [
      "MC-A6-SRC-014",
      "https://developers.tiktok.com/docs/en/content-posting-api-reference-get-video-status",
    ],
    ["MC-A6-SRC-015", "https://developers.google.com/youtube/analytics/metrics"],
  ]);
  for (const [sourceId, expectedUrl] of expectedUrls) {
    const source = sources.get(sourceId);
    if (!source || source.canonical_url !== expectedUrl)
      errorsFor(errors, `${sourceId} must use the current audited canonical URL.`);
  }
  const publishing = sources.get("MC-A6-SRC-002");
  if (
    publishing &&
    (!publishing.exact_locator.includes("Instagram API with Instagram Login") ||
      !publishing.exact_locator.includes("Instagram API with Facebook Login") ||
      !publishing.exact_locator.includes("Instagram User access token") ||
      !publishing.exact_locator.includes("Facebook Page access token"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-002 must locate both Instagram publishing login variants and their token types.",
    );
  const insights = sources.get("MC-A6-SRC-003");
  if (
    insights &&
    (!insights.exact_locator.includes("Instagram API with Facebook Login") ||
      !insights.exact_locator.includes("Instagram API with Instagram Login") ||
      !insights.exact_locator.includes("requirements table") ||
      !insights.exact_locator.includes("timeframe") ||
      !insights.exact_locator.includes("since") ||
      !insights.exact_locator.includes("until"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-003 must locate both Insights login variants and their requirements table.",
    );
  const webhooks = sources.get("MC-A6-SRC-004");
  if (
    webhooks &&
    (!webhooks.exact_locator.includes("HTTPS POST JSON notifications") ||
      !webhooks.exact_locator.includes("callback verification"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-004 must use a webhook-specific notification and callback locator.",
    );
  const pageInsights = sources.get("MC-A6-SRC-012");
  if (
    pageInsights &&
    (pageInsights.title !== "Get Page Insights" ||
      pageInsights.published_or_updated_at !== "2026-05-07" ||
      !pageInsights.exact_locator.includes("page_impressions_unique") ||
      !pageInsights.exact_locator.includes("page_impressions_paid") ||
      !pageInsights.exact_locator.includes("June 15, 2026"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-012 must pin current Get Page Insights fields and the June 15, 2026 deprecation condition.",
    );
  const mediaInsights = sources.get("MC-A6-SRC-013");
  if (
    mediaInsights &&
    (mediaInsights.published_or_updated_at !== "2026-06-18" ||
      !mediaInsights.exact_locator.includes("impressions") ||
      !mediaInsights.exact_locator.includes("reach") ||
      !mediaInsights.exact_locator.includes("views") ||
      !mediaInsights.exact_locator.includes("total_interactions") ||
      !mediaInsights.exact_locator.includes("2024-07-02"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-013 must pin current media fields and the 2024-07-02 impressions deprecation condition.",
    );
  const tiktokStatus = sources.get("MC-A6-SRC-014");
  if (
    tiktokStatus &&
    (!tiktokStatus.exact_locator.includes("publish_id") ||
      !tiktokStatus.exact_locator.includes("data.status") ||
      !tiktokStatus.exact_locator.includes("fail_reason") ||
      !tiktokStatus.exact_locator.includes("publicaly_available_post_id") ||
      !tiktokStatus.exact_locator.includes("PUBLISH_COMPLETE") ||
      !tiktokStatus.exact_locator.includes("post.publish.complete") ||
      !tiktokStatus.exact_locator.includes("no organic analytics metrics"))
  )
    errorsFor(
      errors,
      "MC-A6-SRC-014 must locate TikTok publishing status and analytics boundary fields.",
    );
  const reportsQuery = sources.get("MC-A6-SRC-009");
  const metrics = sources.get("MC-A6-SRC-015");
  if (
    reportsQuery &&
    (reportsQuery.title !== "Reports: Query" ||
      reportsQuery.published_or_updated_at !== "2026-05-11" ||
      !reportsQuery.exact_locator.includes("reports") ||
      !reportsQuery.exact_locator.includes("metrics"))
  )
    errorsFor(errors, "MC-A6-SRC-009 must pin the current YouTube Reports: Query reference.");
  if (
    metrics &&
    (metrics.title !== "Metrics" ||
      metrics.published_or_updated_at !== "2026-05-11" ||
      !["views", "estimatedMinutesWatched", "likes", "comments"].every((field) =>
        metrics.exact_locator.includes(field),
      ))
  )
    errorsFor(errors, "MC-A6-SRC-015 must pin the current YouTube exact metric names.");
  const authClaim = claimById.get("MC-A6-CLM-004");
  if (
    authClaim &&
    (!authClaim.statement.includes("Instagram Login") ||
      !authClaim.statement.includes("Facebook Login") ||
      !authClaim.statement.includes("Instagram User token") ||
      !authClaim.statement.includes("Page token") ||
      !authClaim.statement.includes("while Facebook Login uses"))
  )
    errorsFor(
      errors,
      "MC-A6-CLM-004 must distinguish Instagram Login User-token/scopes from Facebook Login Page-token/connected-Page requirements.",
    );
  const accountInsightsClaim = claimById.get("MC-A6-CLM-006");
  if (
    accountInsightsClaim &&
    (!accountInsightsClaim.statement.includes("account-level") ||
      !["metric", "timeframe", "since", "until"].every((parameter) =>
        accountInsightsClaim.statement.includes(parameter),
      ))
  )
    errorsFor(
      errors,
      "MC-A6-CLM-006 must remain an account-insights claim with exact query parameters.",
    );
  const directPostClaim = claimById.get("MC-A6-CLM-008");
  if (
    directPostClaim &&
    (!directPostClaim.statement.includes("Direct Post") ||
      !directPostClaim.statement.includes("video.publish") ||
      directPostClaim.statement.includes("video.upload"))
  )
    errorsFor(
      errors,
      "MC-A6-CLM-008 must keep Direct Post video.publish distinct from Upload video.upload.",
    );
  const uploadClaim = claimById.get("MC-A6-CLM-010");
  if (
    uploadClaim &&
    (!uploadClaim.statement.includes("Upload") || !uploadClaim.statement.includes("video.upload"))
  )
    errorsFor(errors, "MC-A6-CLM-010 must retain the separate Upload video.upload scope.");
  const photoClaim = claimById.get("MC-A6-CLM-009");
  if (
    photoClaim &&
    (!photoClaim.statement.includes("Photo") || !photoClaim.statement.includes("photo_images"))
  )
    errorsFor(errors, "MC-A6-CLM-009 must use Photo-specific evidence and the photo_images field.");
  const consentClaim = claimById.get("MC-A6-CLM-011");
  if (
    consentClaim &&
    /music license|API capability is not a music license/i.test(consentClaim.statement)
  )
    errorsFor(
      errors,
      "MC-A6-CLM-011 must not infer a music-license claim from the Direct Post source.",
    );
  const insertClaim = claimById.get("MC-A6-CLM-015");
  if (insertClaim && /videos\.delete|reportAbuse|licensing metadata/i.test(insertClaim.statement))
    errorsFor(
      errors,
      "MC-A6-CLM-015 must not attribute delete, report-abuse, or license mechanics to videos.insert.",
    );
  const mediaClaim = claimById.get("MC-A6-CLM-021");
  if (
    mediaClaim &&
    (!mediaClaim.statement.includes("after 2024-07-02") ||
      !mediaClaim.statement.includes("impressions is deprecated"))
  )
    errorsFor(errors, "MC-A6-CLM-021 must state the documented impressions deprecation condition.");
  const statusClaim = claimById.get("MC-A6-CLM-022");
  if (
    statusClaim &&
    !["data.status", "fail_reason", "publicaly_available_post_id", "webhooks"].every((field) =>
      statusClaim.statement.includes(field),
    )
  )
    errorsFor(errors, "MC-A6-CLM-022 must use exact TikTok response and webhook field semantics.");
}

function validateCapabilities(errors, rows) {
  const byPlatform = new Map();
  for (const row of rows) {
    const id = row.platform ?? "platform capability";
    requiredFields(errors, row, id, [
      "subpack",
      "platform",
      "priority",
      "status",
      "supported_post_types",
      "permissions_scopes",
      "music_media_restrictions",
      "rationale",
    ]);
    if (row.subpack !== "A6") errorsFor(errors, `${id} has invalid A6 ownership.`);
    if (!expectedPlatforms.includes(row.platform))
      errorsFor(errors, `${id} is not one of the required A6 platforms.`);
    if (byPlatform.has(row.platform))
      errorsFor(errors, `platform_capabilities.jsonl duplicates ${row.platform}.`);
    byPlatform.set(row.platform, row);
    if (supportedPlatforms.has(row.platform) && row.status !== "SUPPORTED")
      errorsFor(errors, `${row.platform} must be SUPPORTED in the launch-priority A6 pack.`);
    if (
      deferredPlatforms.has(row.platform) &&
      (row.status !== "DEFERRED_WITH_RATIONALE" || !row.rationale)
    )
      errorsFor(errors, `${row.platform} must be DEFERRED_WITH_RATIONALE with a rationale.`);
    if (!Array.isArray(row.supported_post_types) || !Array.isArray(row.permissions_scopes))
      errorsFor(errors, `${row.platform} must declare post types and permission scopes as arrays.`);
    if (
      row.status === "SUPPORTED" &&
      (!row.account_requirements ||
        !row.upload_or_publish ||
        !row.analytics ||
        !row.moderation_deletion ||
        !row.music_media_restrictions)
    )
      errorsFor(
        errors,
        `${row.platform} lacks required publishing, analytics, moderation, or rights boundaries.`,
      );
    if (
      row.platform === "Facebook" &&
      !/^No Facebook Page webhook capability is asserted/i.test(row.webhooks ?? "")
    )
      errorsFor(
        errors,
        "Facebook must not assert a Page webhook capability without a dedicated current source.",
      );
    if (
      row.platform === "YouTube" &&
      (/CAPTION_TRACK|videos\.update|videos\.delete|reportAbuse/i.test(
        `${row.supported_post_types?.join(" ") ?? ""} ${row.upload_or_publish ?? ""} ${row.moderation_deletion ?? ""}`,
      ) ||
        !/^No YouTube publishing webhook capability is asserted/i.test(row.webhooks ?? ""))
    )
      errorsFor(
        errors,
        "YouTube must not assert caption, update, delete, report-abuse, or webhook capabilities without dedicated current sources.",
      );
  }
  for (const platform of expectedPlatforms)
    if (!byPlatform.has(platform))
      errorsFor(errors, `A6 platform capability ${platform} is missing.`);
  return byPlatform;
}

function validateSchema(errors, rows) {
  if (rows.length !== 1)
    errorsFor(
      errors,
      "A6 publishing_schema.jsonl must contain exactly one canonical schema record.",
    );
  const schema = rows[0];
  if (!schema) return;
  requiredFields(errors, schema, schema.schema_id ?? "schema", [
    "subpack",
    "schema_version",
    "record_kind",
    "fields",
    "metric_domains",
    "separation_rule",
  ]);
  const fields = new Map((schema.fields ?? []).map((field) => [field.name, field]));
  const required = [
    "publication_id",
    "tenant_id",
    "platform",
    "account_id",
    "post_type",
    "caption",
    "metadata",
    "workflow_state",
    "approval_state",
    "rights_and_music_clearance",
    "engagement_metrics",
    "commercial_outcomes",
  ];
  for (const field of required)
    if (!fields.has(field))
      errorsFor(errors, `A6 canonical publishing schema is missing ${field}.`);
  if (
    schema.subpack !== "A6" ||
    schema.schema_version !== "A6_SOCIAL_PUBLICATION_V1" ||
    !/engagement_metrics.*commercial_outcomes/i.test(schema.separation_rule)
  )
    errorsFor(errors, "A6 canonical publishing schema ownership or separation rule is invalid.");
}

function validateCrossPack(errors, rows, a0) {
  if (rows.length < 8)
    errorsFor(
      errors,
      "A6 needs cross-pack references to A0 engagement, traffic, outcome, attribution, and deduplication records.",
    );
  for (const row of rows) {
    requiredFields(errors, row, row.reference_id ?? "cross-pack reference", [
      "subpack",
      "referenced_subpack",
      "referenced_file",
      "referenced_id",
      "reference_kind",
      "use",
    ]);
    const valid =
      row.referenced_file === "canonical_events.jsonl"
        ? a0.events.has(row.referenced_id)
        : row.referenced_file === "attribution_terms.jsonl"
          ? a0.attributions.has(row.referenced_id)
          : false;
    if (row.subpack !== "A6" || row.referenced_subpack !== "A0" || !valid)
      errorsFor(
        errors,
        `${row.reference_id ?? "cross-pack reference"} has an invalid A0 reference.`,
      );
  }
}

function validateClaimsEvidenceQualifications(errors, datasets, sources, a0) {
  const claims = datasets["claims.jsonl"].rows;
  const evidence = datasets["evidence.jsonl"].rows;
  const qualifications = datasets["qualifications.jsonl"].rows;
  const claimById = new Map(claims.map((claim) => [claim.claim_id, claim]));
  const evidenceById = new Map(evidence.map((item) => [item.evidence_id, item]));
  const qualificationByClaim = new Map(qualifications.map((item) => [item.claim_id, item]));
  if (claims.length < 15 || claims.length > 22)
    errorsFor(errors, `A6 requires 15 to 22 useful claims, found ${claims.length}.`);
  if (evidence.length !== claims.length || qualifications.length !== claims.length)
    errorsFor(errors, "A6 claims, evidence, and qualifications must have one-to-one coverage.");
  for (const claim of claims) {
    const id = claim.claim_id ?? "claim";
    const isA0NormalizationBoundary = id === "MC-A6-CLM-019";
    requiredFields(errors, claim, id, [
      "subpack",
      "platform",
      "statement",
      "claim_type",
      "memory_state",
      "evidence_grade",
      "confidence",
      "vendor_sourced",
      "supporting_evidence_ids",
      "limitations",
      "review_status",
      "high_impact",
    ]);
    if (
      claim.subpack !== "A6" ||
      claim.memory_state !== "FACT" ||
      (isA0NormalizationBoundary
        ? claim.evidence_grade !== "A0_INTERNAL_CANONICAL_CONTRACT" ||
          claim.vendor_sourced !== false
        : claim.evidence_grade !== "OFFICIAL_SOURCE_SUPPORTED" || claim.vendor_sourced !== true) ||
      claim.review_status === "APPROVED"
    )
      errorsFor(errors, `${id} has invalid ownership, evidence, vendor, or approval state.`);
    if (!Array.isArray(claim.supporting_evidence_ids) || claim.supporting_evidence_ids.length !== 1)
      errorsFor(errors, `${id} must declare exactly one supporting evidence record.`);
    const evidenceItem = evidenceById.get(claim.supporting_evidence_ids?.[0]);
    if (!evidenceItem) {
      errorsFor(errors, `${id} references missing evidence.`);
      continue;
    }
    const source = sources.get(evidenceItem.source_id);
    const validA0Grounding =
      isA0NormalizationBoundary &&
      evidenceItem.source_id === "MC-A0-INT-001" &&
      evidenceItem.source_version_id === null &&
      evidenceItem.source_origin_subpack === "A0" &&
      evidenceItem.relationship === "GROUNDED_BY_A0_CANONICAL_CONTRACT" &&
      evidenceItem.evidence_quality === "INTERNAL_VERSIONED_CANONICAL_CONTRACT" &&
      evidenceItem.rights_check_passed === true &&
      Array.isArray(claim.internal_grounding_reference_ids) &&
      [
        "MC-A0-EVT-IMPRESSION",
        "MC-A0-EVT-VIEW",
        "MC-A0-EVT-CLICK",
        "MC-A0-EVT-LEAD",
        "MC-A0-EVT-PURCHASE",
      ].every(
        (referenceId) =>
          claim.internal_grounding_reference_ids.includes(referenceId) &&
          a0.events.has(referenceId),
      ) &&
      claim.internal_grounding_reference_ids.includes("MC-A0-ATT-INCREMENTALITY") &&
      a0.attributions.has("MC-A0-ATT-INCREMENTALITY") &&
      /MC-A0-EVT-PURCHASE/.test(evidenceItem.exact_locator ?? "") &&
      /MC-A0-ATT-INCREMENTALITY/.test(evidenceItem.exact_locator ?? "");
    if (!source && !validA0Grounding) {
      errorsFor(errors, `${id} references missing source.`);
      continue;
    }
    if (
      !isA0NormalizationBoundary &&
      claim.platform !== "Cross-platform" &&
      source.platform !== claim.platform
    )
      errorsFor(
        errors,
        `${evidenceItem.evidence_id} crosses source platform ${source.platform} with claim platform ${claim.platform}.`,
      );
    if (evidenceItem.claim_id !== claim.claim_id) {
      errorsFor(
        errors,
        `${evidenceItem.evidence_id} is not reciprocally declared by ${evidenceItem.claim_id}.`,
      );
      errorsFor(
        errors,
        `${evidenceItem.evidence_id} is not reciprocally declared by ${claim.claim_id}.`,
      );
      errorsFor(
        errors,
        `${claim.claim_id} has a cross-wired supporting evidence link ${evidenceItem.evidence_id}.`,
      );
    }
    if (!claim.supporting_evidence_ids.includes(evidenceItem.evidence_id))
      errorsFor(
        errors,
        `${claim.claim_id} has a cross-wired supporting evidence link ${evidenceItem.evidence_id}.`,
      );
    if (!evidenceItem.exact_locator)
      errorsFor(errors, `${evidenceItem.evidence_id} lacks an exact locator.`);
    if (
      isA0NormalizationBoundary
        ? !validA0Grounding
        : evidenceItem.source_version_id !== source.source_version_id ||
          evidenceItem.source_origin_subpack !== "A6" ||
          evidenceItem.relationship !== "SUPPORTS" ||
          evidenceItem.rights_check_passed !== true
    )
      errorsFor(
        errors,
        `${evidenceItem.evidence_id} has invalid source version, relationship, rights, or origin.`,
      );
    const qualification = qualificationByClaim.get(claim.claim_id);
    if (
      !qualification ||
      qualification.review_status === "APPROVED" ||
      !qualification.supporting_evidence_ids?.includes(evidenceItem.evidence_id)
    )
      errorsFor(errors, `${claim.claim_id} has invalid qualification linkage or approval state.`);
  }
  return claimById;
}

function validateCoverage(errors, rows, claimById, sources, a0) {
  const byId = new Map(rows.map((row) => [row.coverage_topic_id, row]));
  if (rows.length !== A6_ORGANIC_PUBLISHING_CONTRACT_COUNT)
    errorsFor(
      errors,
      "A6 coverage matrix must enumerate every mandatory atomic topic exactly once.",
    );
  for (const [
    suffix,
    topic,
    platform,
    sourceSuffix,
    atomicRequirement,
  ] of atomicCoverageDefinitions) {
    const id = `MC-A6-COV-${topic}`;
    const row = byId.get(id);
    const isA0NormalizationBoundary = suffix === "019";
    if (!row) {
      errorsFor(errors, `A6 mandatory atomic coverage topic ${id} is missing.`);
      continue;
    }
    if (
      row.subpack !== "A6" ||
      row.mandatory !== true ||
      row.status !== "COVERED" ||
      row.review_status === "APPROVED"
    )
      errorsFor(errors, `${id} has invalid mandatory coverage status.`);
    if (
      row.claim_id !== `MC-A6-CLM-${suffix}` ||
      row.evidence_id !== `MC-A6-EVD-${suffix}` ||
      row.source_id !==
        (isA0NormalizationBoundary ? "MC-A0-INT-001" : `MC-A6-SRC-${sourceSuffix}`) ||
      row.area !== platform ||
      row.atomic_requirement !== atomicRequirement
    )
      errorsFor(errors, `${id} must retain its fixed atomic claim/evidence/source taxonomy chain.`);
    if (
      !claimById.has(row.claim_id) ||
      (!sources.has(row.source_id) &&
        !(isA0NormalizationBoundary && row.source_id === "MC-A0-INT-001" && a0.events.size > 0))
    )
      errorsFor(errors, `${id} has an invalid atomic reference.`);
    if (!row.exact_locator) errorsFor(errors, `${id} lacks an exact locator.`);
  }
}

const expectedMappingSemantics = new Map([
  [
    "MC-A6-MAP-001",
    ["Facebook", "page_impressions_unique", "MC-A6-CLM-020", "MC-A6-SRC-012", "NONE", null],
  ],
  [
    "MC-A6-MAP-002",
    ["Facebook", "page_impressions_paid", "MC-A6-CLM-020", "MC-A6-SRC-012", "NONE", null],
  ],
  [
    "MC-A6-MAP-005",
    [
      "Instagram",
      "impressions",
      "MC-A6-CLM-021",
      "MC-A6-SRC-013",
      "CANONICAL_EVENT",
      "MC-A0-EVT-IMPRESSION",
    ],
  ],
  ["MC-A6-MAP-006", ["Instagram", "reach", "MC-A6-CLM-021", "MC-A6-SRC-013", "NONE", null]],
  [
    "MC-A6-MAP-007",
    ["Instagram", "views", "MC-A6-CLM-021", "MC-A6-SRC-013", "CANONICAL_EVENT", "MC-A0-EVT-VIEW"],
  ],
  [
    "MC-A6-MAP-008",
    ["Instagram", "total_interactions", "MC-A6-CLM-021", "MC-A6-SRC-013", "NONE", null],
  ],
  ["MC-A6-MAP-009", ["TikTok", "status", "MC-A6-CLM-022", "MC-A6-SRC-014", "NONE", null]],
  [
    "MC-A6-MAP-010",
    ["YouTube", "views", "MC-A6-CLM-014", "MC-A6-SRC-015", "CANONICAL_EVENT", "MC-A0-EVT-VIEW"],
  ],
  [
    "MC-A6-MAP-011",
    ["YouTube", "estimatedMinutesWatched", "MC-A6-CLM-014", "MC-A6-SRC-015", "NONE", null],
  ],
  ["MC-A6-MAP-012", ["YouTube", "likes", "MC-A6-CLM-014", "MC-A6-SRC-015", "NONE", null]],
  ["MC-A6-MAP-015", ["YouTube", "comments", "MC-A6-CLM-014", "MC-A6-SRC-015", "NONE", null]],
  [
    "MC-A6-MAP-013",
    [
      "LinkedIn",
      "totalPageStatistics.views.allPageViews.pageViews",
      "MC-A6-CLM-018",
      "MC-A6-SRC-011",
      "CANONICAL_EVENT",
      "MC-A0-EVT-VIEW",
    ],
  ],
  [
    "MC-A6-MAP-014",
    [
      "LinkedIn",
      "totalPageStatistics.clicks.desktopCustomButtonClickCounts",
      "MC-A6-CLM-018",
      "MC-A6-SRC-011",
      "NONE",
      null,
    ],
  ],
]);

function validateMappings(errors, rows, claimById, a0, sources) {
  if (rows.length !== expectedMappingSemantics.size)
    errorsFor(
      errors,
      `A6 requires ${expectedMappingSemantics.size} pinned platform metric mappings, found ${rows.length}.`,
    );
  for (const row of rows) {
    const id = row.mapping_id ?? "mapping";
    requiredFields(errors, row, id, [
      "subpack",
      "platform",
      "platform_metric",
      "metric_domain",
      "target_kind",
      "canonical_event_id",
      "canonical_attribution_id",
      "related_claim_id",
      "related_source_id",
      "mapping_status",
      "mapping_rule",
      "non_equivalent_to",
      "metric_definition_status",
      "review_status",
    ]);
    const expected = expectedMappingSemantics.get(id);
    if (!expected) {
      errorsFor(errors, `${id} is not a pinned A6 metric mapping.`);
      continue;
    }
    if (
      row.platform !== expected[0] ||
      row.platform_metric !== expected[1] ||
      row.related_claim_id !== expected[2] ||
      row.related_source_id !== expected[3] ||
      row.target_kind !== expected[4] ||
      row.canonical_event_id !== expected[5]
    )
      errorsFor(
        errors,
        `${id} has an invalid pinned platform, metric, claim, source, or target semantic.`,
      );
    if (!claimById.has(row.related_claim_id))
      errorsFor(errors, `${id} references a missing claim.`);
    const source = sources.get(row.related_source_id);
    if (!source) errorsFor(errors, `${id} references a missing metric source.`);
    else if (source.platform !== row.platform)
      errorsFor(
        errors,
        `${id} crosses metric platform ${row.platform} with source platform ${source.platform}.`,
      );
    if (/[\\/]|All supported|All launch/i.test(row.platform))
      errorsFor(errors, `${id} must use one platform owner, not an aggregate platform label.`);
    if (
      !Array.isArray(row.non_equivalent_to) ||
      !row.non_equivalent_to.every((value) => a0.events.has(value) || a0.attributions.has(value))
    )
      errorsFor(errors, `${id} has invalid A0 non-equivalence references.`);
    if (
      row.target_kind === "CANONICAL_EVENT" &&
      (!a0.events.has(row.canonical_event_id) || row.canonical_attribution_id !== null)
    )
      errorsFor(errors, `${id} has an invalid canonical-event target.`);
    if (
      row.target_kind === "CANONICAL_ATTRIBUTION" &&
      (row.canonical_event_id !== null || !a0.attributions.has(row.canonical_attribution_id))
    )
      errorsFor(errors, `${id} has an invalid canonical-attribution target.`);
    if (
      row.target_kind === "NONE" &&
      (row.canonical_event_id !== null || row.canonical_attribution_id !== null)
    )
      errorsFor(errors, `${id} must not assign a target while mapping is unresolved.`);
    if (
      !row.non_equivalent_to.includes("MC-A0-EVT-PURCHASE") ||
      !row.non_equivalent_to.includes("MC-A0-ATT-INCREMENTALITY")
    )
      errorsFor(
        errors,
        `${id} must preserve commercial-outcome and incrementality non-equivalence.`,
      );
    if (row.review_status === "APPROVED")
      errorsFor(errors, `${id} must not be APPROVED before human review.`);
    if (
      (row.metric_domain === "ENGAGEMENT" || row.metric_domain === "DISTRIBUTION") &&
      row.canonical_event_id &&
      [
        "MC-A0-EVT-PURCHASE",
        "MC-A0-EVT-LEAD",
        "MC-A0-EVT-QUALIFIED_LEAD",
        "MC-A0-EVT-RETAINED_CUSTOMER",
        "MC-A0-EVT-CONTRIBUTION_MARGIN",
      ].includes(row.canonical_event_id)
    )
      errorsFor(errors, "A6 must not merge organic engagement into commercial outcomes.");
    if (
      /lead|revenue|purchase|customer|margin/i.test(row.platform_metric) &&
      row.target_kind !== "NONE"
    )
      errorsFor(
        errors,
        "A6 must not map platform commercial labels directly to a canonical business outcome.",
      );
    if (row.platform_metric === "organic_platform_attribution")
      errorsFor(errors, `${id} must not invent an unsupported platform attribution metric.`);
    if (row.canonical_attribution_id === "MC-A0-ATT-INCREMENTALITY")
      errorsFor(errors, "A6 must not map organic platform reporting to incrementality.");
  }
}

function validateLifecycle(errors, rows, sources) {
  if (rows.length < 2)
    errorsFor(errors, "A6 needs current API lifecycle records for volatile publishing systems.");
  for (const row of rows) {
    requiredFields(errors, row, row.lifecycle_id ?? "lifecycle", [
      "subpack",
      "product",
      "version_or_policy",
      "status",
      "effective_or_sunset_date",
      "source_id",
      "source_version_id",
      "superseded_by_lifecycle_id",
      "notes",
    ]);
    if (
      row.subpack !== "A6" ||
      !["CURRENT", "DEPRECATED", "SUPERSEDED", "EFFECTIVE_LIMITATION"].includes(row.status) ||
      !sources.has(row.source_id) ||
      sources.get(row.source_id).source_version_id !== row.source_version_id
    )
      errorsFor(errors, `${row.lifecycle_id} has invalid lifecycle or source-version linkage.`);
  }
}

function validateEvaluation(errors, datasets, claimById) {
  const queryIds = new Set(datasets["search_queries.jsonl"].rows.map((row) => row.query_id));
  const challenges = datasets["challenge_records.jsonl"].rows;
  for (const challenge of challenges) {
    const isA0NormalizationBoundary = challenge.claim_id === "MC-A6-CLM-019";
    requiredFields(errors, challenge, challenge.challenge_id ?? "challenge", [
      "claim_id",
      "challenge_query_ids",
      "challenge_search_status",
      "completion_evidence",
      "evidence_basis",
      "agent_agreement_is_evidence",
      "completion_date",
    ]);
    if (
      !claimById.has(challenge.claim_id) ||
      !Array.isArray(challenge.challenge_query_ids) ||
      (!isA0NormalizationBoundary &&
        (!challenge.challenge_query_ids.every((id) => queryIds.has(id)) ||
          challenge.challenge_search_status !==
            "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE")) ||
      (isA0NormalizationBoundary &&
        (challenge.challenge_query_ids.length !== 0 ||
          challenge.challenge_search_status !== "COMPLETED_WITH_A0_CANONICAL_CONTRACT_EVIDENCE" ||
          challenge.evidence_basis !== "A0_CANONICAL_EVENT_AND_ATTRIBUTION_CONTRACT")) ||
      challenge.agent_agreement_is_evidence !== false
    )
      errorsFor(errors, `${challenge.challenge_id} is not a completed traceable challenge record.`);
  }
  for (const claim of claimById.values())
    if (claim.high_impact && !challenges.some((challenge) => challenge.claim_id === claim.claim_id))
      errorsFor(errors, `${claim.claim_id} lacks a completed high-impact challenge record.`);
  const scenarios = datasets["held_out_scenarios.jsonl"].rows;
  if (scenarios.length < 4 || scenarios.length > 6)
    errorsFor(errors, `A6 needs 4 to 6 held-out scenarios, found ${scenarios.length}.`);
  for (const scenario of scenarios)
    if (
      scenario.status !== "HELD_OUT_NOT_EXECUTED" ||
      !scenario.required_claim_ids?.every((id) => claimById.has(id)) ||
      !scenario.required_response_labels?.some((label) =>
        /DO_NOT|CHECK|REQUIRE|USE_|OBSERVATION/i.test(label),
      )
    )
      errorsFor(errors, `${scenario.scenario_id} lacks held-out safe-response coverage.`);
  const specs = datasets["retrieval_specs.jsonl"].rows;
  if (specs.length < 3 || specs.length > 4)
    errorsFor(errors, `A6 needs 3 to 4 retrieval specifications, found ${specs.length}.`);
  for (const spec of specs)
    if (spec.subpack !== "A6" || !spec.query_family || !spec.safe_boundary)
      errorsFor(errors, `${spec.retrieval_spec_id} lacks retrieval-specification fields.`);
  const tests = datasets["retrieval_tests.jsonl"].rows;
  if (tests.length < 10) errorsFor(errors, "A6 needs at least ten eligible retrieval tests.");
  for (const test of tests) {
    requiredFields(errors, test, test.retrieval_test_id ?? "retrieval test", [
      "query",
      "expected_record_ids",
      "expected_response_labels",
      "must_not_state",
      "offline_status",
      "live_execution_status",
    ]);
    if (
      !test.expected_record_ids?.every((id) => claimById.has(id)) ||
      test.offline_status !== "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR" ||
      test.live_execution_status !== "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT"
    )
      errorsFor(
        errors,
        `${test.retrieval_test_id} has invalid retrieval references or execution state.`,
      );
    if (!test.expected_response_labels?.some((label) => /DO_NOT|CHECK|REQUIRE|USE_/i.test(label)))
      errorsFor(errors, `${test.retrieval_test_id} lacks a safe response label.`);
  }
}

async function validateManifest(errors, directory, datasets) {
  let manifest;
  try {
    manifest = JSON.parse(await readFile(path.join(directory, "subpack_manifest.json"), "utf8"));
  } catch {
    errorsFor(errors, "subpack_manifest.json is missing or invalid JSON.");
    return null;
  }
  if (
    manifest.candidate_version !== "0.2.0-candidate.1" ||
    manifest.subpack !== "A6" ||
    manifest.release_state !== "CANDIDATE" ||
    manifest.implementation_state !== "IN_PROGRESS"
  )
    errorsFor(errors, "A6 manifest must remain 0.2.0-candidate.1 / A6 / CANDIDATE / IN_PROGRESS.");
  if (
    manifest.coverage_contract?.version !== A6_ORGANIC_PUBLISHING_CONTRACT_VERSION ||
    manifest.coverage_contract?.topic_count !== A6_ORGANIC_PUBLISHING_CONTRACT_COUNT ||
    manifest.coverage_contract?.sha256 !== A6_ORGANIC_PUBLISHING_CONTRACT_SHA256
  )
    errorsFor(errors, "A6 manifest must retain the pinned coverage contract version/count/hash.");
  if (
    manifest.qualified_unique_official_source_count !== datasets["sources.jsonl"].rows.length ||
    manifest.source_count_target !== "10_TO_15"
  )
    errorsFor(errors, "A6 manifest source count or target is inconsistent.");
  if (
    !Array.isArray(manifest.deferred_platforms) ||
    !["Reddit", "Pinterest", "X", "Snapchat"].every((platform) =>
      manifest.deferred_platforms.includes(platform),
    )
  )
    errorsFor(errors, "A6 manifest must record all deferred secondary platforms.");
  if (
    !Array.isArray(manifest.canonical_artifacts) ||
    manifest.canonical_artifacts.length !== canonicalArtifactFiles.length
  ) {
    errorsFor(errors, "A6 manifest must hash every canonical JSONL artifact exactly once.");
    return manifest;
  }
  for (const [index, artifact] of manifest.canonical_artifacts.entries()) {
    const fileName = canonicalArtifactFiles[index];
    if (artifact?.file !== fileName)
      errorsFor(errors, "A6 manifest canonical artifact order or names have drifted.");
    const dataset = datasets[fileName];
    if (artifact?.records !== dataset.rows.length || artifact?.sha256 !== sha256(dataset.content))
      errorsFor(errors, `Manifest drift for ${fileName}.`);
  }
  const expectedHash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  if (manifest.content_hash !== expectedHash)
    errorsFor(errors, "A6 manifest content hash has drifted.");
  if (
    !/Canonical JSONL artifacts only/i.test(manifest.manifest_boundary?.included ?? "") ||
    !/self-reference cycle/i.test(manifest.manifest_boundary?.excluded ?? "")
  )
    errorsFor(errors, "A6 manifest must explain its JSONL-only and self-reference boundary.");
  for (const fileName of canonicalArtifactFiles)
    if (manifest.counts?.[fileName.replace(/\.jsonl$/, "")] !== datasets[fileName].rows.length)
      errorsFor(
        errors,
        `Manifest count ${fileName.replace(/\.jsonl$/, "")} does not match actual dataset.`,
      );
  return manifest;
}

export async function validateLaneAA6OrganicPublishing(directory = defaultDirectory) {
  const errors = [];
  await validateShape(directory, errors);
  const datasets = {};
  for (const fileName of canonicalArtifactFiles)
    datasets[fileName] = await parseJsonl(directory, fileName, errors);
  const a0 = await readA0(errors);
  const queryIds = validateQueries(errors, datasets["search_queries.jsonl"].rows);
  const sources = validateSources(errors, datasets["sources.jsonl"].rows, queryIds);
  for (const query of datasets["search_queries.jsonl"].rows) {
    for (const sourceId of query.result_source_ids ?? []) {
      if (!sources.has(sourceId))
        errorsFor(errors, `${query.query_id} references an unknown A6 official result source.`);
      else if (!sources.get(sourceId).discovery_query_ids.includes(query.query_id))
        errorsFor(
          errors,
          `${query.query_id} and ${sourceId} do not have reciprocal discovery references.`,
        );
    }
  }
  validateSchema(errors, datasets["publishing_schema.jsonl"].rows);
  validateCapabilities(errors, datasets["platform_capabilities.jsonl"].rows);
  validateCrossPack(errors, datasets["cross_pack_references.jsonl"].rows, a0);
  const claimById = validateClaimsEvidenceQualifications(errors, datasets, sources, a0);
  validateCurrentMetaReferences(errors, sources, claimById);
  validateCoverage(errors, datasets["coverage_matrix.jsonl"].rows, claimById, sources, a0);
  validateMappings(errors, datasets["platform_metric_mappings.jsonl"].rows, claimById, a0, sources);
  validateLifecycle(errors, datasets["lifecycle_records.jsonl"].rows, sources);
  validateEvaluation(errors, datasets, claimById);
  const manifest = await validateManifest(errors, directory, datasets);
  return {
    errors,
    counts: Object.fromEntries(
      canonicalArtifactFiles.map((fileName) => [
        fileName.replace(/\.jsonl$/, ""),
        datasets[fileName].rows.length,
      ]),
    ),
    manifestHash: manifest?.content_hash ?? null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.cwd(), process.argv[2] ?? defaultDirectory);
  const result = await validateLaneAA6OrganicPublishing(directory);
  if (result.errors.length) {
    console.error("Lane A A6 organic publishing validation failed:");
    for (const error of result.errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Lane A A6 organic publishing validation passed.");
    console.log(
      `Counts: ${Object.entries(result.counts)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ")}.`,
    );
    console.log(`Release: CANDIDATE/IN_PROGRESS; manifest_hash=${result.manifestHash}.`);
  }
}
