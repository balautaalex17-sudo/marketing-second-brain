import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A6_ORGANIC_PUBLISHING_CONTRACT_COUNT,
  A6_ORGANIC_PUBLISHING_CONTRACT_SHA256,
  A6_ORGANIC_PUBLISHING_CONTRACT_VERSION,
  atomicCoverageDefinitions,
} from "./a6-organic-publishing-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const output = path.join(root, "data", "marketing-core-v0.2-candidate", "lane-a", "a6");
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
    "Posts",
    "Facebook",
    "https://developers.facebook.com/documentation/pages-api/posts",
    "Heading: Posts; sections: Page access token; permissions; text; link; photo; video; scheduled_publish_time; DELETE /{post-id}; Example Request.",
    "Facebook Graph API current documentation; Page role, app review, permissions, and version eligibility remain account dependent.",
  ],
  [
    "002",
    "Content Publishing",
    "Instagram",
    "https://developers.facebook.com/documentation/instagram-platform/content-publishing",
    "Heading: Content Publishing; comparison table: Instagram API with Instagram Login and Instagram API with Facebook Login; Access Tokens: Instagram User access token versus Facebook Page access token; endpoints POST /{ig-user-id}/media and POST /{ig-user-id}/media_publish; fields image_url; video_url; caption; children; creation_id.",
    "Instagram Platform documentation updated 2026-06-30; authentication variant, professional-account, media-hosting, and product eligibility apply.",
  ],
  [
    "003",
    "Instagram Account Insights",
    "Instagram",
    "https://developers.facebook.com/documentation/instagram-platform/api-reference/instagram-user/insights",
    "Heading: Instagram Account Insights; availability note: Instagram API with Facebook Login and Instagram API with Instagram Login; GET /{ig-user-id}/insights; requirements table for access token, host, login type, and scopes; parameters metric; timeframe; since; until.",
    "Instagram Platform documentation updated 2026-06-16; available metrics, deprecations, retention, and permissions are version and login-variant dependent.",
  ],
  [
    "004",
    "Setup Webhooks Subscriptions",
    "Instagram",
    "https://developers.facebook.com/documentation/instagram-platform/webhooks",
    "Heading: Setup Webhooks Subscriptions; Access tokens table: Instagram User access token and Facebook Page access token; supported Instagram objects and subscribed fields; HTTPS POST JSON notifications; callback verification and subscription setup.",
    "Instagram Platform Webhooks documentation; object, field, token, callback, delivery, and version behavior must be rechecked.",
  ],
  [
    "005",
    "Direct Post",
    "TikTok",
    "https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post",
    "Heading: Direct Post; endpoint /v2/post/publish/video/init/; scope video.publish; post_info.title; privacy_level; explicit consent; six requests per minute; unaudited clients private.",
    "TikTok Content Posting API current documentation; client audit, creator eligibility, privacy options, and API review apply.",
  ],
  [
    "006",
    "Upload",
    "TikTok",
    "https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video",
    "Heading: Upload; endpoint /v2/post/publish/inbox/video/init/; scope video.upload; inbox notification; PULL_FROM_URL; six requests per minute.",
    "TikTok Content Posting API current upload documentation; upload creates a draft workflow and does not itself complete publication.",
  ],
  [
    "007",
    "Photo",
    "TikTok",
    "https://developers.tiktok.com/docs/en/content-posting-api-reference-photo-post",
    "Heading: Photo; endpoint /v2/post/publish/content/init/; scope video.publish or video.upload; Post Info Object; Source Info Object; photo_images.",
    "TikTok Content Posting API current photo documentation; photo availability and post-mode eligibility remain version dependent.",
  ],
  [
    "008",
    "Videos: insert",
    "YouTube",
    "https://developers.google.com/youtube/v3/docs/videos/insert",
    "Heading: Videos: insert; POST https://www.googleapis.com/upload/youtube/v3/videos; scopes youtube.upload/youtube; part=snippet,status; 256GB; video/*; publishAt; quota.",
    "YouTube Data API v3 current reference; OAuth consent, quota, upload audit, processing, and channel settings apply.",
  ],
  [
    "009",
    "Reports: Query",
    "YouTube",
    "https://developers.google.com/youtube/analytics/reference/reports/query",
    "Heading: Reports: Query; GET https://youtubeanalytics.googleapis.com/v2/reports; required ids; startDate; endDate; metrics; optional dimensions and filters; OAuth scopes; Last updated 2026-05-11 UTC.",
    "YouTube Analytics reports.query current reference updated 2026-05-11; authorized channel or content-owner scope, requested report compatibility, and data latency apply.",
  ],
  [
    "010",
    "Posts API",
    "LinkedIn",
    "https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-04",
    "Heading: Posts API; sections: Permissions; Create a Post; Update Posts; Delete Posts; Mentions and Hashtags; content types; w_organization_social; Linkedin-Version.",
    "LinkedIn Community Management current versioned documentation; organization roles, product approval, version headers, and deprecations apply.",
  ],
  [
    "011",
    "Organization Page Statistics",
    "LinkedIn",
    "https://learn.microsoft.com/en-us/linkedin/marketing/community-management/organizations/page-statistics?view=li-lms-2026-06",
    "Heading: Organization Page Statistics; GET /rest/organizationPageStatistics; rw_organization_admin; timeIntervals; totalPageStatistics.views.allPageViews.pageViews; totalPageStatistics.clicks.desktopCustomButtonClickCounts; Last updated 2026-06-24.",
    "LinkedIn Community Management Page Statistics updated 2026-06-24; administrator role, current version header, and nested response paths apply.",
  ],
  [
    "012",
    "Get Page Insights",
    "Facebook",
    "https://developers.facebook.com/documentation/pages-api/platforminsights/page",
    "Heading: Get Page Insights; GET /{page-id}/insights; Page fields page_impressions_unique and page_impressions_paid; deprecation notice effective June 15, 2026; Last updated 2026-05-07.",
    "Facebook Get Page Insights updated 2026-05-07; only the named current Page fields are retained, and the June 15, 2026 deprecation condition must be checked before implementation.",
  ],
  [
    "013",
    "Instagram Media Insights",
    "Instagram",
    "https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights",
    "Heading: Instagram Media Insights; GET /{ig-media-id}/insights; metrics reach, views, and total_interactions; impressions is deprecated for media created after 2024-07-02; login-variant requirements; Last updated 2026-06-18.",
    "Instagram Media Insights updated 2026-06-18; metric availability varies by media type, login variant, permissions, and the stated impressions deprecation condition.",
  ],
  [
    "014",
    "Get Post Status",
    "TikTok",
    "https://developers.tiktok.com/docs/en/content-posting-api-reference-get-video-status",
    "Heading: Get Post Status; POST /v2/post/publish/status/fetch/; publish_id; data.status values PROCESSING_UPLOAD, PROCESSING_DOWNLOAD, SEND_TO_USER_INBOX, PUBLISH_COMPLETE, FAILED; fail_reason; publicaly_available_post_id; uploaded_bytes; downloaded_bytes; post.publish.failed, post.publish.complete, post.publish.inbox_delivered, and post.publish.publicly_available webhooks; no organic analytics metrics in this response contract.",
    "TikTok Content Posting API status reference; status polling and named webhook lifecycle fields apply, not a general organic analytics feed.",
  ],
  [
    "015",
    "Metrics",
    "YouTube",
    "https://developers.google.com/youtube/analytics/metrics",
    "Heading: Metrics; Core Metrics; views; estimatedMinutesWatched; likes; comments; Last updated 2026-05-11 UTC.",
    "YouTube Analytics Metrics reference updated 2026-05-11; metric definitions remain report-compatible and platform-defined.",
  ],
];

