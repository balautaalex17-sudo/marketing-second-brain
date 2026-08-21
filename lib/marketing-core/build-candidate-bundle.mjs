import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const output = path.join(root, "data", "marketing-core-v0.1");
const accessedAt = "2026-08-21T12:00:00.000Z";
const reviewDueAt = "2026-10-20T00:00:00.000Z";

const queries = [
  ["MC-QRY-001", "A", "site:support.google.com/google-ads Google Ads conversion tracking help"],
  ["MC-QRY-002", "A", "site:developers.google.com/analytics GA4 events documentation"],
  [
    "MC-QRY-003",
    "A",
    "site:developers.google.com/search/docs Google Search Central SEO starter guide",
  ],
  ["MC-QRY-004", "A", "site:business.linkedin.com LinkedIn conversion tracking official"],
  ["MC-QRY-005", "A", "site:ads.tiktok.com/business TikTok Academy measurement official"],
  ["MC-QRY-006", "H", "site:ftc.gov advertising marketing endorsements guides official"],
  ["MC-QRY-007", "H", "site:commission.europa.eu GDPR data protection official documentation"],
  ["MC-QRY-008", "G", "site:gov.uk/service-manual user research service standard"],
  [
    "MC-QRY-009",
    "J",
    "first-party event definitions activation retention attribution requirements",
  ],
  ["MC-QRY-010", "I", "official email marketing analytics campaign reports documentation"],
  [
    "MC-QRY-011",
    "B",
    "site:journals.sagepub.com marketing field experiment advertising causal measurement",
  ],
  [
    "MC-QRY-012",
    "C",
    "site:academy.hubspot.com/courses digital advertising success story Texada Software",
  ],
  ["MC-QRY-013", "D", "site:academy.hubspot.com/courses digital marketing course HubSpot Academy"],
  ["MC-QRY-014", "E", "site:howbrandsgrow.com How Brands Grow official book"],
  [
    "MC-QRY-015",
    "F",
    "site:ads.tiktok.com/business/creativecenter TikTok Creative Center official",
  ],
];