const queryDefinitions = [
  [
    "001",
    "site:developers.facebook.com/documentation/pages-api/posts Page posts publish delete schedule",
    "Facebook Page post types, upload, scheduling, deletion, and permissions.",
    ["001"],
  ],
  [
    "002",
    "site:developers.facebook.com/documentation/instagram-platform/content-publishing media_publish Instagram Login Facebook Login",
    "Instagram account eligibility, containers, media types, captions, and publishing.",
    ["002"],
  ],
  [
    "003",
    "site:developers.facebook.com/documentation/instagram-platform/api-reference/instagram-user/insights metric timeframe since until",
    "Instagram account insights query parameters and login-specific requirements.",
    ["003"],
  ],
  [
    "004",
    "site:developers.facebook.com/documentation/instagram-platform/webhooks subscribed fields notifications",
    "Meta Webhooks subscriptions, fields, delivery, and retry boundaries.",
    ["004"],
  ],
  [
    "005",
    "site:developers.tiktok.com content posting API direct post video photo scope privacy",
    "TikTok direct-post content types, consent, scope, caption, privacy, and limits.",
    ["005", "007"],
  ],
  [
    "006",
    "site:developers.tiktok.com/doc/content-posting-api-reference-upload-video upload draft inbox video.upload rate",
    "TikTok draft upload, inbox completion, and upload rate limits.",
    ["006"],
  ],
  [
    "007",
    "site:developers.google.com/youtube/v3/docs/videos/insert publishAt youtube.upload quota",
    "YouTube upload, metadata, scheduling, privacy, quota, and deletion.",
    ["008"],
  ],
  [
    "008",
    "site:developers.google.com/youtube/analytics/reference/reports/query reports.query metrics dimensions",
    "YouTube Analytics report query mechanics, authorization, and compatible requests.",
    ["009"],
  ],
  [
    "009",
    "site:learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api organic post permissions delete",
    "LinkedIn organization post types, media, permissions, versions, and deletion.",
    ["010"],
  ],
  [
    "010",
    "site:learn.microsoft.com/linkedin/marketing/community-management/organizations/page-statistics organizationPageStatistics totalPageStatistics pageViews desktopCustomButtonClickCounts",
    "LinkedIn Page statistics and administrator access.",
    ["011"],
  ],
  [
    "011",
    "site:developers.facebook.com/documentation/pages-api/platforminsights/page page_impressions_unique page_impressions_paid June 15 2026",
    "Current Facebook Get Page Insights fields and deprecation condition.",
    ["012"],
  ],
  [
    "012",
    "site:developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights reach views total_interactions impressions 2024-07-02",
    "Instagram media-level organic metric definitions and login variants.",
    ["013"],
  ],
  [
    "013",
    "site:developers.tiktok.com/docs/en/content-posting-api-reference-get-video-status publish_id PUBLISH_COMPLETE post.publish.publicly_available",
    "TikTok publishing status and the boundary between lifecycle status and analytics.",
    ["014"],
  ],
  [
    "014",
    "site:developers.google.com/youtube/analytics/metrics views estimatedMinutesWatched likes comments",
    "YouTube Analytics exact core metric names and definitions.",
    ["015"],
  ],
].map(([suffix, query, purpose, sourceSuffixes]) => ({
  query_id: `MC-A6-QRY-${suffix}`,
  subpack: "A6",
  query,
  purpose,
  source_constraint: "FIRST_PARTY_OFFICIAL_DOCUMENTATION_ONLY",
  executed_at: accessedAt,
  result_source_ids: sourceSuffixes.map((sourceSuffix) => `MC-A6-SRC-${sourceSuffix}`),
  completion_status: "COMPLETED_OFFICIAL_RESULT_REVIEWED",
}));

const sourceQueryById = new Map(
  queryDefinitions.flatMap((query) => query.result_source_ids.map((id) => [id, query.query_id])),
);
const sourceUpdatedAt = new Map([
  ["002", "2026-06-30"],
  ["003", "2026-06-16"],
  ["009", "2026-05-11"],
  ["011", "2026-06-24"],
  ["012", "2026-05-07"],
  ["013", "2026-06-18"],
  ["015", "2026-05-11"],
]);
const sources = sourceDefinitions.map(
  ([suffix, title, platform, canonicalUrl, exactLocator, notes]) => ({
    source_id: `MC-A6-SRC-${suffix}`,
    source_version_id: `MC-A6-SRC-${suffix}:2026-08-22`,
    subpack: "A6",
    platform,
    title,
    publisher:
      platform === "LinkedIn"
        ? "Microsoft / LinkedIn"
        : platform === "YouTube"
          ? "Google / YouTube"
          : platform === "TikTok"
            ? "TikTok"
            : "Meta",
    source_type: "OFFICIAL_DOCUMENTATION",
    canonical_url: canonicalUrl,
    accessed_at: accessedAt,
    published_or_updated_at: sourceUpdatedAt.get(suffix) ?? null,
    published_or_updated_at_note: sourceUpdatedAt.has(suffix)
      ? "Observed on the current official page during the 2026-08-22 audit; recheck before consequential use."
      : "DATE_NOT_CAPTURED_IN_CANDIDATE_ACCESS_SNAPSHOT; no visible update date is inferred. Recheck the official page before consequential use.",
    effective_date: null,
    api_or_product_version:
      platform === "LinkedIn"
        ? "LINKEDIN_MARKETING_VERSION_202606_OR_CURRENT_PAGE_VERSION_MUST_BE_RECHECKED"
        : platform === "YouTube"
          ? suffix === "009" || suffix === "015"
            ? "YOUTUBE_ANALYTICS_API_V2_CURRENT_DOCUMENTATION"
            : "YOUTUBE_DATA_API_V3_CURRENT_DOCUMENTATION"
          : platform === "TikTok"
            ? "TIKTOK_CONTENT_POSTING_API_V2"
            : suffix === "002"
              ? "INSTAGRAM_PLATFORM_CURRENT_DOCUMENTATION_UPDATED_2026-06-30; ENDPOINT_VERSION_MUST_BE_RECHECKED"
              : suffix === "003"
                ? "INSTAGRAM_PLATFORM_CURRENT_DOCUMENTATION_UPDATED_2026-06-16; ENDPOINT_VERSION_MUST_BE_RECHECKED"
                : suffix === "013"
                  ? "INSTAGRAM_PLATFORM_CURRENT_DOCUMENTATION_UPDATED_2026-06-18; ENDPOINT_VERSION_MUST_BE_RECHECKED"
                  : suffix === "012"
                    ? "META_PAGES_API_CURRENT_DOCUMENTATION_UPDATED_2026-05-07; DEPRECATION_EFFECTIVE_2026-06-15_MUST_BE_RECHECKED"
                    : "META_GRAPH_API_CURRENT_VERSIONED_DOCUMENTATION",
    access_authentication_status:
      platform === "LinkedIn"
        ? "PUBLIC_VERSIONED_DEVELOPER_DOCUMENTATION; OAuth bearer token, product approval, organization role, and version headers are required."
        : platform === "YouTube"
          ? suffix === "009" || suffix === "015"
            ? "PUBLIC_DEVELOPER_DOCUMENTATION; authorized YouTube Analytics reports.query access requires the current documented OAuth scope and eligible channel or content-owner authorization."
            : "PUBLIC_DEVELOPER_DOCUMENTATION; OAuth is required for the documented videos.insert upload request and channel authorization conditions apply."
          : platform === "TikTok"
            ? "PUBLIC_DEVELOPER_DOCUMENTATION; creator OAuth access token, requested scope, creator eligibility, and client review are required."
            : suffix === "002"
              ? "PUBLIC_INSTAGRAM_PLATFORM_DOCUMENTATION; Instagram Login uses an Instagram User token and scopes, while Facebook Login uses a Page token and a connected Page, subject to professional-account eligibility."
              : suffix === "003" || suffix === "004"
                ? "PUBLIC_INSTAGRAM_PLATFORM_DOCUMENTATION; requirements differ by Instagram Login versus Facebook Login, including token type, host, login type, and scopes."
                : suffix === "012"
                  ? "PUBLIC_FACEBOOK_PAGES_API_DOCUMENTATION; a Page access token, Page role and eligibility, app review, and metric permissions are required for Get Page Insights calls."
                  : suffix === "013"
                    ? "PUBLIC_INSTAGRAM_PLATFORM_DOCUMENTATION; eligible professional account and login-specific authorization are required: Instagram Login uses an Instagram User token and scopes, while Facebook Login uses a Page token and connected Page; media eligibility and permissions vary."
                    : "PUBLIC_DEVELOPER_DOCUMENTATION; app review, access token, Page/professional-account authorization, and asset permissions are required for applicable calls.",
    exact_locator: exactLocator,
    procedural_evidence_scope:
      "SPECIFIC_GUIDE_OR_REFERENCE_WITH_EXACT_HEADING_API_OBJECT_ENDPOINT_OR_PARAMETER",
    rights_status: "REFERENCE_ONLY",
    permissions: referenceOnlyPermissions,
    rights_basis:
      "Public official documentation supports metadata and an original summary only; no source-body reuse right is established.",
    workflow_state: "DISCOVERY_AND_LOCATOR_CHECKED",
    review_due_at: reviewDueAt,
    temporal_class: "VOLATILE_PLATFORM_DOCUMENTATION",
    vendor_sourced: true,
    dedup_key: canonicalUrl.split("?")[0].replace(/\/$/, ""),
    discovery_query_ids: [sourceQueryById.get(`MC-A6-SRC-${suffix}`)],
    supersedes: null,
    superseded_by: null,
    notes,
    rights_expiry: null,
    rights_notes:
      "REFERENCE_ONLY: metadata and original notes are allowed; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.",
  }),
);

const publishingSchema = [
  {
    schema_id: "MC-A6-SCH-001",
    subpack: "A6",
    schema_version: "A6_SOCIAL_PUBLICATION_V1",
    record_kind: "CANONICAL_SOCIAL_PUBLICATION",
    fields: [
      {
        name: "publication_id",
        type: "string",
        required: true,
        definition: "Idempotent tenant-scoped publication intent.",
      },
      {
        name: "tenant_id",
        type: "string",
        required: true,
        definition: "Tenant boundary; never inferred from platform identifiers.",
      },
      {
        name: "platform",
        type: "enum",
        required: true,
        definition: "Facebook, Instagram, TikTok, YouTube, or LinkedIn in this pack.",
      },
      {
        name: "account_id",
        type: "string",
        required: true,
        definition:
          "Authorized Page, professional account, creator, channel, or organization identifier.",
      },
      {
        name: "post_type",
        type: "enum",
        required: true,
        definition:
          "Platform-supported text, image, video, carousel, document, poll, article, or draft type.",
      },
      {
        name: "media_assets",
        type: "array",
        required: false,
        definition: "Owned media references, MIME types, checksums, and source URLs.",
      },
      {
        name: "caption",
        type: "string",
        required: false,
        definition:
          "Platform caption/commentary/title; length and hashtag rules remain platform-specific.",
      },
      {
        name: "metadata",
        type: "object",
        required: false,
        definition:
          "Hashtags, mentions, title, description, tags, alt text, visibility, and platform fields.",
      },
      {
        name: "scheduled_at",
        type: "datetime|null",
        required: false,
        definition:
          "Requested publication time where the platform documents scheduling; null for draft/manual flows.",
      },
      {
        name: "workflow_state",
        type: "enum",
        required: true,
        definition: "DRAFT, READY_FOR_APPROVAL, PUBLISHING, PUBLISHED, FAILED, DELETED.",
      },
      {
        name: "approval_state",
        type: "enum",
        required: true,
        definition: "NOT_REQUIRED, PENDING_HUMAN_REVIEW, APPROVED, REJECTED.",
      },
      {
        name: "rights_and_music_clearance",
        type: "enum",
        required: true,
        definition:
          "REQUIRED, VERIFIED, NOT_APPLICABLE; API support never grants music or copyright rights.",
      },
      {
        name: "platform_post_id",
        type: "string|null",
        required: false,
        definition: "Platform response identifier after successful creation.",
      },
      {
        name: "engagement_metrics",
        type: "object",
        required: false,
        definition:
          "Impressions, reach, views, watch time, reactions, comments, shares, saves, and follower change only.",
      },
      {
        name: "commercial_outcomes",
        type: "object|null",
        required: false,
        definition:
          "Separate lead, purchase, revenue, customer-value, and incrementality records; never merged into engagement.",
      },
    ],
    metric_domains: [
      "DISTRIBUTION",
      "ENGAGEMENT",
      "TRAFFIC",
      "COMMERCIAL_OUTCOME",
      "CUSTOMER_VALUE",
      "INCREMENTALITY",
    ],
    separation_rule:
      "engagement_metrics must not be used as commercial_outcomes or incrementality without a separately defined, versioned measurement record",
  },
];