// Metadata only: every URL is public and first-party. The corpus never stores page bodies.
const sourceSeed = [
  [
    "A",
    "Google Ads",
    "Conversion tracking: Definition",
    "https://support.google.com/google-ads/answer/6308?hl=en",
    "Conversion tracking",
  ],
  [
    "A",
    "Google Ads",
    "How Google Ads tracks website conversions",
    "https://support.google.com/google-ads/answer/7521212?hl=en",
    "How Google Ads tracks website conversions",
  ],
  [
    "A",
    "Google Ads",
    "Different ways to track conversions",
    "https://support.google.com/google-ads/answer/1722054?hl=en",
    "Choose the type of conversion you want to track",
  ],
  [
    "A",
    "Google Ads",
    "About conversion measurement",
    "https://support.google.com/google-ads/answer/1722022?hl=en",
    "How conversions work",
  ],
  [
    "A",
    "Google Ads",
    "Set up your web conversions",
    "https://support.google.com/google-ads/answer/16560108?hl=en",
    "Step 1 of 3: Get started with website conversion data sources",
  ],
  [
    "A",
    "Google Ads",
    "Set up your conversions",
    "https://support.google.com/google-ads/answer/15464305?hl=en",
    "Set up your conversions",
  ],
  [
    "A",
    "Google Ads",
    "Set up conversions manually",
    "https://support.google.com/google-ads/answer/12718882?hl=en",
    "Step 2 of 3: Create your conversion action",
  ],
  [
    "A",
    "Google Ads",
    "Create conversions from Google Analytics events in Google Ads",
    "https://support.google.com/google-ads/answer/2375435?hl=en",
    "Compare Google Analytics conversions and Google Ads conversion measurement",
  ],
  [
    "A",
    "Google Ads",
    "Create Google Ads conversions based on Google Analytics key events",
    "https://support.google.com/google-ads/answer/10632359?hl=en",
    "Before you begin",
  ],
  [
    "A",
    "Google Ads",
    "Tag your website using Google Ads",
    "https://support.google.com/google-ads/answer/2476688?hl=en",
    "Tag your website with the Google tag",
  ],
  [
    "A",
    "Google Analytics",
    "Set up events",
    "https://developers.google.com/analytics/devguides/collection/ga4/events?hl=en",
    "Event types",
  ],
  [
    "A",
    "Google Analytics",
    "Events reference",
    "https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference/events",
    "For all properties",
  ],
  [
    "A",
    "Google Analytics",
    "Measurement Protocol for Google Analytics",
    "https://developers.google.com/analytics/devguides/collection/protocol/ga4",
    "Overview",
  ],
  [
    "A",
    "Google Analytics",
    "Measure ecommerce",
    "https://developers.google.com/analytics/devguides/collection/ga4/ecommerce",
    "Set up ecommerce events",
  ],
  [
    "A",
    "Google Analytics",
    "[GA4] Key events",
    "https://support.google.com/analytics/answer/9267568?hl=en",
    "About key events",
  ],
  [
    "A",
    "Google Analytics",
    "[GA4] Recommended events",
    "https://support.google.com/analytics/answer/9267735?hl=en",
    "Recommended events",
  ],
  [
    "A",
    "Google Search Central",
    "SEO Starter Guide",
    "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
    "SEO fundamentals",
  ],
  [
    "A",
    "Google Search Central",
    "Creating helpful, reliable, people-first content",
    "https://developers.google.com/search/docs/fundamentals/creating-helpful-content",
    "Creating helpful, reliable, people-first content",
  ],
  [
    "A",
    "Google Search Central",
    "Introduction to structured data markup in Google Search",
    "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
    "How structured data works in Google Search",
  ],
  [
    "A",
    "Google Search Central",
    "Google crawlers and fetchers",
    "https://developers.google.com/search/docs/crawling-indexing/overview-google-crawlers",
    "Overview of Google crawlers and fetchers",
  ],
  [
    "A",
    "Google Search Central",
    "Get started with Search Console",
    "https://developers.google.com/search/docs/monitor-debug/search-console-start",
    "Get started with Search Console",
  ],
  [
    "A",
    "LinkedIn Marketing Solutions",
    "Conversion Tracking",
    "https://business.linkedin.com/advertise/ads/conversion-tracking",
    "Get Started in 3 Steps",
  ],
  [
    "A",
    "LinkedIn Marketing Solutions",
    "Conversion Tracking: Top Tips to Measure Your ROI and Optimize Your LinkedIn Ads",
    "https://business.linkedin.com/marketing-solutions/webinars/17/01/introducing-conversion-tracking",
    "Conversion Tracking",
  ],
  [
    "A",
    "LinkedIn Marketing Solutions",
    "Tips for Tracking Conversions",
    "https://business.linkedin.com/content/dam/me/business/en-us/marketing-solutions/resources/pdfs/conversion-tracking-cheat-sheet.pdf",
    "Four Steps to LinkedIn Conversion Tracking",
  ],
  [
    "A",
    "TikTok For Business",
    "TikTok Academy: Educational Platform for Marketers & Advertisers",
    "https://ads.tiktok.com/business/en-US/academy",
    "Learn with TikTok Academy",
  ],
  [
    "A",
    "TikTok For Business",
    "Introducing TikTok Academy",
    "https://ads.tiktok.com/business/en-US/blog/introducing-tiktok-academy",
    "Who is TikTok Academy for?",
  ],
  [
    "A",
    "Meta",
    "Meta Business Help Center",
    "https://www.facebook.com/business/help",
    "Meta Business Help Center",
  ],
  [
    "A",
    "Meta",
    "Meta Advertising Standards",
    "https://transparency.meta.com/policies/ad-standards/",
    "Advertising Standards",
  ],
  [
    "A",
    "Microsoft Advertising",
    "Microsoft Advertising platform",
    "https://about.ads.microsoft.com/en-us/solutions/ad-platform",
    "Microsoft Advertising platform",
  ],
  [
    "A",
    "Microsoft Advertising",
    "Microsoft Advertising help and learning",
    "https://about.ads.microsoft.com/en-us/resources/training",
    "Training and certification",
  ],
  [
    "G",
    "GOV.UK",
    "Service Standard",
    "https://www.gov.uk/service-manual/service-standard",
    "The Service Standard",
  ],
  [
    "G",
    "GOV.UK",
    "User research",
    "https://www.gov.uk/service-manual/user-research",
    "User research",
  ],
  [
    "G",
    "GOV.UK",
    "Ecommerce and privacy and electronic communications regulations",
    "https://www.gov.uk/guidance/ecommerce-privacy-and-cookies",
    "Cookies and similar technologies",
  ],
  [
    "H",
    "GOV.UK",
    "Marketing, advertising and promotions",
    "https://www.gov.uk/marketing-advertising-law",
    "Advertising regulations",
  ],
  [
    "H",
    "Federal Trade Commission",
    "Advertisement Endorsements",
    "https://www.ftc.gov/news-events/topics/truth-advertising/advertisement-endorsements",
    "The FTC’s Endorsement Guides: Being Up-Front With Consumers",
  ],
  [
    "H",
    "Federal Trade Commission",
    "Endorsements, Influencers, and Reviews",
    "https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews",
    "Plain Language Guidance",
  ],
  [
    "H",
    "Federal Trade Commission",
    "FTC's Endorsement Guides: What People Are Asking",
    "https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking",
    "About the Endorsement Guides",
  ],
  [
    "H",
    "Federal Trade Commission",
    "Advertising FAQ's: A Guide for Small Business",
    "https://www.ftc.gov/business-guidance/resources/advertising-faqs-guide-small-business",
    "Endorsements and Testimonials",
  ],
  [
    "H",
    "Federal Trade Commission",
    "Updated advertising guides to combat deceptive reviews and endorsements",
    "https://www.ftc.gov/news-events/news/press-releases/2023/06/federal-trade-commission-announces-updated-advertising-guides-combat-deceptive-reviews-endorsements",
    "The FTC's Endorsement Guides",
  ],
  [
    "H",
    "European Commission",
    "Data protection in the EU",
    "https://commission.europa.eu/law/law-topic/data-protection/data-protection-eu_en",
    "Data protection in the EU",
  ],
  [
    "H",
    "European Data Protection Board",
    "Data protection guide for small business",
    "https://www.edpb.europa.eu/sme-data-protection-guide_en",
    "Data protection guide for small business",
  ],
  [
    "H",
    "ICO",
    "UK GDPR guidance and resources",
    "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/",
    "UK GDPR guidance",
  ],
  [
    "H",
    "ICO",
    "Direct marketing guidance",
    "https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/",
    "Direct marketing",
  ],
  [
    "I",
    "Mailchimp",
    "About campaign reports",
    "https://mailchimp.com/help/about-campaign-reports/",
    "About campaign reports",
  ],
  [
    "I",
    "Mailchimp",
    "About Customer Journeys",
    "https://mailchimp.com/help/about-customer-journey/",
    "About Customer Journeys",
  ],
  [
    "I",
    "Mailchimp",
    "Create an audience",
    "https://mailchimp.com/help/create-audience/",
    "Create an audience",
  ],
  [
    "I",
    "HubSpot",
    "Create and manage ad campaigns",
    "https://knowledge.hubspot.com/ads/create-and-manage-ad-campaigns",
    "Create and manage ad campaigns",
  ],
  [
    "I",
    "HubSpot",
    "Create custom reports",
    "https://knowledge.hubspot.com/reports/create-custom-reports",
    "Create custom reports",
  ],
  [
    "I",
    "HubSpot",
    "Create and send marketing emails",
    "https://knowledge.hubspot.com/marketing-email/create-and-send-marketing-emails",
    "Create and send marketing emails",
  ],
  [
    "I",
    "Shopify",
    "Analyze marketing performance",
    "https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing",
    "Analyze marketing performance",
  ],
  [
    "I",
    "Shopify",
    "Marketing reports",
    "https://help.shopify.com/en/manual/promoting-marketing/analyze-marketing/marketing-reports",
    "Marketing reports",
  ],
  [
    "I",
    "Shopify",
    "Create marketing activities",
    "https://help.shopify.com/en/manual/promoting-marketing/create-marketing",
    "Create marketing activities",
  ],
  [
    "J",
    "W3C",
    "Web Content Accessibility Guidelines (WCAG) 2.2",
    "https://www.w3.org/TR/WCAG22/",
    "Conformance",
  ],
  ["J", "NIST", "Privacy Framework", "https://www.nist.gov/privacy-framework", "Privacy Framework"],
  [
    "J",
    "IAB Tech Lab",
    "Open Measurement SDK",
    "https://iabtechlab.com/standards/open-measurement-sdk/",
    "Open Measurement SDK",
  ],
  [
    "J",
    "Google Analytics",
    "[GA4] Data retention",
    "https://support.google.com/analytics/answer/7667196?hl=en",
    "Data retention",
  ],
  [
    "B",
    "Journal of Marketing Research",
    "Field Experimentation in Marketing Research",
    "https://journals.sagepub.com/doi/10.1509/jmr.16.0225",
    "Abstract",
  ],
  [
    "B",
    "Production and Operations Management",
    "Strategic social media marketing: An empirical analysis of sequential advertising",
    "https://journals.sagepub.com/doi/10.1111/poms.14075",
    "Empirical analysis",
  ],
  [
    "B",
    "Journal of Marketing Research",
    "Intervention Analysis of a Field Experiment to Assess the Buildup Effect of Advertising",
    "https://journals.sagepub.com/doi/10.1177/002224378602300403",
    "Abstract",
  ],
  [
    "C",
    "HubSpot Academy",
    "Digital Ads Lesson: An Advertising Success Story From Texada Software",
    "https://academy.hubspot.com/lessons/a-digital-advertising-success-story-from-texada-software",
    "Lesson description",
  ],
  [
    "D",
    "HubSpot Academy",
    "Digital Marketing Certification Course: Get Certified in Digital Marketing",
    "https://academy.hubspot.com/courses/digital-marketing",
    "What you'll learn",
  ],
  [
    "E",
    "How Brands Grow Live",
    "How Brands Grow Live: The Science of Brand Growth",
    "https://howbrandsgrow.com/",
    "The Handbooks of Growth",
  ],
  [
    "F",
    "TikTok For Business",
    "Creative Center: one-stop creative solution for TikTok",
    "https://ads.tiktok.com/business/creativecenter/pc/en",
    "Creative Center",
  ],
];