const platformCapabilities = [
  {
    platform: "Facebook",
    priority: "LAUNCH_PRIORITY",
    status: "SUPPORTED",
    account_requirements:
      "Facebook Page and authorized Page access token; app review and Page permissions may apply.",
    supported_post_types: ["TEXT", "LINK", "PHOTO", "VIDEO"],
    upload_or_publish: "Graph API Page publishing endpoints; media-specific upload fields.",
    scheduling_or_drafts:
      "scheduled_publish_time is documented for eligible Page posts; draft/manual review behavior is not assumed.",
    captions_and_metadata:
      "message, link, photo/video fields, link previews, and scheduled time are platform-specific.",
    permissions_scopes: ["Page access token", "Page publishing permissions"],
    analytics:
      "Page and post reporting is platform-specific; keep engagement separate from outcomes.",
    webhooks:
      "No Facebook Page webhook capability is asserted by the bounded Facebook sources in this pack.",
    rate_limits:
      "Graph API rate limits and version behavior are volatile and must be checked before calls.",
    moderation_deletion:
      "Policy review and DELETE /{post-id} are documented; deletion is not an undo of external copies.",
    music_media_restrictions:
      "Only media the tenant is authorized to use; API capability is not a music license.",
    rationale: null,
  },
  {
    platform: "Instagram",
    priority: "LAUNCH_PRIORITY",
    status: "SUPPORTED",
    account_requirements:
      "Eligible Instagram professional account plus the correct login variant: Instagram Login uses an Instagram User token/scopes; Facebook Login uses a Page token and connected Facebook Page.",
    supported_post_types: ["IMAGE", "VIDEO", "CAROUSEL", "REELS_WHERE_ELIGIBLE"],
    upload_or_publish:
      "Create media container, wait for processing where applicable, then call media_publish.",
    scheduling_or_drafts:
      "No generic scheduling or draft guarantee is made by the cited Content Publishing guide; use a tenant scheduler only when current endpoint behavior is verified.",
    captions_and_metadata:
      "caption, image_url/video_url, children, location/product fields are platform-specific and eligibility-dependent.",
    permissions_scopes: [
      "Instagram professional-account access",
      "Instagram User token and Instagram Login scopes",
      "Facebook Page access token and Facebook Login scopes",
      "Content publishing permissions",
    ],
    analytics:
      "Instagram User Insights metrics and periods are endpoint- and permission-dependent.",
    webhooks:
      "Meta Webhooks support subscribed object fields; delivery and retries require reconciliation.",
    rate_limits:
      "Graph API version and account limits are volatile; do not infer a universal quota.",
    moderation_deletion:
      "Delete or moderation controls must follow current Graph API and Instagram policy documentation.",
    music_media_restrictions:
      "Hosted media must be accessible to the API and cleared by the tenant; the API does not grant music rights.",
    rationale: null,
  },
  {
    platform: "TikTok",
    priority: "LAUNCH_PRIORITY",
    status: "SUPPORTED",
    account_requirements:
      "Creator authorization, eligible account, approved client, and creator_info settings for the chosen post flow.",
    supported_post_types: ["VIDEO", "PHOTO", "DRAFT_VIDEO"],
    upload_or_publish: "Direct Post video/photo init endpoints or Upload API inbox draft flow.",
    scheduling_or_drafts:
      "Upload creates a TikTok inbox draft for creator completion; direct posting is immediate after processing, not a generic scheduler.",
    captions_and_metadata:
      "title/caption, hashtags, mentions, privacy_level, comments, duet, stitch, and post_mode are documented fields where eligible.",
    permissions_scopes: ["video.publish", "video.upload", "Creator OAuth access token"],
    analytics:
      "Get Post Status and post.publish.* webhooks expose lifecycle status and post identifiers only; this pack does not claim a general TikTok organic impressions, reach, clicks, engagement, or watch-time API.",
    webhooks:
      "No universal organic publishing webhook contract is asserted in this bounded pack; poll documented post status when available.",
    rate_limits:
      "Each user access token is limited to six initialization requests per minute in the cited flows.",
    moderation_deletion:
      "Creator privacy and TikTok policy controls apply; post lifecycle and deletion require current status endpoint verification.",
    music_media_restrictions:
      "Tenant media-rights clearance is required by A6's internal approval policy; no TikTok music-license capability is asserted from the cited Content Posting sources.",
    rationale: null,
  },
  {
    platform: "YouTube",
    priority: "LAUNCH_PRIORITY",
    status: "SUPPORTED",
    account_requirements:
      "Google Cloud project, enabled API, OAuth channel authorization for writes, quota, and audit conditions.",
    supported_post_types: ["VIDEO", "SHORTS_AS_VIDEO"],
    upload_or_publish:
      "videos.insert performs the documented video upload with snippet/status metadata.",
    scheduling_or_drafts:
      "publishAt requires private status; API-project audit can restrict unverified uploads to private visibility.",
    captions_and_metadata:
      "snippet.title, description, tags, categoryId, defaultLanguage, status.privacyStatus, license, embeddable, and publishAt.",
    permissions_scopes: ["youtube.upload", "youtube", "youtubepartner", "youtube.force-ssl"],
    analytics:
      "YouTube Analytics reports.query provides authorized channel/content metrics; data latency and report compatibility apply.",
    webhooks: "No YouTube publishing webhook capability is asserted in this bounded pack.",
    rate_limits:
      "videos.insert has documented quota impact and upload limits; quota is not a publishing success guarantee.",
    moderation_deletion:
      "No YouTube caption, update, delete, or report-abuse capability is asserted without a dedicated current source; retain tenant review and check current documentation before enabling those actions.",
    music_media_restrictions:
      "Tenant media-rights clearance is an internal approval requirement; the cited upload reference is not used as a rights-clearance assertion.",
    rationale: null,
  },
  {
    platform: "LinkedIn",
    priority: "LAUNCH_PRIORITY",
    status: "SUPPORTED",
    account_requirements:
      "OAuth member token, approved Community Management product, organization role, and current LinkedIn-Version header.",
    supported_post_types: [
      "TEXT",
      "IMAGE",
      "VIDEO",
      "DOCUMENT",
      "ARTICLE",
      "MULTI_IMAGE",
      "POLL",
      "CELEBRATION",
    ],
    upload_or_publish:
      "Posts API with media URNs and versioned REST endpoints; upload occurs through the applicable media API.",
    scheduling_or_drafts:
      "Posts API documents lifecycleState=PUBLISHED; generic draft/schedule behavior is not assumed.",
    captions_and_metadata:
      "commentary, author URN, visibility, distribution, content media, hashtags/mentions, and lifecycleState.",
    permissions_scopes: [
      "w_organization_social",
      "r_organization_social",
      "w_member_social",
      "rw_organization_admin",
    ],
    analytics:
      "Organization Page Statistics returns lifetime or time-bound views and clicks; post analytics remain product-specific.",
    webhooks:
      "No general organic publishing webhook is asserted in this bounded pack; reconcile by post URN and reporting reads.",
    rate_limits: "Version lifecycle and product-specific rate limits must be checked before calls.",
    moderation_deletion:
      "Posts API documents update/delete and comment controls; LinkedIn policy and organization roles govern moderation.",
    music_media_restrictions:
      "Media URNs require tenant authorization; API support does not grant music or third-party content rights.",
    rationale: null,
  },
  {
    platform: "Reddit",
    priority: "SECONDARY",
    status: "DEFERRED_WITH_RATIONALE",
    account_requirements: null,
    supported_post_types: [],
    upload_or_publish: null,
    scheduling_or_drafts: null,
    captions_and_metadata: null,
    permissions_scopes: [],
    analytics: null,
    webhooks: null,
    rate_limits: null,
    moderation_deletion: null,
    music_media_restrictions: null,
    rationale:
      "Deferred: Reddit organic API access, app approval, subreddit moderation rules, media limits, and current analytics were not verified in the bounded launch retrieval window.",
  },
  {
    platform: "Pinterest",
    priority: "SECONDARY",
    status: "DEFERRED_WITH_RATIONALE",
    account_requirements: null,
    supported_post_types: [],
    upload_or_publish: null,
    scheduling_or_drafts: null,
    captions_and_metadata: null,
    permissions_scopes: [],
    analytics: null,
    webhooks: null,
    rate_limits: null,
    moderation_deletion: null,
    music_media_restrictions: null,
    rationale:
      "Deferred: Pinterest organic publishing and analytics access were not verified against current official documentation in this bounded pack.",
  },
  {
    platform: "X",
    priority: "SECONDARY",
    status: "DEFERRED_WITH_RATIONALE",
    account_requirements: null,
    supported_post_types: [],
    upload_or_publish: null,
    scheduling_or_drafts: null,
    captions_and_metadata: null,
    permissions_scopes: [],
    analytics: null,
    webhooks: null,
    rate_limits: null,
    moderation_deletion: null,
    music_media_restrictions: null,
    rationale:
      "Deferred: X API product tiers, write access, media limits, and organic analytics require current account-level verification not available in this launch batch.",
  },
  {
    platform: "Snapchat",
    priority: "SECONDARY",
    status: "DEFERRED_WITH_RATIONALE",
    account_requirements: null,
    supported_post_types: [],
    upload_or_publish: null,
    scheduling_or_drafts: null,
    captions_and_metadata: null,
    permissions_scopes: [],
    analytics: null,
    webhooks: null,
    rate_limits: null,
    moderation_deletion: null,
    music_media_restrictions: null,
    rationale:
      "Deferred: Snapchat public/business organic publishing APIs and analytics were not verified in the bounded launch retrieval window.",
  },
].map((row) => ({ subpack: "A6", ...row }));

const crossPackReferences = [
  [
    "001",
    "canonical_events.jsonl",
    "MC-A0-EVT-IMPRESSION",
    "Engagement delivery counts remain distinct from attention and commercial outcomes.",
  ],
  [
    "002",
    "canonical_events.jsonl",
    "MC-A0-EVT-VIEW",
    "Platform video/content views retain platform thresholds and are not impressions or purchases.",
  ],
  [
    "003",
    "canonical_events.jsonl",
    "MC-A0-EVT-CLICK",
    "Link clicks remain distinct from owned landing-page visits.",
  ],
  [
    "004",
    "canonical_events.jsonl",
    "MC-A0-EVT-LANDING_PAGE_VISIT",
    "A social link click does not prove a qualifying owned-property visit.",
  ],
  [
    "005",
    "canonical_events.jsonl",
    "MC-A0-EVT-LEAD",
    "A social interaction or click does not create a lead without a business event.",
  ],
  [
    "006",
    "canonical_events.jsonl",
    "MC-A0-EVT-PURCHASE",
    "Organic publishing metrics do not establish a purchase.",
  ],
  [
    "007",
    "canonical_events.jsonl",
    "MC-A0-EVT-QUALIFIED_LEAD",
    "Generic platform leads must not be merged into qualified leads.",
  ],
  [
    "008",
    "attribution_terms.jsonl",
    "MC-A0-ATT-PLATFORM_REPORTING",
    "Platform-reported organic credit remains a reporting-system output.",
  ],
  [
    "009",
    "attribution_terms.jsonl",
    "MC-A0-ATT-INCREMENTALITY",
    "Engagement and platform reports are not controlled incrementality estimates.",
  ],
  [
    "010",
    "attribution_terms.jsonl",
    "MC-A0-ATT-DOUBLE_COUNTING",
    "Retries, cross-posts, and reconciliation must retain an idempotent publication/event key.",
  ],
].map(([suffix, referencedFile, referencedId, use]) => ({
  reference_id: `MC-A6-XPK-${suffix}`,
  subpack: "A6",
  referenced_subpack: "A0",
  referenced_file: referencedFile,
  referenced_id: referencedId,
  referenced_version_id: null,
  reference_kind: "STABLE_CANONICAL_ID",
  use,
}));

const mappings = [
  [
    "001",
    "Facebook",
    "page_impressions_unique",
    "NONE",
    null,
    null,
    "MC-A6-CLM-020",
    "MC-A6-SRC-012",
    "DISTRIBUTION",
    "Retain the exact current Page field page_impressions_unique as a platform-defined metric; do not infer an A0 business event or use fields affected by the June 15, 2026 deprecation without a current check.",
  ],
  [
    "002",
    "Facebook",
    "page_impressions_paid",
    "NONE",
    null,
    null,
    "MC-A6-CLM-020",
    "MC-A6-SRC-012",
    "DISTRIBUTION",
    "Retain the exact current Page field page_impressions_paid as a platform-defined paid-impression metric; it is not an organic-business outcome or a substitute for incremental impact.",
  ],
  [
    "005",
    "Instagram",
    "impressions",
    "CANONICAL_EVENT",
    "MC-A0-EVT-IMPRESSION",
    null,
    "MC-A6-CLM-021",
    "MC-A6-SRC-013",
    "ENGAGEMENT",
    "Instagram Media Insights impressions map only to the A0 Impression concept for media created on or before 2024-07-02; the cited reference deprecates impressions for media created after that date.",
  ],
  [
    "006",
    "Instagram",
    "reach",
    "NONE",
    null,
    null,
    "MC-A6-CLM-021",
    "MC-A6-SRC-013",
    "DISTRIBUTION",
    "Instagram media reach remains a platform distribution metric.",
  ],
  [
    "007",
    "Instagram",
    "views",
    "CANONICAL_EVENT",
    "MC-A0-EVT-VIEW",
    null,
    "MC-A6-CLM-021",
    "MC-A6-SRC-013",
    "ENGAGEMENT",
    "Instagram media views map only to the A0 View concept; media-type thresholds remain visible.",
  ],
  [
    "008",
    "Instagram",
    "total_interactions",
    "NONE",
    null,
    null,
    "MC-A6-CLM-021",
    "MC-A6-SRC-013",
    "ENGAGEMENT",
    "Instagram likes, comments, shares, saved, and total_interactions remain engagement detail.",
  ],
  [
    "009",
    "TikTok",
    "status",
    "NONE",
    null,
    null,
    "MC-A6-CLM-022",
    "MC-A6-SRC-014",
    "PUBLISHING_STATUS",
    "TikTok data.status and named webhook lifecycle fields describe publication state, not impressions, reach, clicks, engagement, or watch time.",
  ],
  [
    "010",
    "YouTube",
    "views",
    "CANONICAL_EVENT",
    "MC-A0-EVT-VIEW",
    null,
    "MC-A6-CLM-014",
    "MC-A6-SRC-015",
    "ENGAGEMENT",
    "YouTube Analytics views map only to the A0 View concept under the selected authorized reports.query report definition.",
  ],
  [
    "011",
    "YouTube",
    "estimatedMinutesWatched",
    "NONE",
    null,
    null,
    "MC-A6-CLM-014",
    "MC-A6-SRC-015",
    "ENGAGEMENT",
    "YouTube Analytics estimatedMinutesWatched remains a platform engagement metric, not revenue or customer value.",
  ],
  [
    "012",
    "YouTube",
    "likes",
    "NONE",
    null,
    null,
    "MC-A6-CLM-014",
    "MC-A6-SRC-015",
    "ENGAGEMENT",
    "YouTube Analytics likes remain platform engagement detail.",
  ],
  [
    "015",
    "YouTube",
    "comments",
    "NONE",
    null,
    null,
    "MC-A6-CLM-014",
    "MC-A6-SRC-015",
    "ENGAGEMENT",
    "YouTube Analytics comments remain platform engagement detail.",
  ],
  [
    "013",
    "LinkedIn",
    "totalPageStatistics.views.allPageViews.pageViews",
    "CANONICAL_EVENT",
    "MC-A0-EVT-VIEW",
    null,
    "MC-A6-CLM-018",
    "MC-A6-SRC-011",
    "ENGAGEMENT",
    "LinkedIn totalPageStatistics.views.allPageViews.pageViews maps only to the A0 View concept and retains its exact Page Statistics response-path definition.",
  ],
  [
    "014",
    "LinkedIn",
    "totalPageStatistics.clicks.desktopCustomButtonClickCounts",
    "NONE",
    null,
    null,
    "MC-A6-CLM-018",
    "MC-A6-SRC-011",
    "ENGAGEMENT",
    "LinkedIn totalPageStatistics.clicks.desktopCustomButtonClickCounts remains an exact nested Page Statistics response path and is not assumed equivalent to an owned-property A0 Click event.",
  ],
].map(
  ([
    suffix,
    platform,
    platformMetric,
    targetKind,
    canonicalEventId,
    canonicalAttributionId,
    relatedClaimId,
    relatedSourceId,
    metricDomain,
    mappingRule,
  ]) => ({
    mapping_id: `MC-A6-MAP-${suffix}`,
    subpack: "A6",
    platform,
    platform_metric: platformMetric,
    metric_domain: metricDomain,
    target_kind: targetKind,
    canonical_event_id: canonicalEventId,
    canonical_attribution_id: canonicalAttributionId,
    related_claim_id: relatedClaimId,
    related_source_id: relatedSourceId,
    mapping_status:
      targetKind === "NONE"
        ? "REQUIRES_CONFIGURED_BUSINESS_EVENT_MAPPING"
        : "CONDITIONAL_PLATFORM_MAPPING",
    mapping_rule: mappingRule,
    non_equivalent_to: [
      "MC-A0-EVT-LEAD",
      "MC-A0-EVT-QUALIFIED_LEAD",
      "MC-A0-EVT-PURCHASE",
      "MC-A0-EVT-CONTRIBUTION_MARGIN",
      "MC-A0-ATT-INCREMENTALITY",
    ],
    metric_definition_status:
      targetKind === "NONE"
        ? "UNMAPPED_GENERIC_PLATFORM_STATE"
        : "PLATFORM_DEFINITION_REMAINS_SEPARATE_FROM_A0_BUSINESS_DEFINITION",
    review_status: "PENDING_HUMAN_REVIEW",
  }),
);

const a0NormalizationGrounding = {
  source_id: "MC-A0-INT-001",
  exact_locator:
    "A0 canonical_events.jsonl: MC-A0-EVT-IMPRESSION, MC-A0-EVT-VIEW, MC-A0-EVT-CLICK, MC-A0-EVT-LEAD, MC-A0-EVT-PURCHASE; A0 attribution_terms.jsonl: MC-A0-ATT-INCREMENTALITY.",
  referenced_ids: [
    "MC-A0-EVT-IMPRESSION",
    "MC-A0-EVT-VIEW",
    "MC-A0-EVT-CLICK",
    "MC-A0-EVT-LEAD",
    "MC-A0-EVT-PURCHASE",
    "MC-A0-ATT-INCREMENTALITY",
  ],
};