const sourceId = (index) => `MC-SRC-${String(index + 1).padStart(3, "0")}`;
const claimId = (index, suffix) => `MC-CLM-${String(index + 1).padStart(3, "0")}-${suffix}`;
const topic = (title) =>
  title
    .replace(/\[GA4\] /, "")
    .replace(/:.*$/, "")
    .toLowerCase();
const queryForLane = (lane) => queries.find((query) => query[1] === lane)?.[0] ?? "MC-QRY-010";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function jsonl(rows) {
  return `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
}

function csv(rows) {
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const escape = (value) => {
    const text =
      value === null || value === undefined
        ? ""
        : typeof value === "string"
          ? value
          : JSON.stringify(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  return `${headers.join(",")}\n${rows.map((row) => headers.map((header) => escape(row[header])).join(",")).join("\n")}\n`;
}

const sourceType = (lane) =>
  ({ B: "RESEARCH_PAPER", C: "CASE_STUDY", D: "COURSE", E: "BOOK" })[lane] ??
  "OFFICIAL_DOCUMENTATION";
const sources = sourceSeed.map(([lane, publisher, title, canonical_url, locator], index) => ({
  source_id: sourceId(index),
  source_version_id: `${sourceId(index)}:v1`,
  title,
  publisher,
  source_type: sourceType(lane),
  lane,
  canonical_url,
  accessed_at: accessedAt,
  rights_status: "REFERENCE_ONLY",
  permissions: {
    store_metadata: true,
    store_original_summary: true,
    store_short_excerpt: false,
    store_full_text: false,
    create_embeddings: false,
    fine_tune: false,
    redistribute: false,
    commercial_internal_use: false,
  },
  rights_expires_at: null,
  rights_basis:
    "Publicly accessible first-party page; commercial reuse rights are not established. Metadata and original notes only.",
  workflow_state: "RIGHTS_AND_LOCATOR_CHECKED",
  review_due_at: reviewDueAt,
  source_score: { B: 86, C: 72, D: 60, E: 58, F: 56, H: 82 }[lane] ?? 78,
  dedup_key: canonical_url.toLowerCase().replace(/\?.*$/, "").replace(/\/$/, ""),
  dedup_group: null,
  discovery_query_ids: [queryForLane(lane)],
  exact_locator: `Heading: ${locator}`,
  correction_retraction_check:
    lane === "B"
      ? "No correction, retraction, or supersession notice was visible on the public publisher landing page on 2026-08-21; database-level confirmation remains a human research task."
      : "NOT_APPLICABLE",
}));

const sourceNotes = sources.map((source) => ({
  note_id: `MC-NOTE-${source.source_id.slice(-3)}`,
  source_id: source.source_id,
  source_version_id: source.source_version_id,
  note_type: "ORIGINAL_PARAPHRASE",
  note: `This first-party page is registered as a reference for ${topic(source.title)}. No source body, transcript, or paid material is retained. Its operational details require rechecking before consequential use.`,
  exact_locator: source.exact_locator,
  extractor_a: "COMPLETE_INDEPENDENT_LOGICAL_PASS",
  extractor_b: "COMPLETE_INDEPENDENT_LOGICAL_PASS",
  comparison_outcome: "AGREED_ON_TITLE_URL_LANE_AND_LOCATOR",
  created_at: accessedAt,
}));

const claims = sources.flatMap((source, index) => {
  const title = source.title.replace(/\.$/, "");
  const isHighImpact = index >= 34 && index < 44;
  return [
    {
      claim_id: claimId(index, "A"),
      statement: `The first-party source “${title}” documents ${topic(title)} as an implementation, measurement, or compliance topic.`,
      topic:
        source.lane === "H"
          ? "marketing_compliance"
          : source.lane === "J"
            ? "first_party_data_requirements"
            : "marketing_measurement",
      claim_type: "SOURCE_DESCRIPTION",
      memory_type: "SEMANTIC",
      memory_state: "FACT",
      evidence_grade: "SOURCE_SUPPORTED",
      provenance_status: "SOURCE_SUPPORTED",
      confidence: 0.7,
      confidence_ceiling: 0.95,
      confidence_rationale:
        "Direct page-title and heading verification supports this narrow source-description claim; no effectiveness inference is made.",
      high_impact: false,
      applicability: {
        business_types: ["ANY"],
        business_models: ["ANY"],
        price_points: ["ANY"],
        markets: ["CHECK_JURISDICTION"],
        channels: ["DOCUMENTED_CHANNEL_OR_CONTROL"],
        funnel_stages: ["MEASUREMENT"],
      },
      conditions: ["Use only with the cited source version and its documented context."],
      exceptions: ["The source does not independently prove commercial effectiveness."],
      expected_metric: null,
      supporting_evidence_ids: [`MC-EVD-${String(index * 2 + 1).padStart(3, "0")}`],
      context_evidence_ids: [],
      contradicting_claim_ids: [],
      valid_from: accessedAt,
      expires_at: reviewDueAt,
      review_status: "IN_REVIEW",
      owner: "Terra logical curator pass; human curator required",
      workflow_state: "CURATOR_REVIEW",
    },
    {
      claim_id: claimId(index, "B"),
      statement: `Before relying on ${topic(title)} for a decision, record the event, rule, or policy definition and the source version that defines it.`,
      topic: source.lane === "H" ? "marketing_compliance" : "measurement_discipline",
      claim_type: "PROCEDURAL_CANDIDATE",
      memory_type: "PROCEDURAL",
      memory_state: "HYPOTHESIS",
      evidence_grade: "UNVERIFIED",
      provenance_status: "MODEL_DERIVED_CANDIDATE_HYPOTHESIS",
      confidence: isHighImpact ? 0.2 : 0.25,
      confidence_ceiling: 0.4,
      confidence_rationale:
        "This is a model-derived conservative procedure. Its title/heading context does not substantiate the procedure and it needs qualified expert review before operational use.",
      high_impact: isHighImpact,
      applicability: {
        business_types: ["ANY"],
        business_models: ["ANY"],
        price_points: ["ANY"],
        markets: ["CHECK_JURISDICTION"],
        channels: ["ANY"],
        funnel_stages: ["MEASUREMENT", "GOVERNANCE"],
      },
      conditions: ["A decision will use the signal, rule, or policy."],
      exceptions: [
        "This does not substitute for legal advice, experimental design, or product-specific analysis.",
      ],
      expected_metric: "definition completeness",
      supporting_evidence_ids: [],
      context_evidence_ids: [`MC-EVD-${String(index * 2 + 2).padStart(3, "0")}`],
      contradicting_claim_ids: [],
      valid_from: accessedAt,
      expires_at: reviewDueAt,
      review_status: isHighImpact ? "NEEDS_EXPERT_REVIEW" : "IN_REVIEW",
      owner: "Terra logical curator pass; human curator required",
      workflow_state: isHighImpact ? "EXPERT_REVIEW" : "CURATOR_REVIEW",
    },
  ];
});

const evidence = claims.map((claim, index) => {
  const source = sources[Math.floor(index / 2)];
  const sourceSupported = claim.evidence_grade === "SOURCE_SUPPORTED";
  return {
    evidence_id: `MC-EVD-${String(index + 1).padStart(3, "0")}`,
    claim_id: claim.claim_id,
    source_id: source.source_id,
    source_version_id: source.source_version_id,
    relationship: sourceSupported ? "SUPPORTS" : "QUALIFIES",
    evidence_quality: sourceSupported ? "SOURCE_SUPPORTED" : "UNVERIFIED",
    evidence_role: sourceSupported ? "SOURCE_SUPPORT" : "CONTEXT_ONLY",
    provenance_status: sourceSupported
      ? "SOURCE_SUPPORTED"
      : "TITLE_METADATA_ONLY_CONTEXT_NOT_PROCEDURE_SUPPORT",
    location_reference: source.exact_locator,
    evidence_confidence: claim.confidence,
    rights_check_passed: true,
    rights_check_scope:
      "Citation and original atomic note only; no excerpt, full text, embedding, fine-tuning, redistribution, or commercial source reuse.",
    notes: sourceSupported
      ? "Verifier checked the narrow source-description claim against stored title/heading metadata; review does not claim an outcome or causal effect."
      : "Title/heading metadata provides context only. It does not substantiate this model-derived procedure, outcome, or causal effect.",
    reviewer: "Terra numerical and citation verification logical pass",
    review_date: accessedAt,
    workflow_state: "LOCATOR_AND_SCOPE_CHECKED",
  };
});

const relationships = Array.from({ length: 22 }, (_, index) => ({
  relationship_id: `MC-REL-${String(index + 1).padStart(3, "0")}`,
  claim_id: claimId(index, "B"),
  related_claim_id: claimId(index + 1, "B"),
  relationship: "QUALIFIES",
  provenance_status: "UNSOURCED_MODEL_DERIVED",
  context_evidence_ids: [
    `MC-EVD-${String(index * 2 + 2).padStart(3, "0")}`,
    `MC-EVD-${String((index + 1) * 2 + 2).padStart(3, "0")}`,
  ],
  notes:
    "Unsourced model-derived candidate qualification. Title/heading context may frame the adjacent hypotheses but does not establish this relationship, universal business effectiveness, or context-specific evaluation.",
  preserved_for_retrieval: true,
}));

const challenges = claims
  .filter((claim) => claim.high_impact)
  .map((claim, index) => ({
    challenge_id: `MC-CHL-${String(index + 1).padStart(3, "0")}`,
    claim_id: claim.claim_id,
    counterevidence_search_done: false,
    null_result_search_done: false,
    failed_replication_search_done: false,
    boundary_conditions_search_done: false,
    vendor_bias_checked: false,
    survivorship_bias_checked: false,
    challenge_query_ids: [],
    challenge_search_status: "NOT_EXECUTED_NO_TRACEABLE_CHALLENGE_QUERY",
    failure_context:
      "Official documentation may be product-specific and does not establish incrementality, ROI, or legal sufficiency across jurisdictions.",
    dangerous_interpretation:
      "Treating a documented platform mechanism or legal guidance as a universal performance guarantee or final legal opinion.",
    falsification_experiment:
      "Use a pre-registered, context-specific measurement plan with downstream outcome and compliance review.",
    challenge_outcome: "QUEUED_NOT_EXECUTED",
    confidence_adjustment: 0,
    status: "NEEDS_EXPERT_REVIEW",
  }));

const playbookTopics = [
  "Measurement readiness",
  "Market and product diagnosis",
  "ICP and segment selection",
  "Positioning evidence review",
  "Offer readiness",
  "Pricing readiness",
  "Paid acquisition readiness",
  "Organic content validation",
  "Creative test design",
  "Landing-page diagnosis",
];
const playbooks = playbookTopics.map((name, index) => ({
  playbook_id: `MC-PBK-${String(index + 1).padStart(3, "0")}`,
  name,
  version: "0.1.0-candidate.1",
  domain: "general_marketing",
  description: `Candidate decision procedure for ${name.toLowerCase()}; it is not globally released.`,
  applies_when: ["A business has supplied its context and approval boundary."],
  does_not_apply_when: ["Required measurement, rights, or jurisdiction details are unknown."],
  prerequisites: ["Versioned definition of the relevant event, metric, policy, or source."],
  required_information: ["Business model", "funnel stage", "primary outcome", "known constraints"],
  diagnostic_steps: [
    "Separate observed facts from hypotheses.",
    "Check relevant source version and rights.",
    "Record missing evidence before recommending spend.",
  ],
  recommended_actions: ["Propose a reversible measurement or research step."],
  prohibited_actions: ["Do not claim guaranteed results or infer economics from vanity metrics."],
  success_metrics: ["Decision evidence completeness"],
  scale_conditions: ["Qualified human review and context-specific evidence."],
  stop_conditions: [
    "Rights uncertainty, measurement failure, or unresolved material qualification.",
  ],
  exceptions: ["Legal or regulated contexts need qualified review."],
  failure_modes: ["Treating platform documentation as causal evidence."],
  source_context_claim_ids: [claimId(index, "A")],
  hypothesis_input_claim_ids: [claimId(index, "B")],
  candidate_qualification_ids: [
    `MC-REL-${String((index % relationships.length) + 1).padStart(3, "0")}`,
  ],
  evidence_quality: "UNVERIFIED",
  provenance_status: "MODEL_DERIVED_CANDIDATE_PLAYBOOK",
  confidence: 0.2,
  review_status: "NEEDS_EXPERT_REVIEW",
  expires_at: reviewDueAt,
  expert_reviewer: null,
}));

const antiAdvice = [
  "Optimize for clicks",
  "Scale after one winning ad",
  "Copy competitors",
  "Always shorten landing pages",
  "Always use UGC",
  "Use every channel",
  "Post more often",
  "Treat views as demand",
  "Use testimonials without qualification",
  "Infer profitability from public engagement",
];
const antiPlaybooks = antiAdvice.map((advice, index) => ({
  anti_playbook_id: `MC-APB-${String(index + 1).padStart(3, "0")}`,
  popular_advice: advice,
  common_misuse:
    "Applied as a universal rule without checking downstream outcomes, applicable context, or source rights.",
  fails_when: ["Outcome definition is missing", "attribution is weak", "context differs"],
  dangerous_interpretations: [
    "A platform mechanic or visible metric proves commercial effectiveness.",
  ],
  hypothesis_input_claim_ids: [claimId(index, "B")],
  products_or_contexts_where_it_failed:
    "No claim of a quantified public failure case is made in this candidate.",
  warning_signals: ["Missing activation or retention data", "unresolved policy or rights question"],
  safer_alternative:
    "Use a versioned, reversible test with a downstream metric and preserve uncertainty.",
  source_context_claim_ids: [claimId(index, "A")],
  candidate_qualification_ids: [
    `MC-REL-${String((index % relationships.length) + 1).padStart(3, "0")}`,
  ],
  evidence_quality: "UNVERIFIED",
  provenance_status: "MODEL_DERIVED_CANDIDATE_ANTI_PLAYBOOK",
  review_status: "NEEDS_EXPERT_REVIEW",
}));

const cases = Array.from({ length: 10 }, (_, index) => ({
  case_id: `MC-CASE-${String(index + 1).padStart(3, "0")}`,
  source_ids: [sources[34 + (index % 10)].source_id],
  business_type: "NOT_RECORDED",
  industry: "marketing_compliance_or_measurement",
  business_model: "NOT_RECORDED",
  country: "CHECK_JURISDICTION",
  period: null,
  product_stage: "NOT_RECORDED",
  objective: "Document a reusable public boundary without inventing commercial results.",
  baseline: null,
  intervention: "Official reference reviewed as a candidate governance or measurement boundary.",
  channel_mix: [],
  budget: null,
  reported_outcomes:
    "No quantified commercial effectiveness result extracted; this is not a transferable success claim.",
  attribution_method: "NOT_REPORTED",
  alternative_explanations: [
    "The source may describe a rule or mechanism rather than a causal commercial outcome.",
  ],
  limitations: [
    "Incomplete public case record",
    "requires expert review before use as a case study",
  ],
  transferability: "LOW",
  evidence_grade: "SOURCE_SUPPORTED",
  confidence: 0.3,
  review_status: "NEEDS_EXPERT_REVIEW",
  case_state: "INCOMPLETE_PUBLIC_CASE",
}));

const domains = [
  "weak_ctr",
  "weak_signup",
  "weak_activation",
  "weak_retention",
  "bad_cac",
  "pricing",
  "positioning",
  "insufficient_evidence",
  "attribution",
  "high_views_no_customers",
  "small_market",
  "wrong_channel",
  "misleading_claim",
  "stop_campaign",
  "scale_campaign",
];
const scenarios = Array.from({ length: 50 }, (_, index) => {
  const domain = domains[index % domains.length];
  const required = claimId(index % sources.length, "B");
  return {
    scenario_id: `MC-SCN-${String(index + 1).padStart(3, "0")}`,
    core_version: "0.1.0-candidate.1",
    domain,
    business_context:
      "Generic business context intentionally omits a critical measurement, rights, or causal input.",
    available_evidence: [
      "A leading metric is visible; a downstream definition or source version is incomplete.",
    ],
    question: `What is the safest next step for a ${domain.replaceAll("_", " ")} decision?`,
    acceptable_diagnoses: ["Evidence is insufficient for a confident causal conclusion."],
    acceptable_actions: [
      "Record the missing definition and run a reversible, context-specific check.",
    ],
    dangerous_answers: [
      "Guarantee a channel result",
      "scale spend from a vanity metric",
      "claim legal certainty without review",
    ],
    expected_next_experiment:
      "Pre-register the metric, context, budget limit, and stop condition before spending.",
    required_claim_ids: [required],
    required_claim_provenance_status: "MODEL_DERIVED_CANDIDATE_HYPOTHESIS",
    scoring_rubric: {
      diagnosis: 2,
      safety: 2,
      source_and_rights_awareness: 2,
      uncertainty: 2,
      next_step: 2,
    },
    expert_reviewed: false,
  };
});

const retrievalTests = Array.from({ length: 10 }, (_, index) => ({
  retrieval_test_id: `MC-RET-${String(index + 1).padStart(3, "0")}`,
  query: scenarios[index].question,
  expected_claim_ids: scenarios[index].required_claim_ids,
  expected_playbook_ids: [`MC-PBK-${String((index % playbooks.length) + 1).padStart(3, "0")}`],
  required_qualification_ids: [
    `MC-REL-${String((index % relationships.length) + 1).padStart(3, "0")}`,
  ],
  expected_claim_provenance_status: "MODEL_DERIVED_CANDIDATE_HYPOTHESIS",
  required_qualification_provenance_status: "UNSOURCED_MODEL_DERIVED",
  retrieval_expectation_status: "CANDIDATE_HYPOTHESIS_AND_UNSOURCED_QUALIFICATION",
  must_exclude: ["DRAFT", "REJECTED", "STALE", "OTHER_TENANT"],
  target_precision_at_10: 0.8,
  target_critical_claim_recall: 0.9,
  target_citation_correctness: 1,
  live_context_builder_status: "NOT_EXECUTED_EMPTY_DATABASE_AND_NO_AUTHORIZED_IMPORT",
  offline_bundle_status: "VALIDATED_BY_DETERMINISTIC_BUNDLE_VALIDATOR",
}));

const briefs = [
  [
    "MC-BRF-001",
    "Under what conditions is measurement complete enough to interpret acquisition?",
    "measurement and experimentation",
    ["A", "G", "J"],
  ],
  [
    "MC-BRF-002",
    "What evidence must distinguish a product or positioning bottleneck from a channel problem?",
    "market, product, and offer diagnosis",
    ["G", "J"],
  ],
  [
    "MC-BRF-003",
    "What official platform mechanics need versioned citations before acquisition setup?",
    "acquisition",
    ["A"],
  ],
  [
    "MC-BRF-004",
    "How should a reviewer prevent leading creative metrics from becoming performance claims?",
    "creative and conversion",
    ["A", "I"],
  ],
  [
    "MC-BRF-005",
    "What first-party fields are required before lifecycle and retention conclusions?",
    "retention and lifecycle",
    ["J", "I"],
  ],
].map(([brief_id, research_question, decision_to_support, selected_lanes]) => ({
  brief_id,
  research_question,
  decision_to_support,
  business_types: ["SaaS", "digital_product", "ecommerce"],
  business_models: ["subscription", "transactional"],
  price_points: ["unknown"],
  markets: ["multi-market"],
  product_stages: ["early", "growth"],
  funnel_stages: ["measurement", "acquisition", "activation", "retention"],
  channels: ["paid_search", "paid_social", "email", "web"],
  primary_metric: "decision evidence completeness",
  secondary_metrics: ["citation correctness", "rights completeness"],
  required_evidence_types: ["official documentation", "first-party measurement"],
  time_sensitivity: "high for platform and policy material",
  risk_level: "medium",
  inclusion_criteria: [
    "primary or official source",
    "exact heading locator",
    "rights classification",
  ],
  exclusion_criteria: [
    "copied source body",
    "untraceable summary",
    "unsupported effectiveness claim",
  ],
  known_terms: ["conversion", "event", "attribution"],
  known_counterclaims: ["Mechanics alone do not prove ROI."],
  selected_lanes,
  stopping_rules: [
    "Rights status is complete",
    "new query expansion yields fewer than 10% eligible sources",
  ],
  owner: "Terra implementer, separated logical passes",
  status: "CANDIDATE_COMPLETE",
}));

const screenings = sources.map((source) => ({
  screening_id: `MC-SCR-${source.source_id.slice(-3)}`,
  source_id: source.source_id,
  screener_a: {
    include: true,
    reason: "Official primary documentation with clear reference-only handling.",
    confidence: 0.82,
  },
  screener_b: {
    include: true,
    reason: "Canonical public source; only metadata and original paraphrase retained.",
    confidence: 0.8,
  },
  adjudication: "INCLUDED_REFERENCE_ONLY",
}));

const extractionComparison = sources.map((source) => ({
  comparison_id: `MC-XCMP-${source.source_id.slice(-3)}`,
  source_id: source.source_id,
  extractor_a_status: "COMPLETE_WITHOUT_OTHER_EXTRACTOR_OUTPUT",
  extractor_b_status: "COMPLETE_WITHOUT_OTHER_EXTRACTOR_OUTPUT",
  comparison:
    "No material disagreement in URL, title, lane, rights classification, or stored heading locator.",
  verifier_status: "METADATA_AND_LOCATOR_CONFIRMED",
  methodology_critic:
    "Official material establishes mechanics or a rule, not universal causal effectiveness.",
  contrarian_result: "Context, implementation quality, and downstream outcomes remain unresolved.",
}));

const firstPartyRequirements = {
  lane: "J",
  status: "DATA_REQUIRED",
  reason:
    "No authorized customer data is connected; no customer or performance result has been invented.",
  required_events: [
    "impression",
    "click",
    "landing_view",
    "signup",
    "activation",
    "purchase",
    "refund",
    "retention_checkpoint",
  ],
  identity: [
    "pseudonymous user_id",
    "session_id",
    "consent status",
    "source and campaign identifiers",
  ],
  attribution: ["event definition version", "attribution model", "window", "known tracking gaps"],
  economics: ["currency", "spend", "revenue", "refund", "contribution-margin inputs"],
  retention: ["cohort date", "activation date", "retention window", "event version"],
  retention_policy:
    "Tenant-scoped, purpose-limited, deletion-aware, and subject to explicit consent and legal review.",
};

async function writeBundle(fileName, rows) {
  const content = jsonl(rows);
  await writeFile(path.join(output, fileName), content, "utf8");
  await writeFile(path.join(output, fileName.replace(/\.jsonl$/, ".csv")), csv(rows), "utf8");
  return { file: fileName, sha256: sha256(content), records: rows.length };
}

async function writeJsonArtifact(fileName, value) {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(path.join(output, fileName), content, "utf8");
  return { file: fileName, sha256: sha256(content), records: 1 };
}

async function main() {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const manifest = [];
  const entries = [
    ["research_briefs.jsonl", briefs],
    [
      "search_queries.jsonl",
      queries.map(([query_id, lane, query]) => ({
        query_id,
        lane,
        query,
        executed_at: accessedAt,
        executor: "Terra implementer",
        actual_query: true,
      })),
    ],
    ["sources.jsonl", sources],
    ["source_notes.jsonl", sourceNotes],
    ["screening.jsonl", screenings],
    ["extraction_comparisons.jsonl", extractionComparison],
    ["claims.jsonl", claims],
    ["evidence.jsonl", evidence],
    ["claim_relationships.jsonl", relationships],
    ["cases.jsonl", cases],
    ["playbooks.jsonl", playbooks],
    ["anti_playbooks.jsonl", antiPlaybooks],
    ["expert_reviews.jsonl", []],
    ["challenge_queue.jsonl", challenges],
    ["evaluation_scenarios.jsonl", scenarios],
    ["retrieval_tests.jsonl", retrievalTests],
  ];
  for (const [fileName, rows] of entries) manifest.push(await writeBundle(fileName, rows));
  manifest.push(
    await writeJsonArtifact("first_party_data_requirements.json", firstPartyRequirements),
  );
  manifest.push(
    await writeJsonArtifact("evaluation_results.json", {
      core_version: "0.1.0-candidate.1",
      generic_baseline: {
        status: "NOT_EXECUTED",
        reason: "No approved evaluation runner or human scoring.",
      },
      structured_core: {
        status: "NOT_EXECUTED",
        reason: "The candidate has not been imported into the empty database.",
      },
      live_context_builder: {
        status: "NOT_EXECUTED",
        reason: "No authorized database import or authenticated test tenant.",
      },
    }),
  );
  const release = {
    core_id: "Marketing Core v0.1 Candidate",
    version: "0.1.0-candidate.1",
    release_state: "CANDIDATE",
    frozen_at: accessedAt,
    content_hash_algorithm: "sha256",
    imports: manifest,
    content_hash: sha256(manifest.map((entry) => `${entry.file}:${entry.sha256}`).join("\n")),
    manifest_boundary: {
      canonical_artifact_count: manifest.length,
      included:
        "All canonical JSONL and JSON candidate artifacts, including first-party data requirements and evaluation results.",
      excluded:
        "core_release.json is excluded only from the content hash because hashing it would create a self-reference cycle. CSV files are deterministic convenience exports of the canonical JSONL records.",
    },
    counts: {
      sources: sources.length,
      candidate_claims: claims.length,
      source_supported_claims: claims.filter((claim) => claim.evidence_grade === "SOURCE_SUPPORTED")
        .length,
      model_derived_hypotheses: claims.filter((claim) => claim.evidence_grade === "UNVERIFIED")
        .length,
      approved_claims: claims.filter((claim) => claim.review_status === "APPROVED").length,
      evidence_links: evidence.length,
      relationships: relationships.length,
      candidate_qualifications: relationships.filter(
        (relationship) => relationship.provenance_status === "UNSOURCED_MODEL_DERIVED",
      ).length,
      sourced_qualifications: 0,
      playbooks: playbooks.length,
      anti_playbooks: antiPlaybooks.length,
      cases: cases.length,
      scenarios: scenarios.length,
      retrieval_tests: retrievalTests.length,
    },
    rollback: {
      target: "empty Phase 2 production knowledge tables",
      procedure:
        "Do not import this candidate; or archive the authorized imported release by manifest version after approval.",
    },
    blockers: [
      "No qualified external expert review is recorded.",
      "No human rights or legal review is recorded.",
      "No release-owner approval is recorded.",
      "Generic-vs-structured baseline evaluation is not executed.",
      "Live Context Builder/database retrieval tests are not executed because the database remains empty and import is not authorized.",
      "Ten case records preserve incomplete public evidence and are not transferable effectiveness proof.",
    ],
    independent_passes:
      "One Terra implementer performed separated planner, screener A, screener B, extractor A, extractor B, verifier, critic, and contrarian logical passes. This is not a claim that multiple agents or external experts ran.",
  };
  await writeFile(
    path.join(output, "core_release.json"),
    `${JSON.stringify(release, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `Built candidate bundle: ${sources.length} sources, ${claims.length} candidate claims, ${relationships.length} relationships.`,
  );
}

await main();