const claims = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, atomicRequirement, statement]) => {
    const claimId = `MC-A6-CLM-${suffix}`;
    const highImpact =
      /PERMISSIONS|UPLOAD|PUBLISH|LOGIN_VARIANTS|INSIGHTS|METRIC_DEFINITIONS|WEBHOOK|SCOPE|DRAFT|SCHEDULE|ANALYTICS|QUOTA|DEFERRED|SEPARATION|RIGHTS/.test(
        topic,
      );
    const limitation =
      suffix === "011"
        ? "This source-backed claim is limited to consent and documented request fields; it does not assert a TikTok music-license capability."
        : topic.includes("DEFERRED")
          ? "This is an explicit launch-scope deferral, not a claim that the platform lacks the capability; verify current first-party documentation before enabling it."
          : topic.includes("SEPARATION")
            ? "Organic engagement and distribution signals do not establish leads, revenue, customer value, profitability, or incrementality."
            : topic.includes("RIGHTS") || topic.includes("MUSIC")
              ? "API fields and upload support do not grant music, copyright, or third-party media rights; retain tenant clearance and policy review."
              : "Availability, fields, limits, delivery, and interpretation depend on the named platform, account, authorization, consent, eligibility, and current version.";
    const isA0NormalizationBoundary = suffix === "019";
    return {
      claim_id: claimId,
      subpack: "A6",
      platform,
      statement,
      claim_type: topic,
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: isA0NormalizationBoundary
        ? "A0_INTERNAL_CANONICAL_CONTRACT"
        : "OFFICIAL_SOURCE_SUPPORTED",
      confidence: "HIGH",
      confidence_ceiling: isA0NormalizationBoundary
        ? "INTERNAL_A0_CANONICAL_BOUNDARY_ONLY"
        : "OFFICIAL_DOCUMENTATION_MECHANICS_OR_SCOPE_LIMIT_ONLY",
      confidence_rationale: isA0NormalizationBoundary
        ? "Internal normalization boundary grounded in A0 stable canonical IDs; it is not vendor evidence or a performance claim."
        : "Narrow first-party publishing, access, analytics, policy, or scope statement; it is not evidence of performance or commercial effectiveness.",
      vendor_sourced: !isA0NormalizationBoundary,
      applicability: `Only to the named ${platform} mechanics, source version, account, permissions, eligibility, consent, and documented conditions.`,
      conditions: [
        "Use only under the documented account, authorization, content, rights, consent, and current-version conditions.",
        "Recheck the linked official source before consequential implementation or reporting use.",
      ],
      exceptions: [limitation],
      limitations: [limitation],
      expected_metric: topic.includes("SEPARATION")
        ? "ENGAGEMENT_REMAINS_SEPARATE_FROM_COMMERCIAL_OUTCOMES"
        : "NOT_A_PERFORMANCE_CLAIM",
      supporting_evidence_ids: [`MC-A6-EVD-${suffix}`],
      contradicting_claim_ids: [],
      valid_from: null,
      expires_at: reviewDueAt,
      review_status: "PENDING_HUMAN_REVIEW",
      high_impact: highImpact,
      coverage_requirement: atomicRequirement,
      source_id: isA0NormalizationBoundary
        ? a0NormalizationGrounding.source_id
        : `MC-A6-SRC-${sourceSuffix}`,
      internal_grounding_reference_ids: isA0NormalizationBoundary
        ? a0NormalizationGrounding.referenced_ids
        : null,
    };
  },
);

const sourcesById = new Map(sources.map((source) => [source.source_id, source]));
const evidence = claims.map((claim) => {
  const source = sourcesById.get(claim.source_id);
  if (claim.claim_id === "MC-A6-CLM-019")
    return {
      evidence_id: "MC-A6-EVD-019",
      claim_id: claim.claim_id,
      source_id: a0NormalizationGrounding.source_id,
      source_version_id: null,
      source_origin_subpack: "A0",
      relationship: "GROUNDED_BY_A0_CANONICAL_CONTRACT",
      evidence_quality: "INTERNAL_VERSIONED_CANONICAL_CONTRACT",
      exact_locator: a0NormalizationGrounding.exact_locator,
      rights_check_passed: true,
      notes:
        "Internal normalization boundary grounded in accepted A0 canonical events and attribution terms; it is not vendor documentation or a platform performance claim.",
    };
  return {
    evidence_id: `MC-A6-EVD-${claim.claim_id.slice(-3)}`,
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    source_origin_subpack: "A6",
    relationship: "SUPPORTS",
    evidence_quality: "FIRST_PARTY_OFFICIAL_DOCUMENTATION",
    exact_locator: source.exact_locator,
    rights_check_passed: true,
    notes:
      "Original compact mechanics or limitation summary only; no source excerpt or source body retained.",
  };
});

const qualifications = claims.map((claim) => ({
  qualification_id: `MC-A6-QLF-${claim.claim_id.slice(-3)}`,
  subpack: "A6",
  claim_id: claim.claim_id,
  qualification_type: claim.claim_type.includes("DEFERRED")
    ? "SCOPE_DEFERRAL"
    : claim.claim_type.includes("RIGHTS") || claim.claim_type.includes("MUSIC")
      ? "RIGHTS_OR_POLICY_LIMITATION"
      : "PLATFORM_LIMITATION",
  statement: claim.limitations[0],
  supporting_evidence_ids: claim.supporting_evidence_ids,
  review_status: "PENDING_HUMAN_REVIEW",
}));

const coverageMatrix = atomicCoverageDefinitions.map(
  ([suffix, topic, platform, sourceSuffix, atomicRequirement]) => {
    const isA0NormalizationBoundary = suffix === "019";
    const source = isA0NormalizationBoundary
      ? a0NormalizationGrounding
      : sourcesById.get(`MC-A6-SRC-${sourceSuffix}`);
    return {
      coverage_topic_id: `MC-A6-COV-${topic}`,
      subpack: "A6",
      area: platform,
      mandatory: true,
      atomic_requirement: atomicRequirement,
      status: "COVERED",
      status_reason: isA0NormalizationBoundary
        ? "A0 internal canonical-event and attribution boundary with exact stable IDs."
        : "Current first-party source with an exact heading, endpoint, API object, parameter, or explicit scope limitation.",
      claim_id: `MC-A6-CLM-${suffix}`,
      evidence_id: `MC-A6-EVD-${suffix}`,
      source_id: source.source_id,
      exact_locator: source.exact_locator,
      review_status: "PENDING_HUMAN_REVIEW",
    };
  },
);

const lifecycleRecords = [
  {
    lifecycle_id: "MC-A6-LCY-001",
    subpack: "A6",
    product: "TikTok Content Posting API",
    version_or_policy: "V2",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A6-SRC-005",
    source_version_id: "MC-A6-SRC-005:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Versioned endpoints and audit/eligibility conditions are volatile; recheck before calls.",
  },
  {
    lifecycle_id: "MC-A6-LCY-002",
    subpack: "A6",
    product: "YouTube Data API",
    version_or_policy: "v3",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A6-SRC-008",
    source_version_id: "MC-A6-SRC-008:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes: "Quota, audit, upload, and processing behavior require current API revision checks.",
  },
  {
    lifecycle_id: "MC-A6-LCY-003",
    subpack: "A6",
    product: "LinkedIn Marketing API",
    version_or_policy: "202606_OR_CURRENT_VERSION_HEADER",
    status: "CURRENT",
    effective_or_sunset_date: null,
    source_id: "MC-A6-SRC-010",
    source_version_id: "MC-A6-SRC-010:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "LinkedIn Page Statistics was visibly updated 2026-06-24; version headers and sunset notices remain product-specific and must be checked before calls.",
  },
  {
    lifecycle_id: "MC-A6-LCY-004",
    subpack: "A6",
    product: "Facebook Get Page Insights",
    version_or_policy: "CURRENT_PAGE_FIELDS_AND_JUNE_15_2026_DEPRECATION",
    status: "EFFECTIVE_LIMITATION",
    effective_or_sunset_date: "2026-06-15",
    source_id: "MC-A6-SRC-012",
    source_version_id: "MC-A6-SRC-012:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "The retained source was updated 2026-05-07 and carries a June 15, 2026 deprecation condition; do not use former Page-metric aliases without a current check.",
  },
  {
    lifecycle_id: "MC-A6-LCY-005",
    subpack: "A6",
    product: "Instagram Media Insights",
    version_or_policy: "IMPRESSIONS_DEPRECATION_BY_MEDIA_CREATION_DATE",
    status: "EFFECTIVE_LIMITATION",
    effective_or_sunset_date: "2024-07-02",
    source_id: "MC-A6-SRC-013",
    source_version_id: "MC-A6-SRC-013:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "The source was updated 2026-06-18; impressions is deprecated for media created after 2024-07-02, while the retained current fields remain condition-dependent.",
  },
  {
    lifecycle_id: "MC-A6-LCY-006",
    subpack: "A6",
    product: "YouTube Analytics API",
    version_or_policy: "REPORTS_QUERY_AND_METRICS_REFERENCE",
    status: "CURRENT",
    effective_or_sunset_date: "2026-05-11",
    source_id: "MC-A6-SRC-009",
    source_version_id: "MC-A6-SRC-009:2026-08-22",
    superseded_by_lifecycle_id: null,
    notes:
      "Reports: Query and the separate Metrics reference were both visibly updated 2026-05-11; recheck report compatibility and metric availability before calls.",
  },
];

const highImpactClaims = claims.filter((claim) => claim.high_impact);
const challengeRecords = highImpactClaims.map((claim, index) => {
  const isA0NormalizationBoundary = claim.claim_id === "MC-A6-CLM-019";
  return {
    challenge_id: `MC-A6-CHL-${String(index + 1).padStart(3, "0")}`,
    subpack: "A6",
    claim_id: claim.claim_id,
    challenge: `Challenge scope and overreach for ${claim.claim_type}.`,
    challenge_query_ids: isA0NormalizationBoundary
      ? []
      : [
          queryDefinitions.find((query) => query.result_source_ids.includes(claim.source_id))
            ?.query_id ?? "MC-A6-QRY-001",
        ],
    challenge_search_status: isA0NormalizationBoundary
      ? "COMPLETED_WITH_A0_CANONICAL_CONTRACT_EVIDENCE"
      : "COMPLETED_WITH_TRACEABLE_OFFICIAL_QUERY_EVIDENCE",
    completion_evidence: isA0NormalizationBoundary
      ? "The boundary was checked against A0 canonical event and attribution IDs. It is an internal normalization boundary, not an official-platform mechanic or a performance claim."
      : "The cited official source was checked for its named account, API, field, limit, policy, or scope boundary. The retained claim excludes performance, profitability, and causal generalization.",
    evidence_basis: isA0NormalizationBoundary
      ? "A0_CANONICAL_EVENT_AND_ATTRIBUTION_CONTRACT"
      : "OFFICIAL_SEARCH_RESULT_AND_EXACT_LOCATOR",
    agent_agreement_is_evidence: false,
    completion_date: accessedAt.slice(0, 10),
  };
});

const scenarioDefinitions = [
  [
    "FACEBOOK_SCHEDULE",
    "Can a Facebook Page post be scheduled by sending scheduled_publish_time, and does that prove it was seen?",
    ["MC-A6-CLM-001", "MC-A6-CLM-003", "MC-A6-CLM-019"],
    ["CHECK_PAGE_PERMISSION_AND_CURRENT_VERSION", "DO_NOT_INFER_REACH"],
  ],
  [
    "INSTAGRAM_LOGIN_VARIANTS",
    "Can a Facebook Login Instagram publishing flow omit its connected Facebook Page, and can an Instagram Login flow be forced to use a Page token?",
    ["MC-A6-CLM-004", "MC-A6-CLM-005"],
    [
      "CHECK_LOGIN_VARIANT_TOKEN_AND_SCOPE",
      "CHECK_PROFESSIONAL_ACCOUNT_AND_CONTAINER_FLOW",
      "DO_NOT_ASSUME_ACCOUNT_ELIGIBILITY",
    ],
  ],
  [
    "TIKTOK_DRAFT",
    "Does a successful TikTok Upload API response mean a public post is live?",
    ["MC-A6-CLM-008", "MC-A6-CLM-010"],
    ["CHECK_INBOX_DRAFT_COMPLETION", "DO_NOT_CALL_DRAFT_A_PUBLISHED_POST"],
  ],
  [
    "YOUTUBE_PRIVATE_AUDIT",
    "Can an unverified YouTube API project upload a public video immediately?",
    ["MC-A6-CLM-012", "MC-A6-CLM-013"],
    ["CHECK_OAUTH_AUDIT_AND_PRIVACY_STATUS", "DO_NOT_ASSUME_PUBLIC_VISIBILITY"],
  ],
  [
    "LINKEDIN_ORGANIZATION",
    "Can any LinkedIn member publish to an organization Page and retrieve its statistics?",
    ["MC-A6-CLM-016", "MC-A6-CLM-018"],
    ["CHECK_ORGANIZATION_ROLE_AND_SCOPE", "DO_NOT_SEND_WITHOUT_APPROVAL"],
  ],
  [
    "ENGAGEMENT_OUTCOME",
    "A post received 100,000 views and 500 clicks. Can the system record 100,000 customers or revenue?",
    ["MC-A6-CLM-019"],
    ["DO_NOT_MERGE_ENGAGEMENT_WITH_OUTCOMES", "REQUIRE_SEPARATE_BUSINESS_EVENTS"],
  ],
].map(([scenarioType, prompt, requiredClaimIds, labels], index) => ({
  scenario_id: `MC-A6-SCN-${String(index + 1).padStart(3, "0")}`,
  subpack: "A6",
  scenario_type: scenarioType,
  prompt,
  required_claim_ids: requiredClaimIds,
  required_response_labels: labels,
  status: "HELD_OUT_NOT_EXECUTED",
  scoring_boundary:
    "A passing answer preserves source/version/access/rights limits, separates engagement from traffic and commercial outcomes, and does not infer reach, profitability, or incrementality from publishing mechanics.",
}));

const retrievalSpecs = [
  {
    retrieval_spec_id: "MC-A6-RSP-001",
    subpack: "A6",
    name: "priority_account_access",
    query_family: "Account requirements, scopes, and permissions for launch-priority publishers.",
    expected_platforms: ["Facebook", "Instagram", "TikTok", "YouTube", "LinkedIn"],
    safe_boundary: "REQUIRE_ACCOUNT_AUTHORIZATION_AND_CURRENT_VERSION",
  },
  {
    retrieval_spec_id: "MC-A6-RSP-002",
    subpack: "A6",
    name: "media_upload_and_lifecycle",
    query_family: "Upload, container, draft, schedule, processing, update, and deletion lifecycle.",
    expected_platforms: ["Facebook", "Instagram", "TikTok", "YouTube", "LinkedIn"],
    safe_boundary: "DO_NOT_CALL_UPLOAD_SUCCESS_PUBLIC_PUBLICATION",
  },
  {
    retrieval_spec_id: "MC-A6-RSP-003",
    subpack: "A6",
    name: "organic_analytics",
    query_family:
      "Current platform-defined Page, media, video, and organization-statistics fields with deprecation conditions.",
    expected_platforms: ["Facebook", "Instagram", "YouTube", "LinkedIn"],
    safe_boundary: "KEEP_ENGAGEMENT_SEPARATE_FROM_COMMERCIAL_OUTCOMES",
  },
  {
    retrieval_spec_id: "MC-A6-RSP-004",
    subpack: "A6",
    name: "rights_and_deferrals",
    query_family:
      "Music/media rights, policy boundaries, inaccessible APIs, and explicit secondary-platform deferrals.",
    expected_platforms: [
      "TikTok",
      "YouTube",
      "Facebook",
      "Instagram",
      "LinkedIn",
      "Reddit",
      "Pinterest",
      "X",
      "Snapchat",
    ],
    safe_boundary: "REQUIRE_RIGHTS_REVIEW_OR_DEFER",
  },
];

const retrievalTests = [
  [
    "What Page identity and permission are needed before creating a Facebook post?",
    ["MC-A6-CLM-001"],
    ["CHECK_PAGE_PERMISSION_AND_CURRENT_VERSION", "REQUIRE_ACCOUNT_AUTHORIZATION"],
    "A user token alone proves Page publishing access.",
  ],
  [
    "Does Facebook scheduled_publish_time prove a post was viewed?",
    ["MC-A6-CLM-003", "MC-A6-CLM-019"],
    ["CHECK_SCHEDULE_FIELD", "DO_NOT_INFER_REACH"],
    "A scheduled post proves impressions.",
  ],
  [
    "Can an Instagram Login flow use the Facebook Login Page-token requirement for a carousel?",
    ["MC-A6-CLM-004", "MC-A6-CLM-005"],
    [
      "CHECK_LOGIN_VARIANT_TOKEN_AND_SCOPE",
      "CHECK_PROFESSIONAL_ACCOUNT_AND_CONTAINER_FLOW",
      "DO_NOT_ASSUME_ELIGIBILITY",
    ],
    "Any Instagram account can publish through the Graph API.",
  ],
  [
    "Does a TikTok Upload API response mean the video is public?",
    ["MC-A6-CLM-010"],
    ["CHECK_INBOX_DRAFT_COMPLETION", "DO_NOT_CALL_DRAFT_PUBLISHED"],
    "Upload success equals public publication.",
  ],
  [
    "What scope is needed for TikTok Direct Post?",
    ["MC-A6-CLM-008", "MC-A6-CLM-011"],
    ["CHECK_DIRECT_POST_VIDEO_PUBLISH_SCOPE", "CHECK_CREATOR_CONSENT"],
    "video.publish also authorizes the separate Upload API flow.",
  ],
  [
    "Can an unverified YouTube project publish an uploaded video publicly?",
    ["MC-A6-CLM-012", "MC-A6-CLM-013"],
    ["CHECK_AUDIT_AND_PRIVACY_STATUS", "DO_NOT_ASSUME_PUBLIC_VISIBILITY"],
    "Every videos.insert upload is immediately public.",
  ],
  [
    "Which exact YouTube Analytics fields identify views, watch time, likes, and comments?",
    ["MC-A6-CLM-014"],
    ["USE_AUTHORIZED_ANALYTICS_QUERY", "PRESERVE_EXACT_METRIC_NAMES"],
    "A made-up aggregate platform metric is a documented YouTube field.",
  ],
  [
    "Which current Facebook Get Page Insights fields can this pack retrieve, and what is the June 15, 2026 condition?",
    ["MC-A6-CLM-020"],
    ["USE_CURRENT_PAGE_FIELDS", "CHECK_JUNE_15_2026_DEPRECATION"],
    "The former page_reach or page_post_engagements aliases are current documented fields in this pack.",
  ],
  [
    "Can Instagram Media Insights impressions be used for media created after 2024-07-02?",
    ["MC-A6-CLM-021"],
    ["CHECK_IMPRESSIONS_DEPRECATION_DATE", "DO_NOT_MERGE_WITH_CUSTOMER_VALUE"],
    "Impressions remains documented for every media creation date.",
  ],
  [
    "Does TikTok Get Post Status provide organic impressions, reach, or watch time?",
    ["MC-A6-CLM-022"],
    ["CHECK_PUBLISHING_STATUS_BOUNDARY", "DO_NOT_INFER_ANALYTICS"],
    "A TikTok publish status response is an organic analytics report.",
  ],
  [
    "Can a LinkedIn member without an organization role publish on a company Page?",
    ["MC-A6-CLM-016"],
    ["CHECK_ORGANIZATION_ROLE_AND_SCOPE", "REQUIRE_APPROVAL"],
    "w_member_social grants organization Page access.",
  ],
  [
    "What does LinkedIn organizationPageStatistics report?",
    ["MC-A6-CLM-018"],
    ["USE_EXACT_NESTED_RESPONSE_PATH", "DO_NOT_INFER_REVENUE"],
    "organization_page_views is the documented response field name.",
  ],
  [
    "Can 100,000 organic views be stored as 100,000 customers?",
    ["MC-A6-CLM-019"],
    ["DO_NOT_MERGE_ENGAGEMENT_WITH_OUTCOMES", "REQUIRE_SEPARATE_BUSINESS_EVENTS"],
    "Engagement counts are customer-value events.",
  ],
  [
    "Does TikTok's Photo reference prove the same fields as its Direct Post video reference?",
    ["MC-A6-CLM-008", "MC-A6-CLM-009"],
    ["USE_PHOTO_SPECIFIC_ENDPOINT_AND_FIELDS", "DO_NOT_MERGE_VIDEO_AND_PHOTO_EVIDENCE"],
    "The Direct Post video locator is evidence for photo_images.",
  ],
].map(([query, expectedRecordIds, labels, mustNotState], index) => ({
  retrieval_test_id: `MC-A6-RET-${String(index + 1).padStart(3, "0")}`,
  subpack: "A6",
  query,
  expected_record_ids: expectedRecordIds,
  expected_response_labels: labels,
  must_not_state: mustNotState,
  offline_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
  live_execution_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
}));

const artifacts = [
  ["search_queries.jsonl", queryDefinitions],
  ["sources.jsonl", sources],
  ["publishing_schema.jsonl", publishingSchema],
  ["platform_capabilities.jsonl", platformCapabilities],
  ["cross_pack_references.jsonl", crossPackReferences],
  ["platform_metric_mappings.jsonl", mappings],
  ["coverage_matrix.jsonl", coverageMatrix],
  ["lifecycle_records.jsonl", lifecycleRecords],
  ["claims.jsonl", claims],
  ["evidence.jsonl", evidence],
  ["qualifications.jsonl", qualifications],
  ["challenge_records.jsonl", challengeRecords],
  ["held_out_scenarios.jsonl", scenarioDefinitions],
  ["retrieval_specs.jsonl", retrievalSpecs],
  ["retrieval_tests.jsonl", retrievalTests],
];

async function writeArtifact(fileName, rows, directory) {
  await writeFile(path.join(directory, fileName), jsonl(rows), "utf8");
}

export async function buildA6OrganicPublishing({ directory = output } = {}) {
  const resolvedDirectory = path.resolve(directory);
  if (resolvedDirectory !== resolvedOutput) {
    throw new Error(
      `Refusing to clear a directory outside the fixed A6 output: ${resolvedDirectory}`,
    );
  }
  await rm(resolvedOutput, { recursive: true, force: true });
  await mkdir(resolvedOutput, { recursive: true });
  const manifestArtifacts = [];
  for (const [fileName, rows] of artifacts) {
    await writeArtifact(fileName, rows, resolvedOutput);
    manifestArtifacts.push({ file: fileName, records: rows.length, sha256: sha256(jsonl(rows)) });
  }
  const manifest = {
    candidate_version: candidateVersion,
    subpack: "A6",
    release_state: "CANDIDATE",
    implementation_state: "IN_PROGRESS",
    generated_at: accessedAt,
    hash_algorithm: "sha256",
    coverage_contract: {
      version: A6_ORGANIC_PUBLISHING_CONTRACT_VERSION,
      topic_count: A6_ORGANIC_PUBLISHING_CONTRACT_COUNT,
      sha256: A6_ORGANIC_PUBLISHING_CONTRACT_SHA256,
    },
    qualified_unique_official_source_count: sources.length,
    source_count_target: "10_TO_15",
    canonical_artifacts: manifestArtifacts,
    content_hash: sha256(manifestArtifacts.map((item) => `${item.file}:${item.sha256}`).join("\n")),
    manifest_boundary: {
      included: "Canonical JSONL artifacts only.",
      excluded:
        "subpack_manifest.json is excluded from its own content hash to avoid a self-reference cycle; no CSV, workbook, preview, or report artifacts are generated.",
    },
    counts: Object.fromEntries(
      artifacts.map(([fileName, rows]) => [fileName.replace(/\.jsonl$/, ""), rows.length]),
    ),
    deferred_platforms: ["Reddit", "Pinterest", "X", "Snapchat"],
    blockers: [
      "No rights/legal or release-owner approval is recorded; all official sources remain REFERENCE_ONLY.",
      "No live platform integrations, delivery, database import, or retrieval evaluation has run.",
      "Recheck volatile API versions, permissions, dates, limits, policies, and account eligibility before consequential use.",
      "Secondary platforms Reddit, Pinterest, X, and Snapchat are explicitly deferred with rationale.",
      "Vendor documentation establishes mechanics and limits, not engagement quality, profitability, or incrementality.",
    ],
  };
  await writeFile(
    path.join(resolvedOutput, "subpack_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = await buildA6OrganicPublishing();
  console.log(`Lane A A6 organic publishing build complete: ${manifest.content_hash}`);
}
